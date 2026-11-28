// Flipstone Quarry — tune sheet.
// Everything the run is balanced on lives here: tile metrics, the block ledger,
// the quarry size, the digger's physics and the flip economy.

export const VIEW = Object.freeze({ width: 1280, height: 720 });
export const TILE = 30;
export const STEP = 1 / 60;
export const WORLD = Object.freeze({ width: 112, height: 44 });

export const MODE = Object.freeze({
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  WON: 'won',
  LOST: 'lost',
});

// ---- block ledger -----------------------------------------------------------
// Row order defines the id, so the first row must stay empty air.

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

/** Build a block row: label, fill, rim, whether it blocks the digger, whether it falls, points. */
const row = (name, color, edge, solid, loose, score, crumb, extra = {}) =>
  ({ name, color, edge, solid, loose, score, crumb, ...extra });

export const BLOCKS = Object.freeze([
  row('Air', '', '', false, false, 0, '#ffffff'),
  row('Turf', '#8a5a37', '#4f9f45', true, false, 1, '#5ea64c', { turf: true }),
  row('Dirt', '#8a5a37', '#a9754d', true, false, 1, '#8a5a37'),
  row('Quarry stone', '#6d7482', '#8d95a4', true, false, 2, '#7c8493'),
  row('Sand', '#d6bd75', '#f0dda2', true, true, 3, '#e3cc8a'),
  row('Gravel', '#8b8781', '#aaa59d', true, true, 3, '#9c978f'),
  row('Crystal', '#8f4fe0', '#d6aaff', true, false, 30, '#c58bff'),
  row('Flipstone', '#23b8b2', '#8ffcf1', true, false, 45, '#66f0e4'),
  row('Flip-gem', '#f5b93f', '#fff2ad', true, false, 150, '#ffe27a'),
  row('Lava', '#e2571f', '#ffb347', false, false, 0, '#ff8a3d'),
  row('Bedrock', '#2b2e3a', '#4a5064', true, false, 0, '#3a3f4f'),
]);

// ---- the objective ----------------------------------------------------------

export const GEMS_BELOW = 4;
export const GEMS = 7;
export const GEMS_ABOVE = GEMS - GEMS_BELOW;
export const HEARTS = 3;

// ---- inventory --------------------------------------------------------------

export const HOTBAR = Object.freeze([DIRT, SAND, STONE, CRYSTAL]);
export const START_CARRIED = Object.freeze({ [DIRT]: 14, [SAND]: 6, [STONE]: 6, [CRYSTAL]: 0 });

// ---- the digger -------------------------------------------------------------

export const PLAYER = Object.freeze({
  width: 0.72,
  height: 1.66,
  speed: 7.6,
  jump: 13.4,
  gravity: 42,
  maxFall: 38,
  reach: 6.4,
  coyote: 0.09,
  buffer: 0.12,
  runAccel: 96,
  airAccel: 58,
});

// ---- the flip economy -------------------------------------------------------

export const FLIP = Object.freeze({ max: 3, recharge: 3.4, cooldown: 0.25, boost: 3 });

// ---- chrome -----------------------------------------------------------------

export const BEST_KEY = 'flipstone-quarry:best:v1';
export const HINT = 'Press G to flip gravity';
export const FLIP_BTN = Object.freeze({ x: VIEW.width - 238, y: 14, w: 224, h: 78 });
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
