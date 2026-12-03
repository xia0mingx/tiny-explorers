/* Big & Small — comparing sizes, then putting them in order.

   Every picture in a round is the same animal in the same colour, so size
   is the only thing that differs.

   Age progression:
     2  two of them, one clearly bigger: "Find the big one" / "little one"
     3  three sizes: biggest or smallest
     4  four sizes, closer together
     5  four sizes — tap them from smallest to biggest. Each right tap gets a
        number badge; a wrong one wobbles and the order so far stays.
*/

// Cards are built before we know which handler they need, so the tap is
// attached afterwards through the same multi-touch-proof path el() uses.
import { el, shuffle, pick, range, onTap as cardTap } from '../util.js';
import { renderSprite, ANIMALS, PALETTE } from '../art.js';

const CONFIG = {
  2: { n: 2, scales: [0.42, 1],                 mode: 'pick2' },
  3: { n: 3, scales: [0.38, 0.68, 1],           mode: 'pick' },
  4: { n: 4, scales: [0.5, 0.66, 0.83, 1],      mode: 'pick' },
  5: { n: 4, scales: [0.45, 0.63, 0.81, 1],     mode: 'order' },
};

const PROMPTS = {
  pick2: { big: 'Find the big one', small: 'Find the little one' },
  pick: { big: 'Find the biggest', small: 'Find the smallest' },
  order: 'Tap from smallest to biggest',
};

/** A card whose sprite is drawn at `scale` of the card, sitting on the
 *  card's floor so the sizes compare like objects standing side by side. */
const sizedSprite = (name, color, scale) => {
  const s = 100 * scale;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <svg x="${(100 - s) / 2}" y="${100 - s}" width="${s}" height="${s}" viewBox="0 0 100 100">
      ${renderSprite(name, { color }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}
    </svg></svg>`;
};
const SIZE_WORDS = ['tiny', 'small', 'big', 'biggest'];

export default {
  id: 'sizes',
  title: 'Big & Small',
  subtitle: 'Compare sizes',
  color: '#5ec8d8',
  rounds: () => 5,
  adaptive: true,

  voiceLines() {
    return [...Object.values(PROMPTS.pick2), ...Object.values(PROMPTS.pick), PROMPTS.order];
  },

  icon: () => `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="34" cy="58" r="28" fill="#5ec8d8"/>
      <circle cx="76" cy="72" r="14" fill="#ffc93c"/>
    </svg>`,

  round(ctx) {
    const cfg = CONFIG[ctx.age];
    const animal = pick(ANIMALS);
    const color = pick(PALETTE);
    const order = shuffle(range(cfg.n));           // order[i] = size rank of card i
    const row = el('div', { class: 'row size-row' });

    const cards = order.map((rank) => el('button', {
      class: 'choice size-card',
      'aria-label': `${cfg.n === 2 ? (rank ? 'big' : 'little') : SIZE_WORDS[rank + 4 - cfg.n]} ${animal}`,
      html: sizedSprite(animal, color, cfg.scales[rank]),
    }));

    if (cfg.mode === 'order') {
      ctx.prompt(PROMPTS.order);
      let next = 0;
      cards.forEach((card, i) => {
        const rank = order[i];
        cardTap(card, () => {
          if (card.classList.contains('placed')) return;
          if (rank !== next) { ctx.nudge(card); return; }
          next += 1;
          card.classList.add('placed');
          card.append(el('span', { class: 'order-badge', text: String(next) }));
          if (next === cfg.n) ctx.win(row);
          else { ctx.ping(); hintNext(); }
        });
      });
      const hintNext = () => {
        cards.forEach((c) => c.classList.remove('hinted'));
        ctx.hintable(cards[order.indexOf(next)]);
      };
      hintNext();
    } else {
      const wantBig = Math.random() < 0.5;
      const words = PROMPTS[cfg.mode];
      ctx.prompt(wantBig ? words.big : words.small);
      const target = wantBig ? cfg.n - 1 : 0;
      cards.forEach((card, i) => {
        if (order[i] === target) ctx.hintable(card);
        cardTap(card, () => (order[i] === target ? ctx.win(card) : ctx.nudge(card)));
      });
    }

    row.append(...cards);
    ctx.stage.append(row);
  },
};
