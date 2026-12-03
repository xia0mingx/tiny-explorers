/* Gear Machine — a little workbench of gears. The big gear with the
   handle is bolted down: drag round it to turn the machine, or tap any
   gear to give its chain a spin. Every other gear can be picked up, pulled
   off the machine and put down anywhere, including in the parts tray.

   Drop a gear so it nearly touches another and it clicks in and meshes
   (gearMath.restingPlace). Which gears turn together is worked out from
   where they sit right now (gearMath.meshGraph), so a gear pulled off the
   machine stops, and one pushed against a spinning chain joins in. Meshed
   gears turn opposite ways, and a smaller gear turns faster, in exact
   proportion to the radii (gearMath.driveRatios). No objective and no
   wrong placement: a gear dropped on top of another just shuffles over
   until it's touching, which also makes it mesh.

   Gestures: on the bolted gear, moving the finger turns it (the angle from
   its centre to the finger *is* its rotation, no easing). On a loose gear,
   moving the finger carries it; it lifts on pickup and springs into place
   on release, carrying the finger's velocity (motion.js spring2D). On any
   gear, a touch that barely moves is a tap: a spin that winds down.
   Reduce Motion: drops land at once, no lift; the spin stays, since the
   turning gears are the toy itself.
*/

import { el, pick } from '../util.js';
import { PALETTE, shade, glyph } from '../art.js';
import { sfx } from '../audio.js';
import { reducedMotion, spring2D, releaseVelocity } from '../motion.js';
import { meshGraph, driveRatios, restingPlace, meshes } from './gearMath.js';

const TOOTH_DEPTH = 8;
const TAP_BOOST = 0.09;
const MAX_VELOCITY = 0.22;
const FRICTION = 0.985;
const TURN_THRESHOLD = 6; // degrees turned before a touch on the crank is a drag, not a tap
const MOVE_THRESHOLD = 7; // svg units moved before a touch on a loose gear picks it up

const H = 270;
const MIN_W = 360;  // the board widens to fill a landscape screen, up to MAX_W
const MAX_W = 560;
const TRAY_Y = 200; // the parts tray: the band along the bottom

/** The starting machine: the bolted crank gear and two gears meshed with
 *  it (centres exactly r1 + r2 apart), plus three spares in the tray. */
const LAYOUT = [
  { r: 52, teeth: 12, cx: 70, cy: 100, fixed: true },
  { r: 36, teeth: 9, cx: 158, cy: 100 },
  { r: 22, teeth: 6, cx: 216, cy: 100 },
  { r: 22, teeth: 6, cx: 60, cy: 236 },
  { r: 28, teeth: 7, cx: 160, cy: 236 },
  { r: 30, teeth: 8, cx: 280, cy: 236 },
];

function buildGears(w) {
  const dx = (w - MIN_W) / 2; // centre the starting layout on a wider board
  return LAYOUT.map((spec) => ({ ...spec, cx: spec.cx + dx, color: pick(PALETTE), rotation: 0 }));
}

/** Alternating outer/inner radius points around the centre — not a
 *  mechanically precise involute gear profile, just enough of a zigzag
 *  silhouette to read unmistakably as a cog. */
function gearPath(r, teeth) {
  const inner = r - TOOTH_DEPTH;
  const step = Math.PI / teeth;
  const pts = [];
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = i * step;
    const rad = i % 2 === 0 ? r : inner;
    pts.push(`${(Math.cos(a) * rad).toFixed(2)},${(Math.sin(a) * rad).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

const angleTo = (cx, cy, p) => Math.atan2(p.y - cy, p.x - cx) * (180 / Math.PI);

/** Shortest signed difference between two angles in degrees, wrapped to
 *  (-180, 180] so a drag crossing the -180/180 seam doesn't jump. */
function angleDelta(from, to) {
  let d = to - from;
  while (d > 180) d -= 360;
  while (d <= -180) d += 360;
  return d;
}

export default {
  id: 'gears',
  title: 'Gear Machine',
  color: '#ffa9e7',

  icon: () => `<svg viewBox="0 0 100 100" aria-hidden="true">
      <polygon points="${[...Array(16)].map((_, i) => {
        const a = (i * Math.PI) / 8;
        const r = i % 2 === 0 ? 34 : 24;
        return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`;
      }).join(' ')}" fill="#ff9770"/>
      <circle cx="50" cy="50" r="12" fill="#e8734a"/>
      <polygon points="${[...Array(12)].map((_, i) => {
        const a = (i * Math.PI) / 6;
        const r = i % 2 === 0 ? 20 : 13;
        return `${(80 + Math.cos(a) * r).toFixed(1)},${(26 + Math.sin(a) * r).toFixed(1)}`;
      }).join(' ')}" fill="#6cc0ff"/>
    </svg>`,

  mount(ctx) {
    let W = MIN_W;
    let BOARD = { x: 0, y: 0, w: W, h: H };
    let gears = [];
    let svg;
    let nodes = [];          // idx -> { root, spin } svg elements
    let graph = null;        // meshGraph cache; null = needs rebuilding
    let rafId = 0;
    let lastT = 0;
    const drivers = new Map(); // idx -> spin velocity, for tapped gears winding down
    const springs = new Map(); // idx -> spring2D, for dropped gears settling
    // pointerId -> what that finger is doing. Each finger owns the gear it
    // grabbed, so a second touch can't make the first finger's gear jump.
    const held = new Map();

    const wrap = el('div', { class: 'gears-wrap' });
    const reset = el('button', {
      class: 'gears-shuffle', 'aria-label': 'New gear machine', html: glyph.dice(),
      onclick: () => {
        held.clear(); springs.clear(); drivers.clear();
        gears = buildGears(W);
        sfx('sparkle');
        render();
      },
    });
    ctx.stage.append(el('div', { class: 'gears-shell' },
      el('div', { class: 'gears-toolbar' }, reset), wrap));

    /* Gears held by a finger or still flying don't mesh with anything. */
    const offBoard = () => {
      const s = new Set(springs.keys());
      held.forEach((h) => { if (h.mode === 'move') s.add(h.idx); });
      return s;
    };
    const getGraph = () => (graph ??= meshGraph(gears, offBoard()));
    const isHeld = (idx) => [...held.values()].some((h) => h.idx === idx);

    function place(i) {
      const g = gears[i];
      nodes[i]?.root.setAttribute('transform', `translate(${g.cx.toFixed(2)},${g.cy.toFixed(2)})`);
    }
    function spinTo(i) {
      nodes[i]?.spin.setAttribute('transform', `rotate(${gears[i].rotation.toFixed(2)})`);
    }

    /** Turn gear `idx` by `deltaDeg` and everything meshed with it. */
    function turn(idx, deltaDeg) {
      const ratios = driveRatios(gears, getGraph(), idx);
      gears.forEach((g, j) => {
        if (!ratios[j]) return;
        g.rotation = (g.rotation + deltaDeg * ratios[j]) % 360;
        spinTo(j);
      });
    }

    const startLoop = () => {
      if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(tick); }
    };

    function tick(t) {
      const dt = Math.min(0.05, (t - lastT) / 1000 || 1 / 60);
      lastT = t;
      const frames = dt * 60;
      for (const [idx, sp] of springs) {
        const done = sp.step(dt);
        gears[idx].cx = sp.x;
        gears[idx].cy = sp.y;
        place(idx);
        if (done) { springs.delete(idx); landed(idx); }
      }
      for (const [idx, v] of drivers) {
        turn(idx, v * 60 * frames);
        const next = v * FRICTION ** frames;
        if (Math.abs(next) > 0.002) drivers.set(idx, next);
        else drivers.delete(idx);
      }
      rafId = springs.size || drivers.size ? requestAnimationFrame(tick) : 0;
    }

    /** A dropped gear has come to rest: it rejoins the machine. */
    function landed(idx) {
      graph = null;
      const g = gears[idx];
      const others = offBoard();
      const clicked = gears.some((h, j) => j !== idx && !others.has(j) && meshes(g, h));
      sfx(clicked ? 'sparkle' : 'tap');
    }

    function spin(idx) {
      const v = (drivers.get(idx) || 0) + TAP_BOOST;
      drivers.set(idx, Math.min(v, MAX_VELOCITY));
      sfx('tap');
      startLoop();
    }

    const toSvgPoint = (e) => {
      const m = svg.getScreenCTM();
      if (!m) return { x: 0, y: 0 };
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    };

    function pickUp(h) {
      h.mode = 'move';
      drivers.delete(h.idx);
      graph = null;
      const node = nodes[h.idx].root;
      node.parentNode.append(node); // carried gears ride above the rest
      node.classList.add('lifted');
    }

    function onDown(e) {
      const gearEl = e.target.closest('.gear');
      if (!gearEl) return;
      const idx = Number(gearEl.dataset.i);
      if (isHeld(idx)) return; // already in another finger
      const g = gears[idx];
      const p = toSvgPoint(e);
      drivers.delete(idx); // grabbing a gear stops its own coast at once
      const h = {
        idx, start: p, moved: 0,
        mode: g.fixed ? 'turn' : 'pending',
        lastAngle: angleTo(g.cx, g.cy, p),
        off: { x: g.cx - p.x, y: g.cy - p.y },
        samples: [{ ...p, t: e.timeStamp }],
      };
      held.set(e.pointerId, h);
      if (springs.has(idx)) { springs.delete(idx); pickUp(h); } // caught mid-flight
      try { svg.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
      e.preventDefault();
    }

    function onMove(e) {
      const h = held.get(e.pointerId);
      if (!h) return;
      const g = gears[h.idx];
      const p = toSvgPoint(e);
      if (h.mode === 'turn') {
        const angle = angleTo(g.cx, g.cy, p);
        const delta = angleDelta(h.lastAngle, angle);
        h.lastAngle = angle;
        h.moved += Math.abs(delta);
        turn(h.idx, delta);
      } else {
        h.samples.push({ ...p, t: e.timeStamp });
        if (h.samples.length > 8) h.samples.shift();
        if (h.mode === 'pending' && Math.hypot(p.x - h.start.x, p.y - h.start.y) >= MOVE_THRESHOLD) pickUp(h);
        if (h.mode === 'move') {
          g.cx = Math.min(Math.max(p.x + h.off.x, g.r), W - g.r);
          g.cy = Math.min(Math.max(p.y + h.off.y, g.r), H - g.r);
          place(h.idx);
        }
      }
      e.preventDefault();
    }

    function onUp(e) {
      const h = held.get(e.pointerId);
      if (!h) return;
      held.delete(e.pointerId);
      const { idx } = h;
      if (h.mode === 'pending' || (h.mode === 'turn' && h.moved < TURN_THRESHOLD)) {
        spin(idx);
        return;
      }
      if (h.mode !== 'move') return;

      const g = gears[idx];
      nodes[idx].root.classList.remove('lifted');
      // Where it should land, around everything that's on the board or
      // already heading somewhere (so two drops can't pick the same spot).
      const skip = offBoard();
      const others = gears
        .map((o, j) => (springs.has(j) ? { ...o, cx: springs.get(j).target.x, cy: springs.get(j).target.y } : o))
        .filter((o, j) => j !== idx && (springs.has(j) || !skip.has(j)));
      const target = restingPlace({ x: g.cx, y: g.cy }, g.r, others, BOARD);
      if (reducedMotion()) {
        g.cx = target.x; g.cy = target.y;
        place(idx);
        landed(idx);
        return;
      }
      const sp = spring2D({ x: g.cx, y: g.cy, ...releaseVelocity(h.samples) }, target,
        { damping: 0.85, response: 0.35 });
      sp.target = target;
      springs.set(idx, sp);
      startLoop();
    }

    function render() {
      wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="gears-svg" role="img"
          aria-label="Gear machine. Turn the big gear, tap a gear to spin it, or drag gears around.">
          <rect class="gears-tray" x="6" y="${TRAY_Y}" width="${W - 12}" height="${H - TRAY_Y - 6}" rx="18"/>
          ${gears.map((g, i) => `
            <g class="gear${g.fixed ? ' gear-fixed' : ''}" data-i="${i}" transform="translate(${g.cx},${g.cy})">
              <g class="gear-lift">
                <circle class="gear-shadow" cx="3" cy="7" r="${g.r - 2}"/>
                <g class="gear-spin" transform="rotate(${g.rotation})">
                  <path d="${gearPath(g.r, g.teeth)}" fill="${g.color}"/>
                  <circle r="${g.r * 0.32}" fill="${shade(g.color, -25)}"/>
                  ${g.fixed ? `<circle cx="${g.r * 0.62}" r="${g.r * 0.15}" fill="${shade(g.color, -45)}"/>
                    <circle cx="${g.r * 0.62}" r="${g.r * 0.07}" fill="#fff" opacity=".7"/>` : ''}
                  <circle r="${g.r * 0.1}" fill="${shade(g.color, -45)}"/>
                </g>
              </g>
            </g>`).join('')}
        </svg>`;
      svg = wrap.querySelector('.gears-svg');
      nodes = gears.map((_, i) => {
        const root = svg.querySelector(`.gear[data-i="${i}"]`);
        return { root, spin: root.querySelector('.gear-spin') };
      });
      graph = null;
      svg.addEventListener('pointerdown', onDown);
      svg.addEventListener('pointermove', onMove);
      svg.addEventListener('pointerup', onUp);
      svg.addEventListener('pointercancel', onUp);
    }

    ctx.onCleanup(() => {
      svg?.removeEventListener('pointerdown', onDown);
      svg?.removeEventListener('pointermove', onMove);
      svg?.removeEventListener('pointerup', onUp);
      svg?.removeEventListener('pointercancel', onUp);
      if (rafId) cancelAnimationFrame(rafId);
    });

    // Match the board's shape to the space it has, so there's no dead
    // letterboxed margin a gear can't be dragged into.
    const { clientWidth: cw, clientHeight: ch } = wrap;
    if (cw && ch) W = Math.round(Math.min(MAX_W, Math.max(MIN_W, (H * cw) / ch)));
    BOARD = { x: 0, y: 0, w: W, h: H };
    gears = buildGears(W);
    render();
  },
};
