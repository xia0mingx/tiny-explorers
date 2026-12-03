/* Tracing — drag a finger along the guide.

   Pre-writing practice, so the mechanic enforces the two things that actually
   transfer to handwriting: start at the start, and travel in one direction.

   How it works: the guide <path> is sampled into ~80 waypoints with
   getPointAtLength(). A drag advances through them in order, and the coloured
   ink path is revealed by animating stroke-dashoffset to match. Because progress
   is an index into an ordered list rather than "how much of the shape did you
   touch", scribbling over the whole shape does not complete it.

   Forgiveness built in on purpose, since a 2-year-old's drag is not smooth:
   - a generous hit radius (the guide is drawn as wide as the tolerance, so
     "keep your finger on the grey road" is literally the rule)
   - lookahead, so a fast swipe that skips waypoints still counts
   - lifting a finger never resets progress; the child resumes where they stopped
   - 92% completion wins, so the last few pixels are never the blocker

   Every glyph is ONE continuous stroke. Multi-stroke letters like "A" or "t"
   would need a pen-lift the drag model can't express.
*/

import { el, pick, range, noRepeatPicker } from '../util.js';
import { glyph, PALETTE } from '../art.js';

const SAMPLES = 80;
const TOL = 26;          // hit radius in viewBox units; matches the guide width
const LOOKAHEAD = 10;    // waypoints a single fast move may skip
const WIN_AT = 0.92;

/* viewBox is 0 0 300 200 for every path below. */
const PATHS = {
  2: [
    { label: 'line',   d: 'M40 100 H260' },
    { label: 'line',   d: 'M150 30 V170' },
    { label: 'hill',   d: 'M40 150 Q150 20 260 150' },
    { label: 'slide',  d: 'M40 50 L260 150' },
    { label: 'curve',  d: 'M40 150 Q150 180 260 50' },
  ],
  3: [
    { label: 'zigzag', d: 'M40 145 L95 60 L150 145 L205 60 L260 145' },
    { label: 'wave',   d: 'M30 100 Q67 30 105 100 T180 100 T255 100' },
    { label: 'circle', d: 'M80 100 A70 70 0 1 1 220 100 A70 70 0 1 1 80 100' },
    { label: 'ramp',   d: 'M40 160 Q150 160 150 40' },
    { label: 'arch',   d: 'M40 160 Q150 10 260 160' },
  ],
  4: [
    { label: 'circle',   d: 'M80 100 A70 70 0 1 1 220 100 A70 70 0 1 1 80 100' },
    { label: 'square',   d: 'M70 40 H230 V160 H70 Z' },
    { label: 'triangle', d: 'M150 32 L245 165 L55 165 Z' },
    { label: 'diamond',  d: 'M150 28 L245 100 L150 172 L55 100 Z' },
    { label: 'star',     d: 'M150 30 L172 85 L230 85 L184 118 L202 172 L150 138 L98 172 L116 118 L70 85 L128 85 Z' },
  ],
  5: [
    { label: 'number one',   d: 'M120 55 L150 30 V165' },
    { label: 'number two',   d: 'M100 70 Q100 35 140 35 Q182 35 182 72 Q182 100 100 165 H190' },
    { label: 'number three', d: 'M100 55 Q125 28 152 40 Q182 54 152 96 Q192 102 180 140 Q166 178 102 158' },
    { label: 'number four',  d: 'M175 165 V35 L95 130 H195' },
    { label: 'number five',  d: 'M195 40 H120 L112 95 Q170 85 185 120 Q195 145 160 160 Q130 172 105 155' },
    { label: 'letter C',     d: 'M212 60 Q150 14 106 60 Q68 100 106 144 Q150 190 212 144' },
    { label: 'letter I',     d: 'M150 35 V165' },
    { label: 'letter L',     d: 'M100 35 V165 H215' },
    { label: 'letter M',     d: 'M85 165 V35 L150 110 L215 35 V165' },
    { label: 'letter N',     d: 'M90 165 V35 L210 165 V35' },
    { label: 'letter O',     d: 'M85 100 A65 65 0 1 1 215 100 A65 65 0 1 1 85 100' },
    { label: 'letter S',     d: 'M200 58 Q150 24 116 54 Q86 84 140 104 Q198 124 174 156 Q144 188 100 156' },
    { label: 'letter U',     d: 'M90 40 V120 Q90 165 150 165 Q210 165 210 120 V40' },
    { label: 'letter V',     d: 'M85 35 L150 165 L215 35' },
    { label: 'letter W',     d: 'M75 35 L110 165 L150 80 L190 165 L225 35' },
    { label: 'letter Z',     d: 'M85 40 H215 L85 160 H215' },
  ],
};

// One no-repeat deck per age, built once and reused for the whole session, so
// a 4-5 round game never shows the same trace twice in a row and cycles
// through the full pool before anything repeats.
const pickers = Object.fromEntries(
  Object.entries(PATHS).map(([age, list]) => [age, noRepeatPicker(list)]),
);

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * How far along the path a finger at `p` has got, from `reached`. It can
 * only move forward, only by up to LOOKAHEAD waypoints at a time, and only
 * to a waypoint within TOL of the finger — which is why scribbling over the
 * whole shape, or dragging it back to front, never completes it. Exported
 * for tests/tracing.test.mjs.
 */
export function advance(reached, p, pts) {
  const limit = Math.min(reached + LOOKAHEAD, pts.length - 1);
  let next = reached;
  for (let i = reached + 1; i <= limit; i += 1) {
    if (dist(p, pts[i]) <= TOL) next = i;
  }
  return next;
}

export default {
  id: 'tracing',
  title: 'Tracing',
  subtitle: 'Follow the path',
  color: '#ff9770',
  rounds: () => 4,

  icon: () => `<svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M14 74 Q34 18 52 52 Q68 82 88 26" stroke="#e6e0f0" stroke-width="16"
            fill="none" stroke-linecap="round"/>
      <path d="M14 74 Q34 18 52 52" stroke="#ff9770" stroke-width="16"
            fill="none" stroke-linecap="round"/>
      <circle cx="52" cy="52" r="11" fill="#fff" stroke="#ff9770" stroke-width="6"/>
    </svg>`,

  round(ctx) {
    const spec = pickers[ctx.age]();
    const color = pick(PALETTE);
    ctx.prompt(`Trace the ${spec.label}`);

    const wrap = el('div', { class: 'trace-wrap' });
    wrap.innerHTML = `
      <svg viewBox="0 0 300 200" class="trace-svg" aria-hidden="true">
        <path class="guide" d="${spec.d}" fill="none" stroke="#e8e3f2"
              stroke-width="${TOL * 2}" stroke-linecap="round" stroke-linejoin="round"/>
        <path class="guide-dash" d="${spec.d}" fill="none" stroke="#d3cce4"
              stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/>
        <path class="ink" d="${spec.d}" fill="none" stroke="${color}"
              stroke-width="${TOL * 1.55}" stroke-linecap="round" stroke-linejoin="round"/>
        <g class="finish"></g>
        <g class="start"></g>
        <g class="rider"></g>
      </svg>`;

    ctx.stage.append(el('div', { class: 'stage-figure' }, wrap));

    // Sample only after the SVG is in the document — getPointAtLength needs a
    // rendered path in some engines.
    const svg = wrap.querySelector('svg');
    const guide = wrap.querySelector('.guide');
    const ink = wrap.querySelector('.ink');
    const total = guide.getTotalLength();
    const pts = range(SAMPLES + 1).map((i) => guide.getPointAtLength((total * i) / SAMPLES));

    ink.style.strokeDasharray = total;
    ink.style.strokeDashoffset = total;

    const start = pts[0];
    const end = pts[SAMPLES];
    wrap.querySelector('.finish').innerHTML =
      `<g transform="translate(${end.x - 20},${end.y - 20})">
         <svg width="40" height="40" viewBox="0 0 100 100">${glyph.star()}</svg></g>`;
    wrap.querySelector('.start').innerHTML =
      `<circle cx="${start.x}" cy="${start.y}" r="17" fill="${color}" class="pulse"/>
       <circle cx="${start.x}" cy="${start.y}" r="7" fill="#fff"/>`;

    const riderG = wrap.querySelector('.rider');
    const drawRider = (p) => {
      riderG.innerHTML =
        `<circle cx="${p.x}" cy="${p.y}" r="15" fill="#fff" stroke="${color}" stroke-width="6"/>`;
    };

    let reached = 0;
    // The finger doing the drag. Only its moves count and only its lift ends
    // the drag, so a palm or second finger elsewhere on the glass can't
    // steal or cancel it; a new touch that qualifies (on the hero) takes over.
    let owner = null;
    let done = false;

    const toSvg = (e) => {
      const m = svg.getScreenCTM();
      if (!m) return { x: -999, y: -999 };
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    };

    const paint = () => {
      ink.style.strokeDashoffset = total * (1 - reached / SAMPLES);
      drawRider(pts[reached]);
    };

    const onDown = (e) => {
      if (done) return;
      const p = toSvg(e);
      // Resume from wherever the last drag ended — including the start dot on
      // the first touch, since `reached` is 0 then.
      if (dist(p, pts[reached]) > TOL * 1.6) return;
      owner = e.pointerId;
      // Capture keeps the drag alive when the finger leaves the element. It
      // throws if the pointer is no longer active (a race on fast lifts), which
      // must not abort the drag we just started.
      try { svg.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
      e.preventDefault();
    };

    const onMove = (e) => {
      if (e.pointerId !== owner || done) return;
      e.preventDefault();
      const next = advance(reached, toSvg(e), pts);
      if (next === reached) return;
      reached = next;

      paint();
      // An occasional chime keeps a long trace feeling responsive.
      if (reached % 12 === 0) ctx.ping();

      if (reached / SAMPLES >= WIN_AT) {
        done = true;
        owner = null;
        reached = SAMPLES;
        paint();
        wrap.querySelector('.start').innerHTML = '';
        ctx.win(wrap);
      }
    };

    const onUp = (e) => { if (e.pointerId === owner) owner = null; };

    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onUp);
    ctx.onCleanup(() => {
      svg.removeEventListener('pointerdown', onDown);
      svg.removeEventListener('pointermove', onMove);
      svg.removeEventListener('pointerup', onUp);
      svg.removeEventListener('pointercancel', onUp);
    });

    paint();
  },
};
