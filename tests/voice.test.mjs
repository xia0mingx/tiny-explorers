/* Every sentence the app can say has a recorded clip, every clip is in the
   offline cache list, and no clip is left over from a sentence that's gone.
   A miss here isn't fatal in the app (it falls back to the device voice),
   but it means someone forgot to re-run tools/make_voice.py. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { VOICE_LINES } from '../src/voice-lines.js';
import { SHELL } from '../src/cache-manifest.js';

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lines = JSON.parse(execFileSync('node', [new URL('../tools/voice_lines.mjs', import.meta.url).pathname]));
const clips = new Set(readdirSync(new URL('../audio/voice', import.meta.url)).map((f) => f.replace(/\.mp3$/, '')));

test('every spoken sentence has a clip', () => {
  const missing = lines.filter((l) => !clips.has(slug(l)));
  assert.deepEqual(missing, []);
});

test('voice-lines.js lists exactly the clips on disk', () => {
  assert.deepEqual([...VOICE_LINES].sort(), [...clips].sort());
});

test('every clip is cached for offline', () => {
  for (const s of VOICE_LINES) assert.ok(SHELL.includes(`./audio/voice/${s}.mp3`), s);
});

test('every source module is cached for offline', () => {
  const src = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url))
    .filter((f) => f.endsWith('.js')).map((f) => `./${dir}/${f}`);
  for (const f of [...src('src'), ...src('src/games'), ...src('src/toys')]) {
    assert.ok(SHELL.includes(f), `${f} is missing from SHELL in src/cache-manifest.js`);
  }
});
