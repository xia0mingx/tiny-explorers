/* Colours — naming colours, then mixing them.

   Age progression:
     2  2 balloons, red/blue/yellow/green, with a paint splash of the colour
        to find so it can be matched without knowing the word
     3  3 things, adds orange and purple, splash still shown
     4  4 things of DIFFERENT kinds and all eight colours, no splash — now
        the colour word is the cue (the speaker says it)
     5  half the rounds mix paint: two splashes and "Red and yellow make
        what?", 3 choices; the other half are age-4 rounds

   Colours are their own strong set, not the app's pastel PALETTE: pastel
   pink beside pastel red is a trick question, not a colour lesson.
*/

import { el, shuffle, pick, noRepeatPicker } from '../util.js';
import { renderSprite } from '../art.js';

export const COLORS = {
  red: '#f2404b', blue: '#3a7bff', yellow: '#ffd02e', green: '#2fbf63',
  orange: '#ff8c1a', purple: '#9b59e0', pink: '#ff7fc4', brown: '#a0673f',
};

const MIXES = [
  { a: 'red', b: 'yellow', make: 'orange' },
  { a: 'blue', b: 'yellow', make: 'green' },
  { a: 'red', b: 'blue', make: 'purple' },
];

/** Things that take any colour and keep their look. */
const THINGS = ['balloon', 'flower', 'heart', 'fish', 'bunny', 'shinyStar', 'cat', 'duck'];

const CONFIG = {
  2: { pool: ['red', 'blue', 'yellow', 'green'], choices: 2, splash: true, mixed: false, mix: false },
  3: { pool: ['red', 'blue', 'yellow', 'green', 'orange', 'purple'], choices: 3, splash: true, mixed: false, mix: false },
  4: { pool: Object.keys(COLORS), choices: 4, splash: false, mixed: true, mix: false },
  5: { pool: Object.keys(COLORS), choices: 4, splash: false, mixed: true, mix: true },
};

const cap = (s) => s[0].toUpperCase() + s.slice(1);

const splash = (hex) => `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path d="M50 12 C66 10 72 24 84 28 C96 34 90 50 88 60 C86 74 72 76 64 86
           C54 96 40 90 30 84 C18 78 8 70 12 54 C14 42 6 32 18 24 C28 16 38 14 50 12 Z"
        fill="${hex}"/>
  <circle cx="90" cy="18" r="5" fill="${hex}"/><circle cx="10" cy="86" r="4" fill="${hex}"/>
  <ellipse cx="36" cy="34" rx="10" ry="6" fill="#fff" opacity=".35" transform="rotate(-25 36 34)"/></svg>`;

const pickers = {};
const nextColor = (age) => {
  pickers[age] ||= noRepeatPicker(CONFIG[age].pool);
  return pickers[age]();
};
const nextMix = noRepeatPicker(MIXES);

export default {
  id: 'colors',
  title: 'Colours',
  subtitle: 'Find the colour',
  color: '#ff7fc4',
  rounds: () => 6,
  adaptive: true,

  voiceLines() {
    return [
      ...Object.keys(COLORS).map((c) => `Find the ${c} one`),
      ...MIXES.map((m) => `${cap(m.a)} and ${m.b} make what?`),
    ];
  },

  icon: () => `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="34" cy="36" r="24" fill="#f2404b" opacity=".9"/>
      <circle cx="66" cy="36" r="24" fill="#3a7bff" opacity=".9"/>
      <circle cx="50" cy="64" r="24" fill="#ffd02e" opacity=".9"/>
    </svg>`,

  round(ctx) {
    const cfg = CONFIG[ctx.age];
    const mixRound = cfg.mix && ctx.roundIndex % 2 === 1;

    let answer;
    const figure = el('div', { class: 'stage-figure color-figure' });
    if (mixRound) {
      const m = nextMix();
      answer = m.make;
      ctx.prompt(`${cap(m.a)} and ${m.b} make what?`);
      figure.append(
        el('div', { class: 'paint', role: 'img', 'aria-label': m.a, html: splash(COLORS[m.a]) }),
        el('div', { class: 'paint-op', text: '+' }),
        el('div', { class: 'paint', role: 'img', 'aria-label': m.b, html: splash(COLORS[m.b]) }),
        el('div', { class: 'paint-op', text: '=' }),
        el('div', { class: 'paint paint-q', text: '?' }));
    } else {
      answer = nextColor(ctx.age);
      ctx.prompt(`Find the ${answer} one`);
      if (cfg.splash) {
        figure.append(el('div', { class: 'paint float', role: 'img', 'aria-label': answer, html: splash(COLORS[answer]) }));
      }
    }
    if (figure.childNodes.length) ctx.stage.append(figure);

    const pool = mixRound ? ['orange', 'green', 'purple', 'red', 'blue', 'yellow'] : cfg.pool;
    const choices = mixRound ? 3 : cfg.choices;
    const others = shuffle(pool.filter((c) => c !== answer)).slice(0, choices - 1);
    const options = shuffle([answer, ...others]);
    const thing = pick(THINGS);
    const things = cfg.mixed ? shuffle(THINGS).slice(0, options.length) : options.map(() => thing);

    const row = el('div', { class: 'row' });
    options.forEach((c, i) => {
      const card = el('button', {
        class: 'choice pick-card',
        'aria-label': `${c} ${things[i] === 'shinyStar' ? 'star' : things[i]}`,
        html: renderSprite(things[i], { color: COLORS[c] }),
        onclick: (e) => (c === answer ? ctx.win(e.currentTarget) : ctx.nudge(e.currentTarget)),
      });
      if (c === answer) ctx.hintable(card);
      row.append(card);
    });
    ctx.stage.append(row);
  },
};
