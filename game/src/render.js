// Drawing: sky, the visible blocks with textured faces and depth shading, the digger (drawn the way
// gravity points), the aimed cell, a minimap of both islands, the HUD (gems, score, air, gravity
// state, hotbar, flip button) and the title, pause, win and lost cards over the world.
import { AIR, BLOCKS, CRYSTAL, DIRT, GEM, GEMS, GRASS, HOTBAR, LAVA, PLAYER, SAND, STONE, TILE, VIEW, GRAVITY_BTN } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MAP_W = 132;

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A stable 0..1 wobble for a cell, so blocks look cut rather than printed. */
function cellNoise(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A second, independent hash for per-cell texture speckles. */
function cellHash(x, y, salt) {
  let h = Math.imul(x + salt, 2246822519) ^ Math.imul(y, 3266489917);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');

  function drawSky(game) {
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    if (game.run.gravity > 0) {
      sky.addColorStop(0, '#6fb8e4');
      sky.addColorStop(0.45, '#9fd0ee');
      sky.addColorStop(1, '#3a4a68');
    } else {
      sky.addColorStop(0, '#140f2a');
      sky.addColorStop(0.45, '#2e2048');
      sky.addColorStop(1, '#7a5a8a');
    }
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun / moon glow.
    if (game.run.gravity > 0) {
      const sg = g.createRadialGradient(VIEW.width * 0.78, VIEW.height * 0.18, 4, VIEW.width * 0.78, VIEW.height * 0.18, 120);
      sg.addColorStop(0, 'rgba(255,240,180,0.35)');
      sg.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = sg;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    } else {
      for (let i = 0; i < 90; i += 1) {
        const sx = (i * 197) % VIEW.width;
        const sy = (i * 113) % VIEW.height;
        g.fillStyle = `rgba(255,255,255,${0.10 + ((i * 37) % 50) / 220})`;
        g.fillRect(sx, sy, 2, 2);
      }
    }
  }

  function drawTiles(game) {
    const { world, camera } = game;
    const x0 = Math.floor(camera.x / TILE);
    const y0 = Math.floor(camera.y / TILE);
    const x1 = x0 + Math.ceil(VIEW.width / TILE) + 1;
    const y1 = y0 + Math.ceil(VIEW.height / TILE) + 1;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        const n = cellNoise(x, y);
        const block = BLOCKS[id];
        // Base face.
        g.fillStyle = block.color;
        g.fillRect(sx, sy, TILE, TILE);
        // Texture speckles per block type.
        if (id === STONE || id === DIRT || id === SAND || id === GRASS) {
          g.save();
          g.globalAlpha = 0.18;
          for (let i = 0; i < 4; i += 1) {
            const px = sx + 4 + Math.floor(cellHash(x, y, i * 7 + 1) * (TILE - 8));
            const py = sy + 4 + Math.floor(cellHash(x, y, i * 7 + 2) * (TILE - 8));
            g.fillStyle = cellHash(x, y, i * 7 + 3) > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.35)';
            g.fillRect(px, py, 2, 2);
          }
          g.restore();
        }
        // Depth shading: top/left lit, bottom/right dark (flips with gravity).
        const down = game.run.gravity > 0;
        g.fillStyle = down ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.18)';
        g.fillRect(sx, down ? sy : sy + TILE - 3, TILE, 3);
        g.fillStyle = down ? 'rgba(0,0,0,0.20)' : 'rgba(255,255,255,0.10)';
        g.fillRect(sx, down ? sy + TILE - 3 : sy, TILE, 3);
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.fillRect(sx, sy, 3, TILE);
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(sx + TILE - 3, sy, 3, TILE);
        // Edge stroke.
        g.strokeStyle = 'rgba(0,0,0,0.22)';
        g.lineWidth = 1;
        g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);

        if (id === GEM) {
          const pulse = 0.55 + 0.35 * Math.sin(game.run.time * 4 + n * 6);
          // glow
          const glow = g.createRadialGradient(sx + TILE / 2, sy + TILE / 2, 2, sx + TILE / 2, sy + TILE / 2, 18);
          glow.addColorStop(0, `rgba(67,224,209,${0.45 * pulse})`);
          glow.addColorStop(1, 'rgba(67,224,209,0)');
          g.fillStyle = glow;
          g.fillRect(sx - 8, sy - 8, TILE + 16, TILE + 16);
          g.fillStyle = `rgba(255,255,255,${pulse})`;
          g.beginPath();
          g.moveTo(sx + TILE / 2, sy + 5);
          g.lineTo(sx + TILE - 6, sy + TILE / 2);
          g.lineTo(sx + TILE / 2, sy + TILE - 5);
          g.lineTo(sx + 6, sy + TILE / 2);
          g.closePath();
          g.fill();
        } else if (id === CRYSTAL) {
          g.fillStyle = 'rgba(255,255,255,0.45)';
          g.fillRect(sx + 6, sy + 7, 5, TILE - 14);
          g.fillRect(sx + TILE - 12, sy + 9, 4, TILE - 18);
          g.fillStyle = 'rgba(180,120,255,0.35)';
          g.fillRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
        } else if (id === LAVA) {
          g.fillStyle = `rgba(255,190,90,${0.3 + 0.22 * Math.sin(game.run.time * 3 + x)})`;
          g.fillRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
          g.fillStyle = `rgba(255,120,40,${0.18 + 0.12 * Math.sin(game.run.time * 5 + y)})`;
          g.fillRect(sx + 6, sy + 6, TILE - 12, TILE - 12);
        }
      }
    }
  }

  function drawPlayer(game) {
    const b = game.player.body;
    const px = b.x * TILE - game.camera.x;
    const py = b.y * TILE - game.camera.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    // shadow
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(px + 4, py + 5, w, h);
    // body
    const bodyGrad = g.createLinearGradient(px, py, px, py + h);
    bodyGrad.addColorStop(0, '#f7d25a');
    bodyGrad.addColorStop(1, '#c99a2c');
    g.fillStyle = bodyGrad;
    g.fillRect(px, py, w, h);
    // suit band
    g.fillStyle = '#3b4a63';
    g.fillRect(px, game.run.gravity > 0 ? py + h - 9 : py, w, 9);
    // helmet
    g.fillStyle = '#2a3448';
    g.fillRect(px - 2, game.run.gravity > 0 ? py - 6 : py + h - 4, w + 4, 8);
    // eyes
    g.fillStyle = '#161616';
    const eyeY = game.run.gravity > 0 ? py + 12 : py + h - 20;
    g.fillRect(px + (b.facing > 0 ? w - 9 : 5), eyeY, 4, 5);
    g.fillRect(px + (b.facing > 0 ? w - 17 : 13), eyeY, 4, 5);
    // gravity arrow
    const ax = px + w / 2;
    const ay = game.run.gravity > 0 ? py - 16 : py + h + 16;
    const d = game.run.gravity > 0 ? 1 : -1;
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.moveTo(ax, ay + d * 8);
    g.lineTo(ax - 7, ay - d * 2);
    g.lineTo(ax + 7, ay - d * 2);
    g.closePath();
    g.fill();
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (!game.player.reaches(cell.x, cell.y)) return;
    const sx = cell.x * TILE - game.camera.x;
    const sy = cell.y * TILE - game.camera.y;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 2;
    g.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(sx + TILE / 2, sy + 4);
    g.lineTo(sx + TILE / 2, sy + TILE - 4);
    g.moveTo(sx + 4, sy + TILE / 2);
    g.lineTo(sx + TILE - 4, sy + TILE / 2);
    g.stroke();
  }

  function drawMinimap(game) {
    const { world } = game;
    const scale = MAP_W / world.width;
    const mapH = world.height * scale;
    const ox = VIEW.width - MAP_W - 20;
    const oy = VIEW.height - mapH - 20;
    // frame
    g.fillStyle = 'rgba(8,10,20,0.6)';
    roundRect(g, ox - 6, oy - 6, MAP_W + 12, mapH + 12, 8);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1;
    g.stroke();
    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        g.fillStyle = id === GEM ? '#5df5e6' : id === LAVA ? '#e2541c' : 'rgba(200,210,225,0.32)';
        g.fillRect(ox + x * scale, oy + y * scale, Math.ceil(scale), Math.ceil(scale));
      }
    }
    const b = game.player.body;
    g.fillStyle = '#ffe14a';
    g.fillRect(ox + b.x * scale - 1, oy + b.y * scale - 1, 4, 4);
  }

  function panel(x, y, w, h) {
    g.fillStyle = 'rgba(8,10,18,0.55)';
    roundRect(g, x, y, w, h, 10);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1;
    g.stroke();
  }

  function drawHud(game) {
    const { run } = game;
    panel(14, 14, 390, 92);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = `bold 22px ${FONT}`;
    g.fillText(`Flip-gems ${run.gems} / ${GEMS}`, 28, 44);
    g.font = `16px ${FONT}`;
    g.fillStyle = '#c9d6e8';
    g.fillText(`Score ${run.score}`, 260, 44);
    g.fillStyle = run.gravity > 0 ? '#9fe0ff' : '#d6a6ff';
    g.font = `bold 15px ${FONT}`;
    g.fillText(`Gravity ${run.gravity > 0 ? 'DOWN' : 'UP'}`, 28, 70);
    g.fillStyle = '#ffffff';
    g.font = `14px ${FONT}`;
    g.fillText(formatTime(run.time), 260, 70);

    // air
    g.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(g, 28, 80, 180, 12, 6);
    g.fill();
    g.fillStyle = run.air > 30 ? '#49e6d6' : '#e2541c';
    g.fillRect(28, 80, 180 * Math.max(0, run.air) / 100, 12);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 1;
    g.strokeRect(28.5, 80.5, 180, 12);
    g.fillStyle = '#ffffff';
    g.font = `11px ${FONT}`;
    g.fillText(`AIR ${Math.round(run.air)}%`, 216, 90);

    HOTBAR.forEach((id, i) => {
      const x = VIEW.width / 2 - 96 + i * 64;
      const y = VIEW.height - 76;
      panel(x, y, 56, 56);
      g.fillStyle = BLOCKS[id].color;
      g.fillRect(x + 13, y + 9, 30, 30);
      g.strokeStyle = i === run.slot ? '#ffffff' : 'rgba(255,255,255,0.25)';
      g.lineWidth = i === run.slot ? 3 : 1;
      g.strokeRect(x + 1.5, y + 1.5, 53, 53);
      g.fillStyle = '#ffffff';
      g.font = `13px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(`${i + 1}  ${run.carried[id] ?? 0}`, x + 28, y + 52);
    });

    const btn = GRAVITY_BTN;
    const btnGrad = g.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    btnGrad.addColorStop(0, run.gravity > 0 ? 'rgba(40,80,140,0.9)' : 'rgba(110,60,170,0.9)');
    btnGrad.addColorStop(1, run.gravity > 0 ? 'rgba(20,40,80,0.9)' : 'rgba(70,30,120,0.9)');
    g.fillStyle = btnGrad;
    roundRect(g, btn.x, btn.y, btn.w, btn.h, 8);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `bold 16px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('FLIP  [G]', btn.x + btn.w / 2, btn.y + btn.h / 2 + 6);

    if (run.message) {
      g.textAlign = 'center';
      g.font = `bold 20px ${FONT}`;
      const w = g.measureText(run.message).width;
      panel(VIEW.width / 2 - w / 2 - 16, 102, w + 32, 34);
      g.fillStyle = '#ffffff';
      g.fillText(run.message, VIEW.width / 2, 126);
    }
  }

  function card(lines, accent = '#ffffff') {
    g.fillStyle = 'rgba(6,8,16,0.72)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    // vignette
    const vg = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 100, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.7);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = vg;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    lines.forEach(([text, size, y, color]) => {
      if (!text) return;
      g.fillStyle = color ?? accent;
      g.font = `${size >= 40 ? 'bold ' : ''}${size}px ${FONT}`;
      g.fillText(text, VIEW.width / 2, y);
    });
  }

  function draw(game, mouse, best) {
    drawSky(game);
    drawTiles(game);
    drawPlayer(game);
    const { run } = game;
    if (run.mode === MODE_PLAY) {
      drawAim(game, mouse);
      drawMinimap(game);
      drawHud(game);
    } else if (run.mode === MODE_TITLE) {
      card([
        ['FLIPSTONE QUARRY', 66, 200, '#ffe14a'],
        ['A voxel sandbox where gravity flips.', 22, 252, '#c9d6e8'],
        ['Three flip-gems are buried in the island below,', 18, 300, '#ffffff'],
        ['three hang in the island above: flip gravity to walk its underside.', 18, 326, '#ffffff'],
        ['Gravity flips loose blocks too, so a good build changes with it.', 17, 360, '#9fe0ff'],
        ['', 0, 0],
        ['A / D walk    W or Space jump    G flips gravity', 17, 416, '#9fe0ff'],
        ['Left click dig    Right click place    1-3 pick a block', 17, 442, '#9fe0ff'],
        ['Air drains as you dig. Fall off the world and the void keeps you.', 16, 480, '#ffb3a0'],
        ['Press Space or click to start', 24, 532, '#ffe14a'],
        [best > 0 ? `Best time ${formatTime(best)}` : '', 16, 572, '#c9d6e8'],
      ]);
    } else if (run.mode === MODE_PAUSED) {
      drawHud(game);
      card([['PAUSED', 48, 330], ['Press P or Space to keep digging', 22, 382]]);
    } else if (run.mode === MODE_WON) {
      card([
        ['ALL SIX FLIP-GEMS', 52, 250, '#5df5e6'],
        ['Both sides of the world are picked clean.', 22, 300, '#ffffff'],
        [`Score ${run.score}     Time ${formatTime(run.time)}`, 26, 360, '#ffe14a'],
        [`${run.dug} blocks dug, ${run.placed} placed`, 19, 400, '#c9d6e8'],
        ['Press Space to quarry again', 22, 466, '#ffffff'],
      ]);
    } else if (run.mode === MODE_LOST) {
      card([
        [run.message || 'RUN OVER', 48, 250, '#ff9b7a'],
        [`${run.gems} of ${GEMS} flip-gems     Score ${run.score}     ${formatTime(run.time)}`, 22, 310, '#ffffff'],
        ['Press Space to try again', 22, 382, '#ffe14a'],
      ]);
    }
  }

  return { draw };
}
