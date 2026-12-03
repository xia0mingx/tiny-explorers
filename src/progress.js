/* progress.js — the pure rules behind adaptive difficulty and hints.

   No DOM and no storage in here on purpose: these are the decisions worth
   unit-testing (tests/progress.test.mjs), and keeping them side-effect free
   means the tests can run under plain `node --test`.

   Difficulty: each game is tuned by age (2-5). Children within one age vary
   a lot, so a game quietly steps its level up after two sessions in a row
   with no wrong taps, and back down after a session where the child missed
   about once a round or more. It moves at most one level either side of the
   age a grown-up picked, and never outside 2-5. A step never happens mid-
   session, so a round never gets harder while a child is in it.
*/

export const MIN_LEVEL = 2;
export const MAX_LEVEL = 5;

/** How far from the chosen age a game may drift, in levels. */
export const MAX_DRIFT = 1;

/** Perfect sessions in a row before stepping up. */
export const UP_AFTER = 2;

export const clampLevel = (n) => Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, n));

/** The level a game should actually play at. */
export const effectiveLevel = (age, offset = 0) => clampLevel(age + offset);

/**
 * Decide the next adaptive state after one finished session.
 * @param {{offset:number, streak:number}} prev
 * @param {{misses:number, rounds:number}} result
 * @param {number} age  the age a grown-up picked
 * @returns {{offset:number, streak:number, change:-1|0|1}}
 */
export function nextLevel(prev, { misses, rounds }, age) {
  const offset = prev?.offset ?? 0;
  const streak = prev?.streak ?? 0;

  if (misses === 0) {
    const s = streak + 1;
    const canRise = offset < MAX_DRIFT && effectiveLevel(age, offset) < MAX_LEVEL;
    if (s >= UP_AFTER && canRise) return { offset: offset + 1, streak: 0, change: 1 };
    return { offset, streak: s, change: 0 };
  }

  if (misses >= rounds) {
    const canFall = offset > -MAX_DRIFT && effectiveLevel(age, offset) > MIN_LEVEL;
    if (canFall) return { offset: offset - 1, streak: 0, change: -1 };
  }
  return { offset, streak: 0, change: 0 };
}

/** Wrong taps in one round before the answer starts to glow. Younger
 *  children get help sooner. */
export const hintAfter = (level) => (level <= 3 ? 2 : 3);

/* ── the grown-ups' progress page ─────────────────────────────────────────
   Turns a player's session log (state.js logSession) into the few facts a
   grown-up actually wants: what got played this week, for how long, and
   where the child is breezing through or finding it tricky. */

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** How the last few finished sessions of one game went. */
export function trend(sessions) {
  const done = sessions.filter((s) => s.done).slice(-3);
  if (done.length < 2) return null;
  if (done.every((s) => s.misses === 0)) return 'breezing';
  const hard = done.filter((s) => s.hints > 0 || s.misses >= (s.rounds || 1));
  if (hard.length >= 2) return 'tricky';
  return null;
}

/**
 * @param {Array} log   a player's session log, oldest first
 * @param {number} now  ms timestamp
 * @returns {{week:{sessions:number, minutes:number}, byId:Object<string,
 *           {sessions:number, minutes:number, last:number|null, trend:string|null}>}}
 */
export function summarize(log, now = Date.now()) {
  const recent = log.filter((s) => now - s.t < WEEK_MS);
  const minutes = (list) => Math.round(list.reduce((m, s) => m + (s.ms || 0), 0) / 60000);
  const byId = {};
  for (const s of log) {
    const k = `${s.kind}:${s.id}`;
    byId[k] ||= { all: [], week: [] };
    byId[k].all.push(s);
    if (now - s.t < WEEK_MS) byId[k].week.push(s);
  }
  const out = {};
  for (const [k, v] of Object.entries(byId)) {
    out[k] = {
      sessions: v.week.length,
      minutes: minutes(v.week),
      last: v.all.length ? v.all[v.all.length - 1].t : null,
      trend: trend(v.all.filter((s) => s.kind === 'game')),
    };
  }
  return { week: { sessions: recent.length, minutes: minutes(recent) }, byId: out };
}
