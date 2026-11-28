// Boot and the one loop. Input is sampled once a frame, the run advances in fixed 1/60 s
// steps, and the renderer paints whatever is there. ?shot= mounts a staged scene for the
// screenshots and paints two frames before flagging itself ready to the capture driver.
import { BEST_KEY, MODE, STEP, VIEW } from './config.js';
import { createGame } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createRandom } from './random.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const MAX_FRAME = 0.2;
const NEUTRAL = {
  jumpPressed: false, digPressed: false, placePressed: false,
  flip: 0, slot: -1, wheel: 0, confirm: 0, pause: 0, restart: 0,
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Date.now() & 0xffffffff);

const canvas = document.getElementById('quarry');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
window.__game = game;

function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Number.isFinite(parsed.time)) return parsed;
  } catch { /* private mode or no storage: no best yet */ }
  return null;
}

function saveBest(best, run) {
  if (best && run.time >= best.time) return best;
  const record = {
    time: Math.round(run.time * 100) / 100,
    score: run.score,
    hearts: run.hearts,
  };
  try { window.localStorage.setItem(BEST_KEY, JSON.stringify(record)); } catch { /* ignore */ }
  return record;
}

if (shot) {
  const staged = stageShot(shot, game);
  const best = readBest();
  const mouse = staged?.mouse ?? { x: VIEW.width / 2, y: VIEW.height / 2 };
  let painted = 0;
  const paint = () => {
    renderer.draw(game, mouse, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas);
  const run = game.run;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let previousMode = run.mode;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const keys = input.read();

    if (keys.confirm || keys.flip || keys.jumpPressed || keys.digPressed) sfx.unlock();

    // Menus first: confirm starts or restarts, P / Escape pauses, R restarts mid-run.
    if (keys.confirm && (run.mode === MODE.TITLE || run.mode === MODE.WON || run.mode === MODE.LOST)) {
      game.begin();
      accumulator = 0;
    } else if (keys.pause && run.mode === MODE.PLAY) {
      run.mode = MODE.PAUSED;
    } else if (keys.pause && run.mode === MODE.PAUSED) {
      run.mode = MODE.PLAY;
    } else if (keys.restart && (run.mode === MODE.PLAY || run.mode === MODE.PAUSED)) {
      game.begin();
      accumulator = 0;
    }

    // The title screen keeps its lava and gems moving; a run's clock only moves in play.
    if (run.mode === MODE.TITLE) run.time += dt;

    accumulator += dt;
    let first = true;
    let steps = 0;
    while (accumulator >= STEP && steps < 4) {
      const controls = first ? keys : { ...keys, ...NEUTRAL };
      game.step(STEP, controls);
      first = false;
      steps += 1;
      accumulator -= STEP;
    }
    if (steps === 4) accumulator = 0;

    if (run.mode === MODE.WON && previousMode !== MODE.WON) best = saveBest(best, run);
    previousMode = run.mode;

    renderer.draw(game, keys.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && run.mode === MODE.PLAY) run.mode = MODE.PAUSED;
  });

  requestAnimationFrame(frame);
}
