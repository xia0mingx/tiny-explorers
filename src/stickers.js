/* stickers.js — the sticker book's contents.

   Every STARS_PER_STICKER stars (state.js) a player earns the next sticker
   in this list, in this order. Stickers are counted from lifetime stars, so
   nothing is ever spent or lost — earning is all there is. The order mixes
   animals and things so the first few stickers are a varied, exciting set.

   Locked stickers show in the book as silhouettes (art.js's toSilhouette),
   so a child can see the shape of what's coming next. */

export const STICKERS = [
  { sprite: 'bunny', color: '#ffa9e7' }, { sprite: 'balloon', color: '#ff6b8a' },
  { sprite: 'lion', color: '#ffc93c' }, { sprite: 'cupcake', color: '#ff8fab' },
  { sprite: 'frog', color: '#8ee36b' }, { sprite: 'sun', color: '#ffc93c' },
  { sprite: 'elephant', color: '#a9b8d6' }, { sprite: 'icecream', color: '#ffa9e7' },
  { sprite: 'penguin', color: '#5b6b8c' }, { sprite: 'train', color: '#6cc0ff' },
  { sprite: 'fox', color: '#ff9770' }, { sprite: 'strawberry', color: '#ff6b8a' },
  { sprite: 'owl', color: '#b08a5a' }, { sprite: 'bus', color: '#ffc93c' },
  { sprite: 'turtle', color: '#5fd6a4' }, { sprite: 'flower', color: '#b79bff' },
  { sprite: 'cat', color: '#ffa62b' }, { sprite: 'house', color: '#ff9770' },
  { sprite: 'bee', color: '#ffc93c' }, { sprite: 'apple', color: '#ff6b8a' },
  { sprite: 'dog', color: '#d9a066' }, { sprite: 'tree', color: '#5fbf4a' },
  { sprite: 'fish', color: '#5ec8d8' }, { sprite: 'shinyStar', color: '#ffc93c' },
  { sprite: 'pig', color: '#ffa9c0' }, { sprite: 'mushroom', color: '#ff6b8a' },
  { sprite: 'duck', color: '#ffd23f' }, { sprite: 'bird', color: '#6cc0ff' },
  { sprite: 'mouse', color: '#b8b8c8' }, { sprite: 'cloud', color: '#ffffff' },
  { sprite: 'bear', color: '#b08a5a' }, { sprite: 'butterfly', color: '#b79bff' },
];
