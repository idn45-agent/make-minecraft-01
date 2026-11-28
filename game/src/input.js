// Keyboard and pointer, read once a frame. Held state lives here; one-shot presses
// (jump, flip, hotbar, menu) are handed out by read() and then cleared.
import { FLIP_BTN, HOTBAR, VIEW } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const mouse = { x: VIEW.width * 0.6, y: VIEW.height * 0.45 };
  let jumpPressed = false;
  let digPressed = false;
  let placePressed = false;
  let digHeld = false;
  let placeHeld = false;
  let confirm = 0;
  let pause = 0;
  let restart = 0;
  let flip = 0;
  let slot = -1;
  let wheel = 0;

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Canvas CSS uses object-fit: contain, so undo the letterboxing before aiming.
  function toGame(event) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / VIEW.width, box.height / VIEW.height) || 1;
    const left = box.left + (box.width - VIEW.width * scale) / 2;
    const top = box.top + (box.height - VIEW.height * scale) / 2;
    return { x: (event.clientX - left) / scale, y: (event.clientY - top) / scale };
  }

  function inFlipButton(point) {
    return point.x >= FLIP_BTN.x && point.x <= FLIP_BTN.x + FLIP_BTN.w
      && point.y >= FLIP_BTN.y && point.y <= FLIP_BTN.y + FLIP_BTN.h;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'].includes(code)) event.preventDefault();
    if (event.repeat) {
      held.add(code);
      return;
    }
    if (code === 'Space' || code === 'Enter') {
      jumpPressed = true;
      confirm |= 1;
    }
    if (code === 'KeyW' || code === 'ArrowUp') jumpPressed = true;
    if (code === 'KeyG' || code === 'KeyF') flip += 1;
    if (code === 'KeyP' || code === 'Escape') pause += 1;
    if (code === 'KeyR') restart += 1;
    if (/^Digit[1-4]$/.test(code)) slot = Number(code.slice(5)) - 1;
    if (code === 'KeyE' || code === 'KeyQ') wheel += code === 'KeyE' ? 1 : -1;
    held.add(code);
  });

  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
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
    confirm |= 1;
    if (inFlipButton(point)) {
      flip += 1;
      return;
    }
    if (event.button === 0) {
      digPressed = true;
      digHeld = true;
    } else if (event.button === 2) {
      placePressed = true;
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
    wheel += event.deltaY > 0 ? 1 : -1;
  }, { passive: false });

  return {
    mouse,
    read() {
      const move = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0)
        - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
      const snapshot = {
        move,
        jumpHeld: held.has('Space') || held.has('KeyW') || held.has('ArrowUp'),
        jumpPressed,
        digHeld,
        digPressed,
        placeHeld,
        placePressed,
        flip,
        confirm,
        pause,
        restart,
        slot,
        wheel,
        mouse: { x: mouse.x, y: mouse.y },
      };
      // Only the first hotbar key counts this frame; the rest are dropped like the presses.
      if (slot >= HOTBAR.length) slot = -1;
      jumpPressed = false;
      digPressed = false;
      placePressed = false;
      confirm = 0;
      pause = 0;
      restart = 0;
      flip = 0;
      slot = -1;
      wheel = 0;
      return snapshot;
    },
  };
}
