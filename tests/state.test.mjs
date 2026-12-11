import { test } from 'node:test';
import assert from 'node:assert/strict';

// A stand-in for the browser's localStorage, installed before state.js loads.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
store.set('tiny-explorers/v1', JSON.stringify({
  age: 3, stars: { 'shapes:3': 18, 'counting:3': 6 },
  levels: { 'shapes:3': { offset: 1, streak: 0 } }, settings: { sound: false },
}));

const state = await import('../src/state.js');

test('an old save becomes one player with its stars, levels and settings', () => {
  const players = state.getPlayers();
  assert.equal(players.length, 1);
  assert.equal(state.getAge(), 3);
  assert.equal(state.getStars('shapes', 3), 18);
  assert.equal(state.totalStars(3), 24);
  assert.deepEqual(state.getLevelState('shapes', 3), { offset: 1, streak: 0 });
  assert.equal(state.getSettings().sound, false);
  assert.equal(state.getSettings().cheers, true, 'new settings get their defaults');
});

test('stickers come from lifetime stars, across ages', () => {
  assert.equal(state.lifetimeStars(), 24);
  assert.equal(state.stickerCount(), 2);
  state.addStars('colors', 4, 6);
  assert.equal(state.stickerCount(), 3);
});

test('players keep separate progress', () => {
  const first = state.currentPlayer();
  const second = state.addPlayer(5);
  assert.notEqual(second.mascot, first.mascot, 'each player gets their own animal');
  assert.equal(state.getAge(), 5);
  assert.equal(state.lifetimeStars(), 0);
  state.addStars('memory', 5, 3);
  state.switchPlayer(first.id);
  assert.equal(state.getAge(), 3);
  assert.equal(state.getStars('memory', 5), 0);
  state.removePlayer(second.id);
  assert.equal(state.getPlayers().length, 1);
});

test('reset clears only the current player', () => {
  const other = state.addPlayer(2);
  state.addStars('shapes', 2, 6);
  state.switchPlayer(state.getPlayers()[0].id);
  state.resetProgress();
  assert.equal(state.lifetimeStars(), 0);
  assert.equal(state.lifetimeStars(other), 6);
});

test('the session log is capped', () => {
  for (let i = 0; i < state.LOG_LIMIT + 25; i += 1) state.logSession({ kind: 'toy', id: 'bubblePop', ms: 6000 });
  assert.equal(state.getLog().length, state.LOG_LIMIT);
});

test('migrate survives garbage', () => {
  assert.deepEqual(state.migrate({}).players, []);
  assert.deepEqual(state.migrate(null).players, []);
  assert.equal(state.migrate({ players: 'nope' }).players.length, 0);
});

test('a tampered save cannot inject markup through a player', () => {
  const out = state.migrate({
    players: [
      { id: 'a', mascot: '"><img src=x onerror=alert(1)>', color: 'red"/><script>', stars: 5, log: 'x' },
      { id: 'b', mascot: 'fox', color: '#ff9770' },
      null, { mascot: 'cat' },
    ],
    current: 'b',
  });
  assert.equal(out.players.length, 2, 'entries without an id are dropped');
  assert.equal(out.players[0].mascot, state.MASCOTS[0]);
  assert.match(out.players[0].color, /^#[0-9a-f]{6}$/i);
  assert.deepEqual(out.players[0].stars, {});
  assert.deepEqual(out.players[0].log, []);
  assert.equal(out.players[1].mascot, 'fox');
  assert.equal(out.players[1].color, '#ff9770');
  assert.equal(out.current, 'b');
});
