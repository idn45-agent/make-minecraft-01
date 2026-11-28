// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps and the
// renderer paints what is there. Title, play, paused, won and lost screens.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const MAX_FRAME = 0.2;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
window.__game = game;
const renderer = createRenderer(canvas);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}

function runShot(name) {
  const best = stageShot(name, game);
  const mouse = { x: VIEW.width / 2 + 40, y: VIEW.height / 2 + 30 };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevGems = 0, prevGravity = 1, prevDug = 0, prevPlaced = 0, prevMode = game.run.mode;

  function finish() {
    if (game.run.mode === MODE_WON && (best === 0 || game.run.time < best)) {
      best = Math.floor(game.run.time);
      try { window.localStorage.setItem(BEST_KEY, String(best)); } catch {}
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    sfx.init();
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const { run } = game;
    if (actions & ACTION_CONFIRM && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      game.reset();
      run.mode = MODE_PLAY;
      input.takeClicks();
      input.takeFlipGravity();
    } else if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
    while (accumulator >= STEP) {
      const clicks = input.takeClicks();
      const flip = input.takeFlipGravity();
      const before = run.mode;
      game.step(STEP, { move: input.move(), jump: input.jump(), slot: input.takeSlot(), dig: clicks.dig, place: clicks.place, mouse: input.mouse, flipGravity: flip });
      if (before === MODE_PLAY && run.mode !== MODE_PLAY && run.mode !== MODE_PAUSED) finish();
      if (run.gems > prevGems) sfx.gem();
      if (run.dug > prevDug) sfx.dig();
      if (run.placed > prevPlaced) sfx.place();
      if (run.gravity !== prevGravity) sfx.flip();
      if (run.mode === MODE_LOST && before === MODE_PLAY) sfx.fail();
      if (run.mode === MODE_WON && before === MODE_PLAY) sfx.win();
      prevGems = run.gems; prevDug = run.dug; prevPlaced = run.placed; prevGravity = run.gravity; prevMode = run.mode;
      accumulator -= STEP;
    }
    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
