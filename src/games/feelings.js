/* Feelings — naming how someone feels from their face.

   The friends are the Dress-Up buddies, each showing one mood (see
   feelingFace() in art.js). Every face in a round is a different body and
   colour, so the expression is the only thing that answers the question.

   Age progression:
     2  happy or sad, 2 friends
     3  adds surprised, 3 friends
     4  adds angry and sleepy, 4 friends
     5  "Who feels the same?" — a friend at the top, find the one below with
        the same feeling on a different face. Solvable from the picture alone.
*/

import { el, shuffle, sample, noRepeatPicker } from '../util.js';
import { feelingFace, MOODS, BUDDIES, PALETTE } from '../art.js';

const CONFIG = {
  2: { moods: ['happy', 'sad'], choices: 2, same: false },
  3: { moods: ['happy', 'sad', 'surprised'], choices: 3, same: false },
  4: { moods: MOODS, choices: 4, same: false },
  5: { moods: MOODS, choices: 4, same: true },
};

const pickers = {};
const nextMood = (age) => {
  pickers[age] ||= noRepeatPicker(CONFIG[age].moods);
  return pickers[age]();
};

export default {
  id: 'feelings',
  title: 'Feelings',
  subtitle: 'How do they feel?',
  color: '#ffc93c',
  rounds: () => 6,
  adaptive: true,

  voiceLines: () => [...MOODS.map((m) => `Find the ${m} friend`), 'Who feels the same?'],

  icon: () => feelingFace('blob', 'happy', '#ffc93c'),

  round(ctx) {
    const cfg = CONFIG[ctx.age];
    const answer = nextMood(ctx.age);
    const options = shuffle([answer, ...sample(cfg.moods.filter((m) => m !== answer), cfg.choices - 1)]);
    const bodies = sample(BUDDIES, Math.min(BUDDIES.length, options.length + 1));
    const colors = sample(PALETTE, options.length + 1);

    if (cfg.same) {
      ctx.prompt('Who feels the same?');
      const last = bodies.length - 1;
      ctx.stage.append(el('div', { class: 'stage-figure' },
        el('div', {
          class: 'feel-target float', role: 'img', 'aria-label': `${answer} friend`,
          html: feelingFace(bodies[last], answer, colors[last]),
        })));
    } else {
      ctx.prompt(`Find the ${answer} friend`);
    }

    const row = el('div', { class: 'row' });
    options.forEach((mood, i) => {
      const card = el('button', {
        class: `choice ${cfg.same ? 'pick-card' : 'feel-card'}`,
        'aria-label': `${mood} friend`,
        html: feelingFace(bodies[i], mood, colors[i]),
        onclick: (e) => (mood === answer ? ctx.win(e.currentTarget) : ctx.nudge(e.currentTarget)),
      });
      if (mood === answer) ctx.hintable(card);
      row.append(card);
    });
    ctx.stage.append(row);
  },
};
