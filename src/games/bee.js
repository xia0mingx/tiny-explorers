/* Busy Bee — plan the bee's flight with arrows, then press Go.

   An early-coding game in the spirit of the floor robots used in nursery
   classrooms: the child builds a chain of commands (forward, back, turn
   left, turn right) BEFORE anything moves, then watches the bee carry them
   out one by one. The skill is planning a sequence and predicting it, not
   steering live, so the bee never moves while the chain is being built.

   Turns are in place, a quarter turn each, and forward/back are relative to
   where the bee faces (it is drawn from above so its heading is obvious).

   No fail state: flying into a rock or off the edge is a soft bump, a
   wobble and the "hmm" tone, then the bee flies home and the chain stays
   exactly as it was, so the child can fix it rather than start over. A
   chain that ends short of the flower does the same. Landing on the flower
   wins at once, even if arrows are left over.

   Every board is checked with a breadth-first search over (cell, heading)
   before it's shown, so it's always solvable, and its shortest solution
   falls in the age's range (see CONFIG). The search's path is also the hint.

   Motion: the bee is one absolutely positioned element whose box is one
   cell, moved with transform: translate(col*100%, row*100%) rotate(), via
   the Web Animations API on the shared spring curve. Transform only, so it
   stays on the compositor.

   The logic at the top is pure and exported for tests/bee.test.mjs.
*/

import { el, range, wait, onTap } from '../util.js';
import { spriteBody } from '../art.js';
import { SPRING, reducedMotion } from '../motion.js';

/* size: grid is size x size. rocks: obstacles. turns: whether the turn
   arrows exist at this age (age 2 only goes straight). min/max: the length
   of the shortest solution. slots: how long the chain can get. */
export const CONFIG = {
  2: { size: 3, rocks: 1, turns: false, min: 1, max: 2, slots: 5 },
  3: { size: 4, rocks: 2, turns: true, min: 2, max: 4, slots: 8 },
  4: { size: 5, rocks: 4, turns: true, min: 3, max: 6, slots: 10 },
  5: { size: 6, rocks: 7, turns: true, min: 5, max: 9, slots: 12 },
};

// Headings, clockwise from up: 0 = north, 1 = east, 2 = south, 3 = west.
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/** One command applied to {x, y, h}. Pure: returns the new state, or
 *  { ...state, bump: true, to } when the move would leave the grid or hit
 *  a rock (the bee stays where it was). */
export function step(board, s, cmd) {
  if (cmd === 'L') return { x: s.x, y: s.y, h: (s.h + 3) % 4 };
  if (cmd === 'R') return { x: s.x, y: s.y, h: (s.h + 1) % 4 };
  const dir = cmd === 'F' ? 1 : -1;
  const to = { x: s.x + DX[s.h] * dir, y: s.y + DY[s.h] * dir };
  if (!isOpen(board, to.x, to.y)) return { x: s.x, y: s.y, h: s.h, bump: true, to };
  return { x: to.x, y: to.y, h: s.h };
}

export function isOpen(board, x, y) {
  return x >= 0 && y >= 0 && x < board.size && y < board.size
    && !board.rocks.some((r) => r.x === x && r.y === y);
}

/** Run a whole chain. Returns every frame (one per command carried out)
 *  and how it ended: 'win' (on the flower), 'bump', or 'short'. */
export function simulate(board, chain) {
  let s = { ...board.start };
  const frames = [];
  for (const cmd of chain) {
    const next = step(board, s, cmd);
    frames.push({ cmd, ...next });
    if (next.bump) return { frames, result: 'bump' };
    s = next;
    if (s.x === board.goal.x && s.y === board.goal.y) return { frames, result: 'win' };
  }
  return { frames, result: 'short' };
}

/** Shortest chain from start to goal using only `cmds`, or null. */
export function solve(board, cmds) {
  const key = (s) => `${s.x},${s.y},${s.h}`;
  const seen = new Map([[key(board.start), null]]);
  const queue = [{ ...board.start }];
  while (queue.length) {
    const s = queue.shift();
    if (s.x === board.goal.x && s.y === board.goal.y) {
      const chain = [];
      for (let k = key(s); seen.get(k); k = seen.get(k).from) chain.unshift(seen.get(k).cmd);
      return chain;
    }
    for (const cmd of cmds) {
      const n = step(board, s, cmd);
      if (n.bump || seen.has(key(n))) continue;
      seen.set(key(n), { from: key(s), cmd });
      queue.push(n);
    }
  }
  return null;
}

export const commandsFor = (cfg) => (cfg.turns ? ['F', 'B', 'L', 'R'] : ['F', 'B']);

/** A random board whose shortest solution fits the age. Rejection
 *  sampling: cheap at these sizes, and it keeps every constraint honest. */
export function makeBoard(cfg, rand = Math.random) {
  const ri = (n) => Math.floor(rand() * n);
  const cmds = commandsFor(cfg);
  const cells = range(cfg.size * cfg.size).map((i) => ({ x: i % cfg.size, y: Math.floor(i / cfg.size) }));
  for (let attempt = 0; attempt < 5000; attempt += 1) {
    const start = { ...cells[ri(cells.length)], h: ri(4) };
    const rest = cells.filter((c) => c.x !== start.x || c.y !== start.y);
    const goal = rest[ri(rest.length)];
    const free = rest.filter((c) => c !== goal);
    // Fisher-Yates on our own rand, so a seeded test is reproducible.
    for (let i = free.length - 1; i > 0; i -= 1) {
      const j = ri(i + 1);
      [free[i], free[j]] = [free[j], free[i]];
    }
    const board = { size: cfg.size, start, goal, rocks: free.slice(0, cfg.rocks) };
    const solution = solve(board, cmds);
    if (!solution || solution.length < cfg.min || solution.length > cfg.max) continue;
    // The youngest only ever fly straight ahead.
    if (!cfg.turns && solution.some((c) => c !== 'F')) continue;
    return { ...board, solution };
  }
  throw new Error('no board found');   // never happens at these sizes (tested)
}

/* ── Artwork ─────────────────────────────────────────────────────────── */

const INK = '#403d52';

/** The bee from above, facing up (north), in a 100x100 box. */
const BEE = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <ellipse cx="29" cy="50" rx="15" ry="22" fill="#eef8ff" fill-opacity=".92" stroke="${INK}" stroke-width="4" transform="rotate(-28 29 50)"/>
  <ellipse cx="71" cy="50" rx="15" ry="22" fill="#eef8ff" fill-opacity=".92" stroke="${INK}" stroke-width="4" transform="rotate(28 71 50)"/>
  <path d="M45 84 L50 96 L55 84 Z" fill="${INK}"/>
  <ellipse cx="50" cy="61" rx="19" ry="26" fill="#ffc93c"/>
  <path d="M32 59 H68 M34 73 H66" stroke="${INK}" stroke-width="7"/>
  <ellipse cx="50" cy="61" rx="19" ry="26" fill="none" stroke="${INK}" stroke-width="5"/>
  <circle cx="50" cy="30" r="14" fill="#ffc93c" stroke="${INK}" stroke-width="5"/>
  <path d="M44 18 q-3 -9 -11 -11 M56 18 q3 -9 11 -11" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <circle cx="44" cy="26" r="3.6" fill="${INK}"/>
  <circle cx="56" cy="26" r="3.6" fill="${INK}"/>
</svg>`;

/** Arrow icons, white on the command's colour. */
const ICON = {
  F: '<path d="M50 14 L84 50 H64 V86 H36 V50 H16 Z" fill="#fff" stroke-linejoin="round"/>',
  B: '<path d="M50 86 L84 50 H64 V14 H36 V50 H16 Z" fill="#fff"/>',
  L: `<path d="M74 86 V56 Q74 38 56 38 H40" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/>
      <path d="M44 14 L16 38 L44 62 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`,
  R: `<path d="M26 86 V56 Q26 38 44 38 H60" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/>
      <path d="M56 14 L84 38 L56 62 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`,
};
const COLOR = { F: '#3fbf7f', B: '#ff9f43', L: '#4aa8f0', R: '#9b7bf0' };
const LABEL = { F: 'Forward', B: 'Backward', L: 'Turn left', R: 'Turn right' };
const icon = (cmd) => `<svg viewBox="0 0 100 100" aria-hidden="true">${ICON[cmd]}</svg>`;

const PLAY = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M34 20 L80 50 L34 80 Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/></svg>';
const UNDO = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M34 40 H62 Q82 40 82 60 Q82 80 62 80 H40" stroke="${INK}" stroke-width="11" fill="none" stroke-linecap="round"/>
  <path d="M40 20 L18 40 L40 60 Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></svg>`;
const CLEAR = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M28 28 L72 72 M72 28 L28 72" stroke="${INK}" stroke-width="12" stroke-linecap="round"/></svg>`;
const DICE = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <rect x="14" y="14" width="72" height="72" rx="18" fill="#fff" stroke="${INK}" stroke-width="6"/>
  <circle cx="34" cy="34" r="7" fill="${INK}"/><circle cx="66" cy="34" r="7" fill="${INK}"/>
  <circle cx="50" cy="50" r="7" fill="${INK}"/><circle cx="34" cy="66" r="7" fill="${INK}"/>
  <circle cx="66" cy="66" r="7" fill="${INK}"/></svg>`;

const CELL = 100;

function rock(x, y) {
  const ox = x * CELL; const oy = y * CELL;
  return `<g transform="translate(${ox} ${oy})">
    <path d="M18 74 Q12 50 30 36 Q44 20 62 28 Q84 34 84 58 Q86 76 66 80 L30 80 Q20 80 18 74 Z" fill="#9d97b3" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M24 70 Q40 76 78 70" stroke="#857e9e" stroke-width="7" fill="none" stroke-linecap="round"/>
    <ellipse cx="44" cy="42" rx="9" ry="5" fill="#c9c4da" transform="rotate(-25 44 42)"/>
  </g>`;
}

function boardMarkup(board) {
  const n = board.size;
  const tiles = range(n * n).map((i) => {
    const x = i % n; const y = Math.floor(i / n);
    return `<rect x="${x * CELL + 4}" y="${y * CELL + 4}" width="${CELL - 8}" height="${CELL - 8}" rx="16"
      fill="${(x + y) % 2 ? '#94da77' : '#a6e48a'}"/>`;
  }).join('');
  const { start: s, goal: g } = board;
  // A little hexagon "home" under the start, so it's clear where the bee
  // flies back to after a bump.
  const hex = range(6).map((k) => {
    const a = (Math.PI / 3) * k;
    return `${(s.x * CELL + 50 + 36 * Math.cos(a)).toFixed(1)},${(s.y * CELL + 50 + 36 * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return `<svg viewBox="0 0 ${n * CELL} ${n * CELL}" class="bee-svg" aria-hidden="true">
    <rect width="${n * CELL}" height="${n * CELL}" rx="22" fill="#7cc95e"/>
    ${tiles}
    <polygon points="${hex}" fill="#ffe9a8" stroke="#f0c75e" stroke-width="5" stroke-linejoin="round"/>
    <g class="bee-trail"></g>
    ${board.rocks.map((r) => rock(r.x, r.y)).join('')}
    <svg x="${g.x * CELL + 12}" y="${g.y * CELL + 8}" width="76" height="76" viewBox="0 0 100 100">
      <g class="pulse">${spriteBody('flower', '#ff8fab')}</g></svg>
  </svg>`;
}

const transformOf = (s, angle) => `translate(${s.x * 100}%, ${s.y * 100}%) rotate(${angle}deg)`;

export default {
  id: 'bee',
  title: 'Busy Bee',
  subtitle: 'Plan the way',
  color: '#ffc93c',
  rounds: () => 3,

  icon: () => `<svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="4" y="4" width="92" height="92" rx="14" fill="#8fd672"/>
      <path d="M50 4 V96 M4 50 H96" stroke="#7cc95e" stroke-width="5"/>
      <g transform="translate(4 50) scale(.46)">${BEE.replace(/<\/?svg[^>]*>/g, '')}</g>
      <g transform="translate(50 4) scale(.46)">${spriteBody('flower', '#ff8fab')}</g>
      <path d="M27 46 V27 H44" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M43 19 L54 27 L43 35 Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
    </svg>`,

  round(ctx) {
    const cfg = CONFIG[ctx.age];
    const cmds = commandsFor(cfg);
    const root = el('div', { class: 'bee-layout' });
    ctx.stage.append(root);

    let gen = 0;            // bumps on every new board and on leaving: stops a run mid-flight
    ctx.onCleanup(() => { gen += 1; });

    ctx.prompt('Make a path to the flower, then press Go!');

    function setup() {
      gen += 1;
      const myGen = gen;
      const board = makeBoard(cfg);
      let chain = [];
      let running = false;
      let angle = board.start.h * 90;

      const svgWrap = el('div', { class: 'bee-board-art', html: boardMarkup(board) });
      const bee = el('div', { class: 'bee-bot', html: BEE });
      bee.style.width = `${100 / board.size}%`;
      bee.style.height = `${100 / board.size}%`;
      bee.style.transform = transformOf(board.start, angle);
      const boardNode = el('div', { class: 'bee-board' }, svgWrap, bee);
      const trail = svgWrap.querySelector('.bee-trail');

      const chainNode = el('div', { class: 'bee-chain', role: 'list', 'aria-label': 'Your arrows' });
      const renderChain = (added = false) => {
        chainNode.replaceChildren(...range(cfg.slots).map((i) => {
          const cmd = chain[i];
          if (!cmd) return el('div', { class: 'bee-slot', role: 'listitem', 'aria-label': 'Empty' });
          return el('div', {
            class: `bee-chip${added && i === chain.length - 1 ? ' is-new' : ''}`,
            role: 'listitem',
            'aria-label': LABEL[cmd],
            style: { background: COLOR[cmd] },
            html: icon(cmd),
          });
        }));
      };

      const wobble = (node) => {
        node.classList.remove('wrong');
        void node.offsetWidth;
        node.classList.add('wrong');
        setTimeout(() => node.classList.remove('wrong'), 480);
      };

      const button = (cls, label, html, fn) => {
        const b = el('button', { class: cls, 'aria-label': label, html });
        onTap(b, () => { if (!running && myGen === gen) fn(); });
        return b;
      };

      const pad = el('div', { class: 'bee-pad' }, ...['L', 'F', 'B', 'R'].filter((c) => cmds.includes(c)).map((cmd) => {
        const b = button('bee-cmd', LABEL[cmd], icon(cmd), () => {
          if (chain.length >= cfg.slots) { wobble(chainNode); return; }
          ctx.sfx('tap');
          chain.push(cmd);
          renderChain(true);
        });
        b.style.background = COLOR[cmd];
        b.dataset.cmd = cmd;
        return b;
      }));

      const go = button('bee-go', 'Go', PLAY, () => run());
      const actions = el('div', { class: 'bee-actions' },
        button('icon-btn', 'Undo', UNDO, () => { if (chain.length) { ctx.sfx('tap'); chain.pop(); renderChain(); } }),
        button('icon-btn', 'Clear', CLEAR, () => { if (chain.length) { ctx.sfx('tap'); chain = []; renderChain(); } }),
        button('icon-btn', 'New map', DICE, () => { ctx.sfx('tap'); setup(); }),
        go);

      root.replaceChildren(
        el('div', { class: 'bee-board-slot' }, boardNode),
        el('div', { class: 'bee-panel' }, chainNode, pad, actions));
      renderChain();

      /* Hint: footprints along the shortest path, and the arrow that comes
         next glows if the chain so far still matches it. */
      ctx.hintable(() => {
        let s = { ...board.start };
        const dots = [];
        for (const cmd of board.solution) {
          s = step(board, s, cmd);
          if (cmd === 'F' || cmd === 'B') dots.push(s);
        }
        trail.innerHTML = dots.map((d, i) =>
          `<circle class="bee-foot" style="animation-delay:${i * 90}ms" cx="${d.x * CELL + 50}" cy="${d.y * CELL + 50}" r="11" fill="#fff8d6" stroke="#f0c75e" stroke-width="4"/>`).join('');
        const onTrack = chain.every((c, i) => c === board.solution[i]);
        const next = onTrack ? board.solution[chain.length] : null;
        const target = next ? pad.querySelector(`[data-cmd="${next}"]`) : null;
        if (target) {
          target.classList.remove('hinted');
          void target.offsetWidth;
          target.classList.add('hinted');
        }
      });

      /** Animate the bee to state s (angle already updated). */
      const fly = (s, ms = 520) => {
        const to = transformOf(s, angle);
        if (reducedMotion()) {
          bee.style.transform = to;
          return bee.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }).finished.catch(() => {});
        }
        const from = getComputedStyle(bee).transform;
        bee.style.transform = to;
        return bee.animate([{ transform: from }, { transform: to }],
          { duration: ms, easing: SPRING.smooth }).finished.catch(() => {});
      };

      /** Lean toward the blocked cell and spring back. */
      const bump = (s, to) => {
        if (reducedMotion()) return wait(200);
        const here = transformOf(s, angle);
        const lean = transformOf({ x: s.x + (to.x - s.x) * 0.3, y: s.y + (to.y - s.y) * 0.3 }, angle);
        return bee.animate([{ transform: here }, { transform: lean, offset: 0.35 }, { transform: here }],
          { duration: 460, easing: 'ease-in-out' }).finished.catch(() => {});
      };

      async function run() {
        if (!chain.length) { wobble(chainNode); return; }
        running = true;
        root.classList.add('is-running');
        trail.innerHTML = '';
        pad.querySelectorAll('.hinted').forEach((n) => n.classList.remove('hinted'));
        const { frames, result } = simulate(board, chain);
        const chips = [...chainNode.querySelectorAll('.bee-chip')];
        let s = { ...board.start };

        for (let i = 0; i < frames.length; i += 1) {
          const f = frames[i];
          chips.forEach((c, k) => c.classList.toggle('is-now', k === i));
          if (f.cmd === 'L') angle -= 90;
          if (f.cmd === 'R') angle += 90;
          if (f.bump) await bump(s, f.to);
          else await fly(f, f.cmd === 'L' || f.cmd === 'R' ? 420 : 520);
          if (myGen !== gen) return;
          chips[i].classList.add('is-done');
          if (!f.bump) s = f;
          if (result !== 'win' || i < frames.length - 1) await wait(110);
          if (myGen !== gen) return;
        }
        chips.forEach((c) => c.classList.remove('is-now'));

        if (result === 'win') {
          bee.classList.add('is-home');
          ctx.win(boardNode);
          return;
        }

        // A bump or a chain that stops short: soft, then home to try again.
        ctx.nudge(boardNode);
        const bumped = result === 'bump';
        ctx.prompt(bumped ? 'Bump! Try a new way.' : 'Not there yet. Try again!');
        await wait(900);
        if (myGen !== gen) return;
        // Turn back to the start heading the short way round, not by
        // unwinding every turn the chain made.
        const home = board.start.h * 90;
        angle = home + 360 * Math.round((angle - home) / 360);
        await fly(board.start, 640);
        if (myGen !== gen) return;
        chips.forEach((c) => c.classList.remove('is-done'));
        running = false;
        root.classList.remove('is-running');
      }
    }

    setup();
  },
};
