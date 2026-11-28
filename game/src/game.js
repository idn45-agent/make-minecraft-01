// One run of Flipstone Quarry: the quarry, the digger, the score, and the two ways it ends.
//
// The twist lives here. Flipping turns gravity over for the digger and for every loose block at
// once, so the hanging island becomes a walkable floor, the ground island becomes a ceiling to
// mine from below, and a shelf of sand overhead becomes a rockslide. Flips are spent from a
// three-charge meter that refills slowly — and instantly whenever a flip-gem or flipstone breaks.

import {
  AIR, BEDROCK, BLOCKS, CRYSTAL, FLIP, FLIPSTONE, GEM, GEMS, HEARTS, HOTBAR, LAVA,
  MODE, PLAYER, START_CARRIED, TILE, VIEW,
} from './config.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';
import { sfx } from './audio.js';

const SETTLE_EVERY = 0.085;
const TOAST_LIFE = 2.6;
const BIT_CAP = 360;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const camera = { x: 0, y: 0, shake: 0, flash: 0, flashColor: '255,240,200' };
  const fx = { bits: [], texts: [] };

  const run = {
    mode: MODE.TITLE,
    time: 0,
    score: 0,
    gems: 0,
    hearts: HEARTS,
    charges: FLIP.max,
    chargeClock: 0,
    cooldown: 0,
    invuln: 0,
    slot: 0,
    carried: { ...START_CARRIED },
    dug: 0,
    placed: 0,
    gravity: 1,
    flips: 0,
    banner: 0,
    message: '',
    messageTime: 0,
    cause: '',
    bonus: 0,
    settleClock: 0,
    digClock: 0,
    placeClock: 0,
    deepest: 0,
  };

  // ---------------------------------------------------------------- feedback

  function say(text, life = TOAST_LIFE) {
    run.message = text;
    run.messageTime = life;
  }

  function dust(cx, cy, color, count, power = 1) {
    const ox = (cx + 0.5) * TILE;
    const oy = (cy + 0.5) * TILE;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = (40 + random() * 150) * power;
      fx.bits.push({
        x: ox + (random() - 0.5) * TILE * 0.6,
        y: oy + (random() - 0.5) * TILE * 0.6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        life: 0.3 + random() * 0.5,
        max: 0.8,
        size: 2 + random() * 3.2,
        color,
      });
    }
    if (fx.bits.length > BIT_CAP) fx.bits.splice(0, fx.bits.length - BIT_CAP);
  }

  function dustOnPlayer(color, count, power = 1) {
    const c = player.center();
    dust(c.x - 0.5, c.y - 0.5, color, count, power);
  }

  function tag(text, cx, cy, color) {
    fx.texts.push({ x: (cx + 0.5) * TILE, y: cy * TILE, text, color, life: 1.1, max: 1.1 });
  }

  function tickFx(dt) {
    const g = run.gravity;
    for (let i = fx.bits.length - 1; i >= 0; i -= 1) {
      const b = fx.bits[i];
      b.vy += g * 520 * dt;
      b.vx *= 1 - 1.8 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) fx.bits.splice(i, 1);
    }
    for (let i = fx.texts.length - 1; i >= 0; i -= 1) {
      const t = fx.texts[i];
      t.y -= 34 * dt;
      t.life -= dt;
      if (t.life <= 0) fx.texts.splice(i, 1);
    }
    camera.shake = Math.max(0, camera.shake - 30 * dt);
    camera.flash = Math.max(0, camera.flash - dt * 2.4);
    run.invuln = Math.max(0, run.invuln - dt);
    run.cooldown = Math.max(0, run.cooldown - dt);
    run.banner = Math.max(0, run.banner - dt);
    if (run.messageTime > 0) {
      run.messageTime = Math.max(0, run.messageTime - dt);
      if (run.messageTime === 0) run.message = '';
    }
  }

  // ---------------------------------------------------------------- camera

  function camGoal() {
    const c = player.center();
    return {
      x: clamp(c.x * TILE - VIEW.width / 2 + player.body.facing * 46, 0,
        Math.max(0, world.width * TILE - VIEW.width)),
      y: clamp(c.y * TILE - VIEW.height / 2 + (run.gravity > 0 ? 36 : -36), 0,
        Math.max(0, world.height * TILE - VIEW.height)),
    };
  }

  function snapCamera() {
    const goal = camGoal();
    camera.x = goal.x;
    camera.y = goal.y;
  }

  function easeCamera(dt) {
    const goal = camGoal();
    const k = 1 - Math.exp(-7 * dt);
    camera.x += (goal.x - camera.x) * k;
    camera.y += (goal.y - camera.y) * k;
  }

  /** Screen point to grid cell, using the camera as of the last frame. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function follow() {
    easeCamera(0);
  }

  // ---------------------------------------------------------------- lifecycle

  function resetRun() {
    world.generate();
    player.spawn(world.spawn.x, 1);
    run.time = 0;
    run.score = 0;
    run.gems = 0;
    run.hearts = HEARTS;
    run.charges = FLIP.max;
    run.chargeClock = 0;
    run.cooldown = 0;
    run.invuln = 0;
    run.slot = 0;
    run.carried = { ...START_CARRIED };
    run.dug = 0;
    run.placed = 0;
    run.gravity = 1;
    run.flips = 0;
    run.banner = 0;
    run.message = '';
    run.messageTime = 0;
    run.cause = '';
    run.bonus = 0;
    run.settleClock = 0;
    run.digClock = 0;
    run.placeClock = 0;
    run.deepest = 0;
    world.state.gravity = 1;
    camera.shake = 0;
    camera.flash = 0;
    fx.bits.length = 0;
    fx.texts.length = 0;
    snapCamera();
  }

  /** Idle title state: a freshly generated quarry behind the title card. */
  function reset() {
    resetRun();
    run.mode = MODE.TITLE;
  }

  function begin() {
    resetRun();
    run.mode = MODE.PLAY;
    say(`Seven flip-gems are still in the rock. ${'Press G to flip gravity'}`);
  }

  // ---------------------------------------------------------------- actions

  function flip() {
    if (run.mode !== MODE.PLAY || run.cooldown > 0) return false;
    if (run.charges < 1) {
      say('Out of flips — mine the cyan flipstone');
      camera.shake = Math.max(camera.shake, 3);
      sfx.deny();
      return false;
    }
    run.charges -= 1;
    run.cooldown = FLIP.cooldown;
    run.flips += 1;
    run.banner = 1.3;
    run.gravity *= -1;
    world.state.gravity = run.gravity;
    const g = run.gravity;
    player.body.vy = player.body.vy * 0.2 + g * FLIP.boost;
    player.body.grounded = false;
    player.body.coyote = 0;
    camera.shake = Math.max(camera.shake, 16);
    camera.flash = 0.85;
    camera.flashColor = g > 0 ? '255,238,186' : '146,208,255';
    dustOnPlayer('#8ffcf1', 46, 2.0);
    dustOnPlayer(g > 0 ? '#ffe9a3' : '#b3d9ff', 24, 1.3);
    say(g > 0 ? 'Gravity down — the floor is yours' : 'Gravity up — the ceiling is your floor');
    sfx.flip(g < 0);
    return true;
  }

  function digAt(cx, cy) {
    if (run.mode !== MODE.PLAY) return false;
    if (!world.inside(cx, cy)) return false;
    if (!player.inReach(cx, cy)) {
      say('Out of reach — step closer');
      return false;
    }
    const id = world.get(cx, cy);
    if (id === AIR) return false;
    if (id === LAVA) {
      say('That is lava, not a block');
      return false;
    }
    if (id === BEDROCK) {
      say('Bedrock: the quarry keeps it');
      return false;
    }

    world.dig(cx, cy);
    const block = BLOCKS[id];
    run.dug += 1;
    run.score += block.score;
    dust(cx, cy, block.crumb, id === GEM ? 24 : 7, id === GEM ? 1.6 : 1);

    if (id === GEM) {
      run.gems += 1;
      run.charges = FLIP.max;
      run.chargeClock = 0;
      camera.shake = Math.max(camera.shake, 7);
      camera.flash = Math.max(camera.flash, 0.32);
      camera.flashColor = '255,226,140';
      tag(`+${block.score}`, cx, cy - 0.4, '#ffe9a3');
      say(run.gems >= GEMS ? 'All seven flip-gems!' : `Flip-gem ${run.gems} of ${GEMS}`);
      sfx.gem();
      if (run.gems >= GEMS) win();
      return true;
    }

    if (id === CRYSTAL) {
      run.carried[CRYSTAL] = (run.carried[CRYSTAL] ?? 0) + 1;
      tag('+1 crystal', cx, cy - 0.4, '#d9b3ff');
      say('Crystal shard — a build block that glows');
      sfx.crystal();
      return true;
    }

    if (id === FLIPSTONE) {
      run.charges = Math.min(FLIP.max, run.charges + 1);
      tag('+1 charge', cx, cy - 0.4, '#8ffcf1');
      say('Flipstone — one flip charge restored');
      sfx.charge();
      return true;
    }

    if (block.score >= 3) tag(`+${block.score}`, cx, cy - 0.4, '#e7edf7');
    sfx.dig(id);
    return true;
  }

  function placeAt(cx, cy) {
    if (run.mode !== MODE.PLAY) return false;
    const id = HOTBAR[run.slot];
    if ((run.carried[id] ?? 0) <= 0) {
      say(`No ${BLOCKS[id].name.toLowerCase()} left — mine some`);
      return false;
    }
    if (!player.inReach(cx, cy)) {
      say('Too far to build there');
      return false;
    }
    if (player.coversCell(cx, cy)) {
      say('You are standing there');
      return false;
    }
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    run.score += 2;
    dust(cx, cy, BLOCKS[id].crumb, 5, 0.6);
    sfx.place();
    return true;
  }

  function respawn() {
    run.gravity = 1;
    world.state.gravity = 1;
    player.spawn(world.spawn.x, 1);
    run.charges = Math.max(run.charges, 1);
    run.cooldown = 0.45;
    snapCamera();
  }

  function hurt(cause) {
    if (run.mode !== MODE.PLAY || run.invuln > 0) return;
    run.hearts -= 1;
    run.invuln = 1.8;
    camera.shake = Math.max(camera.shake, 17);
    camera.flash = 0.8;
    camera.flashColor = '255,84,64';
    dustOnPlayer('#ff9d7a', 22, 1.4);
    sfx.hurt();
    if (run.hearts <= 0) {
      lose(cause);
      return;
    }
    say(`${cause} — a heart gone`);
    respawn();
  }

  function hazards() {
    const b = player.body;
    if (b.y + PLAYER.height < -2.5) {
      hurt('The void took you');
      return;
    }
    if (b.y > world.height + 2) {
      hurt('You fell out of the quarry');
      return;
    }
    const x0 = Math.floor(b.x + 0.12);
    const x1 = Math.floor(b.x + PLAYER.width - 0.12);
    const y0 = Math.floor(b.y + 0.2);
    const y1 = Math.floor(b.y + PLAYER.height - 0.2);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) === LAVA) {
          hurt('Scalded in lava');
          return;
        }
      }
    }
  }

  function settleStep(dt) {
    run.settleClock += dt;
    while (run.settleClock >= SETTLE_EVERY) {
      run.settleClock -= SETTLE_EVERY;
      for (const m of world.settle(run.gravity)) {
        if (!m.gone && random() < 0.5) {
          fx.bits.push({
            x: (m.x + 0.5) * TILE,
            y: (m.y + 0.5) * TILE,
            vx: (random() - 0.5) * 30,
            vy: (random() - 0.5) * 20,
            life: 0.28,
            max: 0.28,
            size: 2 + random() * 2,
            color: BLOCKS[m.id].crumb,
          });
        }
        const b = player.body;
        const hitPlayer = !m.gone
          && m.x + 1 > b.x && m.x < b.x + PLAYER.width
          && m.y + 1 > b.y && m.y < b.y + PLAYER.height;
        if (hitPlayer) {
          hurt(`Crushed by falling ${BLOCKS[m.id].name.toLowerCase()}`);
          break;
        }
      }
    }
  }

  function win() {
    const timeBonus = Math.max(150, Math.round(720 - run.time * 3));
    run.bonus = timeBonus + run.hearts * 150;
    run.score += run.bonus;
    run.mode = MODE.WON;
    camera.flash = 0.7;
    camera.flashColor = '255,236,170';
    camera.shake = 6;
    sfx.win();
  }

  function lose(cause) {
    run.mode = MODE.LOST;
    run.cause = cause;
    run.message = '';
    run.messageTime = 0;
    camera.shake = 18;
    sfx.lose();
  }

  // ---------------------------------------------------------------- the tick

  function step(dt, input) {
    if (run.mode !== MODE.PLAY) return;
    run.time += dt;

    if (run.charges < FLIP.max) {
      run.chargeClock += dt;
      if (run.chargeClock >= FLIP.recharge) {
        run.chargeClock = 0;
        run.charges += 1;
      }
    } else {
      run.chargeClock = 0;
    }

    if (input.flip) flip();
    settleStep(dt);

    const wasGrounded = player.body.grounded;
    player.move(dt, input, run.gravity);
    if (!wasGrounded && player.body.impact > 13) {
      camera.shake = Math.max(camera.shake, Math.min(7, player.body.impact * 0.22));
      const c = player.center();
      dust(c.x - 0.5, c.y + (run.gravity > 0 ? 0.6 : -0.6), '#d9d2c2', 6, 0.5);
      sfx.land();
    }
    if (player.body.head > 12) {
      const c = player.center();
      dust(c.x - 0.5, c.y + (run.gravity > 0 ? -0.6 : 0.6), '#efe6d0', 5, 0.5);
    }

    hazards();
    if (run.mode !== MODE.PLAY) {
      tickFx(dt);
      return;
    }

    if (input.slot >= 0) run.slot = clamp(input.slot, 0, HOTBAR.length - 1);
    if (input.wheel) run.slot = (run.slot + input.wheel + HOTBAR.length * 2) % HOTBAR.length;

    const cell = cellAt(input.mouse.x, input.mouse.y);
    run.digClock -= dt;
    if (input.digPressed) {
      run.digClock = 0.18;
      digAt(cell.x, cell.y);
    } else if (input.digHeld && run.digClock <= 0) {
      run.digClock = 0.16;
      digAt(cell.x, cell.y);
    }

    run.placeClock -= dt;
    if (input.placePressed) {
      run.placeClock = 0.2;
      placeAt(cell.x, cell.y);
    } else if (input.placeHeld && run.placeClock <= 0) {
      run.placeClock = 0.18;
      placeAt(cell.x, cell.y);
    }

    const depth = Math.floor(player.center().y) - world.findSurface(world.spawn.x);
    run.deepest = Math.max(run.deepest, depth);

    easeCamera(dt);
    tickFx(dt);
  }

  reset();

  return {
    world,
    player,
    run,
    camera,
    fx,
    reset,
    begin,
    step,
    flip,
    digAt,
    placeAt,
    damage: hurt,
    respawn,
    cellAt,
    follow,
    snapCamera,
  };
}
