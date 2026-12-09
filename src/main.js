/* main.js — boot, screens and navigation.

   A handful of screens, no router: age picker -> home -> game or toy, plus
   "Who's playing?" and the sticker book off the home screen. A toddler
   cannot use a back button reliably and will never type a URL, so history
   and deep links would only add ways to get lost. The current player and
   their age persist, so the app reopens straight onto the right home screen.
*/

import { el } from './util.js';
import { glyph, renderSprite, toSilhouette, spriteBody, PALETTE } from './art.js';
import { holdButton, settingsSheet, iconButton, topbar, breakScreen } from './ui.js';
import { enterScreen, centerOf } from './motion.js';
import { unlock, sfx, stopSpeech, sayAuto } from './audio.js';
import { registerServiceWorker, isUpdateReady, whenUpdateReady } from './offline.js';
import { countVisit } from './visits.js';
import { getAge, setAge, getStars, totalStars, isGameEnabled, isToyEnabled,
         getPlayers, currentPlayer, addPlayer, switchPlayer,
         lifetimeStars, stickerCount, STARS_PER_STICKER } from './state.js';
import { STICKERS } from './stickers.js';
import { breakDue, whenBreakDue, resetBreak } from './breaks.js';
import { startGame } from './engine.js';
import { startToy } from './toyShell.js';
import { GAMES } from './games/index.js';
import { TOYS } from './toys/index.js';

const app = document.getElementById('app');
let active = null;   // the running game, so navigating away can tear it down

/* Where the last game was opened from, so backing out of it shrinks the
   home screen back onto that same card (in and out along one path), and the
   home grid's scroll position so the child lands back where they were. */
let lastOrigin = null;
let homeScroll = 0;

/* iPadOS still fires pinch-zoom gestures even with user-scalable=no, and a
   two-finger stretch mid-drag would otherwise scale the whole app. */
['gesturestart', 'gesturechange', 'gestureend'].forEach((type) =>
  document.addEventListener(type, (e) => e.preventDefault()));

/* Audio contexts and speech both need a real gesture before they'll make a
   sound; the first touch anywhere unlocks them for the rest of the session. */
const firstTouch = () => {
  unlock();
  window.removeEventListener('pointerdown', firstTouch);
};
window.addEventListener('pointerdown', firstTouch);

/* iOS Safari only applies :active (every button's press-down feedback) when
   a touchstart listener exists somewhere on the page. Feedback has to land
   the instant a finger touches, not when it lifts. */
document.addEventListener('touchstart', () => {}, { passive: true });

let inGame = false;  // a quiz game is on screen: a break waits for its end

function leaveGame() {
  if (active) { active.destroy?.(); active = null; }
  inGame = false;
  onHome = false;
  stopSpeech();
}

/* ── break time (src/breaks.js) ────────────────────────────────────────────
   Never mid-round: when the limit is crossed during a quiz game, the break
   waits for that game's celebration; over home, a toy or the sticker book
   it shows straight away. */

/* ── updates (src/offline.js) ───────────────────────────────────────────────
   A new version that installs while the app is open is applied by a reload
   — but only at a safe moment: on the home screen, with nothing open on top
   of it, so a child is never yanked out of a game or a drawing. */

let onHome = false;
function applyUpdateIfSafe() {
  if (!isUpdateReady() || !onHome || document.querySelector('.overlay:not(.leaving)')) return;
  location.reload();
}
whenUpdateReady(applyUpdateIfSafe);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') applyUpdateIfSafe();
});

function showBreak() {
  if (document.querySelector('.break-screen')) return;
  breakScreen(() => resetBreak());
}
whenBreakDue(() => { if (!inGame) showBreak(); });

/* ── screen: pick an age ───────────────────────────────────────────────── */

const AGE_MASCOTS = { 2: 'bunny', 3: 'cat', 4: 'fox', 5: 'owl' };

const titleCase = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * @param {'first'|'new'|'edit'} mode  the very first player, another new
 *   player, or changing the current player's age
 */
function renderAgePicker(mode = getPlayers().length ? 'edit' : 'first') {
  leaveGame();
  const me = currentPlayer();

  const grid = el('div', { class: 'age-grid' });
  [2, 3, 4, 5].forEach((age, i) => {
    grid.append(el('button', {
      class: 'age-card',
      'aria-label': `Age ${age}`,
      onclick: (e) => {
        sfx('tap'); const from = centerOf(e.currentTarget);
        if (mode === 'new') addPlayer(age); else setAge(age);
        homeScroll = 0; renderHome();
        enterScreen(app, from, 'in');
      },
    },
    el('div', { html: renderSprite(mode === 'edit' ? me.mascot : AGE_MASCOTS[age],
                                   { color: mode === 'edit' ? me.color : PALETTE[i * 2] }) }).firstElementChild,
    el('div', { class: 'age-num', text: String(age) }),
    el('div', { class: 'age-label', text: 'years old' })));
  });

  const question = {
    first: 'How old is your little one?',
    new: 'How old is the new player?',
    edit: `How old is ${titleCase(me?.mascot || 'your little one')} now?`,
  }[mode];

  const back = mode === 'first' ? null : topbar({
    title: mode === 'new' ? 'New player' : 'Change age',
    onBack: () => { renderPlayers(); enterScreen(app, null, 'out'); },
  }).node;

  app.replaceChildren(...[back,
    el('div', { class: 'screen' },
      el('div', { class: 'hero' },
        mode === 'first' ? el('h1', { text: 'Tiny Explorers' }) : null,
        el('p', { text: question })),
      grid,
      el('div', { class: 'hint', text: 'A grown-up can change this any time.' }))].filter(Boolean));
}

/* ── screen: who's playing? ────────────────────────────────────────────────
   Each child is their animal. Tapping one switches to them; the plus adds
   another child (they get the next free animal). */

function renderPlayers() {
  leaveGame();
  const me = currentPlayer();
  const grid = el('div', { class: 'age-grid players-grid' });
  for (const p of getPlayers()) {
    grid.append(el('button', {
      class: `age-card player-card${p.id === me?.id ? ' current' : ''}`,
      'aria-label': `${titleCase(p.mascot)}, age ${p.age}${p.id === me?.id ? ', playing now' : ''}`,
      onclick: (e) => {
        sfx('tap'); const from = centerOf(e.currentTarget);
        switchPlayer(p.id); homeScroll = 0; renderHome();
        enterScreen(app, from, 'in');
      },
    },
    el('div', { html: renderSprite(p.mascot, { color: p.color }) }).firstElementChild,
    el('div', { class: 'age-num', text: String(p.age) }),
    el('div', { class: 'age-label', text: 'years old' })));
  }
  grid.append(el('button', {
    class: 'age-card player-card add',
    'aria-label': 'Add a new player',
    onclick: (e) => { sfx('tap'); const from = centerOf(e.currentTarget); renderAgePicker('new'); enterScreen(app, from, 'in'); },
  },
  el('div', { class: 'plus', html: glyph.plus() }).firstElementChild,
  el('div', { class: 'age-label', text: 'New player' })));

  const bar = topbar({ title: "Who's playing?", onBack: () => { renderHome(); enterScreen(app, null, 'out'); } });
  app.replaceChildren(bar.node,
    el('div', { class: 'screen' },
      grid,
      me ? el('button', {
        class: 'big-btn ghost change-age',
        text: `Change ${titleCase(me.mascot)}'s age`,
        onclick: (e) => { sfx('tap'); const from = centerOf(e.currentTarget); renderAgePicker('edit'); enterScreen(app, from, 'in'); },
      }) : null));
  sayAuto("Who's playing?");
  if (breakDue()) showBreak();
}

/* ── screen: sticker book ──────────────────────────────────────────────────
   One sticker for every STARS_PER_STICKER stars, earned in a fixed order
   (src/stickers.js). Locked ones show as silhouettes, so there's always a
   shape to look forward to; a row of stars shows how close the next is. */

function renderStickerBook(origin) {
  leaveGame();
  const have = Math.min(stickerCount(), STICKERS.length);
  const bar = topbar({
    title: 'Stickers',
    subtitle: `${have} of ${STICKERS.length}`,
    onBack: () => { renderHome(); enterScreen(app, origin, 'out'); },
  });

  const toward = lifetimeStars() % STARS_PER_STICKER;
  const next = STICKERS[have];
  const meter = next ? el('div', { class: 'sticker-meter', 'aria-label': `${toward} of ${STARS_PER_STICKER} stars to the next sticker` },
    el('div', { class: 'meter-stars' }, ...Array.from({ length: STARS_PER_STICKER }, (_, i) =>
      el('span', { html: i < toward ? glyph.star() : glyph.starEmpty() }))),
    el('div', { class: 'meter-next', html: `<svg viewBox="0 0 100 100" aria-hidden="true">${toSilhouette(spriteBody(next.sprite, next.color), '#d9d3e6')}</svg>` })) : null;

  const grid = el('div', { class: 'sticker-grid' });
  STICKERS.forEach((s, i) => {
    const got = i < have;
    grid.append(el('div', {
      class: `sticker${got ? ' got' : ''}`,
      role: 'img',
      'aria-label': got ? (s.sprite === 'shinyStar' ? 'star' : s.sprite) : 'locked sticker',
      html: got ? renderSprite(s.sprite, { color: s.color })
                : `<svg viewBox="0 0 100 100" aria-hidden="true">${toSilhouette(spriteBody(s.sprite, s.color), '#e4dfee')}</svg>`,
    }));
  });

  app.replaceChildren(bar.node, el('div', { class: 'screen sticker-screen' }, meter, grid));
  if (breakDue()) showBreak();
}

/* ── screen: home ──────────────────────────────────────────────────────── */

function renderHome() {
  leaveGame();
  const age = getAge();
  if (age == null) return renderAgePicker();

  // The current player's animal, with their age on a badge. Tapping it
  // opens "Who's playing?", where a child can switch or a grown-up can add
  // a player or change the age.
  const me = currentPlayer();
  const agePill = el('button', {
    class: 'icon-btn age-pill player-pill',
    'aria-label': `${titleCase(me.mascot)}, age ${age}. Tap to change who's playing`,
    onclick: (e) => {
      sfx('tap'); const from = centerOf(e.currentTarget); renderPlayers();
      enterScreen(app, from, 'in');
    },
  },
  el('div', { class: 'pill-face', html: renderSprite(me.mascot, { color: me.color }) }),
  el('span', { class: 'pill-age', text: String(age) }));

  const bookBtn = iconButton(glyph.book(), (e) => {
    const from = centerOf(e.currentTarget);
    renderStickerBook(from);
    enterScreen(app, from, 'in');
  }, `Sticker book, ${Math.min(stickerCount(), STICKERS.length)} stickers`);
  bookBtn.classList.add('book-btn');

  const stars = totalStars(age);
  const header = el('div', { class: 'topbar' },
    agePill,
    el('div', { class: 'title-block' },
      el('h1', { text: 'Tiny Explorers' }),
      el('p', { text: stars ? `${stars} stars collected` : 'Pick a game to play' })),
    bookBtn,
    holdButton(glyph.gear(), () => settingsSheet(renderHome), 'Settings for grown-ups'));

  const activeGames = GAMES.filter((game) => isGameEnabled(game.id));
  const grid = el('div', { class: 'game-grid' });
  if (!activeGames.length) {
    // Every game turned off in the parent settings — rare, but a blank grid
    // with no explanation would look broken rather than deliberate.
    grid.append(el('p', {
      class: 'hint',
      style: { gridColumn: '1 / -1' },
      text: 'No games turned on — hold the gear above to enable some.',
    }));
  }
  activeGames.forEach((game) => {
    const earned = getStars(game.id, age);
    grid.append(el('button', {
      class: 'game-card',
      'aria-label': earned ? `${game.title}, ${earned} stars` : game.title,
      onclick: (e) => { sfx('tap'); play(game, e.currentTarget); },
    },
    el('div', { class: 'thumb', style: { background: `${game.color}2e` }, html: game.icon() }),
    el('h3', { text: game.title }),
    el('div', { class: 'earned', html: earned ? `${glyph.star()}<span>${earned}</span>` : '&nbsp;' })));
  });

  // Same .game-grid / .game-card styling as the quiz games above — a toy card
  // differs only in having no star count, so it needs no modifier class.
  const activeToys = TOYS.filter((toy) => isToyEnabled(toy.id));
  const toyGrid = el('div', { class: 'game-grid' });
  if (!activeToys.length) {
    // Same rationale as the games empty-state above.
    toyGrid.append(el('p', {
      class: 'hint',
      style: { gridColumn: '1 / -1' },
      text: 'No free play toys turned on — hold the gear above to enable some.',
    }));
  }
  activeToys.forEach((toy) => {
    toyGrid.append(el('button', {
      class: 'game-card',
      'aria-label': toy.title,
      onclick: (e) => { sfx('tap'); playToy(toy, e.currentTarget); },
    },
    el('div', { class: 'thumb', style: { background: `${toy.color}2e` }, html: toy.icon() }),
    el('h3', { text: toy.title })));
  });

  const screen = el('div', { class: 'screen' },
    el('div', { class: 'section-heading', text: 'Games' }),
    grid,
    el('div', { class: 'section-heading', text: 'Free Play' }),
    toyGrid);
  app.replaceChildren(header, screen);
  screen.scrollTop = homeScroll;
  screen.addEventListener('scroll', () => { homeScroll = screen.scrollTop; }, { passive: true });
  onHome = true;
  if (breakDue()) showBreak();
  else applyUpdateIfSafe();
}

/** Back out of a game or toy to the home screen it was opened from. */
function backHome() {
  renderHome();
  enterScreen(app, lastOrigin, 'out');
}

/* ── screen: a game ────────────────────────────────────────────────────── */

function play(game, card) {
  leaveGame();
  lastOrigin = centerOf(card);
  active = startGame({
    game,
    age: getAge(),
    mount: app,
    onExit: backHome,
    // A break that came due mid-game shows over the celebration.
    onFinish: () => { if (breakDue()) showBreak(); },
  });
  inGame = true;
  enterScreen(app, lastOrigin, 'in');
}

function playToy(toy, card) {
  leaveGame();
  lastOrigin = centerOf(card);
  active = startToy({
    toy,
    age: getAge(),
    mount: app,
    onExit: backHome,
  });
  enterScreen(app, lastOrigin, 'in');
}

/* ── boot ──────────────────────────────────────────────────────────────── */

if (getAge() == null) renderAgePicker('first');
else renderHome();

/* Offline support — see src/offline.js for what this actually checks (a
   secure context is required; plain http:// on a LAN IP can never register). */
registerServiceWorker();
countVisit();
