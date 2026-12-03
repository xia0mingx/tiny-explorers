/* Gear Machine geometry: which gears mesh, how a turn spreads through a
   chain, and where a dropped gear comes to rest. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meshGraph, driveRatios, restingPlace, meshes, MESH_TOL } from '../src/toys/gearMath.js';

const BOARD = { x: 0, y: 0, w: 360, h: 270 };
const chain = () => [
  { r: 52, cx: 70, cy: 100 },
  { r: 36, cx: 158, cy: 100 },
  { r: 22, cx: 216, cy: 100 },
  { r: 30, cx: 280, cy: 236 }, // loose, in the tray
];

test('touching gears mesh, loose ones do not', () => {
  const g = meshGraph(chain());
  assert.deepEqual(g, [[1], [0, 2], [1], []]);
});

test('a held gear meshes with nothing, so the chain breaks there', () => {
  const g = meshGraph(chain(), new Set([1]));
  assert.deepEqual(g, [[], [], [], []]);
});

test('meshed gears turn opposite ways, scaled by radius; loose gears stay still', () => {
  const gears = chain();
  const ratios = driveRatios(gears, meshGraph(gears), 0);
  assert.equal(ratios[0], 1);
  assert.ok(Math.abs(ratios[1] - -52 / 36) < 1e-9);
  assert.ok(Math.abs(ratios[2] - 52 / 22) < 1e-9, 'two steps away turns the same way');
  assert.equal(ratios[3], 0);
});

test('a ring that would jam still gives every gear one ratio (no fail state)', () => {
  const r = 20;
  const h = 2 * r * Math.sin(Math.PI / 3);
  const tri = [{ r, cx: 100, cy: 100 }, { r, cx: 140, cy: 100 }, { r, cx: 120, cy: 100 - h }];
  const ratios = driveRatios(tri, meshGraph(tri), 0);
  ratios.forEach((x) => assert.ok(Number.isFinite(x) && x !== 0));
});

test('a gear dropped nearly touching another clicks in and meshes', () => {
  const others = chain().slice(0, 3);
  const p = restingPlace({ x: 216, y: 100 + 22 + 25 + 12 }, 25, others, BOARD);
  assert.ok(meshes({ cx: p.x, cy: p.y, r: 25 }, others[2]));
});

test('a gear dropped on top of another shuffles over until it touches', () => {
  const others = chain();
  const p = restingPlace({ x: 160, y: 104 }, 28, others, BOARD);
  const g = { cx: p.x, cy: p.y, r: 28 };
  for (const o of others) {
    assert.ok(Math.hypot(g.cx - o.cx, g.cy - o.cy) >= o.r + 28 - MESH_TOL, 'no overlap');
  }
  assert.ok(others.some((o) => meshes(g, o)), 'it ends up meshed');
});

test('wherever a gear is dropped it lands on the board, clear of the others', () => {
  const others = chain();
  for (let run = 0; run < 2000; run += 1) {
    const r = [22, 28, 30, 36][run % 4];
    const p = restingPlace({ x: Math.random() * 420 - 30, y: Math.random() * 330 - 30 }, r, others, BOARD);
    assert.ok(p.x >= r - 1e-9 && p.x <= 360 - r + 1e-9 && p.y >= r - 1e-9 && p.y <= 270 - r + 1e-9, 'on the board');
    for (const o of others) {
      assert.ok(Math.hypot(p.x - o.cx, p.y - o.cy) >= o.r + r - MESH_TOL - 1e-6, `clear of gear at ${o.cx},${o.cy}`);
    }
  }
});
