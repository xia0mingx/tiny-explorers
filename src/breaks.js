/* breaks.js — the optional "time for a break" timer.

   A grown-up picks a limit in settings (off by default). Only time the app
   is actually on screen counts, and a gap of SITTING_GAP or more with the
   app hidden starts a fresh sitting, so a morning's play doesn't carry
   into the afternoon. main.js decides WHEN to show the break: never in the
   middle of a quiz round, only between screens or over a free-play toy.

   Lives in memory only: if iPadOS has thrown the app away, the child has
   been away long enough that a fresh sitting is right anyway. */

import { getSettings } from './state.js';

const TICK = 5000;
export const SITTING_GAP = 10 * 60 * 1000;

let playedMs = 0;
let last = performance.now();
let hiddenAt = null;
let onDue = null;
let fired = false;

const limitMs = () => (getSettings().breakAfter || 0) * 60 * 1000;

export const breakDue = () => limitMs() > 0 && playedMs >= limitMs();

/** Called once each time the limit is crossed. */
export function whenBreakDue(fn) { onDue = fn; }

/** A grown-up said "keep playing": start counting again from zero. */
export function resetBreak() { playedMs = 0; fired = false; }

function tick() {
  const now = performance.now();
  if (document.visibilityState === 'visible') playedMs += Math.min(now - last, TICK * 1.5);
  last = now;
  if (breakDue() && !fired) { fired = true; onDue?.(); }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
  } else {
    if (hiddenAt && Date.now() - hiddenAt >= SITTING_GAP) resetBreak();
    hiddenAt = null;
    last = performance.now();
  }
});
setInterval(tick, TICK);
