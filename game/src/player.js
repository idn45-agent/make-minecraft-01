// The digger: a box that walks, jumps and falls through the block grid. Gravity can point down or
// up, so the same body code handles both the bottom island and the upside-down top island.
import { LAVA, PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, gravity: 1 };

  function spawn(x, gravity = 1) {
    body.gravity = gravity;
    body.x = x + 0.5 - PLAYER.width / 2;
    if (gravity > 0) {
      const surface = world.state.surface[x];
      const row = surface >= 0 ? surface : world.topAt(x);
      body.y = row - PLAYER.height - 0.01;
    } else {
      body.y = world.bottomAt(x) + 1.01; // the top of the body just under the island's underside
    }
    body.vx = 0; body.vy = 0;
    body.onGround = false;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  function update(dt, move, jump, gravitySign) {
    body.gravity = gravitySign;
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    const g = gravitySign > 0 ? 1 : -1;
    if (jump && body.onGround) body.vy = -g * PLAYER.jump;
    body.vy += g * PLAYER.gravity * dt;
    if (body.vy > 28) body.vy = 28;
    if (body.vy < -30) body.vy = -30;

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx; else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) {
      body.y = ny;
    } else {
      const movingWithGravity = (g > 0 && body.vy > 0) || (g < 0 && body.vy < 0);
      if (movingWithGravity) {
        if (g > 0) {
          body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        } else {
          body.y = Math.ceil(ny);
        }
        body.onGround = true;
      } else {
        if (g > 0) body.y = Math.ceil(ny);
        else body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
      }
      body.vy = 0;
    }
    const fx = Math.floor(body.x + PLAYER.width / 2);
    const fy = Math.floor(body.y + PLAYER.height - 0.2);
    return world.get(fx, fy) === LAVA;
  }

  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, update, reaches, overlaps };
}
