/* Busy Bee: every board is solvable within its age's range, the simulator
   agrees with the solver, and bumps stop the run without moving the bee. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, makeBoard, solve, simulate, step, commandsFor, isOpen } from '../src/games/bee.js';

test('every random board is solvable, in range, with rocks off start and goal', () => {
  for (const [age, cfg] of Object.entries(CONFIG)) {
    for (let run = 0; run < 300; run += 1) {
      const b = makeBoard(cfg);
      assert.equal(b.rocks.length, cfg.rocks, `age ${age}`);
      for (const r of b.rocks) {
        assert.ok(!(r.x === b.start.x && r.y === b.start.y), 'rock on start');
        assert.ok(!(r.x === b.goal.x && r.y === b.goal.y), 'rock on goal');
      }
      assert.equal(new Set(b.rocks.map((r) => `${r.x},${r.y}`)).size, cfg.rocks, 'rocks are distinct');
      const sol = solve(b, commandsFor(cfg));
      assert.ok(sol, 'solvable');
      assert.ok(sol.length >= cfg.min && sol.length <= cfg.max, `age ${age}: ${sol.length} moves`);
      assert.ok(sol.length <= cfg.slots, 'fits in the chain');
      assert.equal(simulate(b, b.solution).result, 'win', 'the stored solution wins');
      if (!cfg.turns) assert.ok(b.solution.every((c) => c === 'F'), 'age 2 only flies straight ahead');
    }
  }
});

const board = { size: 3, start: { x: 0, y: 2, h: 0 }, goal: { x: 2, y: 0 }, rocks: [{ x: 1, y: 1 }] };

test('turns stay in place, forward and back follow the heading', () => {
  assert.deepEqual(step(board, board.start, 'R'), { x: 0, y: 2, h: 1 });
  assert.deepEqual(step(board, board.start, 'L'), { x: 0, y: 2, h: 3 });
  assert.deepEqual(step(board, board.start, 'F'), { x: 0, y: 1, h: 0 });
  assert.deepEqual(step(board, { x: 0, y: 1, h: 0 }, 'B'), { x: 0, y: 2, h: 0 });
});

test('the edge and rocks bump without moving the bee', () => {
  const back = step(board, board.start, 'B');            // off the bottom edge
  assert.equal(back.bump, true);
  assert.deepEqual([back.x, back.y], [0, 2]);
  const r = simulate(board, ['F', 'R', 'F', 'F']);        // (0,1) east into the rock
  assert.equal(r.result, 'bump');
  assert.equal(r.frames.length, 3, 'stops at the bump');
  assert.equal(isOpen(board, 1, 1), false);
});

test('a win ends the run at the flower, a short chain is just short', () => {
  const win = simulate(board, ['F', 'F', 'R', 'F', 'F', 'L', 'L']);
  assert.equal(win.result, 'win');
  assert.equal(win.frames.length, 5, 'leftover arrows are ignored');
  assert.equal(simulate(board, ['F']).result, 'short');
  assert.deepEqual(solve(board, ['F', 'B', 'L', 'R']).length, 5);
});
