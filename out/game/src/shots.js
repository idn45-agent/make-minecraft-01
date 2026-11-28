// The three captured scenes. Each starts from a fresh seed and is then driven through the same
// functions a mouse and keyboard would call, so a screenshot always shows a real game state.
//   start — the title card over a quarry at dawn.
//   play  — gravity up, the digger hanging under the island, a mined shaft and two new bricks.
//   end   — a flip into open sky, and the run lost to the void.

import { AIR, MODE, STONE, TILE, VIEW } from './config.js';

const DT = 1 / 60;

// Neutral controls: let time pass without touching anything.
const STILL = {
  move: 0,
  jumpPressed: false,
  jumpHeld: false,
  digPressed: false,
  digHeld: false,
  placePressed: false,
  placeHeld: false,
  flip: 0,
  slot: -1,
  wheel: 0,
  mouse: { x: VIEW.width / 2, y: VIEW.height / 2 },
};

function advance(game, seconds) {
  const steps = Math.max(1, Math.round(seconds / DT));
  for (let i = 0; i < steps; i += 1) game.step(DT, STILL);
}

/** Place the digger's box so its feet sit at (x, y) with no velocity. */
function pose(game, x, y) {
  const b = game.player.body;
  b.x = x;
  b.y = y;
  b.vx = 0;
  b.vy = 0;
  b.grounded = true;
}

function lookAt(game, x, y) {
  const maxX = Math.max(0, game.world.width * TILE - VIEW.width);
  const maxY = Math.max(0, game.world.height * TILE - VIEW.height);
  game.camera.x = Math.max(0, Math.min(maxX, x));
  game.camera.y = Math.max(0, Math.min(maxY, y));
}

/** Cut a pocket beside a buried gem, stand in it, and pull the gem out. */
function popGem(game, gx, gy) {
  game.world.put(gx - 1, gy - 1, AIR);
  game.world.put(gx - 1, gy, AIR);
  game.world.put(gx - 1, gy + 1, AIR);
  pose(game, gx - 0.86, gy + 0.08);
  return game.digAt(gx, gy);
}

export function stageShot(name, game) {
  game.reset();

  if (name === 'start') {
    game.run.mode = MODE.TITLE;
    game.run.time = 6.4;
    lookAt(game, game.camera.x, Math.min(game.camera.y + 30, 600));
    return { mouse: { x: VIEW.width * 0.64, y: VIEW.height * 0.42 } };
  }

  game.begin();

  // Bank two ground gems first so the HUD reads like a run already in progress.
  const groundGems = game.world.state.gems.filter(([, y]) => y > 24).slice(0, 2);
  for (const [gx, gy] of groundGems) popGem(game, gx, gy);

  if (name === 'end') {
    game.run.score += 180;
    game.run.hearts = 1;
    game.player.spawn(3, 1);
    advance(game, 0.35);
    game.flip();
    advance(game, 2.1);
    if (game.run.mode !== MODE.LOST) game.damage('The void took you');
    // Clear the damage wash so the card is readable rather than a red slab.
    game.camera.flash = 0;
    game.camera.shake = 0;
    game.run.time = 148;
    game.fx.texts.length = 0; // score pop-ups from the setup would clutter the card
    lookAt(game, 3 * TILE + 240, 216);
    return { mouse: { x: VIEW.width * 0.7, y: VIEW.height * 0.3 } };
  }

  // play: pick a flip-gem inside the hanging island, flip, and hang beneath it.
  const player = game.player;
  const hangingGems = game.world.state.gems.filter(([, y]) => y < 20);
  const gapTo = (gx, gy) => {
    const under = game.world.findCeiling(gx - 1);
    return Math.hypot(1, under + 1.85 - (gy + 0.5));
  };
  const rank = ([gx, gy]) => gapTo(gx, gy) + Math.abs(gx - game.world.spawn.x) * 0.03;
  const target = hangingGems.filter(([gx, gy]) => gapTo(gx, gy) < 6.2).sort((a, b) => rank(a) - rank(b))[0]
    ?? hangingGems.sort((a, b) => rank(a) - rank(b))[0]
    ?? [game.world.spawn.x, 13];
  const gx = target[0];
  const ceiling = game.world.findCeiling(gx);

  game.flip();
  player.spawn(gx - 1, -1);
  advance(game, 0.3);

  // Two bricks first: a shelf against the ceiling at the digger's head height.
  game.run.slot = 2;
  game.placeAt(gx, ceiling + 1);
  game.placeAt(gx + 1, ceiling + 1);

  // Then a shaft straight up into the island, aimed at the gem.
  for (let depth = 0; depth < 5; depth += 1) {
    game.digAt(gx, ceiling - depth);
    game.digAt(gx + 1, ceiling - depth);
  }

  // Park the aim bracket on readable rock beside the shaft.
  let aim = { x: gx + 2, y: ceiling + 1 };
  outer: for (let dx = 1; dx <= 5; dx += 1) {
    for (let dy = -3; dy <= 1; dy += 1) {
      if (game.world.get(gx + dx, ceiling + dy) === STONE) {
        aim = { x: gx + dx, y: ceiling + dy };
        break outer;
      }
    }
  }

  game.run.time = 103;
  game.run.score += 265;
  game.run.charges = 3;
  game.run.chargeClock = 0;
  game.run.message = 'Gravity up — mine the island from below';
  game.run.messageTime = 2.4;
  game.run.banner = 1.1;
  game.camera.flash = 0;
  game.camera.shake = 0;
  game.fx.texts.length = 0; // keep the frame's labels to the ones the scene means to show

  // Frame the whole chasm: hanging island above, ground island below.
  const px = (player.body.x + 0.36) * TILE;
  lookAt(game, px - VIEW.width / 2, 288);

  return {
    mouse: {
      x: (aim.x + 0.5) * TILE - game.camera.x,
      y: (aim.y + 0.5) * TILE - game.camera.y,
    },
  };
}
