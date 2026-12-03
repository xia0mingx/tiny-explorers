/* The pure logic inside the games: maze generation, pattern building and
   the tracing waypoint advance (the three the README named as most worth
   testing). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/games/maze.js';
import { makeSequence } from '../src/games/patterns.js';
import { advance } from '../src/games/tracing.js';

test('every maze is a perfect maze: all cells reachable, exactly one path', () => {
  for (const size of [3, 4, 5, 6]) {
    for (let run = 0; run < 50; run += 1) {
      const { cells, at, cols, rows } = generate(size, size);
      // Each opening is recorded on both sides; a spanning tree has n-1 edges.
      let openings = 0;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const cell = cells[at(c, r)];
          if (!cell.e) { openings += 1; assert.equal(cells[at(c + 1, r)].w, false); }
          if (!cell.s) { openings += 1; assert.equal(cells[at(c, r + 1)].n, false); }
          if (c === cols - 1) assert.equal(cell.e, true, 'no hole in the east wall');
          if (r === rows - 1) assert.equal(cell.s, true, 'no hole in the south wall');
        }
      }
      assert.equal(openings, cols * rows - 1);
      // Flood fill from the start reaches everything.
      const seen = new Set([0]);
      const queue = [[0, 0]];
      while (queue.length) {
        const [c, r] = queue.pop();
        const cell = cells[at(c, r)];
        for (const [open, dc, dr] of [[!cell.n, 0, -1], [!cell.s, 0, 1], [!cell.e, 1, 0], [!cell.w, -1, 0]]) {
          const k = at(c + dc, r + dr);
          if (open && !seen.has(k)) { seen.add(k); queue.push([c + dc, r + dr]); }
        }
      }
      assert.equal(seen.size, cols * rows);
    }
  }
});

test('a pattern repeats its unit, and the gap leaves one whole unit before it', () => {
  for (const unit of [['A', 'B'], ['A', 'A', 'B'], ['A', 'B', 'C'], ['A', 'A', 'B', 'B']]) {
    for (const middle of [false, true]) {
      for (let run = 0; run < 100; run += 1) {
        const len = middle ? 8 : 6;
        const { seq, blankAt } = makeSequence(unit, len, middle);
        assert.equal(seq.length, len);
        seq.forEach((L, i) => assert.equal(L, unit[i % unit.length]));
        if (middle) {
          assert.ok(blankAt >= unit.length, 'a full unit shows before the gap');
          assert.ok(blankAt <= len - 2, 'the gap is not the last tile');
        } else {
          assert.equal(blankAt, len - 1);
        }
      }
    }
  }
});

// A straight 300-unit line sampled into 81 waypoints, like the game does.
const pts = Array.from({ length: 81 }, (_, i) => ({ x: 20 + (260 * i) / 80, y: 100 }));

test('tracing follows a finger that stays on the path', () => {
  let reached = 0;
  for (let x = 20; x <= 280; x += 4) reached = advance(reached, { x, y: 104 }, pts);
  assert.equal(reached, 80);
});

test('scribbling far from the path never advances', () => {
  let reached = 0;
  for (let i = 0; i < 500; i += 1) {
    reached = advance(reached, { x: Math.random() * 300, y: 160 + Math.random() * 40 }, pts);
  }
  assert.equal(reached, 0);
});

test('a drag from the wrong end, or a jump ahead, does not complete it', () => {
  let reached = 0;
  for (let x = 280; x >= 20; x -= 4) reached = advance(reached, { x, y: 100 }, pts);
  // (In the game a drag can't even start away from the current waypoint;
  // this checks the advance rule alone still keeps it far from a win.)
  assert.ok(reached / 80 < 0.5, `back to front stays far from the 92% win line (got ${reached} of 80)`);
  assert.equal(advance(0, { x: 280, y: 100 }, pts), 0, 'touching the finish does nothing');
});
