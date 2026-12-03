/* Memory — turn over two cards, find the pairs.

   Age progression (pairs on the table): 2 -> 2, 3 -> 3, 4 -> 4, 5 -> 6.

   A pair that doesn't match isn't a wrong answer — that's how the game is
   played — so it never wobbles or plays the "hmm" tone, and the game opts
   out of adaptive difficulty (mismatches would read as struggle). The two
   cards just stay face-up long enough to remember, then turn back.

   Nobody stays stuck: after several mismatches in a row, one unfound pair
   gets the same yellow hint ring the other games use.

   Only transform animates for the flip (rotateY on the card's inner face),
   so it stays on the compositor.
*/

import { el, shuffle, sample, wait, onTap } from '../util.js';
import { renderSprite, ANIMALS, PALETTE } from '../art.js';

const PAIRS = { 2: 2, 3: 3, 4: 4, 5: 6 };

/** Columns that keep the table close to the stage's own shape. */
const COLS = { 4: 4, 6: 3, 8: 4, 12: 4 };

export default {
  id: 'memory',
  title: 'Memory',
  subtitle: 'Find the pairs',
  color: '#b79bff',
  rounds: () => 3,

  voiceLines: () => ['Find the pairs'],

  icon: () => `<svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="8" y="16" width="38" height="52" rx="10" fill="#b79bff"/>
      <rect x="54" y="32" width="38" height="52" rx="10" fill="#fff" stroke="#b79bff" stroke-width="5"/>
      <circle cx="73" cy="58" r="11" fill="#ff8fab"/>
      <circle cx="27" cy="42" r="7" fill="#fff" opacity=".7"/>
    </svg>`,

  round(ctx) {
    const pairs = PAIRS[ctx.age];
    const animals = sample(ANIMALS, pairs);
    const colors = sample(PALETTE, pairs);
    const deck = shuffle(animals.flatMap((a, i) => [{ a, c: colors[i] }, { a, c: colors[i] }]));

    ctx.prompt('Find the pairs');

    const grid = el('div', { class: 'memory-grid' });
    grid.style.setProperty('--cols', COLS[deck.length]);
    grid.style.setProperty('--rows', Math.ceil(deck.length / COLS[deck.length]));

    let open = [];       // up to two face-up, unmatched cards
    let busy = false;    // while a mismatch is showing
    let matched = 0;
    let missesInARow = 0;

    const cards = deck.map((card) => {
      const node = el('button', { class: 'memory-card', 'aria-label': 'Hidden card' },
        el('div', { class: 'memory-inner' },
          el('div', { class: 'memory-face memory-back' }),
          el('div', { class: 'memory-face memory-front', html: renderSprite(card.a, { color: card.c }) })));
      card.node = node;
      onTap(node, () => flip(card));
      return card;
    });

    const hintPair = () => {
      cards.forEach((c) => c.node.classList.remove('hinted'));
      const first = cards.find((c) => !c.done && !open.includes(c));
      if (!first) return;
      const twin = cards.find((c) => c !== first && c.a === first.a);
      [first, twin].forEach((c) => c.node.classList.add('hinted'));
    };

    async function flip(card) {
      if (busy || card.done || open.includes(card)) return;
      ctx.sfx('tap');
      card.node.classList.add('up');
      card.node.setAttribute('aria-label', card.a);
      open.push(card);
      if (open.length < 2) return;

      const [a, b] = open;
      if (a.a === b.a) {
        a.done = b.done = true;
        a.node.classList.remove('hinted'); b.node.classList.remove('hinted');
        a.node.classList.add('matched'); b.node.classList.add('matched');
        open = [];
        missesInARow = 0;
        matched += 1;
        if (matched === pairs) ctx.win(grid);
        else ctx.ping();
        return;
      }

      busy = true;
      missesInARow += 1;
      await wait(1000);
      a.node.classList.remove('up'); b.node.classList.remove('up');
      a.node.setAttribute('aria-label', 'Hidden card');
      b.node.setAttribute('aria-label', 'Hidden card');
      open = [];
      busy = false;
      if (missesInARow >= pairs + 1) hintPair();
    }

    grid.append(...cards.map((c) => c.node));
    ctx.stage.append(el('div', { class: 'memory-wrap' }, grid));
  },
};
