// The rules of a run: the world and the digger, gravity state, air, gems, score, and how a run ends
// (all six gems, or void / no air). One step advances loose blocks in gravity's direction, the body,
// and the dig or place the mouse asked for.
import { AIR, BLOCKS, CRYSTAL, DIRT, GEM, GEMS, HOTBAR, SAND, STONE, TILE, VIEW, PLAYER, AIR_DRAIN, AIR_GAIN_GEM } from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const run = {
    mode: MODE_TITLE, time: 0, gems: 0, slot: 0,
    carried: { [DIRT]: 10, [SAND]: 6, [STONE]: 4, [CRYSTAL]: 0 },
    dug: 0, placed: 0, message: '', score: 0, air: 100,
    gravity: 1, // +1 down, -1 up
  };
  const camera = { x: 0, y: 0 };

  function reset() {
    world.generate();
    run.gravity = 1;
    world.state.gravity = 1;
    player.spawn(spawnColumn(), 1);
    Object.assign(run, { time: 0, gems: 0, slot: 0, carried: { [DIRT]: 10, [SAND]: 6, [STONE]: 4, [CRYSTAL]: 0 }, dug: 0, placed: 0, message: '', score: 0, air: 100, gravity: 1, mode: MODE_TITLE });
    follow(1);
  }

  /** A column of the bottom island near the middle, so the digger starts on solid ground. */
  function spawnColumn() {
    const middle = Math.floor(world.width / 2);
    for (let d = 0; d < world.width / 2; d += 1) {
      for (const x of [middle + d, middle - d]) {
        if (x >= 0 && x < world.width && world.state.surface[x] >= 0) return x;
      }
    }
    return middle;
  }

  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.4) * TILE - VIEW.width / 2;
    const ty = (b.y + 0.8) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function flipGravity() {
    if (run.mode !== MODE_PLAY) return;
    run.gravity = -run.gravity;
    world.state.gravity = run.gravity;
    run.message = run.gravity > 0 ? 'Gravity down' : 'Gravity up';
  }

  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    run.score += (id === GEM) ? 100 : 1;
    if (id === GEM) {
      run.gems += 1;
      run.air = Math.min(100, run.air + AIR_GAIN_GEM);
      run.message = run.gems === GEMS ? 'All flip-gems!' : `Flip-gem ${run.gems} of ${GEMS}`;
      if (run.gems === GEMS) run.mode = MODE_WON;
    } else if (id in run.carried) run.carried[id] += 1;
    return true;
  }

  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.carried[id] <= 0 || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    run.score += 2;
    return true;
  }

  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.air = Math.max(0, run.air - AIR_DRAIN * dt);
    if (run.air < 20 && run.air > 0) run.message = 'Low air!';
    if (run.air <= 0) { run.mode = MODE_LOST; run.message = 'Out of air'; }
    world.settle(dt, run.gravity);
    if (controls.flipGravity) flipGravity();
    if (player.update(dt, controls.move, controls.jump, run.gravity)) {
      run.mode = MODE_LOST; run.message = 'Burned in lava';
    }
    const b = player.body;
    // The void: off the side of the world, or out past its roof or floor, with nothing to land on.
    if (b.y + PLAYER.height > world.height + 1 || b.y < -1.5) {
      run.mode = MODE_LOST;
      run.message = run.gravity > 0 ? 'Fell into the void' : 'Slipped up into the void';
    }
    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) digAt(cell.x, cell.y);
    if (controls.place) placeAt(cell.x, cell.y);
    follow(0.12);
  }

  reset();
  run.mode = MODE_TITLE;
  return { world, player, run, camera, reset, step, follow, cellAt, digAt, placeAt, flipGravity, blockName: (id) => BLOCKS[id].name };
}
