/* progressPage.js — the grown-ups' view of how the current player is doing.

   Opened from the settings sheet, so it's behind the same hold-the-gear
   gate. Everything is computed from the play history state.js keeps on the
   device (summarize() in progress.js); nothing leaves the iPad.

   Kept to what a parent can act on: what got played this week and for how
   long, the level each game has settled at, and a plain-words flag where a
   child is breezing through (try the next age, or leave it — adaptive
   difficulty is already nudging) or finding something tricky. */

import { el } from './util.js';
import { renderSprite } from './art.js';
import { sfx } from './audio.js';
import { dismissOverlay } from './motion.js';
import { currentPlayer, getLog, getStars, getLevelState, getSettings,
         stickerCount, lifetimeStars, STARS_PER_STICKER } from './state.js';
import { summarize, effectiveLevel } from './progress.js';
import { STICKERS } from './stickers.js';
import { GAMES } from './games/index.js';
import { TOYS } from './toys/index.js';

const TREND_TEXT = { breezing: 'Breezing through', tricky: 'Finding it tricky' };

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const mins = (m) => (m < 1 ? 'under a minute' : `${m} min`);

export function progressSheet() {
  const p = currentPlayer();
  const overlay = el('div', { class: 'overlay settings' });
  const close = () => dismissOverlay(overlay);
  if (!p) return overlay;

  const { week, byId } = summarize(getLog(p));
  const name = `${p.mascot[0].toUpperCase()}${p.mascot.slice(1)}`;

  const gameRow = (game) => {
    const s = byId[`game:${game.id}`];
    const stars = getStars(game.id, p.age);
    const offset = game.adaptive && getSettings().adaptive ? getLevelState(game.id, p.age).offset : 0;
    const level = effectiveLevel(p.age, offset);
    const bits = [];
    bits.push(s?.sessions ? `${plural(s.sessions, 'time')} this week · ${mins(s.minutes)}` : 'Not played this week');
    if (stars) bits.push(`${stars} ★`);
    return el('div', { class: 'progress-row' },
      el('div', { class: 'progress-thumb', style: { background: `${game.color}2e` }, html: game.icon() }),
      el('div', { class: 'progress-text' },
        el('strong', { text: game.title }),
        el('span', { text: bits.join(' · ') })),
      el('div', { class: 'progress-tags' },
        offset ? el('span', { class: `tag ${offset > 0 ? 'up' : 'down'}`, text: `Playing at age ${level}` }) : null,
        s?.trend ? el('span', { class: `tag ${s.trend}`, text: TREND_TEXT[s.trend] }) : null));
  };

  const toyRow = (toy) => {
    const s = byId[`toy:${toy.id}`];
    return el('div', { class: 'progress-row' },
      el('div', { class: 'progress-thumb', style: { background: `${toy.color}2e` }, html: toy.icon() }),
      el('div', { class: 'progress-text' },
        el('strong', { text: toy.title }),
        el('span', { text: s?.sessions ? `${plural(s.sessions, 'time')} this week · ${mins(s.minutes)}` : 'Not played this week' })));
  };

  const earned = Math.min(stickerCount(p), STICKERS.length);
  const toNext = STARS_PER_STICKER - (lifetimeStars(p) % STARS_PER_STICKER);

  overlay.append(el('div', { class: 'sheet progress-sheet' },
    el('div', { class: 'progress-head' },
      el('div', { class: 'player-face big', html: renderSprite(p.mascot, { color: p.color }) }),
      el('div', {},
        el('h2', { text: `${name}'s progress` }),
        el('p', { text: `Age ${p.age} · ${week.sessions ? `${plural(week.sessions, 'session')}, ${mins(week.minutes)} this week` : 'Nothing played this week yet'}` }))),
    el('p', { text: `${earned} of ${STICKERS.length} stickers${earned < STICKERS.length ? ` · ${plural(toNext, 'star')} to the next` : ''}` }),
    el('div', { class: 'section-heading', text: 'Games' }),
    ...GAMES.map(gameRow),
    el('div', { class: 'section-heading', text: 'Free Play' }),
    ...TOYS.map(toyRow),
    el('p', { class: 'hint settings-note', text: '“Breezing through” means the last few sessions had no wrong taps. “Finding it tricky” means hints were needed in most of them. Both only count finished sessions.' }),
    el('button', { class: 'big-btn', text: 'Done', onclick: () => { sfx('tap'); close(); } })));

  document.body.append(overlay);
  return overlay;
}
