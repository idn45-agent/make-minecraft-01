// Boot and the single animation loop.
// Input is sampled once a frame, the run advances in fixed 1/60 s steps, and the renderer paints
// whatever state is there. `?shot=` mounts a staged scene and paints two frames before flagging
// itself ready to the capture driver.

import { BEST_KEY, MODE, STEP, VIEW } from './config.js';
import { createGame } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createRandom } from './random.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const MAX_FRAME = 0.2;
const MAX_STEPS = 4;

// Only the first fixed step of a frame should see this frame's one-shot presses.
const QUIET = {
  jumpPressed: false,
  digPressed: false,
  placePressed: false,
  flip: 0,
  slot: -1,
  wheel: 0,
  confirm: 0,
  pause: 0,
  restart: 0,
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedArg = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedArg) ? seedArg : (Date.now() & 0xffffffff);

const canvas = document.getElementById('quarry');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
window.__game = game;

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Number.isFinite(parsed.time)) return parsed;
  } catch {
    /* private mode or storage disabled: simply no record yet */
  }
  return null;
}

function storeBest(previous, run) {
  if (previous && run.time >= previous.time) return previous;
  const record = { time: Math.round(run.time * 100) / 100, score: run.score, hearts: run.hearts };
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(record));
  } catch {
    /* ignore: a lost record is not worth breaking the run over */
  }
  return record;
}

if (shot) {
  // --- capture mode: one staged state, two paints, then announce readiness -------------
  const staged = stageShot(shot, game);
  const best = loadBest();
  const pointer = staged?.mouse ?? { x: VIEW.width / 2, y: VIEW.height / 2 };
  let painted = 0;
  const paint = () => {
    renderer.draw(game, pointer, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  // --- play mode ----------------------------------------------------------------------
  const input = createInput(canvas);
  const run = game.run;
  let best = loadBest();
  let accumulator = 0;
  let previous = performance.now();
  let lastMode = run.mode;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - previous) / 1000);
    previous = now;
    const keys = input.read();

    if (keys.confirm || keys.flip || keys.jumpPressed || keys.digPressed) sfx.unlock();

    // Menus first, so a restart never leaks into the simulation.
    const inMenu = run.mode === MODE.TITLE || run.mode === MODE.WON || run.mode === MODE.LOST;
    if (keys.confirm && inMenu) {
      game.begin();
      accumulator = 0;
    } else if (keys.pause && (run.mode === MODE.PLAY || run.mode === MODE.PAUSED)) {
      run.mode = run.mode === MODE.PLAY ? MODE.PAUSED : MODE.PLAY;
    } else if (keys.restart && (run.mode === MODE.PLAY || run.mode === MODE.PAUSED)) {
      game.begin();
      accumulator = 0;
    }

    // The title screen keeps its lava bubbling and its gems pulsing.
    if (run.mode === MODE.TITLE) run.time += dt;

    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < MAX_STEPS) {
      const controls = steps === 0 ? keys : { ...keys, ...QUIET };
      game.step(STEP, controls);
      steps += 1;
      accumulator -= STEP;
    }
    if (steps === MAX_STEPS) accumulator = 0;

    if (run.mode === MODE.WON && lastMode !== MODE.WON) best = storeBest(best, run);
    lastMode = run.mode;

    renderer.draw(game, keys.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && run.mode === MODE.PLAY) run.mode = MODE.PAUSED;
  });

  requestAnimationFrame(frame);
}
