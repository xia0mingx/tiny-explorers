/* gearMath.js — the pure geometry behind the Gear Machine, kept apart from
   the DOM so it can be tested.

   Gears are plain objects { cx, cy, r }. Two gears mesh when their centres
   sit (r1 + r2) apart, give or take MESH_TOL. Which gears turn together is
   worked out from where they are right now, so pulling a gear off the
   machine stops it and dropping it against another starts it turning. */

export const MESH_TOL = 2.5; // svg units of slack still counted as touching
export const SNAP = 22;      // a drop this close to touching clicks into place

const dist = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy);

/** Do gears a and b mesh? */
export const meshes = (a, b) => Math.abs(dist(a, b) - (a.r + b.r)) <= MESH_TOL;

/** Adjacency lists: for each gear, the indexes of the gears it meshes with.
 *  Gears in `skip` (held by a finger, or still flying) mesh with nothing. */
export function meshGraph(gears, skip = new Set()) {
  return gears.map((g, i) => (skip.has(i) ? [] : gears.reduce((acc, h, j) => {
    if (j !== i && !skip.has(j) && meshes(g, h)) acc.push(j);
    return acc;
  }, [])));
}

/**
 * How far each gear turns when gear `src` turns by 1 degree: a breadth-first
 * walk out through the meshed chain, flipping direction at every step and
 * scaling by radius (a smaller gear driven by a bigger one turns faster).
 * Gears not connected to `src` get 0. A ring of gears that would really jam
 * just takes whichever ratio reaches it first: no fail state.
 */
export function driveRatios(gears, graph, src) {
  const out = gears.map(() => 0);
  out[src] = 1;
  const seen = new Set([src]);
  const queue = [src];
  while (queue.length) {
    const i = queue.shift();
    for (const j of graph[i]) {
      if (seen.has(j)) continue;
      seen.add(j);
      out[j] = -out[i] * (gears[i].r / gears[j].r);
      queue.push(j);
    }
  }
  return out;
}

const clampTo = (p, r, b) => ({
  x: Math.min(Math.max(p.x, b.x + r), b.x + b.w - r),
  y: Math.min(Math.max(p.y, b.y + r), b.y + b.h - r),
});

/**
 * Where a gear of radius `r` dropped at `p` should come to rest, among
 * `others` (the gears already sitting on the board).
 *
 * 1. If it landed nearly touching a gear, it clicks in so it meshes exactly,
 *    as long as that spot is on the board and clear of everything else.
 * 2. Otherwise it stays where it was dropped, nudged out of any gear it
 *    landed on top of. A nudge leaves it touching that gear, so it meshes.
 * 3. If nudging can't free it, it moves to the nearest clear spot.
 * Always inside `bounds` ({ x, y, w, h }). Returns { x, y }.
 */
export function restingPlace(p, r, others, bounds) {
  const free = (q) => others.every((o) => Math.hypot(q.x - o.cx, q.y - o.cy) >= o.r + r - MESH_TOL);

  const snaps = others
    .map((o) => {
      const d = Math.hypot(p.x - o.cx, p.y - o.cy);
      const ux = d > 0.001 ? (p.x - o.cx) / d : 1;
      const uy = d > 0.001 ? (p.y - o.cy) / d : 0;
      return { err: Math.abs(d - (o.r + r)), q: { x: o.cx + ux * (o.r + r), y: o.cy + uy * (o.r + r) } };
    })
    .filter((s) => s.err < SNAP)
    .sort((a, b) => a.err - b.err);
  for (const { q } of snaps) {
    const c = clampTo(q, r, bounds);
    if (Math.hypot(c.x - q.x, c.y - q.y) < 0.5 && free(c)) return c;
  }

  let q = clampTo(p, r, bounds);
  for (let pass = 0; pass < 12 && !free(q); pass += 1) {
    for (const o of others) {
      const d = Math.hypot(q.x - o.cx, q.y - o.cy);
      if (d >= o.r + r - 0.5) continue;
      const ux = d > 0.001 ? (q.x - o.cx) / d : 1;
      const uy = d > 0.001 ? (q.y - o.cy) / d : 0;
      q = clampTo({ x: o.cx + ux * (o.r + r), y: o.cy + uy * (o.r + r) }, r, bounds);
    }
  }
  if (free(q)) return q;

  // Squeezed into a pocket the nudges can't get out of (between two gears
  // and an edge): take the nearest clear spot, searching outward.
  for (let ring = 4; ring < Math.max(bounds.w, bounds.h); ring += 4) {
    const steps = Math.max(12, Math.round(ring / 2));
    for (let k = 0; k < steps; k += 1) {
      const a = (k / steps) * 2 * Math.PI;
      const c = clampTo({ x: q.x + Math.cos(a) * ring, y: q.y + Math.sin(a) * ring }, r, bounds);
      if (free(c)) return c;
    }
  }
  return q; // the board is full: it just sits where it was dropped
}
