// Keyboard and mouse. Held keys walk and jump; the mouse aims at a cell; left click digs and right
// click places; 1 to 3 pick the block. G (or the HUD button) flips gravity. One-shot presses are
// queued as bit flags and taken once by the loop.
import { GRAVITY_BTN, VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false };
  let actions = 0;
  let slot = -1;
  let flipGravity = false;

  function inGravityBtn(mx, my) {
    return mx >= GRAVITY_BTN.x && mx <= GRAVITY_BTN.x + GRAVITY_BTN.w &&
           my >= GRAVITY_BTN.y && my <= GRAVITY_BTN.y + GRAVITY_BTN.h;
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'Enter'].includes(event.code) && !event.repeat) actions |= ACTION_CONFIRM;
    if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) actions |= ACTION_PAUSE;
    if ((event.code === 'KeyG' || event.code === 'KeyF') && !event.repeat) flipGravity = true;
    if (/^Digit[1-3]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const box = canvas.getBoundingClientRect();
    const mx = ((event.clientX - box.left) / box.width) * view.width;
    const my = ((event.clientY - box.top) / box.height) * view.height;
    if (inGravityBtn(mx, my)) {
      flipGravity = true;
      actions |= ACTION_CONFIRM; // harmless
      return;
    }
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() { const taken = slot; slot = -1; return taken; },
    takeClicks() { const clicks = { dig: mouse.dig, place: mouse.place }; mouse.dig = false; mouse.place = false; return clicks; },
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeFlipGravity() { const taken = flipGravity; flipGravity = false; return taken; },
  };
}
