/* Letters — recognising letters, then the sound a word starts with.

   Age progression:
     2  match a big letter to the same letter, 2 choices, a few round letters
     3  the same, 3 choices, more of the alphabet
     4  match a capital to its small letter (B -> b), with a picture that
        starts with it, 3 choices
     5  first sounds: a picture (a bear) and capitals to pick from — "What
        does bear start with?" — 4 choices

   Ages 2-4 can always be solved from the screen alone: the letter to match
   is right there. Age 5 is the one round in the app that asks for something
   a child has to know (the word for the picture and its first sound) — the
   speaker button says the word, and the right letter glows after a few
   misses as everywhere else.

   Distractor letters never share the answer's first sound or look like a
   mirror of it at age 4 (b/d, p/q), since telling those apart is a later
   skill than this game is for.
*/

import { el, shuffle, noRepeatPicker } from '../util.js';
import { renderSprite, letterGlyph, PALETTE } from '../art.js';

/** A picture for each letter the game uses, from sprites art.js already
 *  has. A few letters have no picture, so ages 4-5 only use these. */
const WORDS = {
  A: ['apple'], B: ['bear', 'bee', 'bunny', 'balloon', 'bus', 'butterfly'],
  C: ['cat', 'cupcake', 'cloud'], D: ['dog', 'duck'], E: ['elephant'],
  F: ['fish', 'fox', 'frog', 'flower'], H: ['house', 'heart'], L: ['lion'],
  M: ['mouse', 'moon', 'mushroom'], O: ['owl', 'oval'], P: ['pig', 'penguin'],
  S: ['sun', 'strawberry', 'shinyStar'], T: ['turtle', 'tree', 'train', 'triangle'],
};
/** Spoken/written names for sprites whose id isn't the word. */
const SAY = { shinyStar: 'star' };
const wordOf = (sprite) => SAY[sprite] || sprite;

/** Letters that look alike or sound alike — kept apart in a round. */
const CLASH = { B: 'DPE', D: 'BPO', P: 'BDQ', M: 'NW', N: 'MU', C: 'GOS', O: 'CQD',
                E: 'FB', F: 'ET', H: 'N', T: 'FL', S: 'C' };

const CONFIG = {
  2: { mode: 'same',  choices: 2, pool: 'ABCOST' },
  3: { mode: 'same',  choices: 3, pool: 'ABCDEFHMOPST' },
  4: { mode: 'case',  choices: 3, pool: Object.keys(WORDS).join('') },
  5: { mode: 'sound', choices: 4, pool: Object.keys(WORDS).join('') },
};

const pickers = {};
const nextLetter = (age) => {
  pickers[age] ||= noRepeatPicker([...CONFIG[age].pool]);
  return pickers[age]();
};

function distractors(answer, pool, n) {
  const clash = CLASH[answer] || '';
  const ok = [...pool].filter((L) => L !== answer && !clash.includes(L));
  return shuffle(ok).slice(0, n);
}

export default {
  id: 'letters',
  title: 'Letters',
  subtitle: 'ABC',
  color: '#ff9770',
  rounds: () => 6,
  adaptive: true,

  /** Every sentence this game can say, for tools/voice_lines.mjs. */
  voiceLines() {
    const out = new Set(['Find the same letter']);
    for (const L of Object.keys(WORDS)) out.add(`Find the small letter ${L}`);
    for (const list of Object.values(WORDS)) for (const w of list) out.add(`What does ${wordOf(w)} start with?`);
    return [...out];
  },

  icon: () => `<svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="6" y="14" width="44" height="44" rx="12" fill="#ff9770"/>
      <rect x="50" y="42" width="44" height="44" rx="12" fill="#6cc0ff"/>
      <text x="28" y="37" text-anchor="middle" dominant-baseline="central" font-size="34" font-weight="900" fill="#fff" style="font-family: var(--font)">A</text>
      <text x="72" y="64" text-anchor="middle" dominant-baseline="central" font-size="34" font-weight="900" fill="#fff" style="font-family: var(--font)">b</text>
    </svg>`,

  round(ctx) {
    const cfg = CONFIG[ctx.age];
    const answer = nextLetter(ctx.age);
    const options = shuffle([answer, ...distractors(answer, cfg.pool, cfg.choices - 1)]);
    const colors = shuffle(PALETTE).slice(0, options.length);
    const sprite = WORDS[answer] ? shuffle(WORDS[answer])[0] : null;

    // ── the target: what the child is matching against ──────────────────
    const target = el('div', { class: 'letter-target float' });
    if (cfg.mode === 'same') {
      ctx.prompt('Find the same letter');
      target.innerHTML = letterGlyph(answer, '#403d52');
      target.setAttribute('aria-label', `Letter ${answer}`);
    } else if (cfg.mode === 'case') {
      ctx.prompt(`Find the small letter ${answer}`);
      target.append(
        el('div', { class: 'letter-big', html: letterGlyph(answer, '#403d52') }),
        el('div', { class: 'letter-pic', html: renderSprite(sprite, { color: colors[0] }) }));
      target.setAttribute('aria-label', `Capital ${answer}, ${wordOf(sprite)}`);
    } else {
      ctx.prompt(`What does ${wordOf(sprite)} start with?`);
      target.innerHTML = renderSprite(sprite, { color: colors[0] });
      target.setAttribute('aria-label', wordOf(sprite));
    }
    target.setAttribute('role', 'img');
    ctx.stage.append(el('div', { class: 'stage-figure' }, target));

    // ── the choices ─────────────────────────────────────────────────────
    const row = el('div', { class: 'row' });
    options.forEach((L, i) => {
      const shown = cfg.mode === 'case' ? L.toLowerCase() : L;
      const card = el('button', {
        class: 'choice pick-card',
        'aria-label': cfg.mode === 'case' ? `small ${L}` : `Letter ${L}`,
        html: letterGlyph(shown, colors[i]),
        onclick: (e) => (L === answer ? ctx.win(e.currentTarget) : ctx.nudge(e.currentTarget)),
      });
      if (L === answer) ctx.hintable(card);
      row.append(card);
    });
    ctx.stage.append(row);
  },
};
