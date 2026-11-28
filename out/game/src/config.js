// Flipstone Quarry — every number the game is tuned by, in one place.
// Length is in tiles, time in seconds, and gravity is a sign: +1 pulls down, -1 pulls up.

export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const TILE = 30;
export const WORLD = { width: 112, height: 44 };

export const MODE = Object.freeze({ TITLE: 'title', PLAY: 'play', PAUSED: 'paused', WON: 'won', LOST: 'lost' });

// Block ids. Air is 0 so a cleared cell reads as empty in the typed grid.
export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const GRAVEL = 5;
export const CRYSTAL = 6;
export const FLIPSTONE = 7;
export const GEM = 8;
export const LAVA = 9;
export const BEDROCK = 10;

export const BLOCKS = [
  { name: 'Air', color: '', edge: '', solid: false, loose: false, score: 0, crumb: '#ffffff' },
  { name: 'Turf', color: '#8a5a37', edge: '#4f9f45', solid: true, loose: false, score: 1, crumb: '#5ea64c', turf: true },
  { name: 'Dirt', color: '#8a5a37', edge: '#a9754d', solid: true, loose: false, score: 1, crumb: '#8a5a37' },
  { name: 'Quarry stone', color: '#6d7482', edge: '#8d95a4', solid: true, loose: false, score: 2, crumb: '#7c8493' },
  { name: 'Sand', color: '#d6bd75', edge: '#f0dda2', solid: true, loose: true, score: 3, crumb: '#e3cc8a' },
  { name: 'Gravel', color: '#8b8781', edge: '#aaa59d', solid: true, loose: true, score: 3, crumb: '#9c978f' },
  { name: 'Crystal', color: '#8f4fe0', edge: '#d6aaff', solid: true, loose: false, score: 30, crumb: '#c58bff' },
  { name: 'Flipstone', color: '#23b8b2', edge: '#8ffcf1', solid: true, loose: false, score: 45, crumb: '#66f0e4' },
  { name: 'Flip-gem', color: '#f5b93f', edge: '#fff2ad', solid: true, loose: false, score: 150, crumb: '#ffe27a' },
  { name: 'Lava', color: '#e2571f', edge: '#ffb347', solid: false, loose: false, score: 0, crumb: '#ff8a3d' },
  { name: 'Bedrock', color: '#2b2e3a', edge: '#4a5064', solid: true, loose: false, score: 0, crumb: '#3a3f4f' },
];

// The run: seven gems, four buried in the floor island, three in the hanging one.
export const GEMS = 7;
export const GEMS_BELOW = 4;
export const GEMS_ABOVE = GEMS - GEMS_BELOW;
export const HEARTS = 3;

// What the hotbar holds. Crystal is both treasure and a build material.
export const HOTBAR = [DIRT, SAND, STONE, CRYSTAL];
export const START_CARRIED = { [DIRT]: 14, [SAND]: 6, [STONE]: 6, [CRYSTAL]: 0 };

// The digger. Speed is tiles a second; jump is tiles a second of launch.
export const PLAYER = {
  width: 0.72, height: 1.66,
  speed: 7.6, jump: 13.4, gravity: 42, maxFall: 38,
  reach: 6.4, coyote: 0.09, buffer: 0.12,
};

// Flipping is a resource: three charges, one back every few seconds, and flipstone gives one at once.
export const FLIP = { max: 3, recharge: 3.4, cooldown: 0.25, boost: 3 };

export const BEST_KEY = 'flipstone-quarry:best:v1';
export const HINT = 'Press G to flip gravity';
export const FLIP_BTN = { x: VIEW.width - 238, y: 14, w: 224, h: 78 };
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
