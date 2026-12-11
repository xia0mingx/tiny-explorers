# Tiny Explorers

A tablet-first learning app for **2-5 year olds**: fifteen quiz-style games with
a difficulty level for each age, plus a Free Play section of eight open-ended
toys with no score and no correct answer. Built to be played on an iPad, held
sideways, by a child who cannot read yet — but every screen also fits a phone,
portrait or landscape, since a parent handing over their phone for five
minutes is just as common as a dedicated iPad.

Zero dependencies, zero build step, works offline. Open it in a browser and it
runs — the whole app is HTML, CSS and ES modules, and every piece of artwork is
SVG generated in code.

## Quick start (local development)

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`. A server is required (ES modules don't load
over `file://`). `localhost` counts as a *secure context*, so the service
worker registers here too — offline behaviour is fully testable without
deploying anywhere (see "Getting it on the iPad for real" below for why this
matters).

## Getting it on the iPad for real

**Loading the app from your laptop's dev server over the LAN (e.g.
`http://192.168.1.23:8080`) cannot give you a real offline install.** This
isn't a bug to fix — service workers only register in a *secure context*
(`https:`, or `localhost`/`127.0.0.1`), and a plain `http://` LAN address is
neither. The app will play fine while your laptop is running and serving it,
and will stop working the moment it isn't.

For an iPad that plays with the laptop off, in the car, on a plane — deploy
this repo as-is to any free static HTTPS host:

- [GitHub Pages](https://pages.github.com/), [Netlify](https://www.netlify.com/) (drag-and-drop the folder), or [Cloudflare Pages](https://pages.cloudflare.com/)
- No build step, no config. Every path in the app is relative, so it works
  unchanged from a subpath like `you.github.io/repo/`.
- This repo deploys to GitHub Pages automatically: `.github/workflows/pages.yml`
  publishes the repo root on every push to `master` (enable it once under
  Settings → Pages → Build and deployment → Source → GitHub Actions if it
  isn't already on).

Then, **once**, on the iPad:

1. Open the deployed URL in Safari, over Wi-Fi.
2. **Share → Add to Home Screen.**
3. Open the app from its home-screen icon (not from Safari — see below for why
   that matters).
4. Hold the gear in the top corner and confirm it says **"Ready to play
   offline — N of N files saved."**
5. Turn on Airplane Mode and confirm it still plays.

After that one-time setup, no network is needed ever again — until you deploy
a change, at which point the app quietly re-caches the new version in the
background the next time it's opened online (see "The service worker" below).

**Home-screen apps get their own storage**, separate from Safari's — progress
earned while testing in the Safari tab won't show up in the installed app, and
Safari's own storage can be cleared by iOS after a week of disuse in a way the
home-screen app's storage is not. Installing to the home screen is what makes
star progress actually durable.

## The games

| Game | Skill | Age 2 | Age 3 | Age 4 | Age 5 |
|---|---|---|---|---|---|
| **Counting** | number sense | count 1-4, 3 choices | 2-6, 3 choices | 3-12, **scattered + mixed sets** | **add / subtract / count** to 12 |
| **Shapes** | form recognition | 3 shapes | 5 shapes | 8 shapes, **rotated** | 11 shapes, look-alike distractors |
| **Shadows** | visual matching | 2 shadows | 3 shadows | 4, with look-alikes | 4, plus **mirrored** decoys |
| **Patterns** | sequencing | AB, gap at end | AB / AAB | ABC / ABB | AABB, **gap in the middle** |
| **Tracing** | pre-writing | lines, arcs | zigzag, wave, circle | circle, square, triangle | **numbers and letters** |
| **Mazes** | planning | 3x3 | 4x4 | 5x5 | 6x6 |
| **Busy Bee** | early coding: plan a chain of arrows, then press Go | 3x3, 1 rock, straight ahead only (forward/back) | 4x4, 2 rocks, turns, 2-4 moves | 5x5, 4 rocks, 3-6 moves | 6x6, 7 rocks, 5-9 moves |
| **Spot It** | attention to detail | 1 difference | 2 | 3 | 4, incl. mirrored |
| **Sort It** | categorising | 3 animals/things to sort | 4 | 5 | 6 |
| **Balance Scale** | equal amounts / early physics — drag items on or off until it levels | up to 3 per pan, 1 spare | up to 4, 2 spare | up to 6, 2 spare | up to 8, 3 spare |
| **Colours** | colour names, then mixing | 2 balloons, splash to match | 3 things, splash to match | 4 different things, word only | half the rounds **mix paint** (red + yellow = ?) |
| **Big & Small** | comparing size | big or little, 2 | biggest / smallest of 3 | of 4, closer sizes | **tap smallest to biggest** |
| **Feelings** | emotions from faces | happy / sad | + surprised | + angry, sleepy | **who feels the same?** (match the face) |
| **Letters** | letters and first sounds | same letter, 2 | same letter, 3 | capital to **small letter** | **first sound** of a picture |
| **Memory** | working memory | 2 pairs | 3 pairs | 4 pairs | 6 pairs |

Each session is a handful of rounds (3-6 depending on the game) and ends in a
celebration, which keeps a sitting to roughly two to four minutes — about the
attention span being designed for.

Counting scales on three levers rather than just bigger numbers. From age 4 the
sprites are **scattered** instead of laid out in tidy rows, which removes the
"read it off as two rows of five" shortcut and forces real one-by-one counting;
the scene also holds a **second kind of animal** while the question names only
one, so the round tests classify-then-count (and the total is deliberately
offered as a wrong answer, since counting everything is the classic mistake).
Age 5 adds **subtraction** — some of the set is faded and crossed out, and the
question asks how many are left.

## Free Play

Eight open-ended toys, modelled on the Montessori-style "no objective, just
tinker" toys in apps like Pok Pok, rather than the quiz format above. Opening
one never shows a prompt or a star track — there's nothing to get right or
wrong, so a session ends whenever the child taps back, not when a round is won.

| Toy | What it is |
|---|---|
| **Drawing** | Finger-paint (Brush mode) or tap to place a coloured sprite (Stamp mode), on a blank canvas. Clear is instant — nothing here is precious. |
| **Dress-Up** | Pick a friend (5 shapes), a colour, a costume (6 outfits) and a hat (7 accessories) — over 2,000 combinations; a shuffle button randomises all four at once. "Place in a scene" then drops the finished character onto a house, park, space, or beach backdrop to drag around. |
| **Music Maker** | An 8-step, 5-row sequencer tuned to a pentatonic scale, so every combination a child taps sounds pleasant — there's no wrong note. |
| **Dot to Dot** | Numbered dots trace out a shape — circles and stars through to a car, a snowman, or a fish — with a dot on every corner. Tap them in order or drag a finger through them; finishing fills the shape in, gives it a smiling face and names it, then a new shape starts automatically. |
| **Drive** | Drag a car or a little toy train around a birds-eye town map of streets and blocks — switching to Train swaps the streets for rail tracks; the vehicle eases toward your finger and the train's carriages trail the engine at a fixed distance along its own path. A Honk button and a colour picker are the only other controls. |
| **Train Set** | A birds-eye toy railway: a random loop of track across a river and through a hill, with a train that chugs round on its own puffing smoke — over a bridge wherever the track crosses the water, and vanishing into a tunnel to pop out the other side. Toot! (or tapping the train) blows the whistle, a turtle/bunny switch eases it slow or fast, + / − add or drop carriages of passengers, New track lays a fresh world, Draw lets a finger draw a loop for the train to follow, and the swatches repaint the train. |
| **Gear Machine** | A little workbench: turn the big bolted gear by its handle and every gear meshed with it turns too, each neighbour the opposite way, faster or slower by its size, like a real gear train. Every other gear can be picked up, pulled off the machine and put down anywhere, including the parts tray with three spares. Drop one nearly touching another and it clicks in and joins the chain; drop it on top of one and it shuffles over until it touches. A tap on any gear spins its chain and winds down. The dice builds a fresh machine in new colours. |
| **Bubble Pop** | Bubbles drift up from the bottom forever; tap one to pop it. The simplest cause-and-effect toy, for the youngest end of the age range. |

## Design rules

These are the constraints the whole app is built around. They're worth knowing
before changing anything, because most of the code follows from them.

**There is no fail state.** Nothing is timed, nothing can be lost, no score goes
down, and no wrong answer is removed or greyed out. A wrong tap wobbles, plays a
soft two-note "hmm" (deliberately not a buzzer), and the child tries again.
Every session ends in confetti. A 2-year-old who has just been told they were
wrong puts the tablet down.

**Nobody stays stuck.** After a few wrong taps in one round (two at ages 2-3,
three at 4-5) the right answer gets a warm, pulsing yellow ring, and Spot It
rings one difference that hasn't been found yet. A game opts in by calling
`ctx.hintable(nodeOrFn)` for its answer; one that doesn't simply gets no hint.

**Difficulty follows the child, gently.** Games whose wrong taps are a real
signal (`adaptive: true` in the module: Counting, Shapes, Shadows, Patterns,
Spot It, Sort It) step up one level after two sessions in a row with no wrong
taps, and down one after a session with about a miss per round or more. They
never drift more than one level from the age a grown-up picked, never leave
2-5, and never change mid-session. The rules are pure functions in
`src/progress.js`. A grown-up can turn this off in settings.

**Nothing depends on reading.** Every instruction can be spoken aloud on demand
via the speaker button, and every answer is answerable from the picture alone
regardless of whether it's spoken — counting cards show dots next to the
numeral so quantity can be matched without knowing the symbol. Speech is silent
by default (see "Sound" below) and never required to solve a round.

**Touch targets are roughly double the adult minimum.** Apple's guideline floor
is 44pt; here nothing interactive is under 88px, because toddlers aim badly and
plant a whole fingertip rather than a point.

**The games can't be passed by the wrong strategy.** Shape options are always
different colours so form is the only usable cue. Tracing tracks ordered
waypoints, so scribbling over the whole shape does not complete it (verified —
scribbling and back-to-front drags both score 0%). Shadow rounds never contain
two identical silhouettes.

**Everything stays on the device.** localStorage only. No accounts, no network
calls, no analytics, no ads, no purchases, nothing that can be tapped through to
the outside world.

## How it fits together

```
index.html
  src/main.js             four screens: age picker -> home -> game/toy
  src/engine.js           quiz shell: round loop, star track, celebration
  src/toyShell.js         free-play shell: just chrome + teardown, no rounds
  src/games/*.js          one module per quiz game — renders a round, calls ctx.win()
  src/toys/*.js           one module per free-play toy (drawing, dress-up,
                          music, dot to dot, drive, train set, gears,
                          bubble pop) — no win state at all
  src/art.js              every sprite, drawn in code
  src/audio.js            WebAudio effects + on-demand speech synthesis
  src/state.js            localStorage: players (age, stars, levels, history), settings
  src/progress.js         pure rules: adaptive levels, hints, progress summary
  src/cheers.js           the spoken cheers
  src/stickers.js         the sticker book's contents, in earning order
  src/breaks.js           the optional play-time limit
  src/progressPage.js     the grown-ups' progress page
  src/ui.js               top bar, confetti, celebration, parent gate + settings
  src/offline.js          service worker registration + "is it cached?" status
  src/cache-manifest.js   the file list sw.js caches, shared with src/offline.js
sw.js                     the service worker (cache-first)
```

A quiz game module is small and only does one thing: render a round into
`ctx.stage` and call `ctx.win()` when it's solved. It never touches the star
track, round counting or the reward animation — `engine.js` owns all of that,
so the feedback loop is identical across every game.

A free-play toy is even smaller: it gets a `stage` and `onCleanup()` from
`toyShell.js` and nothing else — no prompt, no star track, no win/nudge, since
there's no objective to signal. See `src/toyShell.js`'s own comment for why it
mirrors `engine.js`'s teardown()/exit() split from the start rather than
re-discovering that bug.

### Artwork is code, and silhouettes are derived

`art.js` holds 47 sprites, each a function returning SVG inside a 100x100 box.
There are no image files, so nothing to export, optimise, or keep at 2x/3x for
retina.

The shadow-matching game does **not** have a second set of artwork:
`renderSprite({silhouette: true})` rewrites every fill and stroke to one flat
colour, collapsing the sprite into a solid blob. Two consequences for anyone
adding a sprite:

1. Build it from **opaque overlapping shapes** so it flattens cleanly.
2. Make it identifiable **by outline alone** — ears, beaks, trunks and tails are
   the whole point. Two round-headed animals differing only in face markings
   would produce an unsolvable shadow round.

The 17 animals are drawn as whole sitting characters with a dark "sticker"
outline: `sticker()` in `art.js` paints a dark, wide-stroked copy of the
parts that define the silhouette underneath the real ones, and the details
(tummies, faces, markings) go on top. Keep details inside the body outline
so they don't change the shadow, and keep the duck, fish, turtle and bee
side-on — Shadows uses mirrored copies of the first three as decoys and Spot
It flips the bee, so a symmetric version would make those rounds unwinnable.
Objects use the same style but **never get a face** — Sort It asks "animal
or thing?", and a face is the cue that says animal. The countable star is
`shinyStar`; the plain geometric `star` stays as it is for Shapes, Patterns
and Dot to Dot, which teach its form.

### Sound

Effects are synthesised with WebAudio (a few shaped sine tones), not shipped as
files — nothing to download, and it keeps the app genuinely offline. They need
a real user gesture before iPadOS will let them make a sound, so the first
touch anywhere unlocks them. Sound effects can be turned off in settings.

**Instructions are silent by default.** No instruction speaks on its own:
the speaker button next to each one is the only thing that reads it, so a
session is quiet unless a child asks. A grown-up can flip "Read instructions
aloud" on in settings to have every prompt spoken automatically instead, for a
child too young to press the speaker on their own.

**Cheers are the one exception.** A right answer gets a short spoken "You got
it!", the celebration says its "Great job!" out loud, and a hint arrives with
"Here's a clue!" (all in `src/cheers.js`). Praise in a voice is most of what
makes a right answer feel good to a child who can't read the screen. Cheers go
quiet with "Sound effects" and have their own "Cheer out loud" switch.

**Every sentence is pre-recorded.** The voice a web app gets from
`speechSynthesis` on iPad is robotic (the natural Siri voices aren't
available to web pages), so all ~140 sentences the app can say are recorded
ahead of time in one warm neural voice — Kokoro's `af_heart`, a free,
Apache-licensed model run locally, no account or API key — and shipped as
small MP3s in `audio/voice/` (~1.3 MB, cached for offline like everything
else). `audio.js` plays them through the same WebAudio context as the sound
effects. **After adding or changing any spoken text, re-run:**

```bash
venv/bin/python tools/make_voice.py --model kokoro-v1.0.int8.onnx --voices voices-v1.0.bin
```

`tools/voice_lines.mjs` builds the sentence list from the games' own data
(prompt strings, art.js's lists, the tracing and dot-to-dot labels), and the
script header has the one-time setup. A sentence without a clip still
speaks, via `speechSynthesis` — just in the device voice — so a missed
re-record degrades quietly rather than going silent.

For that fallback, `chooseVoice()` prefers a downloaded Apple "Premium" /
"Enhanced" voice, then any voice labelled "Natural"/"Neural"/"Online" (the
modern Windows/Edge and Android/Chrome tiers), then a hardcoded list of
known-good classic voices. Pitch is tuned to 1.08 rather than pushed
higher: most engines pitch-shift by simple resampling rather than preserving
formants, so the further it sits from 1.0 the more "chipmunk" it sounds.

### Settings are behind a hold, not a tap

The gear in the top-right needs a **1.2 second press**. That is the entire
parent gate: trivial for an adult who's been told, and reliably beyond a toddler
who taps everything. It guards the sound toggles, the progress reset, and the
per-game switches below — not anything dangerous, since there's nothing
dangerous in the app.

### Turning individual games and toys off

Settings has a switch for each quiz game and each Free Play toy, letting a
grown-up trim the home screen down to just what they want their kid seeing
right now — useful for steering a child toward a skill they're working on,
or away from one they've outgrown. Off games/toys are stored in
`disabledGames`/`disabledToys` in localStorage (`src/state.js`'s
`isGameEnabled`/`setGameEnabled` and `isToyEnabled`/`setToyEnabled`); an id
**not** in the relevant map counts as enabled, so a game or toy added later
is never silently hidden by an old save. Both home-screen grids filter to
enabled entries and re-render the moment the settings sheet closes, so a
toggle takes effect immediately. If every game (or every toy) gets turned
off, that grid shows a short explanation instead of going blank.

### Players, stickers, progress and breaks

**Players.** Siblings sharing an iPad each get a player, picked by their
animal (never a name). The animal at the top left of home opens "Who's
playing?", where a child switches player and a grown-up adds one or changes
an age. Each player keeps their own age, stars, stickers, adaptive levels and
history; settings and the game/toy switches are the device's. Players are
removed in the grown-ups' settings. Saves from before players existed are
folded into a first player on load (`migrate()` in `src/state.js`).

**Sticker book.** Every 10 stars earns the next of 32 stickers, in a fixed
order (`src/stickers.js`). They're counted from lifetime stars, so nothing is
spent or lost. A session that earns one shows it on the celebration ("New
sticker!"). The book button on home shows the collection, with locked
stickers as silhouettes and a row of stars toward the next one.

**Progress page** (grown-ups' settings → See progress). For the current
player: sessions and minutes this week per game and toy, the level each
adaptive game has settled at, and a plain-words flag where the last few
finished sessions were all perfect ("Breezing through") or mostly needed hints
("Finding it tricky"). Built from a capped session log on the device.

**Break reminder** (off by default; 10, 15, 20 or 30 minutes). Only time on
screen counts, and 10 minutes away starts a fresh sitting. It never
interrupts a quiz round: a break that comes due mid-game waits for the
celebration. Over home or a toy it shows straight away. A child can't tap it
away; a grown-up holds the button for more time.

## Regenerating the icons

```bash
python tools/make_icons.py
```

Writes `icons/` from scratch using only the standard library (`zlib` + `struct`,
no Pillow). PNGs are needed because iPadOS's "Add to Home Screen" reads
`apple-touch-icon`, which doesn't accept SVG.

## Notes for later

- **Adding a quiz game**: drop a module in `src/games/`, export the same shape
  as the others (`id`, `title`, `color`, `rounds(age)`, `icon()`, `round(ctx)`),
  and add it to `src/games/index.js`.
- **Adding a free-play toy**: drop a module in `src/toys/`, export `id`,
  `title`, `color`, `icon()` and `mount(ctx)` (no `rounds`/`round` — a toy
  never ends), and add it to `src/toys/index.js`.
- **A game whose prompts are built from templates** (not plain quoted
  literals in `ctx.prompt('...')`) should list every sentence it can say in
  a `voiceLines()` method, so `tools/voice_lines.mjs` records them. Keep such
  a module free of browser-only imports (`audio.js` touches `window` at load);
  use `ctx.sfx` instead.
- **Either way**, re-run `tools/make_voice.py` if the new game says anything,
  and add the new file(s) to the `SHELL` list in
  `src/cache-manifest.js` (shared by `sw.js` and the offline-ready indicator —
  missing it there means the new game/toy silently isn't available offline,
  and the indicator won't catch it since it only counts what's *in* the list,
  not what's missing from it).
- **Tracing is single-stroke only.** Multi-stroke glyphs like `A` or `t` need a
  pen lift, which the drag model has no way to express. Adding them means
  teaching the game about stroke sequences first.
- **The service worker is cache-first**: anything in the cache is served
  from it with no network request at all. A deployed update installs as a
  new worker (fetching every file fresh into a new cache, bypassing the HTTP
  cache) and takes over; `src/offline.js` notices the takeover, and
  `main.js` reloads onto the new version the next time the child is on the
  home screen with nothing open on top. The app also checks for a new
  version each time it comes back to the foreground, since a home-screen
  app can stay open for days. **Bump `CACHE_NAME` in `src/cache-manifest.js`
  with every shipped change**: that byte change is what makes browsers see
  a new worker, and without it installed iPads never get the change. The
  Tests workflow fails a pull request that changes app files without it.
- Speech voice quality varies a lot by platform — iPadOS is good, Windows
  Chrome is robotic. Judge the audio on the actual target device.
- **`display: grid` silently breaks a percentage `height` on an `<svg>` child**
  (viewBox only, no width/height attributes) **in this browser — `display: flex`
  or a plain block container resolves the exact same percentage correctly.**
  Confirmed in isolation (a bare `width:400px;height:100px` box, no flex/grid
  tricks involved): `display:grid` gives the SVG its own oversized intrinsic
  size regardless of `place-items`/`align-items` (`center` and `stretch` both
  fail identically), while `display:flex` on the identical markup gives it the
  correct 100px. `.stage-figure` and `.sum-group` were both `display:grid` and
  both hit this — Counting's addition round (`.sum-row` > `.sum-group` > an SVG
  with `height:100%`) rendered each group at a runaway intrinsic size and
  swallowed the answer row underneath it; the *simple* (non-addition) round
  had the identical bug but it went unnoticed because a square container plus
  a square-ish sprite grid coincidentally produced the right size anyway. Fixed
  by switching both to `display:flex` with `align-items`/`justify-content:
  center`. `.choice`-card games (Shapes/Shadows/Patterns) use `display:grid`
  too but are safe *only* because their card is always square and their sprite
  viewBox is always 1:1 — that's a coincidence, not a guarantee, so don't copy
  their pattern for a new figure with a non-square viewBox.
- **`.overlay` (the celebration screen and the settings sheet) centers via
  auto margins on its first/last child, not `justify-content: center`.**
  Content taller than the viewport is common on a phone in landscape (confirmed
  at 812×375, the settings sheet is ~578px tall) — `justify-content: center`
  clips the overflow off the top with no way to scroll to it, while auto
  margins collapse to 0 once content doesn't fit and fall back to normal
  top-down scrolling. Don't "simplify" this back to `justify-content: center`.
- **Sprite names in `art.js` are one flat namespace** — animals, objects,
  scene props, geometric shapes and dress-up bodies all share one `SPRITES`
  table. `add()` now **throws on a duplicate name**, so you find out at the
  first page load rather than via a subtly wrong picture: a hand-drawn star
  with a face sat in this file fully dead for months, because the geometric
  `SHAPE_ART` star registered later under the same name and won. That's also
  why Dress-Up's bodies are `puff`/`sparkle` and not the more obvious
  `cloud`/`star` — both were already taken.
- **The topbar's icon-btn (back button / gear / age pill) shrinks from `--tap`
  (88px) to 64px below `max-height: 500px`** — a phone in landscape has only
  ~350-430px of total height, and a fixed 116px-tall topbar was eating a much
  bigger share of that than it does on the iPad this was tuned for. This is a
  deliberate, narrowly-scoped exception: `--tap`'s "never smaller than 88px"
  rule is about the child's actual answer/game buttons, and the topbar's back
  button and star track are parent-facing chrome the child doesn't
  deliberately target the way they do a `.choice` card. Don't lower `--tap`
  itself, and don't extend this shrink to anything the child actually plays
  with.
- **Drive's map zoom is sized from the container's pixel size, not a tile
  count.** `viewFor()` in `src/toys/drive.js` shows the smallest view of at
  least `VIEW_MIN_W` x `VIEW_MIN_H` map units with the container's exact
  aspect ratio, then tiles enough town to cover it — so one screen pixel is
  the same fraction of the map on every device, nothing letterboxes, and the
  zoom doesn't jump. (An earlier `bestGrid()` picked whichever tile grid's
  aspect best matched the container, which swung between one huge tile and
  several small ones as the available height shifted by a few dozen pixels.)
- **Every input has to survive a second touch.** Toddlers rest a palm on the
  glass or grip the iPad by its face, and iPadOS doesn't fire `click` for a
  tap made while any other touch is down — so buttons never use `click`
  directly: `el()`'s `onclick` goes through `onTap()` in `src/util.js`, which
  fires on that finger's own `pointerup`. Drags never keep a single
  `dragging` flag either (a stray finger's moves would hijack it and its
  lift would end the real drag): either key state by `e.pointerId` (Sort
  It, Balance, Drawing, Gears — each finger carries its own thing) or, for
  a single target like Drive's car, use `leadFinger()` from `src/util.js`,
  which follows whichever finger is actually moving.
- **Tests**: `node --test tests/*.test.mjs` (node 22, nothing to install).
  They cover the pure logic: adaptive levels, hints and the progress
  summary (`src/progress.js`), players and the save migration
  (`src/state.js`), maze generation, pattern building, the tracing waypoint
  advance, and that every spoken sentence has a clip and every file is in the
  offline cache list. They run on every pull request (`tests.yml`) and gate
  the deploy (`pages.yml`). Everything with a screen is still verified by
  driving the real app in a browser.
- **Accessibility**: every button has a spoken name (answer cards say what
  they show, colour swatches say their colour, toggles say whether they're
  on), the instruction is a live region so VoiceOver reads each new one,
  the star track reads "3 of 6 stars", and the celebration takes focus. The
  drag games (Mazes, Tracing, Sort It, Balance) aren't playable without a
  finger yet.
