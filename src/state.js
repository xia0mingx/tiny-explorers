/* state.js — the small amount of state worth surviving a reload.

   Deliberately localStorage and nothing else: no accounts, no network, no
   analytics. A toddler app should work on a plane.

   Shape (one JSON blob under KEY):
     settings, disabledGames, disabledToys   — the device's, shared by everyone
     players: [{ id, mascot, color, age, stars, levels, log }]
     current: id of the player who is playing now

   Each player is one child: siblings sharing an iPad each keep their own
   age, stars (and so stickers), adaptive levels and play history. A child
   is picked by their animal, never by a name, since nobody here can read.

   Older saves (before players existed) had age/stars/levels at the top
   level; load() folds them into a first player, so nobody loses progress.
*/

const KEY = 'tiny-explorers/v1';

/** One animal per player, in the order new players get them. */
export const MASCOTS = ['bunny', 'cat', 'fox', 'owl', 'bear', 'duck', 'frog', 'penguin'];
const MASCOT_COLORS = ['#ff8fab', '#ffc93c', '#ff9770', '#b79bff', '#6cc0ff', '#5fd6a4', '#8ee36b', '#5ec8d8'];

/** Most recent sessions kept per player for the grown-ups' progress page. */
export const LOG_LIMIT = 400;

/** Stars it takes to earn each sticker. */
export const STARS_PER_STICKER = 10;

const DEFAULTS = {
  settings: { sound: true, autoSpeak: false, cheers: true, adaptive: true, breakAfter: 0 },
  disabledGames: {},         // "<gameId>" -> true; absent/false means enabled
  disabledToys: {},          // "<toyId>" -> true; absent/false means enabled
  players: [],
  current: null,
};

const newPlayer = (players, age) => {
  const used = new Set(players.map((p) => p.mascot));
  const i = MASCOTS.findIndex((m) => !used.has(m));
  const k = i < 0 ? players.length % MASCOTS.length : i;
  return {
    id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    mascot: MASCOTS[k],
    color: MASCOT_COLORS[k],
    age,
    stars: {},     // "<gameId>:<age>" -> total stars earned
    levels: {},    // "<gameId>:<age>" -> { offset, streak } (see progress.js)
    log: [],       // finished or left sessions, newest last (see logSession)
  };
};

/** Parse a stored blob into the current shape. Exported for the tests. */
export function migrate(parsed) {
  const out = {
    ...structuredClone(DEFAULTS),
    ...parsed,
    settings: { ...DEFAULTS.settings, ...(parsed?.settings || {}) },
    disabledGames: parsed?.disabledGames || {},
    disabledToys: parsed?.disabledToys || {},
    players: Array.isArray(parsed?.players) ? parsed.players : [],
  };
  // Pre-players save: its age/stars/levels become the first player.
  if (!out.players.length && parsed?.age != null) {
    const p = newPlayer([], parsed.age);
    p.stars = parsed.stars || {};
    p.levels = parsed.levels || {};
    out.players = [p];
    out.current = p.id;
  }
  delete out.age; delete out.stars; delete out.levels;
  // A player's mascot and colour are spliced into SVG markup (renderSprite),
  // so anything stored that isn't one of ours is dropped back to a known
  // value rather than trusted: a hand-edited or corrupt save must not be
  // able to inject markup, or brick the app with an unknown sprite.
  out.players = out.players.filter((p) => p && typeof p === 'object' && typeof p.id === 'string');
  for (const p of out.players) {
    if (!MASCOTS.includes(p.mascot)) p.mascot = MASCOTS[0];
    if (!/^#[0-9a-f]{3,8}$/i.test(p.color)) p.color = MASCOT_COLORS[MASCOTS.indexOf(p.mascot)];
    if (p.stars == null || typeof p.stars !== 'object') p.stars = {};
    if (p.levels == null || typeof p.levels !== 'object') p.levels = {};
    if (!Array.isArray(p.log)) p.log = [];
  }
  if (!out.players.some((p) => p.id === out.current)) out.current = out.players[0]?.id ?? null;
  return out;
}

let data = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return migrate(raw ? JSON.parse(raw) : {});
  } catch {
    // Corrupt or unavailable storage (private mode) must not brick the app.
    return migrate({});
  }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ignore */ }
}

/* ── players ───────────────────────────────────────────────────────────── */

export const getPlayers = () => data.players;
export const currentPlayer = () => data.players.find((p) => p.id === data.current) || null;

/** Add a player of `age`, make them the current one, and return them. */
export function addPlayer(age) {
  const p = newPlayer(data.players, age);
  data.players.push(p);
  data.current = p.id;
  save();
  return p;
}

export function switchPlayer(id) {
  if (!data.players.some((p) => p.id === id)) return;
  data.current = id;
  save();
}

export function removePlayer(id) {
  data.players = data.players.filter((p) => p.id !== id);
  if (data.current === id) data.current = data.players[0]?.id ?? null;
  save();
}

/* ── the current player's age, stars, levels ──────────────────────────── */

export const getAge = () => currentPlayer()?.age ?? null;

/** Set the current player's age, or create the first player. */
export function setAge(age) {
  const p = currentPlayer();
  if (!p) { addPlayer(age); return; }
  p.age = age;
  save();
}

export const getSettings = () => data.settings;

export function setSetting(key, value) {
  data.settings[key] = value;
  save();
}

const starKey = (gameId, age) => `${gameId}:${age}`;
const stars = () => currentPlayer()?.stars || {};

export const getStars = (gameId, age) => stars()[starKey(gameId, age)] || 0;

export function addStars(gameId, age, n) {
  const p = currentPlayer();
  if (!p) return;
  const k = starKey(gameId, age);
  p.stars[k] = (p.stars[k] || 0) + n;
  save();
}

export const totalStars = (age) =>
  Object.entries(stars())
    .filter(([k]) => k.endsWith(`:${age}`))
    .reduce((sum, [, v]) => sum + v, 0);

/** Every star the current player has ever earned, at any age. Stickers
 *  are counted from this, so changing age never takes one away. */
export const lifetimeStars = (player = currentPlayer()) =>
  Object.values(player?.stars || {}).reduce((sum, v) => sum + v, 0);

export const stickerCount = (player = currentPlayer()) =>
  Math.floor(lifetimeStars(player) / STARS_PER_STICKER);

/** Adaptive difficulty state for one game at one age: how many levels it
 *  has drifted from that age, and the current run of perfect sessions. */
export const getLevelState = (gameId, age) =>
  currentPlayer()?.levels[starKey(gameId, age)] || { offset: 0, streak: 0 };

export function setLevelState(gameId, age, { offset, streak }) {
  const p = currentPlayer();
  if (!p) return;
  p.levels[starKey(gameId, age)] = { offset, streak };
  save();
}

/* ── play history, for the grown-ups' progress page ───────────────────── */

/**
 * Record one session of a game or toy for the current player.
 * @param {{kind:'game'|'toy', id:string, ms:number, rounds?:number,
 *          done?:boolean, misses?:number, hints?:number, level?:number}} entry
 */
export function logSession(entry) {
  const p = currentPlayer();
  if (!p) return;
  p.log.push({ t: Date.now(), ...entry });
  if (p.log.length > LOG_LIMIT) p.log.splice(0, p.log.length - LOG_LIMIT);
  save();
}

export const getLog = (player = currentPlayer()) => player?.log || [];

/** Used by the parent settings sheet: clears the current player's stars,
 *  stickers, levels and history. Other players are untouched. */
export function resetProgress() {
  const p = currentPlayer();
  if (!p) return;
  p.stars = {};
  p.levels = {};
  p.log = [];
  save();
}

/* ── which games and toys are on (device-wide) ────────────────────────── */

/** A game not in the map (the common case — nothing's been turned off, or
 *  this game didn't exist yet when disabledGames was last saved) is enabled
 *  by default, so adding a new game to GAMES never silently hides it. */
export const isGameEnabled = (gameId) => !data.disabledGames[gameId];

export function setGameEnabled(gameId, enabled) {
  if (enabled) delete data.disabledGames[gameId];
  else data.disabledGames[gameId] = true;
  save();
}

/** Same "absent means enabled" rule as isGameEnabled, applied to the
 *  free-play toys — a separate map since toy ids and game ids are separate
 *  namespaces that could otherwise collide. */
export const isToyEnabled = (toyId) => !data.disabledToys[toyId];

export function setToyEnabled(toyId, enabled) {
  if (enabled) delete data.disabledToys[toyId];
  else data.disabledToys[toyId] = true;
  save();
}
