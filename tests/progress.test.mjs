import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLevel, effectiveLevel, hintAfter, trend, summarize, WEEK_MS } from '../src/progress.js';

test('steps up after two perfect sessions in a row', () => {
  let s = { offset: 0, streak: 0 };
  s = nextLevel(s, { misses: 0, rounds: 6 }, 3);
  assert.deepEqual(s, { offset: 0, streak: 1, change: 0 });
  s = nextLevel(s, { misses: 0, rounds: 6 }, 3);
  assert.deepEqual(s, { offset: 1, streak: 0, change: 1 });
  assert.equal(effectiveLevel(3, s.offset), 4);
});

test('a single miss breaks the perfect streak', () => {
  const s = nextLevel({ offset: 0, streak: 1 }, { misses: 1, rounds: 6 }, 3);
  assert.deepEqual(s, { offset: 0, streak: 0, change: 0 });
});

test('steps down after about a miss per round', () => {
  const s = nextLevel({ offset: 0, streak: 0 }, { misses: 6, rounds: 6 }, 3);
  assert.deepEqual(s, { offset: -1, streak: 0, change: -1 });
});

test('never drifts more than one level from the chosen age', () => {
  const up = nextLevel({ offset: 1, streak: 5 }, { misses: 0, rounds: 6 }, 3);
  assert.equal(up.offset, 1);
  const down = nextLevel({ offset: -1, streak: 0 }, { misses: 20, rounds: 6 }, 4);
  assert.equal(down.offset, -1);
});

test('never leaves ages 2-5', () => {
  assert.equal(nextLevel({ offset: 0, streak: 1 }, { misses: 0, rounds: 6 }, 5).offset, 0);
  assert.equal(nextLevel({ offset: 0, streak: 0 }, { misses: 9, rounds: 6 }, 2).offset, 0);
  assert.equal(effectiveLevel(5, 1), 5);
  assert.equal(effectiveLevel(2, -1), 2);
});

test('younger children get a hint sooner', () => {
  assert.equal(hintAfter(2), 2);
  assert.equal(hintAfter(3), 2);
  assert.equal(hintAfter(4), 3);
  assert.equal(hintAfter(5), 3);
});

test('trend: breezing, tricky, or nothing to say', () => {
  const s = (misses, hints = 0, done = true) => ({ misses, hints, rounds: 6, done });
  assert.equal(trend([s(0), s(0), s(0)]), 'breezing');
  assert.equal(trend([s(2, 1), s(7), s(0)]), 'tricky');
  assert.equal(trend([s(1), s(0), s(2)]), null);
  assert.equal(trend([s(0)]), null, 'one session is not a trend');
  assert.equal(trend([s(0), s(9, 3, false)]), null, 'unfinished sessions are ignored');
});

test('summarize counts only the last week', () => {
  const now = 1_000_000_000_000;
  const log = [
    { kind: 'game', id: 'shapes', t: now - WEEK_MS - 1, ms: 120000, misses: 0, hints: 0, rounds: 6, done: true },
    { kind: 'game', id: 'shapes', t: now - 1000, ms: 180000, misses: 0, hints: 0, rounds: 6, done: true },
    { kind: 'toy', id: 'drawing', t: now - 2000, ms: 60000 },
  ];
  const { week, byId } = summarize(log, now);
  assert.deepEqual(week, { sessions: 2, minutes: 4 });
  assert.equal(byId['game:shapes'].sessions, 1);
  assert.equal(byId['game:shapes'].minutes, 3);
  assert.equal(byId['game:shapes'].trend, 'breezing');
  assert.equal(byId['toy:drawing'].minutes, 1);
});
