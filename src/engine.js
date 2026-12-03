/* engine.js — the shell every game runs inside.

   A game module never touches the top bar, the star track, round counting or the
   celebration; it only renders one round into ctx.stage and calls ctx.win() when
   the child solves it. That keeps the seven games small and makes the reward
   behaviour identical everywhere, which matters more here than it would in an
   adult app: the feedback loop IS the product for this age group.

   The one rule the whole engine is built around: there is no fail state. A wrong
   tap wobbles and costs nothing, rounds cannot be lost, and every session ends in
   a celebration. Nothing is timed.
*/

import { el, wait, pick } from './util.js';
import { glyph } from './art.js';
import { topbar, iconButton, celebrate } from './ui.js';
import { sfx, say, sayAuto, stopSpeech, cheer } from './audio.js';
import { addStars, getSettings, getLevelState, setLevelState, logSession, stickerCount } from './state.js';
import { effectiveLevel, nextLevel, hintAfter } from './progress.js';
import { ROUND_CHEERS, HINT_CHEER } from './cheers.js';

/**
 * Mount a game and run it to completion.
 * @param {object} o  game module, age, mount element, onExit callback
 */
export function startGame({ game, age, mount, onExit, onFinish }) {
  /* The level the game actually plays at: the chosen age, nudged one step
     up or down by adaptive difficulty (src/progress.js) for games that
     opt in with `adaptive: true` — the ones whose wrong taps are a real
     signal of struggle. Re-read on "Play again", so a step takes effect on
     the next session, never mid-session. */
  const levelFor = () => (game.adaptive && getSettings().adaptive
    ? effectiveLevel(age, getLevelState(game.id, age).offset)
    : age);
  let level = levelFor();
  const total = game.rounds ? game.rounds(level) : 6;
  let roundIndex = 0;
  let misses = 0;          // wrong taps this session (drives adaptive level)
  let hints = 0;           // rounds this session where the answer had to glow
  let roundMisses = 0;
  let hintTarget = null;   // node(s) or fn that ctx.hintable() registered
  let hinted = false;
  let startedAt = Date.now();
  let logged = false;      // this session is already in the play history

  /** Add this session to the grown-ups' progress page. A session left
   *  part-way is recorded too (done: false), if any round got played. */
  function record(done) {
    if (logged) return;
    logged = true;
    if (!done && roundIndex === 0) return;
    logSession({
      kind: 'game', id: game.id, ms: Date.now() - startedAt, level,
      rounds: done ? total : roundIndex, done, misses, hints,
    });
  }
  let locked = false;      // ignore taps between "correct" and the next round
  let alive = true;        // false once the player leaves; stops queued timers
  let cleanups = [];
  let promptText = '';

  const bar = topbar({
    title: game.title,
    subtitle: `Age ${age}`,
    starCount: total,
    onBack: () => exit(),
  });

  const promptLabel = el('span');
  const promptBar = el('div', { class: 'prompt' },
    promptLabel,
    iconButton(glyph.speaker(), () => say(promptText), 'Say that again'));

  const stage = el('div', { class: 'stage' });

  mount.replaceChildren(bar.node, promptBar, stage);

  function runCleanups() {
    cleanups.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
    cleanups = [];
  }

  /* Teardown and navigation are deliberately separate calls.
     The owner (main.js) tears a game down on its way to rendering another
     screen, so a destroy() that also navigated would call back into the
     renderer that is already running — which recursed until the stack blew.
     destroy() only stops the game; exit() is what leaves it. */
  function teardown() {
    if (!alive) return;
    alive = false;
    record(false);
    runCleanups();
    stopSpeech();
  }

  function exit() {
    if (!alive) return;      // idempotent: back button and celebration share it
    teardown();
    onExit();
  }

  /** Make the round's right answer glow. Repeats on every later miss, so
   *  a child who looked away still sees it. */
  function showHint() {
    if (!hintTarget) return;
    if (!hinted) { hinted = true; hints += 1; cheer(HINT_CHEER); }
    if (typeof hintTarget === 'function') { hintTarget(); return; }
    for (const node of [hintTarget].flat()) {
      node.classList.remove('hinted');
      void node.offsetWidth;   // restart the glow
      node.classList.add('hinted');
    }
  }

  const ctx = {
    /** The level to play at — the chosen age, unless adaptive difficulty
     *  has stepped this game up or down. Games index their CONFIG by it. */
    get age() { return level; },
    total,
    get roundIndex() { return roundIndex; },
    stage,
    say,
    sfx,

    /** Set the instruction shown at the top. Read aloud automatically only if
     *  the parent has enabled it (off by default) — otherwise the speaker
     *  button is the only thing that ever speaks it. */
    prompt(text) {
      promptText = text;
      promptLabel.textContent = text;
      sayAuto(text);
    },

    /** Register teardown for anything that outlives the stage's own DOM
     *  (global listeners, animation frames, timers). */
    onCleanup(fn) { cleanups.push(fn); },

    /** Wrong answer: a wobble, a soft tone, and nothing else. No penalty, no
     *  removal of the option, no progress lost — the child simply tries again. */
    nudge(node) {
      if (locked) return;
      sfx('wrong');
      misses += 1;
      roundMisses += 1;
      if (roundMisses >= hintAfter(level)) showHint();
      if (!node) return;
      node.classList.remove('wrong');
      void node.offsetWidth;     // restart the CSS animation
      node.classList.add('wrong');
      setTimeout(() => node.classList.remove('wrong'), 480);
    },

    /** Partial progress inside a multi-step round (a maze corner, one of four
     *  differences found). Rewards without advancing the round. */
    ping() { sfx('sparkle'); },

    /** Register what to show after a few wrong taps this round: the right
     *  answer's node (or several), or a function that draws its own clue.
     *  Games that never call this simply get no hint. */
    hintable(target) { hintTarget = target; },

    /** The round is solved. Awards the star and moves on. */
    async win(node) {
      if (locked || !alive) return;
      locked = true;
      if (node) node.classList.add('correct');
      sfx('correct');
      bar.fillStar(roundIndex);
      // The last round's cheer is the celebration's own, bigger one.
      if (roundIndex < total - 1) setTimeout(() => { if (alive) cheer(pick(ROUND_CHEERS)); }, 250);

      await wait(1150);
      if (!alive) return;

      roundIndex += 1;
      if (roundIndex >= total) finish();
      else nextRound();
    },
  };

  function nextRound() {
    runCleanups();
    locked = false;
    roundMisses = 0;
    hintTarget = null;
    hinted = false;
    stage.replaceChildren();
    game.round(ctx);
  }

  function finish() {
    const stickersBefore = stickerCount();
    addStars(game.id, age, total);
    const newSticker = stickerCount() > stickersBefore ? stickerCount() - 1 : null;
    record(true);
    if (game.adaptive && getSettings().adaptive) {
      setLevelState(game.id, age, nextLevel(getLevelState(game.id, age), { misses, rounds: total }, age));
    }
    celebrate({
      starsWon: total,
      sticker: newSticker,
      onAgain: () => {
        if (!alive) return;
        roundIndex = 0;
        misses = 0;
        hints = 0;
        startedAt = Date.now();
        logged = false;
        level = levelFor();
        for (let i = 0; i < total; i += 1) bar.node.querySelectorAll('.star-slot')[i]
          .innerHTML = glyph.starEmpty();
        nextRound();
      },
      onHome: exit,
    });
    onFinish?.();
  }

  nextRound();
  return { destroy: teardown };
}
