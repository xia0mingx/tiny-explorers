/* The game roster, in the order they appear on the home screen — roughly
   easiest-to-hardest for a young child, and alternating tap-based games with
   drag-based ones so a session doesn't demand the same motor skill throughout. */

import counting from './counting.js';
import shapes from './shapes.js';
import patterns from './patterns.js';
import shadows from './shadows.js';
import tracing from './tracing.js';
import differences from './differences.js';
import maze from './maze.js';
import balance from './balance.js';
import sortIt from './sortIt.js';
import colors from './colors.js';
import sizes from './sizes.js';
import letters from './letters.js';
import memory from './memory.js';
import feelings from './feelings.js';
import bee from './bee.js';

export const GAMES = [counting, shapes, colors, sizes, shadows, feelings, letters, patterns, memory,
                      tracing, maze, bee, differences, sortIt, balance];
