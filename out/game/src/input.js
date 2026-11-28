// Everything the player does with hands: keyboard and pointer, sampled once per frame.
// Held keys are tracked continuously; one-shot presses (jump, flip, hotbar, menus, mouse
// buttons) are latched and handed over by read(), which then clears them.

import { FLIP_BTN, HOTBAR, VIEW } from './config.js';

const MOVE_LEFT = ['KeyA', 'ArrowLeft'];
const MOVE_RIGHT = ['KeyD', 'ArrowRight'];
const JUMP_KEYS = ['Space', 'KeyW', 'ArrowUp'];
const SWALLOW = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'];
const SLOT_KEY = /^Digit[1-4]$/;

export function createInput(canvas) {
  const down = new Set();
  const mouse = { x: VIEW.width * 0.6, y: VIEW.height * 0.45 };

  const pending = {
    jump: false,
    dig: false,
    place: false,
    flip: 0,
    confirm: 0,
    pause: 0,
    restart: 0,
    slot: -1,
    wheel: 0,
  };
  let digHeld = false;
  let placeHeld = false;

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // The canvas is letterboxed by object-fit: contain, so undo that before aiming at a cell.
  function toGame(event) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / VIEW.width, box.height / VIEW.height) || 1;
    const left = box.left + (box.width - VIEW.width * scale) / 2;
    const top = box.top + (box.height - VIEW.height * scale) / 2;
    return { x: (event.clientX - left) / scale, y: (event.clientY - top) / scale };
  }

  function overFlipButton(point) {
    return point.x >= FLIP_BTN.x && point.x <= FLIP_BTN.x + FLIP_BTN.w
      && point.y >= FLIP_BTN.y && point.y <= FLIP_BTN.y + FLIP_BTN.h;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (SWALLOW.includes(code)) event.preventDefault();
    if (event.repeat) {
      down.add(code);
      return;
    }
    down.add(code);

    if (code === 'Space' || code === 'Enter') {
      pending.jump = true;
      pending.confirm |= 1;
    }
    if (JUMP_KEYS.includes(code)) pending.jump = true;
    if (code === 'KeyG' || code === 'KeyF') pending.flip += 1;
    if (code === 'KeyP' || code === 'Escape') pending.pause += 1;
    if (code === 'KeyR') pending.restart += 1;
    if (SLOT_KEY.test(code)) pending.slot = Number(code.slice(5)) - 1;
    if (code === 'KeyE') pending.wheel += 1;
    if (code === 'KeyQ') pending.wheel -= 1;
  });

  window.addEventListener('keyup', (event) => down.delete(event.code));

  window.addEventListener('blur', () => {
    down.clear();
    digHeld = false;
    placeHeld = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = toGame(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });

  canvas.addEventListener('pointerdown', (event) => {
    canvas.focus?.();
    const point = toGame(event);
    mouse.x = point.x;
    mouse.y = point.y;
    pending.confirm |= 1;
    if (overFlipButton(point)) {
      pending.flip += 1;
      return;
    }
    if (event.button === 0) {
      pending.dig = true;
      digHeld = true;
    } else if (event.button === 2) {
      pending.place = true;
      placeHeld = true;
    }
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) digHeld = false;
    if (event.button === 2) placeHeld = false;
  });

  canvas.addEventListener('pointerleave', () => {
    digHeld = false;
    placeHeld = false;
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    pending.wheel += event.deltaY > 0 ? 1 : -1;
  }, { passive: false });

  const anyHeld = (codes) => codes.some((code) => down.has(code));

  return {
    mouse,
    read() {
      const snapshot = {
        move: (anyHeld(MOVE_RIGHT) ? 1 : 0) - (anyHeld(MOVE_LEFT) ? 1 : 0),
        jumpHeld: anyHeld(JUMP_KEYS),
        jumpPressed: pending.jump,
        digPressed: pending.dig,
        digHeld,
        placePressed: pending.place,
        placeHeld,
        flip: pending.flip,
        confirm: pending.confirm,
        pause: pending.pause,
        restart: pending.restart,
        slot: pending.slot < HOTBAR.length ? pending.slot : -1,
        wheel: pending.wheel,
        mouse: { x: mouse.x, y: mouse.y },
      };
      pending.jump = false;
      pending.dig = false;
      pending.place = false;
      pending.flip = 0;
      pending.confirm = 0;
      pending.pause = 0;
      pending.restart = 0;
      pending.slot = -1;
      pending.wheel = 0;
      return snapshot;
    },
  };
}
