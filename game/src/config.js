// Every tuning number of Flipstone Quarry in one place. Tiles are the unit of length; seconds the
// unit of time. Gravity can point down (normal) or up (flipped).
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const TILE = 32;
export const WORLD = { width: 80, height: 36 };
export const GEMS = 6;
export const GEMS_BELOW = 3;
export const GEMS_ABOVE = 3;
export const AIR_DRAIN = 1.12;
export const AIR_GAIN_GEM = 28;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const CRYSTAL = 5;
export const GEM = 6;
export const LAVA = 7;
export const BEDROCK = 8;

export const BLOCKS = [
  { name: 'Air', color: null, solid: false, loose: false },
  { name: 'Grass', color: '#3fa84a', solid: true, loose: false },
  { name: 'Dirt', color: '#8b5a33', solid: true, loose: false },
  { name: 'Stone', color: '#7a7f88', solid: true, loose: false },
  { name: 'Sand', color: '#d6be72', solid: true, loose: true },
  { name: 'Crystal', color: '#9b5cff', solid: true, loose: true },
  { name: 'Flip-gem', color: '#43e0d1', solid: true, loose: false },
  { name: 'Lava', color: '#e2541c', solid: false, loose: false },
  { name: 'Bedrock', color: '#2c2d33', solid: true, loose: false },
];

export const HOTBAR = [DIRT, SAND, STONE];
export const PLAYER = { width: 0.75, height: 1.7, speed: 6.5, jump: 12.5, gravity: 34, reach: 5.5 };
export const BEST_KEY = 'flipstone-quarry-best';
export const GRAVITY_BTN = { x: VIEW.width - 160, y: 16, w: 144, h: 44 };
export const TWIST_HINT = 'Press G to flip gravity';