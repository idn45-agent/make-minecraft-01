// A run: the quarry, the digger, the score, and the two ways it ends.
//
// The twist is the flip. G turns gravity over for the digger AND for every loose block, so
// the hanging island becomes a floor you can walk, the floor island becomes a ceiling you can
// mine from below, and a bank of sand over your head becomes a rockslide the moment you turn.
// Three flip charges keep it tactical; cyan flipstone in the deep rock gives one back.
import {
  AIR, BLOCKS, CRYSTAL, FLIP, FLIPSTONE, GEM, GEMS, HEARTS, HOTBAR, LAVA, MODE,
  PLAYER, START_CARRIED, TILE, VIEW,
} from './config.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';
import { sfx } from './audio.js';

const SETTLE_TICK = 0.085;
const TOAST_TIME = 2.6;
const MAX_PARTICLES = 360;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const camera = { x: 0, y: 0, shake: 0, flash: 0, flashColor: '255,240,200' };
  const fx = { particles: [], floaters: [] };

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
    flipBannerTime: 0,
    message: '',
    messageTime: 0,
    cause: '',
    bonus: 0,
    settleClock: 0,
    digClock: 0,
    placeClock: 0,
    deepest: 0,
  };

  // ------------------------------------------------------------ presentation helpers

  function toast(text) {
    run.message = text;
    run.messageTime = TOAST_TIME;
  }

  function burst(cx, cy, color, count, power = 1) {
    const px = (cx + 0.5) * TILE;
    const py = (cy + 0.5) * TILE;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = (40 + random() * 150) * power;
      fx.particles.push({
        x: px + (random() - 0.5) * TILE * 0.6,
        y: py + (random() - 0.5) * TILE * 0.6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        life: 0.3 + random() * 0.5,
        max: 0.8,
        size: 2 + random() * 3.2,
        color,
      });
    }
    if (fx.particles.length > MAX_PARTICLES) fx.particles.splice(0, fx.particles.length - MAX_PARTICLES);
  }

  function burstAroundPlayer(color, count, power = 1) {
    const c = player.center();
    burst(c.x - 0.5, c.y - 0.5, color, count, power);
  }

  function floater(text, cx, cy, color) {
    fx.floaters.push({ x: (cx + 0.5) * TILE, y: cy * TILE, text, color, life: 1.1, max: 1.1 });
  }

  function updateFx(dt) {
    const g = run.gravity;
    for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
      const p = fx.particles[i];
      p.vy += g * 520 * dt;
      p.vx *= 1 - 1.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) fx.particles.splice(i, 1);
    }
    for (let i = fx.floaters.length - 1; i >= 0; i -= 1) {
      const f = fx.floaters[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) fx.floaters.splice(i, 1);
    }
    camera.shake = Math.max(0, camera.shake - 30 * dt);
    camera.flash = Math.max(0, camera.flash - dt * 2.4);
    run.invuln = Math.max(0, run.invuln - dt);
    run.cooldown = Math.max(0, run.cooldown - dt);
    run.messageTime = Math.max(0, run.messageTime - dt);
    run.flipBannerTime = Math.max(0, run.flipBannerTime - dt);
    if (run.messageTime === 0 && run.message) run.message = '';
  }

  // ------------------------------------------------------------ camera

  function cameraGoal() {
    const c = player.center();
    const tx = c.x * TILE - VIEW.width / 2 + player.body.facing * 46;
    const ty = c.y * TILE - VIEW.height / 2 + (run.gravity > 0 ? 36 : -36);
    return {
      x: clamp(tx, 0, Math.max(0, world.width * TILE - VIEW.width)),
      y: clamp(ty, 0, Math.max(0, world.height * TILE - VIEW.height)),
    };
  }

  function snapCamera() {
    const goal = cameraGoal();
    camera.x = goal.x;
    camera.y = goal.y;
  }

  function follow(dt) {
    const goal = cameraGoal();
    const k = 1 - Math.exp(-7 * dt);
    camera.x += (goal.x - camera.x) * k;
    camera.y += (goal.y - camera.y) * k;
  }

  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  // ------------------------------------------------------------ run lifecycle

  function resetRun() {
    world.generate();
    player.spawn(world.spawn.x, 1);
    Object.assign(run, {
      time: 0, score: 0, gems: 0, hearts: HEARTS,
      charges: FLIP.max, chargeClock: 0, cooldown: 0, invuln: 0,
      slot: 0, carried: { ...START_CARRIED }, dug: 0, placed: 0,
      gravity: 1, flips: 0, flipBannerTime: 0, message: '', messageTime: 0, cause: '', bonus: 0,
      settleClock: 0, digClock: 0, placeClock: 0, deepest: 0,
    });
    world.state.gravity = 1;
    camera.shake = 0;
    camera.flash = 0;
    fx.particles.length = 0;
    fx.floaters.length = 0;
    snapCamera();
  }

  function reset() {
    resetRun();
    run.mode = MODE.TITLE;
  }

  function begin() {
    resetRun();
    run.mode = MODE.PLAY;
    toast(`Seven flip-gems sleep in the rock. ${'Press G to flip gravity'}`);
  }

  // ------------------------------------------------------------ actions

  function flip() {
    if (run.mode !== MODE.PLAY || run.cooldown > 0) return false;
    if (run.charges < 1) {
      toast('No flip charge — mine cyan flipstone');
      camera.shake = Math.max(camera.shake, 3);
      sfx.deny();
      return false;
    }
    run.charges -= 1;
    run.cooldown = FLIP.cooldown;
    run.flips += 1;
    run.flipBannerTime = 1.3;
    run.gravity *= -1;
    world.state.gravity = run.gravity;
    const g = run.gravity;
    player.body.vy = player.body.vy * 0.2 + g * FLIP.boost;
    player.body.onGround = false;
    player.body.coyote = 0;
    camera.shake = Math.max(camera.shake, 16);
    camera.flash = 0.85;
    camera.flashColor = g > 0 ? '255,238,186' : '146,208,255';
    burstAroundPlayer('#8ffcf1', 46, 2.0);
    burstAroundPlayer(g > 0 ? '#ffe9a3' : '#b3d9ff', 24, 1.3);
    toast(g > 0 ? 'Gravity down — the floor is yours' : 'Gravity up — the ceiling is your floor');
    sfx.flip(g < 0);
    return true;
  }

  function digAt(cx, cy) {
    if (run.mode !== MODE.PLAY) return false;
    if (!world.inside(cx, cy)) return false;
    if (!player.reaches(cx, cy)) {
      toast('Out of reach — step closer');
      return false;
    }
    const id = world.get(cx, cy);
    if (id === AIR) return false;
    if (id === LAVA) {
      toast('That is lava, not a block');
      return false;
    }
    if (id === 10) {
      toast('Bedrock: the quarry keeps it');
      return false;
    }

    world.dig(cx, cy);
    const block = BLOCKS[id];
    run.dug += 1;
    run.score += block.score;
    burst(cx, cy, block.crumb, id === GEM ? 24 : 7, id === GEM ? 1.6 : 1);

    if (id === GEM) {
      run.gems += 1;
      run.charges = FLIP.max;
      run.chargeClock = 0;
      camera.shake = Math.max(camera.shake, 7);
      camera.flash = Math.max(camera.flash, 0.32);
      camera.flashColor = '255,226,140';
      floater(`+${block.score}`, cx, cy - 0.4, '#ffe9a3');
      toast(run.gems >= GEMS ? 'All seven flip-gems!' : `Flip-gem ${run.gems} of ${GEMS}`);
      sfx.gem();
      if (run.gems >= GEMS) win();
      return true;
    }

    if (id === CRYSTAL) {
      run.carried[CRYSTAL] = (run.carried[CRYSTAL] ?? 0) + 1;
      floater('+1 crystal', cx, cy - 0.4, '#d9b3ff');
      toast('Crystal shard — a build block that glows');
      sfx.crystal();
      return true;
    }

    if (id === FLIPSTONE) {
      run.charges = Math.min(FLIP.max, run.charges + 1);
      floater('+1 charge', cx, cy - 0.4, '#8ffcf1');
      toast('Flipstone — one flip charge restored');
      sfx.charge();
      return true;
    }

    if (block.score >= 3) floater(`+${block.score}`, cx, cy - 0.4, '#e7edf7');
    sfx.dig(id);
    return true;
  }

  function placeAt(cx, cy) {
    if (run.mode !== MODE.PLAY) return false;
    const id = HOTBAR[run.slot];
    if ((run.carried[id] ?? 0) <= 0) {
      toast(`No ${BLOCKS[id].name.toLowerCase()} left — mine some`);
      return false;
    }
    if (!player.reaches(cx, cy)) {
      toast('Too far to build there');
      return false;
    }
    if (player.overlaps(cx, cy)) {
      toast('You are standing there');
      return false;
    }
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    run.score += 2;
    burst(cx, cy, BLOCKS[id].crumb, 5, 0.6);
    sfx.place();
    return true;
  }

  function damage(cause) {
    if (run.mode !== MODE.PLAY || run.invuln > 0) return;
    run.hearts -= 1;
    run.invuln = 1.8;
    camera.shake = Math.max(camera.shake, 17);
    camera.flash = 0.8;
    camera.flashColor = '255,84,64';
    burstAroundPlayer('#ff9d7a', 22, 1.4);
    sfx.hurt();
    if (run.hearts <= 0) {
      lose(cause);
      return;
    }
    toast(`${cause} — a heart gone`);
    respawn();
  }

  function respawn() {
    run.gravity = 1;
    world.state.gravity = 1;
    player.spawn(world.spawn.x, 1);
    run.charges = Math.max(run.charges, 1);
    run.cooldown = 0.45;
    snapCamera();
  }

  function hazardCheck() {
    const b = player.body;
    if (b.y + PLAYER.height < -2.5) {
      damage('The void took you');
      return;
    }
    if (b.y > world.height + 2) {
      damage('You fell out of the quarry');
      return;
    }
    const x0 = Math.floor(b.x + 0.12);
    const x1 = Math.floor(b.x + PLAYER.width - 0.12);
    const y0 = Math.floor(b.y + 0.2);
    const y1 = Math.floor(b.y + PLAYER.height - 0.2);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) === LAVA) {
          damage('Scalded in lava');
          return;
        }
      }
    }
  }

  function settleTick(dt) {
    run.settleClock += dt;
    while (run.settleClock >= SETTLE_TICK) {
      run.settleClock -= SETTLE_TICK;
      const moved = world.settle(run.gravity);
      for (const m of moved) {
        const crumb = BLOCKS[m.id].crumb;
        if (!m.vanished && random() < 0.5) {
          fx.particles.push({
            x: (m.x + 0.5) * TILE,
            y: (m.y + 0.5) * TILE,
            vx: (random() - 0.5) * 30,
            vy: (random() - 0.5) * 20,
            life: 0.28,
            max: 0.28,
            size: 2 + random() * 2,
            color: crumb,
          });
        }
        const b = player.body;
        if (!m.vanished && m.x + 1 > b.x && m.x < b.x + PLAYER.width
          && m.y + 1 > b.y && m.y < b.y + PLAYER.height) {
          damage(`Crushed by falling ${BLOCKS[m.id].name.toLowerCase()}`);
          break;
        }
      }
    }
  }

  function win() {
    const timeBonus = Math.max(150, Math.round(720 - run.time * 3));
    const heartBonus = run.hearts * 150;
    run.bonus = timeBonus + heartBonus;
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

  // ------------------------------------------------------------ the step

  function step(dt, controls) {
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

    if (controls.flip) flip();
    settleTick(dt);

    const beforeLand = player.body.onGround;
    player.update(dt, controls, run.gravity);
    if (!beforeLand && player.body.landed > 13) {
      camera.shake = Math.max(camera.shake, Math.min(7, player.body.landed * 0.22));
      const c = player.center();
      burst(c.x - 0.5, c.y + (run.gravity > 0 ? 0.6 : -0.6), '#d9d2c2', 6, 0.5);
      sfx.land();
    }
    if (player.body.head > 12) {
      const c = player.center();
      burst(c.x - 0.5, c.y + (run.gravity > 0 ? -0.6 : 0.6), '#efe6d0', 5, 0.5);
    }

    hazardCheck();
    if (run.mode !== MODE.PLAY) {
      updateFx(dt);
      return;
    }

    if (controls.slot >= 0) run.slot = clamp(controls.slot, 0, HOTBAR.length - 1);
    if (controls.wheel) run.slot = (run.slot + controls.wheel + HOTBAR.length * 2) % HOTBAR.length;

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    run.digClock -= dt;
    if (controls.digPressed) {
      run.digClock = 0.18;
      digAt(cell.x, cell.y);
    } else if (controls.digHeld && run.digClock <= 0) {
      run.digClock = 0.16;
      digAt(cell.x, cell.y);
    }

    run.placeClock -= dt;
    if (controls.placePressed) {
      run.placeClock = 0.2;
      placeAt(cell.x, cell.y);
    } else if (controls.placeHeld && run.placeClock <= 0) {
      run.placeClock = 0.18;
      placeAt(cell.x, cell.y);
    }

    const depth = Math.floor(player.center().y) - world.findSurface(world.spawn.x);
    run.deepest = Math.max(run.deepest, depth);

    follow(dt);
    updateFx(dt);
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
    damage,
    respawn,
    cellAt,
    follow,
    snapCamera,
    blockName: (id) => BLOCKS[id].name,
  };
}
