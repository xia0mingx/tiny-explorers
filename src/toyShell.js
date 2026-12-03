/* toyShell.js — the shell every free-play toy runs inside.

   Deliberately much thinner than engine.js: there is no round loop, no star
   track, no win()/nudge()/celebration, because Pok-Pok-style free play has no
   objective at all — a toy is opened, tinkered with, and left whenever the
   child is done. The only two jobs here are chrome (a back button + title,
   reusing ui.js's topbar with its star track omitted by passing starCount 0)
   and teardown, so a toy module can focus entirely on its own interaction.

   Mirrors the teardown()/exit() split in engine.js from the start: destroy()
   only tears a toy down, exit() tears down AND navigates. Conflating the two
   caused a real infinite-recursion bug in engine.js (main.js tears a game
   down on its way into the very renderer that exit() would call) — worth
   avoiding here by construction rather than discovering it again.
*/

import { el } from './util.js';
import { topbar } from './ui.js';
import { stopSpeech } from './audio.js';
import { logSession } from './state.js';

export function startToy({ toy, age, mount, onExit }) {
  let alive = true;
  let cleanups = [];
  const startedAt = Date.now();

  const bar = topbar({ title: toy.title, onBack: () => exit() });
  // A slot in the top bar's otherwise-empty right side that a toy can put its
  // controls into, so the stage below is left entirely to the toy's canvas.
  const tools = el('div', { class: 'topbar-tools' });
  bar.node.append(tools);
  const stage = el('div', { class: 'stage toy-stage' });
  mount.replaceChildren(bar.node, stage);

  function teardown() {
    if (!alive) return;
    alive = false;
    // Free play has no rounds, so only time is recorded — and only a
    // visit long enough to have been play rather than a stray tap.
    const ms = Date.now() - startedAt;
    if (ms > 5000) logSession({ kind: 'toy', id: toy.id, ms });
    cleanups.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
    cleanups = [];
    stopSpeech();
  }

  function exit() {
    if (!alive) return;      // idempotent, same as engine.js's exit()
    teardown();
    onExit();
  }

  const ctx = {
    age,
    stage,
    toolbar: tools,
    onCleanup(fn) { cleanups.push(fn); },
  };

  toy.mount(ctx);
  if (tools.childNodes.length) bar.node.classList.add('has-tools');
  return { destroy: teardown };
}
