// The scenes behind ?shot=start|play|end. Each one resets the world from the seed and plays the
// real rules forward with the real controls, so a seed always gives the same frame.
//   start: the title screen over a generated world.
//   play:  a dug chamber with blocks placed, a flip-gem taken, gravity flipped, the digger
//          hanging from the underside of the top island with the bottom island in view.
//   end:   the digger dropped off the world's edge into the void, with the lost card over it.
import { GEM, STEP } from './config.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE } from './game.js';

const IDLE = { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 }, flipGravity: false };

function play(game, seconds, controls = {}) {
  for (let t = 0; t < seconds; t += STEP) game.step(STEP, { ...IDLE, ...controls });
}

/** Dig the two cells under the digger and drop one tile. */
function digDown(game) {
  const b = game.player.body;
  const y = Math.floor(b.y + (game.run.gravity > 0 ? 1.75 : -0.1));
  game.digAt(Math.floor(b.x), y);
  game.digAt(Math.floor(b.x + 0.74), y);
  play(game, 0.32);
}

/** Walk toward `targetX` with the given gravity, hopping over whatever is in the way. */
function walkTo(game, targetX, seconds = 4) {
  for (let t = 0; t < seconds; t += STEP) {
    const dx = targetX - (game.player.body.x + 0.37);
    if (Math.abs(dx) < 0.45) break;
    game.step(STEP, { ...IDLE, move: dx > 0 ? 1 : -1, jump: Math.abs(dx) < 6 });
  }
}

/** The flip-gem buried in the bottom island nearest the digger's column. */
function belowGem(game) {
  const body = game.player.body;
  const buried = game.world.state.gems
    .filter(([x, y]) => y > body.y + 2 && game.world.get(x, y) === GEM)
    .sort((p, q) => Math.abs(p[0] - body.x) - Math.abs(q[0] - body.x));
  return buried[0] ?? null;
}

export function stageShot(name, game) {
  game.reset();
  if (name !== 'play' && name !== 'end') {
    game.run.mode = MODE_TITLE;
    play(game, 0.6);
    return 0;
  }

  game.run.mode = MODE_PLAY;
  play(game, 0.6);

  if (name === 'end') {
    // Dig down after a buried gem for real, then let the air run out: the run ends underground.
    const spot = belowGem(game);
    if (spot) {
      walkTo(game, spot[0], 6);
      for (let i = 0; i < 60 && game.player.body.y + 1.7 < spot[1]; i += 1) digDown(game);
      play(game, 0.25);
      if (game.world.get(spot[0], spot[1]) === GEM) game.digAt(spot[0], spot[1]);
    }
    game.run.air = 0.3;
    play(game, 0.4);
    game.run.time = 112;
    return 0;
  }

  // Dig down toward the nearest gem buried in the bottom island.
  const spot = belowGem(game);
  if (spot) {
    const [gx, gy] = spot;
    walkTo(game, gx, 6);
    for (let i = 0; i < 40 && Math.floor(game.player.body.y + 1.7) < gy; i += 1) digDown(game);
    play(game, 0.3);
    if (game.world.get(gx, gy) === GEM) game.digAt(gx, gy);
    walkTo(game, gx + 2, 2);
  }
  // Open a small room beside the digger, then build in it, so the frame shows placing too.
  const b = game.player.body;
  const dir = b.facing > 0 ? 1 : -1;
  for (let dx = 1; dx <= 2; dx += 1) {
    game.digAt(Math.floor(b.x + 0.37) + dir * dx, Math.floor(b.y));
    game.digAt(Math.floor(b.x + 0.37) + dir * dx, Math.floor(b.y + 1));
  }
  game.run.slot = 0;
  game.placeAt(Math.floor(b.x + 0.37) + dir * 2, Math.floor(b.y + 1));
  game.run.slot = 2;
  game.placeAt(Math.floor(b.x + 0.37) + dir * 2, Math.floor(b.y));

  // Flip gravity and let the digger fall up until it lands on the island's underside.
  game.flipGravity();
  for (let t = 0; t < 3; t += STEP) {
    game.step(STEP, IDLE);
    if (game.player.body.onGround) break;
  }
  play(game, 0.4);
  game.run.time = 58;
  game.run.message = `Flip-gem ${game.run.gems} of 6`;
  return 0;
}
