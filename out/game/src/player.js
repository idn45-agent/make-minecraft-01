// The digger: an axis-aligned box with weight, coyote time and a buffered jump.
// Nothing here knows which way is down — every vertical test uses the gravity sign, so the
// same body walks the ground island and the underside of the hanging one.

import { PLAYER } from './config.js';

const EPS = 0.0001;

export function createPlayer(world) {
  const body = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gravity: 1,
    grounded: false,
    facing: 1,
    coyote: 0,
    buffer: 0,
    squash: 0,
    stride: 0,
    impact: 0,   // landing speed this frame, 0 when nothing landed
    head: 0,     // head-bump speed this frame
    bounces: 0,
  };

  /** Drop the digger onto the nearest surface for a gravity sign. */
  function spawn(column, gravitySign = 1) {
    const col = Math.max(1, Math.min(world.width - 2, column));
    body.gravity = gravitySign;
    body.x = col + 0.5 - PLAYER.width / 2;
    body.y = gravitySign > 0
      ? world.findSurface(col) - PLAYER.height - 0.02
      : world.findCeiling(col) + 1.02;
    body.vx = 0;
    body.vy = 0;
    body.grounded = false;
    body.coyote = 0;
    body.buffer = 0;
    body.squash = 0;
    body.impact = 0;
    body.head = 0;
  }

  /** True when the body's box at (bx, by) would overlap a solid tile. */
  function blocked(bx, by) {
    const x0 = Math.floor(bx + EPS);
    const x1 = Math.floor(bx + PLAYER.width - EPS);
    const y0 = Math.floor(by + EPS);
    const y1 = Math.floor(by + PLAYER.height - EPS);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.solid(x, y)) return true;
      }
    }
    return false;
  }

  function move(dt, input, gravitySign) {
    const g = gravitySign;
    body.gravity = g;
    body.impact = 0;
    body.head = 0;

    // Horizontal: firm on the ground, softer in the air. Let go and it coasts to a stop.
    const wanted = input.move * PLAYER.speed;
    const accel = (body.grounded ? PLAYER.runAccel : PLAYER.airAccel) * dt;
    const gap = wanted - body.vx;
    body.vx += gap > accel ? accel : gap < -accel ? -accel : gap;
    if (input.move === 0 && Math.abs(body.vx) < 0.4) body.vx *= 0.72;
    if (input.move !== 0) body.facing = input.move > 0 ? 1 : -1;

    // Jump: coyote grace out of a fall, and a press held for a moment before landing still counts.
    body.coyote = body.grounded ? PLAYER.coyote : Math.max(0, body.coyote - dt);
    body.buffer = input.jumpPressed ? PLAYER.buffer : Math.max(0, body.buffer - dt);
    if (body.buffer > 0 && body.coyote > 0) {
      body.vy = -g * PLAYER.jump;
      body.buffer = 0;
      body.coyote = 0;
      body.grounded = false;
      body.bounces += 1;
    }

    const dropping = body.vy * g > 0;
    body.vy += g * PLAYER.gravity * (dropping ? 1.4 : 1) * dt;
    if (body.vy > PLAYER.maxFall) body.vy = PLAYER.maxFall;
    else if (body.vy < -PLAYER.maxFall) body.vy = -PLAYER.maxFall;

    // Substep so a fast fall cannot tunnel through a one-tile floor.
    const peak = Math.max(Math.abs(body.vx), Math.abs(body.vy));
    const steps = Math.min(6, Math.max(1, Math.ceil((peak * dt) / 0.26)));
    const slice = dt / steps;
    const wasGrounded = body.grounded;
    body.grounded = false;

    for (let i = 0; i < steps; i += 1) {
      const nx = body.x + body.vx * slice;
      if (blocked(nx, body.y)) {
        body.x = body.vx > 0
          ? Math.floor(nx + PLAYER.width) - PLAYER.width - 0.002
          : Math.ceil(nx) + 0.002;
        body.vx = 0;
      } else {
        body.x = nx;
      }

      const ny = body.y + body.vy * slice;
      if (!blocked(body.x, ny)) {
        body.y = ny;
        continue;
      }
      if (body.vy * g > 0) {
        // Ran into the tile gravity pulls us toward: that is the floor.
        body.y = g > 0
          ? Math.floor(ny + PLAYER.height) - PLAYER.height - 0.002
          : Math.ceil(ny) + 0.002;
        body.grounded = true;
        body.impact = Math.max(body.impact, Math.abs(body.vy));
      } else {
        // Ran into the tile we are falling away from: that is the ceiling.
        body.y = g > 0
          ? Math.ceil(ny) + 0.002
          : Math.floor(ny + PLAYER.height) - PLAYER.height - 0.002;
        body.head = Math.abs(body.vy);
      }
      body.vy = 0;
    }

    if (body.grounded && !wasGrounded) body.squash = Math.min(1, body.impact / 20);
    body.squash = Math.max(0, body.squash - dt * 4.5);
    body.stride += Math.abs(body.vx) * dt * (body.grounded ? 1 : 0.35);
    if (body.grounded && Math.abs(body.vx) < 0.2) body.stride += dt * 0.6;
  }

  function center() {
    return { x: body.x + PLAYER.width / 2, y: body.y + PLAYER.height / 2 };
  }

  /** Is the cell's centre inside the digger's arm's length? */
  function inReach(cx, cy) {
    const c = center();
    return Math.hypot(cx + 0.5 - c.x, cy + 0.5 - c.y) <= PLAYER.reach;
  }

  /** Would a block filling this cell be inside the digger? */
  function coversCell(cx, cy) {
    return cx + 1 > body.x + 0.04 && cx < body.x + PLAYER.width - 0.04
      && cy + 1 > body.y + 0.04 && cy < body.y + PLAYER.height - 0.04;
  }

  return { body, spawn, move, center, inReach, coversCell };
}
