// The three screenshot scenes, staged with the game's real rules: ?shot=start, ?shot=play,
// ?shot=end. Each one begins from a fresh seed, then plays blocks and digs through the same
// functions a mouse would call, so what the camera captures is a real state of the run.
//   start: the title card over the quarry at dawn.
//   play:  gravity up, the digger hanging from the hanging island, a hole mined overhead and
//          two bricks already placed along the ceiling.
//   end:   a flip over the open sky, and the run lost to the void.
import { AIR, MODE, STONE, TILE, VIEW } from './config.js';

const DT = 1 / 60;
const IDLE = {
  move: 0,
  jumpPressed: false,
  jumpHeld: false,
  digHeld: false,
  digPressed: false,
  placeHeld: false,
  placePressed: false,
  flip: 0,
  slot: -1,
  wheel: 0,
  mouse: { x: VIEW.width / 2, y: VIEW.height / 2 },
};

function runSteps(game, seconds) {
  const steps = Math.max(1, Math.round(seconds / DT));
  for (let i = 0; i < steps; i += 1) game.step(DT, IDLE);
}

function stand(game, x, y) {
  const b = game.player.body;
  b.x = x;
  b.y = y;
  b.vx = 0;
  b.vy = 0;
  b.onGround = true;
}

function frameCamera(game, x, y) {
  const maxX = Math.max(0, game.world.width * TILE - VIEW.width);
  const maxY = Math.max(0, game.world.height * TILE - VIEW.height);
  game.camera.x = Math.max(0, Math.min(maxX, x));
  game.camera.y = Math.max(0, Math.min(maxY, y));
}

// Dig a gem out of the rock by standing in a two-cell pocket beside it.
function takeGem(game, gx, gy) {
  for (let dy = 0; dy <= 1; dy += 1) game.world.set(gx - 1, gy + dy, AIR);
  game.world.set(gx - 1, gy - 1, AIR);
  stand(game, gx - 0.86, gy + 0.08);
  return game.digAt(gx, gy);
}

export function stageShot(name, game) {
  game.reset();

  if (name === 'start') {
    game.run.mode = MODE.TITLE;
    game.run.time = 6.4;
    frameCamera(game, game.camera.x, Math.min(game.camera.y + 30, 600));
    return { mouse: { x: VIEW.width * 0.64, y: VIEW.height * 0.42 } };
  }

  game.begin();

  // Two floor gems first: the HUD should read like a run in progress.
  const floorGems = game.world.state.gems.filter(([, y]) => y > 24).slice(0, 2);
  for (const [gx, gy] of floorGems) takeGem(game, gx, gy);

  if (name === 'end') {
    game.run.score += 180;
    game.run.hearts = 1;
    game.player.spawn(3, 1);
    runSteps(game, 0.35);
    game.flip();
    runSteps(game, 2.1);
    if (game.run.mode !== MODE.LOST) game.damage('The void took you');
    // Clear the damage flash and shake so the card reads instead of a red wash.
    game.camera.flash = 0;
    game.camera.shake = 0;
    game.run.time = 148;
    frameCamera(game, 3 * TILE + 240, 216);
    return { mouse: { x: VIEW.width * 0.7, y: VIEW.height * 0.3 } };
  }

  // play: choose a flip-gem in the hanging island, flip, and hang beneath the ceiling over it.
  const player = game.player;
  const reach = (gx, gy) => {
    const under = game.world.findCeiling(gx - 1) ?? 18;
    return Math.hypot(1, under + 1.85 - (gy + 0.5));
  };
  const hangingGems = game.world.state.gems.filter(([, y]) => y < 20);
  const cost = ([gx, gy]) => reach(gx, gy) + Math.abs(gx - game.world.spawn.x) * 0.03;
  const pickup = hangingGems
    .filter(([gx, gy]) => reach(gx, gy) < 6.2)
    .sort((a, b) => cost(a) - cost(b))[0]
    ?? hangingGems.sort((a, b) => cost(a) - cost(b))[0]
    ?? [game.world.spawn.x, 13];
  const gx = pickup[0];
  const ceiling = game.world.findCeiling(gx);

  game.flip();
  player.spawn(gx - 1, -1);
  runSteps(game, 0.3);

  // Two bricks first: a shelf along the ceiling, at the digger's head height.
  game.run.slot = 2;
  game.placeAt(gx, ceiling + 1);
  game.placeAt(gx + 1, ceiling + 1);

  // Mine a shaft up into the hanging island, straight at the gem.
  for (let depth = 0; depth < 5; depth += 1) {
    game.digAt(gx, ceiling - depth);
    game.digAt(gx + 1, ceiling - depth);
  }

  // Leave a readable aiming bracket on the rock beside the shaft.
  let aim = { x: gx + 2, y: ceiling + 1 };
  for (let dx = 1; dx <= 5; dx += 1) {
    for (let dy = -3; dy <= 1; dy += 1) {
      if (game.world.get(gx + dx, ceiling + dy) === STONE) {
        aim = { x: gx + dx, y: ceiling + dy };
        dx = 9;
        break;
      }
    }
  }

  game.run.time = 103;
  game.run.score += 265;
  game.run.charges = 3;
  game.run.chargeClock = 0;
  game.run.message = 'Gravity up — mine the island from below';
  game.run.messageTime = 2.4;
  // Keep the flip banner on screen but drop the white flash so the palette stays readable.
  game.run.flipBannerTime = 1.1;
  game.camera.flash = 0;
  game.camera.shake = 0;

  // Frame the whole chasm: hanging island above, floor island below.
  const px = (player.body.x + 0.36) * TILE;
  frameCamera(game, px - VIEW.width / 2, 288);

  return {
    mouse: {
      x: (aim.x + 0.5) * TILE - game.camera.x,
      y: (aim.y + 0.5) * TILE - game.camera.y,
    },
  };
}
