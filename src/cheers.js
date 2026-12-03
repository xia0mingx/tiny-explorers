/* cheers.js — the short spoken lines that cheer a child on.

   Kept in a module of its own with no imports so tools/voice_lines.mjs can
   read the lists under plain node and record every line in the app's voice.
   Played through audio.js's cheer(), which only speaks when both "Sound
   effects" and "Cheer out loud" are on in the grown-ups settings. */

/** After a right answer, mid-session. Short, so they finish before the next
 *  round's prompt. */
export const ROUND_CHEERS = ['Yes!', 'You got it!', "That's it!", 'Nice one!', 'Brilliant!', 'Well spotted!'];

/** On the end-of-session celebration screen (also its big heading). */
export const PRAISE = ['Great job!', 'You did it!', 'Amazing!', 'Well done!',
                       'Super star!', 'Fantastic!', 'Hooray!'];

/** When the right answer starts to glow after a few wrong taps. */
export const HINT_CHEER = "Here's a clue!";

/** On the celebration screen when the session earned a sticker. */
export const STICKER_CHEER = 'You got a new sticker!';

/** When the grown-up's play-time limit is reached. */
export const BREAK_CHEER = 'Time for a break!';
