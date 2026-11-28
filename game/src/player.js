// The digger: a small box with weight, a coyote-time jump and a body that is happy in
// either direction of gravity. The same code walks the floor island and the ceiling.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = {
    x: 0, y: 0, vx: 0, vy: 0,
    onGround: false, gravity: 1, facing: 1,
    coyote: 0, buffer: 0, squash: 0, stepPhase: 0,
    landed: 0, head: 0, jumps: 0,
  };

  function spawn(column, gravitySign = 1) {
    const x = Math.max(1, Math.min(world.width - 2, column));
    body.gravity = gravitySign;
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = gravitySign > 0
      ? world.findSurface(x) - PLAYER.height - 0.02
      : world.findCeiling(x) + 1.02;
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
    body.coyote = 0;
    body.buffer = 0;
    body.squash = 0;
    body.landed = 0;
    body.head = 0;
  }

  function blocked(bx, by) {
    const x0 = Math.floor(bx + 0.0001);
    const x1 = Math.floor(bx + PLAYER.width - 0.0001);
    const y0 = Math.floor(by + 0.0001);
    const y1 = Math.floor(by + PLAYER.height - 0.0001);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.solid(x, y)) return true;
      }
    }
    return false;
  }

  function update(dt, controls, gravitySign) {
    const g = gravitySign;
    body.gravity = g;
    body.landed = 0;
    body.head = 0;

    // Run: snappy on the ground, a little floatier in the air.
    const target = controls.move * PLAYER.speed;
    const accel = (body.onGround ? 96 : 58) * dt;
    const delta = target - body.vx;
    body.vx += Math.max(-accel, Math.min(accel, delta));
    if (controls.move === 0 && Math.abs(body.vx) < 0.4) body.vx *= 0.72;
    if (controls.move !== 0) body.facing = controls.move > 0 ? 1 : -1;

    // Jump with coyote time and a buffered press, so a jump a frame early still counts.
    body.coyote = body.onGround ? PLAYER.coyote : Math.max(0, body.coyote - dt);
    body.buffer = controls.jumpPressed ? PLAYER.buffer : Math.max(0, body.buffer - dt);
    if (body.buffer > 0 && body.coyote > 0) {
      body.vy = -g * PLAYER.jump;
      body.buffer = 0;
      body.coyote = 0;
      body.onGround = false;
      body.jumps += 1;
    }

    const falling = body.vy * g > 0;
    body.vy += g * PLAYER.gravity * (falling ? 1.4 : 1) * dt;
    body.vy = Math.max(-PLAYER.maxFall, Math.min(PLAYER.maxFall, body.vy));

    const speed = Math.max(Math.abs(body.vx), Math.abs(body.vy));
    const steps = Math.min(6, Math.max(1, Math.ceil((speed * dt) / 0.26)));
    const sdt = dt / steps;
    const wasGround = body.onGround;
    body.onGround = false;

    for (let i = 0; i < steps; i += 1) {
      // Horizontal first, then vertical: the classic order, so a corner never traps the body.
      const nx = body.x + body.vx * sdt;
      if (!blocked(nx, body.y)) {
        body.x = nx;
      } else {
        if (body.vx > 0) body.x = Math.floor(nx + PLAYER.width) - PLAYER.width - 0.002;
        else body.x = Math.ceil(nx) + 0.002;
        body.vx = 0;
      }

      const ny = body.y + body.vy * sdt;
      if (!blocked(body.x, ny)) {
        body.y = ny;
      } else {
        const intoFloor = body.vy * g > 0;
        if (intoFloor) {
          body.y = g > 0
            ? Math.floor(ny + PLAYER.height) - PLAYER.height - 0.002
            : Math.ceil(ny) + 0.002;
          body.onGround = true;
          body.landed = Math.max(body.landed, Math.abs(body.vy));
        } else {
          body.y = g > 0
            ? Math.ceil(ny) + 0.002
            : Math.floor(ny + PLAYER.height) - PLAYER.height - 0.002;
          body.head = Math.abs(body.vy);
        }
        body.vy = 0;
      }
    }

    if (body.onGround && !wasGround) body.squash = Math.min(1, body.landed / 20);
    body.squash = Math.max(0, body.squash - dt * 4.5);
    body.stepPhase += Math.abs(body.vx) * dt * (body.onGround ? 1 : 0.35);
    if (Math.abs(body.vx) < 0.2 && body.onGround) body.stepPhase += dt * 0.6;
  }

  function center() {
    return { x: body.x + PLAYER.width / 2, y: body.y + PLAYER.height / 2 };
  }

  function reaches(cx, cy) {
    const c = center();
    return Math.hypot(cx + 0.5 - c.x, cy + 0.5 - c.y) <= PLAYER.reach;
  }

  // True when a block placed at this cell would be inside the digger.
  function overlaps(cx, cy) {
    return cx + 1 > body.x + 0.04 && cx < body.x + PLAYER.width - 0.04
      && cy + 1 > body.y + 0.04 && cy < body.y + PLAYER.height - 0.04;
  }

  return { body, spawn, update, reaches, overlaps, center };
}
