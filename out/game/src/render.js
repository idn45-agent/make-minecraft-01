// The painter: sky, the quarry, dust, the digger, the HUD, and the menu cards.
// Gravity decides the palette (day up top, night when you are upside-down) and flips the block
// bevel, so the whole screen reads as upended the moment G is pressed.

import {
  AIR, BLOCKS, CRYSTAL, FLIP, FLIPSTONE, FLIP_BTN, FONT, GEM, GEMS, HEARTS, HINT,
  HOTBAR, LAVA, MODE, PLAYER, TILE, VIEW,
} from './config.js';
import { hash2 } from './random.js';

const MAP_W = 164;
const MAP_H = Math.round((MAP_W * 44) / 112);

const SKY_DAY = ['#4fa8dd', '#93d0ef', '#ffe4bb'];
const SKY_NIGHT = ['#06061a', '#1b1036', '#3b1f4a'];

function clock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(total / 60)).padStart(2, '0');
  const secs = String(total % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d', { alpha: false });
  const cam = { x: 0, y: 0 };
  let scene = null; // set at the top of draw(); the painters read the frame's game from here

  // -------------------------------------------------------------- primitives

  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function card(x, y, w, h, alpha = 0.62, radius = 12) {
    g.fillStyle = `rgba(9,11,19,${alpha})`;
    roundRect(x, y, w, h, radius);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 1;
    g.stroke();
  }

  function cap(x, y, label, w = 32, h = 28, ink = '#ffe9a3') {
    g.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(x, y, w, h, 6);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.42)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = ink;
    g.font = `800 14px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x + w / 2, y + h / 2 + 1);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
  }

  function flatGem(cx, cy, s, color = '#ffd25e') {
    g.beginPath();
    g.moveTo(cx, cy - s);
    g.lineTo(cx + s * 0.82, cy);
    g.lineTo(cx, cy + s);
    g.lineTo(cx - s * 0.82, cy);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.72)';
    g.lineWidth = 1;
    g.stroke();
  }

  function heartShape(cx, cy, s, filled) {
    g.beginPath();
    g.moveTo(cx, cy + s * 0.62);
    g.bezierCurveTo(cx - s * 1.05, cy - s * 0.1, cx - s * 0.55, cy - s * 0.95, cx, cy - s * 0.32);
    g.bezierCurveTo(cx + s * 0.55, cy - s * 0.95, cx + s * 1.05, cy - s * 0.1, cx, cy + s * 0.62);
    g.closePath();
    if (filled) {
      g.fillStyle = '#ff6b6b';
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath();
      g.ellipse(cx - s * 0.34, cy - s * 0.3, s * 0.16, s * 0.1, -0.5, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.28)';
      g.lineWidth = 1.4;
      g.stroke();
    }
  }

  function triangle(cx, cy, r, pointingUp) {
    g.beginPath();
    if (pointingUp) {
      g.moveTo(cx, cy - r);
      g.lineTo(cx + r, cy + r * 0.7);
      g.lineTo(cx - r, cy + r * 0.7);
    } else {
      g.moveTo(cx, cy + r);
      g.lineTo(cx + r, cy - r * 0.7);
      g.lineTo(cx - r, cy - r * 0.7);
    }
    g.closePath();
    g.fill();
  }

  // -------------------------------------------------------------- sky

  /** A parallax ridge line of hills; `under` hangs it from the top instead of the bottom. */
  function ridge(baseY, amp, drift, color, phase, under) {
    const off = (cam.x * drift) % 420;
    const anchorY = under ? -240 : VIEW.height + 240;
    g.beginPath();
    g.moveTo(-80, anchorY);
    for (let i = -2; i <= 34; i += 1) {
      const x = i * 56 - off;
      const bump = Math.sin(i * 0.44 + phase) * amp + Math.sin(i * 0.19 + phase * 2.1) * amp * 0.65;
      g.lineTo(x, baseY + (under ? bump : -bump));
    }
    g.lineTo(VIEW.width + 80, anchorY);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }

  function paintSky(game, t) {
    const up = game.run.gravity < 0;
    const stops = up ? SKY_NIGHT : SKY_DAY;
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, stops[0]);
    sky.addColorStop(0.52, stops[1]);
    sky.addColorStop(1, stops[2]);
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    if (up) {
      for (let i = 0; i < 84; i += 1) {
        const sx = (hash2(i, 2, 7) * VIEW.width + cam.x * 0.03) % VIEW.width;
        const sy = hash2(i, 5, 3) * VIEW.height * 0.8;
        const twinkle = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.4 + i));
        g.fillStyle = `rgba(233,240,255,${(0.25 + hash2(i, 9) * 0.5) * twinkle})`;
        const size = hash2(i, 11) > 0.86 ? 2.4 : 1.4;
        g.fillRect(sx, sy, size, size);
      }

      const moonX = 1010 - cam.x * 0.04;
      const moonY = 150;
      const halo = g.createRadialGradient(moonX, moonY, 8, moonX, moonY, 190);
      halo.addColorStop(0, 'rgba(210,224,255,0.30)');
      halo.addColorStop(1, 'rgba(210,224,255,0)');
      g.fillStyle = halo;
      g.fillRect(moonX - 200, moonY - 200, 400, 400);
      g.fillStyle = '#e9efff';
      g.beginPath();
      g.arc(moonX, moonY, 44, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(150,165,205,0.5)';
      g.beginPath();
      g.arc(moonX - 14, moonY - 10, 9, 0, Math.PI * 2);
      g.arc(moonX + 12, moonY + 14, 6, 0, Math.PI * 2);
      g.arc(moonX + 6, moonY - 20, 4, 0, Math.PI * 2);
      g.fill();

      ridge(VIEW.height * 0.2, 46, 0.12, 'rgba(23,17,44,0.85)', 1.7, true);
      ridge(VIEW.height * 0.13, 32, 0.22, 'rgba(14,11,30,0.9)', 3.1, true);

      // Grit drifting upward past the inverted camera.
      for (let i = 0; i < 26; i += 1) {
        const sx = (hash2(i, 17, 5) * (VIEW.width + 200) + Math.sin(t * 0.4 + i) * 30) % (VIEW.width + 60) - 30;
        const travel = (t * (40 + hash2(i, 22) * 90) + hash2(i, 31) * VIEW.height) % (VIEW.height + 80);
        g.fillStyle = 'rgba(180,190,255,0.16)';
        g.fillRect(sx, VIEW.height - travel, 1.6, 12);
      }
      return;
    }

    const sunX = 1040 - cam.x * 0.04;
    const sunY = 132;
    const glow = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, 210);
    glow.addColorStop(0, 'rgba(255,244,196,0.55)');
    glow.addColorStop(0.5, 'rgba(255,236,170,0.18)');
    glow.addColorStop(1, 'rgba(255,236,170,0)');
    g.fillStyle = glow;
    g.fillRect(sunX - 230, sunY - 230, 460, 460);
    g.fillStyle = '#fff6d0';
    g.beginPath();
    g.arc(sunX, sunY, 42, 0, Math.PI * 2);
    g.fill();

    for (let i = 0; i < 5; i += 1) {
      const cx = ((hash2(i, 4, 2) * 1500 - cam.x * 0.09 + t * (3 + i)) % 1500) - 110;
      const cy = 62 + hash2(i, 8) * 120;
      const s = 0.7 + hash2(i, 12) * 0.7;
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(cx, cy, 54 * s, 17 * s, 0, 0, Math.PI * 2);
      g.ellipse(cx + 34 * s, cy - 9 * s, 34 * s, 15 * s, 0, 0, Math.PI * 2);
      g.ellipse(cx - 36 * s, cy + 4 * s, 28 * s, 12 * s, 0, 0, Math.PI * 2);
      g.fill();
    }

    ridge(VIEW.height * 0.66, 58, 0.1, 'rgba(96,142,138,0.55)', 0.9, false);
    ridge(VIEW.height * 0.74, 44, 0.2, 'rgba(64,100,108,0.6)', 2.4, false);
  }

  // -------------------------------------------------------------- voxels

  function openToAir(x, y) {
    const id = scene.world.get(x, y);
    return id === AIR || BLOCKS[id].solid === false;
  }

  function flecks(x, y, count, color, size, salt) {
    g.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      const px = Math.floor(hash2(x, y, i * 3 + salt) * (TILE - size - 4)) + 2;
      const py = Math.floor(hash2(x, y, i * 3 + salt + 1) * (TILE - size - 4)) + 2;
      const s = size + hash2(x, y, i * 5 + salt);
      g.fillRect(px, py, s, s);
    }
  }

  function paintCell(id, x, y, sx, sy) {
    const block = BLOCKS[id];
    const t = scene.run.time;
    const up = scene.run.gravity < 0;

    if (id === 1) {
      // Turf: dirt body, green skin, and grass blades on whichever side faces open air.
      g.fillStyle = '#8a5a37';
      g.fillRect(sx, sy, TILE, TILE);
      flecks(x, y, 5, 'rgba(60,36,20,0.35)', 2, 1);
      flecks(x, y, 3, 'rgba(198,148,96,0.35)', 2, 7);
      if (openToAir(x, y - 1)) {
        g.fillStyle = '#57a846';
        g.fillRect(sx, sy, TILE, 9);
        g.fillStyle = '#79ce5f';
        g.fillRect(sx, sy, TILE, 4);
        for (let i = 0; i < 4; i += 1) {
          const bx = sx + 3 + Math.floor(hash2(x, y, i) * (TILE - 8));
          g.fillStyle = '#7bd45f';
          g.fillRect(bx, sy - 2, 2, 3);
        }
      }
      if (openToAir(x, y + 1)) {
        g.fillStyle = '#4d9c40';
        g.fillRect(sx, sy + TILE - 8, TILE, 8);
        for (let i = 0; i < 3; i += 1) {
          const bx = sx + 4 + Math.floor(hash2(x, y, i + 9) * (TILE - 10));
          g.fillStyle = '#63b851';
          g.fillRect(bx, sy + TILE, 2, 3 + Math.floor(hash2(x, y, i + 4) * 3));
        }
      }
    } else if (id === 2) {
      g.fillStyle = block.color;
      g.fillRect(sx, sy, TILE, TILE);
      flecks(x, y, 7, 'rgba(59,34,18,0.34)', 2, 3);
      flecks(x, y, 4, 'rgba(205,158,110,0.3)', 2, 11);
    } else if (id === 3) {
      g.fillStyle = block.color;
      g.fillRect(sx, sy, TILE, TILE);
      flecks(x, y, 6, 'rgba(48,54,66,0.3)', 2, 5);
      flecks(x, y, 4, 'rgba(184,192,206,0.22)', 2, 13);
      g.strokeStyle = 'rgba(44,50,62,0.4)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(sx + 4 + hash2(x, y, 2) * 8, sy + 4);
      g.lineTo(sx + 8 + hash2(x, y, 3) * 8, sy + TILE - 6);
      g.moveTo(sx + TILE - 6, sy + 6 + hash2(x, y, 4) * 8);
      g.lineTo(sx + TILE - 12, sy + TILE - 8);
      g.stroke();
    } else if (id === 4) {
      g.fillStyle = block.color;
      g.fillRect(sx, sy, TILE, TILE);
      flecks(x, y, 12, 'rgba(160,134,66,0.28)', 1.4, 6);
      flecks(x, y, 6, 'rgba(255,247,206,0.4)', 1.6, 15);
      g.fillStyle = 'rgba(255,246,204,0.35)';
      g.fillRect(sx + 2, sy + 2, TILE - 4, 2);
    } else if (id === 5) {
      g.fillStyle = block.color;
      g.fillRect(sx, sy, TILE, TILE);
      for (let i = 0; i < 6; i += 1) {
        const px = sx + 3 + hash2(x, y, i * 2 + 1) * (TILE - 10);
        const py = sy + 3 + hash2(x, y, i * 2 + 2) * (TILE - 10);
        g.fillStyle = i % 2 ? 'rgba(70,66,62,0.45)' : 'rgba(206,202,193,0.4)';
        g.beginPath();
        g.ellipse(px, py, 2.6, 2.1, i, 0, Math.PI * 2);
        g.fill();
      }
    } else if (id === 6) {
      g.fillStyle = '#5c2d8f';
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = block.color;
      g.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
      for (let i = 0; i < 3; i += 1) {
        const ox = 4 + i * 8 + hash2(x, y, i) * 3;
        g.fillStyle = i === 1 ? '#e2c4ff' : '#c79cff';
        g.beginPath();
        g.moveTo(sx + ox, sy + TILE - 4);
        g.lineTo(sx + ox + 5, sy + TILE - 4);
        g.lineTo(sx + ox + 2, sy + 5);
        g.closePath();
        g.fill();
      }
      g.fillStyle = `rgba(200,150,255,${0.25 + 0.15 * Math.sin(t * 2.4 + x * 0.7 + y)})`;
      g.fillRect(sx, sy, TILE, TILE);
    } else if (id === 7) {
      g.fillStyle = '#0e3b3e';
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = block.color;
      g.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
      const pulse = 0.45 + 0.4 * Math.sin(t * 3.2 + x * 0.9 + y * 0.5);
      g.strokeStyle = `rgba(160,255,246,${pulse})`;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(sx + 6, sy + TILE - 9);
      g.lineTo(sx + TILE / 2, sy + 7);
      g.lineTo(sx + TILE - 6, sy + TILE - 9);
      g.stroke();
      g.fillStyle = `rgba(120,255,240,${0.16 + pulse * 0.2})`;
      g.fillRect(sx, sy, TILE, TILE);
    } else if (id === 8) {
      g.fillStyle = '#7a5417';
      g.fillRect(sx, sy, TILE, TILE);
      const pulse = 0.5 + 0.3 * Math.sin(t * 3.4 + x + y * 0.6);
      const glow = g.createRadialGradient(sx + TILE / 2, sy + TILE / 2, 3, sx + TILE / 2, sy + TILE / 2, TILE * 1.1);
      glow.addColorStop(0, `rgba(255,214,110,${0.55 * pulse + 0.15})`);
      glow.addColorStop(1, 'rgba(255,214,110,0)');
      g.fillStyle = glow;
      g.fillRect(sx - TILE / 2, sy - TILE / 2, TILE * 2, TILE * 2);
      flatGem(sx + TILE / 2, sy + TILE / 2, TILE * 0.3, '#ffd75e');
      g.fillStyle = `rgba(255,255,255,${0.4 + pulse * 0.4})`;
      g.fillRect(sx + TILE / 2 - 1, sy + 4, 2, TILE - 8);
      g.fillRect(sx + 4, sy + TILE / 2 - 1, TILE - 8, 2);
    } else if (id === 9) {
      g.fillStyle = '#9c2f0c';
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = block.color;
      g.fillRect(sx, sy + 2, TILE, TILE - 2);
      const wave = Math.sin(t * 3 + x * 0.8) * 3;
      g.fillStyle = '#ffa845';
      g.fillRect(sx, sy + 3 + wave, TILE, 5);
      g.fillStyle = 'rgba(255,236,170,0.75)';
      g.fillRect(sx + 4 + Math.sin(t * 2 + y) * 4, sy + 5 + wave, 8, 3);
      for (let i = 0; i < 2; i += 1) {
        const bubble = (t * 0.7 + hash2(x, y, i)) % 1;
        g.fillStyle = `rgba(255,190,90,${0.5 * (1 - bubble)})`;
        g.beginPath();
        g.arc(sx + 8 + hash2(x, y, i + 3) * 16, sy + TILE - 4 - bubble * 12, 2 + bubble * 2.5, 0, Math.PI * 2);
        g.fill();
      }
      const glow = g.createRadialGradient(sx + TILE / 2, sy + TILE / 2, 4, sx + TILE / 2, sy + TILE / 2, TILE * 1.25);
      glow.addColorStop(0, 'rgba(255,120,40,0.22)');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = glow;
      g.fillRect(sx - TILE / 2, sy - TILE / 2, TILE * 2, TILE * 2);
    } else if (id === 10) {
      g.fillStyle = block.color;
      g.fillRect(sx, sy, TILE, TILE);
      flecks(x, y, 5, 'rgba(120,132,160,0.2)', 3, 4);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(sx + 5, sy + 5, 3, 3);
      g.fillRect(sx + TILE - 9, sy + TILE - 9, 3, 3);
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
    } else {
      g.fillStyle = block.color;
      g.fillRect(sx, sy, TILE, TILE);
    }

    // Bevel: the bright lip faces the sky above and the shadow faces the ground below, so a
    // flip visibly turns the whole quarry over.
    const lit = 'rgba(255,255,255,0.13)';
    const shade = up ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.26)';
    if (openToAir(x, y - 1)) {
      g.fillStyle = up ? shade : lit;
      g.fillRect(sx, up ? sy + TILE - 4 : sy, TILE, 4);
    }
    if (openToAir(x, y + 1)) {
      g.fillStyle = up ? lit : shade;
      g.fillRect(sx, up ? sy : sy + TILE - 4, TILE, 4);
    }
    if (openToAir(x - 1, y)) {
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(sx, sy, 3, TILE);
    }
    if (openToAir(x + 1, y)) {
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(sx + TILE - 3, sy, 3, TILE);
    }
  }

  function paintTiles(game) {
    const x0 = Math.floor(cam.x / TILE) - 1;
    const y0 = Math.floor(cam.y / TILE) - 1;
    const x1 = x0 + Math.ceil(VIEW.width / TILE) + 2;
    const y1 = y0 + Math.ceil(VIEW.height / TILE) + 2;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = game.world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - cam.x);
        const sy = Math.round(y * TILE - cam.y);
        if (sx < -TILE || sy < -TILE || sx > VIEW.width || sy > VIEW.height) continue;
        paintCell(id, x, y, sx, sy);
        g.strokeStyle = 'rgba(10,12,20,0.22)';
        g.lineWidth = 1;
        g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
      }
    }
  }

  // -------------------------------------------------------------- actors

  function paintDust(game) {
    for (const b of game.fx.bits) {
      g.globalAlpha = Math.min(1, Math.max(0, b.life / b.max) * 1.4);
      g.fillStyle = b.color;
      g.fillRect(Math.round(b.x - cam.x), Math.round(b.y - cam.y), b.size, b.size);
    }
    g.globalAlpha = 1;
  }

  function paintTags(game) {
    g.textAlign = 'center';
    for (const f of game.fx.texts) {
      g.globalAlpha = Math.max(0, f.life / f.max);
      g.font = `800 15px ${FONT}`;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillText(f.text, f.x - cam.x + 1, f.y - cam.y + 1);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    g.globalAlpha = 1;
    g.textAlign = 'left';
  }

  function paintDigger(game) {
    const b = game.player.body;
    const cx = (b.x + PLAYER.width / 2) * TILE - cam.x;
    const cy = (b.y + PLAYER.height / 2) * TILE - cam.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const up = game.run.gravity < 0;
    const bob = b.grounded ? Math.sin(b.stride * 9) * 1.4 : 0;
    const blinking = game.run.invuln > 0 && Math.floor(game.run.time * 14) % 2 === 0;

    g.save();
    g.translate(cx, cy + bob);
    if (up) g.scale(1, -1);
    g.globalAlpha = blinking ? 0.45 : 1;

    g.fillStyle = '#2b3242';
    roundRect(-w / 2 - 2, h / 2 - 9, w + 4, 9, 3);
    g.fill();

    const torso = g.createLinearGradient(0, -h / 2, 0, h / 2);
    torso.addColorStop(0, '#ffd35c');
    torso.addColorStop(1, '#d79a2c');
    g.fillStyle = torso;
    roundRect(-w / 2, -h / 2 + 9, w, h - 18, 6);
    g.fill();

    g.fillStyle = '#34415c';
    g.fillRect(-w / 2 + 4, -h / 2 + 15, 4, h - 34);
    g.fillRect(w / 2 - 8, -h / 2 + 15, 4, h - 34);
    g.fillRect(-w / 2, h / 2 - 20, w, 6);

    g.fillStyle = '#f6cf74';
    roundRect(-w / 2 + 2, -h / 2 - 2, w - 4, 20, 6);
    g.fill();
    g.fillStyle = '#ffb648';
    roundRect(-w / 2 - 1, -h / 2 - 4, w + 2, 10, 4);
    g.fill();
    g.fillStyle = '#fff3c4';
    g.fillRect(b.facing > 0 ? w / 2 - 10 : -w / 2 + 4, -h / 2 + 3, 6, 4);

    g.fillStyle = '#2a1f14';
    const eyeX = b.facing > 0 ? 1 : -7;
    g.fillRect(eyeX, -h / 2 + 11, 3, 4);
    g.fillRect(eyeX + 6, -h / 2 + 11, 3, 4);

    const flutter = Math.sin(game.run.time * 9) * 2;
    g.fillStyle = '#e2564a';
    g.beginPath();
    g.moveTo(-w / 2 + 2, -h / 2 + 19);
    g.lineTo(w / 2 - 2, -h / 2 + 19);
    g.lineTo(w / 2 - 4, -h / 2 + 26);
    g.lineTo(-w / 2 + 4, -h / 2 + 26);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-b.facing * (w / 2 - 4), -h / 2 + 20);
    g.lineTo(-b.facing * (w / 2 + 12), -h / 2 + 24 + flutter);
    g.lineTo(-b.facing * (w / 2 + 10), -h / 2 + 30 + flutter);
    g.lineTo(-b.facing * (w / 2 - 6), -h / 2 + 27);
    g.closePath();
    g.fill();

    const lampX = b.facing > 0 ? w / 2 - 3 : -w / 2 + 3;
    const lampY = -h / 2 + 6;
    const cone = g.createRadialGradient(lampX, lampY, 1, lampX, lampY, 64);
    cone.addColorStop(0, 'rgba(255,246,198,0.55)');
    cone.addColorStop(1, 'rgba(255,246,198,0)');
    g.fillStyle = cone;
    g.fillRect(lampX - 64, lampY - 64, 128, 128);
    g.fillStyle = '#fffbe4';
    g.beginPath();
    g.arc(lampX, lampY, 3, 0, Math.PI * 2);
    g.fill();

    g.globalAlpha = 1;
    g.restore();

    // Charge pips float just above the digger's head (below the feet when upside-down).
    const pipW = 7;
    const gap = 3;
    const total = FLIP.max * pipW + (FLIP.max - 1) * gap;
    const px = cx - total / 2;
    const py = cy - (up ? -1 : 1) * (h / 2 + 13);
    for (let i = 0; i < FLIP.max; i += 1) {
      g.fillStyle = i < game.run.charges ? 'rgba(143,252,241,0.9)' : 'rgba(255,255,255,0.16)';
      g.fillRect(px + i * (pipW + gap), py, pipW, 3);
    }
  }

  function paintAim(game, pointer) {
    const cell = game.cellAt(pointer.x, pointer.y);
    const sx = cell.x * TILE - cam.x;
    const sy = cell.y * TILE - cam.y;
    if (sx < -TILE || sy < -TILE || sx > VIEW.width || sy > VIEW.height) return;
    const reachable = game.player.inReach(cell.x, cell.y);
    const occupied = game.world.get(cell.x, cell.y) !== AIR;

    g.strokeStyle = !reachable ? 'rgba(255,255,255,0.22)' : occupied ? '#ffe27a' : '#7ff4ea';
    g.lineWidth = 2;
    const c = 8;
    g.beginPath();
    g.moveTo(sx + 2, sy + 2 + c);
    g.lineTo(sx + 2, sy + 2);
    g.lineTo(sx + 2 + c, sy + 2);
    g.moveTo(sx + TILE - 2 - c, sy + 2);
    g.lineTo(sx + TILE - 2, sy + 2);
    g.lineTo(sx + TILE - 2, sy + 2 + c);
    g.moveTo(sx + TILE - 2, sy + TILE - 2 - c);
    g.lineTo(sx + TILE - 2, sy + TILE - 2);
    g.lineTo(sx + TILE - 2 - c, sy + TILE - 2);
    g.moveTo(sx + 2 + c, sy + TILE - 2);
    g.lineTo(sx + 2, sy + TILE - 2);
    g.lineTo(sx + 2, sy + TILE - 2 - c);
    g.stroke();

    if (!reachable) {
      const p = game.player.center();
      g.setLineDash([4, 7]);
      g.strokeStyle = 'rgba(255,255,255,0.16)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(p.x * TILE - cam.x, p.y * TILE - cam.y);
      g.lineTo(sx + TILE / 2, sy + TILE / 2);
      g.stroke();
      g.setLineDash([]);
    }
  }

  // -------------------------------------------------------------- HUD

  function paintHud(game) {
    const { run } = game;
    const up = run.gravity < 0;

    card(16, 14, 342, 98, 0.84, 14);
    for (let i = 0; i < HEARTS; i += 1) heartShape(38 + i * 28, 44, 11, i < run.hearts);
    flatGem(152, 44, 11);
    g.textAlign = 'left';
    g.fillStyle = '#fff6da';
    g.font = `800 21px ${FONT}`;
    g.fillText(`${run.gems}`, 172, 51);
    g.fillStyle = 'rgba(255,246,218,0.6)';
    g.font = `700 15px ${FONT}`;
    g.fillText(`/ ${GEMS} flip-gems`, 190, 51);
    g.fillStyle = 'rgba(255,255,255,0.82)';
    g.font = `800 15px ${FONT}`;
    g.fillText(`SCORE ${run.score}`, 30, 84);
    g.fillStyle = 'rgba(143,252,241,0.88)';
    g.fillText(`FLIPS ${run.flips}`, 150, 84);
    g.fillStyle = 'rgba(0,0,0,0.32)';
    roundRect(252, 68, 94, 24, 12);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.72)';
    g.font = `700 14px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(clock(run.time), 299, 85);
    g.textAlign = 'left';

    // Gravity readout, which is also the on-screen flip button.
    const btn = FLIP_BTN;
    const fill = g.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    if (up) {
      fill.addColorStop(0, 'rgba(92,58,150,0.92)');
      fill.addColorStop(1, 'rgba(46,28,84,0.92)');
    } else {
      fill.addColorStop(0, 'rgba(30,84,132,0.92)');
      fill.addColorStop(1, 'rgba(16,44,76,0.92)');
    }
    g.fillStyle = fill;
    roundRect(btn.x, btn.y, btn.w, btn.h, 14);
    g.fill();
    g.strokeStyle = run.charges > 0 ? 'rgba(143,252,241,0.65)' : 'rgba(255,255,255,0.2)';
    g.lineWidth = 1.6;
    g.stroke();

    g.fillStyle = up ? '#c9a6ff' : '#8fe4ff';
    triangle(btn.x + 30, btn.y + 34, 13, up);

    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.62)';
    g.font = `800 11px ${FONT}`;
    g.fillText('GRAVITY', btn.x + 54, btn.y + 24);
    g.fillStyle = '#ffffff';
    g.font = `800 20px ${FONT}`;
    g.fillText(up ? 'UP' : 'DOWN', btn.x + 54, btn.y + 45);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = `800 12px ${FONT}`;
    g.fillText('FLIP  G', btn.x + btn.w - 14, btn.y + 26);
    g.textAlign = 'left';

    const pipX = btn.x + 54;
    const pipY = btn.y + 55;
    for (let i = 0; i < FLIP.max; i += 1) {
      g.fillStyle = i < run.charges ? '#8ffcf1' : 'rgba(255,255,255,0.16)';
      roundRect(pipX + i * 22, pipY, 18, 6, 3);
      g.fill();
    }
    if (run.charges < FLIP.max) {
      const ratio = Math.min(1, run.chargeClock / FLIP.recharge);
      g.fillStyle = 'rgba(143,252,241,0.45)';
      roundRect(pipX + run.charges * 22, pipY, 18 * ratio, 6, 3);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.font = `700 10px ${FONT}`;
    g.fillText('flip charge', pipX + 70, pipY + 7);

    // The one line that must be readable at a glance.
    card(16, VIEW.height - 68, 322, 52, 0.55, 12);
    cap(28, VIEW.height - 56, 'G', 34, 30);
    g.fillStyle = '#bffcf6';
    g.font = `800 17px ${FONT}`;
    g.fillText(HINT, 72, VIEW.height - 36);

    // Hotbar.
    const slot = 54;
    const gap = 8;
    const width = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    const hotX = VIEW.width / 2 - width / 2;
    const hotY = VIEW.height - 74;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.font = `800 11px ${FONT}`;
    g.fillText(`BUILD WITH  ·  ${BLOCKS[HOTBAR[run.slot]].name.toUpperCase()}`, VIEW.width / 2, hotY - 9);

    HOTBAR.forEach((id, i) => {
      const x = hotX + i * (slot + gap);
      const chosen = i === run.slot;
      g.fillStyle = chosen ? 'rgba(38,46,64,0.92)' : 'rgba(9,11,19,0.66)';
      roundRect(x, hotY, slot, slot, 10);
      g.fill();
      g.strokeStyle = chosen ? '#ffe27a' : 'rgba(255,255,255,0.18)';
      g.lineWidth = chosen ? 2 : 1;
      g.stroke();

      g.fillStyle = BLOCKS[id].color;
      roundRect(x + 11, hotY + 9, slot - 22, slot - 26, 5);
      g.fill();
      if (id === CRYSTAL) {
        g.strokeStyle = 'rgba(230,210,255,0.8)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x + 16, hotY + 28);
        g.lineTo(x + 24, hotY + 16);
        g.lineTo(x + 31, hotY + 26);
        g.stroke();
      } else {
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(x + 14, hotY + 13, 10, 4);
        g.fillRect(x + 26, hotY + 24, 12, 4);
      }

      g.fillStyle = 'rgba(255,255,255,0.65)';
      g.font = `800 10px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(`${i + 1}`, x + 5, hotY + 13);
      g.textAlign = 'right';
      g.fillStyle = (run.carried[id] ?? 0) > 0 ? '#ffffff' : 'rgba(255,120,110,0.9)';
      g.font = `800 13px ${FONT}`;
      g.fillText(`${run.carried[id] ?? 0}`, x + slot - 6, hotY + slot - 6);
    });

    // Minimap of the whole quarry, with the digger as a gold dot.
    const mapX = VIEW.width - MAP_W - 20;
    const mapY = VIEW.height - MAP_H - 20;
    card(mapX - 8, mapY - 24, MAP_W + 16, MAP_H + 32, 0.58, 10);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.font = `800 10px ${FONT}`;
    g.fillText('QUARRY MAP', mapX, mapY - 10);
    const sxScale = MAP_W / game.world.width;
    const syScale = MAP_H / game.world.height;
    for (let y = 0; y < game.world.height; y += 2) {
      for (let x = 0; x < game.world.width; x += 2) {
        const id = game.world.get(x, y);
        if (id === AIR) continue;
        g.fillStyle = id === GEM ? '#ffd75e'
          : id === LAVA ? '#ff7a3c'
            : id === FLIPSTONE ? '#7ff4ea'
              : id === CRYSTAL ? '#c79cff'
                : 'rgba(196,208,226,0.34)';
        g.fillRect(mapX + x * sxScale, mapY + y * syScale, sxScale * 2, syScale * 2);
      }
    }
    if (!up) {
      const c = game.player.center();
      g.fillStyle = '#ffe14a';
      g.fillRect(mapX + c.x * sxScale - 2, mapY + c.y * syScale - 2, 5, 5);
    }

    if (run.message) {
      g.textAlign = 'center';
      g.font = `800 18px ${FONT}`;
      const w = g.measureText(run.message).width;
      g.globalAlpha = Math.min(1, run.messageTime / 0.5);
      card(VIEW.width / 2 - w / 2 - 18, 122, w + 36, 38, 0.62, 19);
      g.fillStyle = '#fff6d8';
      g.fillText(run.message, VIEW.width / 2, 147);
      g.globalAlpha = 1;
      g.textAlign = 'left';
    }

    if (run.banner > 0) {
      const elapsed = 1.3 - run.banner;
      const alpha = Math.min(1, elapsed / 0.16) * Math.min(1, run.banner / 0.32);
      if (alpha > 0.01) {
        const bw = 400;
        const bh = 76;
        const bx = VIEW.width / 2 - bw / 2;
        const by = 316;
        g.save();
        g.globalAlpha = alpha;
        card(bx, by, bw, bh, 0.74, 18);
        g.strokeStyle = up ? 'rgba(143,252,241,0.85)' : 'rgba(255,226,130,0.85)';
        g.lineWidth = 2;
        roundRect(bx, by, bw, bh, 18);
        g.stroke();
        g.textAlign = 'center';
        g.fillStyle = up ? '#bffcf6' : '#ffe9a3';
        g.font = `900 34px ${FONT}`;
        g.fillText('GRAVITY FLIPPED!', VIEW.width / 2, by + 46);
        g.fillStyle = 'rgba(255,255,255,0.72)';
        g.font = `700 13px ${FONT}`;
        g.fillText(up ? 'The ceiling is your floor' : 'The floor is yours again', VIEW.width / 2, by + 66);
        g.restore();
        g.textAlign = 'left';
      }
    }
  }

  // -------------------------------------------------------------- cards

  function scrim(strength = 0.68) {
    g.fillStyle = `rgba(5,7,14,${strength})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    const light = g.createRadialGradient(
      VIEW.width / 2, VIEW.height * 0.42, 60,
      VIEW.width / 2, VIEW.height * 0.42, VIEW.width * 0.72,
    );
    light.addColorStop(0, 'rgba(30,40,66,0.35)');
    light.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function stats(items, y) {
    const gap = 250;
    const startX = VIEW.width / 2 - ((items.length - 1) * gap) / 2;
    items.forEach(([label, value], i) => {
      const x = startX + i * gap;
      g.textAlign = 'center';
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.font = `800 11px ${FONT}`;
      g.fillText(label, x, y);
      g.fillStyle = '#fff5dc';
      g.font = `800 26px ${FONT}`;
      g.fillText(value, x, y + 30);
    });
    g.textAlign = 'left';
  }

  function paintTitle(best) {
    scrim(0.66);
    g.textAlign = 'center';

    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.font = `900 70px ${FONT}`;
    g.fillText('FLIPSTONE', VIEW.width / 2 + 4, 152);
    g.fillStyle = '#fff1cd';
    g.fillText('FLIPSTONE', VIEW.width / 2, 148);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillText('QUARRY', VIEW.width / 2 + 4, 218);
    g.fillStyle = '#ffc93f';
    g.fillText('QUARRY', VIEW.width / 2, 214);

    g.fillStyle = 'rgba(255,255,255,0.72)';
    g.font = `600 18px ${FONT}`;
    g.fillText('a gravity-flipping voxel sandbox — mine, build, survive upside-down', VIEW.width / 2, 248);

    card(VIEW.width / 2 - 380, 274, 760, 190, 0.58, 16);
    g.textAlign = 'left';
    g.fillStyle = '#ffe27a';
    g.font = `800 16px ${FONT}`;
    g.fillText('THE JOB', VIEW.width / 2 - 352, 304);
    g.fillStyle = 'rgba(255,255,255,0.86)';
    g.font = `500 16px ${FONT}`;
    g.fillText('Recover seven flip-gems: four buried in the ground island, three in the hanging one.', VIEW.width / 2 - 352, 332);
    g.fillText('Flip gravity to mine the ceiling — and to reach what nothing else can.', VIEW.width / 2 - 352, 356);

    const controls = [
      ['A', 'D', 'walk'],
      ['W', 'SPACE', 'jump'],
      ['LMB', '', 'mine'],
      ['RMB', '', 'build'],
      ['1-4', '', 'pick block'],
    ];
    let cx = VIEW.width / 2 - 352;
    controls.forEach(([key, key2, label]) => {
      g.font = `800 14px ${FONT}`;
      const kw = Math.max(30, Math.round(g.measureText(key).width) + 18);
      cap(cx, 376, key, kw, 24, '#cfe6ff');
      let textX = cx + kw + 8;
      if (key2) {
        const kw2 = Math.max(32, Math.round(g.measureText(key2).width) + 18);
        cap(textX - 2, 376, key2, kw2, 24, '#cfe6ff');
        textX += kw2 + 6;
      }
      g.fillStyle = 'rgba(255,255,255,0.72)';
      g.font = `600 13px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(label, textX + 4, 393);
      cx = textX + 4 + g.measureText(label).width + 20;
    });

    g.fillStyle = 'rgba(255,170,150,0.92)';
    g.font = `600 14px ${FONT}`;
    g.textAlign = 'left';
    g.fillText('Fail: lose all three hearts to lava, a falling block, or the void above the island.', VIEW.width / 2 - 352, 440);

    g.textAlign = 'center';
    g.fillStyle = 'rgba(143,252,241,0.16)';
    roundRect(VIEW.width / 2 - 232, 486, 464, 52, 26);
    g.fill();
    g.strokeStyle = 'rgba(143,252,241,0.7)';
    g.lineWidth = 1.6;
    g.stroke();
    g.fillStyle = '#bffcf6';
    g.font = `800 24px ${FONT}`;
    g.fillText(HINT, VIEW.width / 2, 520);

    g.fillStyle = '#ffe27a';
    g.font = `800 20px ${FONT}`;
    g.fillText('Press Space or click to start digging', VIEW.width / 2, 578);

    if (best && best.time > 0) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.font = `700 14px ${FONT}`;
      g.fillText(`BEST CLEAR  ${clock(best.time)}  ·  ${best.score} pts  ·  ${best.hearts} hearts left`, VIEW.width / 2, 614);
    } else {
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.font = `700 14px ${FONT}`;
      g.fillText('No quarry cleared yet — be the first to empty it.', VIEW.width / 2, 614);
    }

    g.fillStyle = 'rgba(255,255,255,0.32)';
    g.font = `600 12px ${FONT}`;
    g.fillText('Flipstone Quarry · a 2D canvas voxel sandbox · P pauses, R restarts', VIEW.width / 2, 664);
    g.textAlign = 'left';
  }

  function paintPaused() {
    scrim(0.55);
    g.textAlign = 'center';
    g.fillStyle = '#fff1cd';
    g.font = `900 52px ${FONT}`;
    g.fillText('PAUSED', VIEW.width / 2, 320);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.font = `600 18px ${FONT}`;
    g.fillText('Press P or Escape to keep digging', VIEW.width / 2, 364);
    g.fillStyle = 'rgba(143,252,241,0.9)';
    g.font = `700 15px ${FONT}`;
    g.fillText(HINT, VIEW.width / 2, 402);
    g.textAlign = 'left';
  }

  function paintWon(game, best) {
    const { run } = game;
    scrim(0.7);
    g.textAlign = 'center';
    g.fillStyle = '#ffe27a';
    g.font = `900 58px ${FONT}`;
    g.fillText('QUARRY CLEARED', VIEW.width / 2, 190);
    g.fillStyle = 'rgba(255,255,255,0.72)';
    g.font = `600 18px ${FONT}`;
    g.fillText('Seven flip-gems, top side and underside. The quarry is yours.', VIEW.width / 2, 224);
    stats([
      ['SCORE', String(run.score)],
      ['TIME', clock(run.time)],
      ['HEARTS LEFT', String(run.hearts)],
    ], 286);
    stats([
      ['BLOCKS DUG', String(run.dug)],
      ['BLOCKS BUILT', String(run.placed)],
      ['CLEAR BONUS', `+${run.bonus}`],
    ], 366);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.font = `700 13px ${FONT}`;
    g.fillText(`Best clear ${clock(best?.time ?? 0)}  ·  ${best?.score ?? 0} pts`, VIEW.width / 2, 462);
    g.fillStyle = '#ffe27a';
    g.font = `800 21px ${FONT}`;
    g.fillText('Press Space to quarry again', VIEW.width / 2, 524);
    g.fillStyle = 'rgba(143,252,241,0.75)';
    g.font = `700 14px ${FONT}`;
    g.fillText(HINT, VIEW.width / 2, 556);
    g.textAlign = 'left';
  }

  function paintLost(game, best) {
    const { run } = game;
    scrim(0.72);
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,140,120,0.85)';
    g.font = `800 13px ${FONT}`;
    g.fillText('RUN OVER', VIEW.width / 2, 196);
    g.fillStyle = '#ffb08f';
    g.font = `900 50px ${FONT}`;
    g.fillText(run.cause || 'The quarry won', VIEW.width / 2, 252);
    stats([
      ['GEMS', `${run.gems} / ${GEMS}`],
      ['SCORE', String(run.score)],
      ['TIME', clock(run.time)],
    ], 306);
    g.fillStyle = 'rgba(255,255,255,0.62)';
    g.font = `600 16px ${FONT}`;
    g.fillText(`${run.dug} blocks dug · ${run.placed} built · best ${clock(best?.time ?? 0)}`, VIEW.width / 2, 392);
    g.fillStyle = 'rgba(255,255,255,0.82)';
    g.font = `600 15px ${FONT}`;
    g.fillText('Tip: wall off the open sky before you flip over the void.', VIEW.width / 2, 430);
    g.fillStyle = '#ffe27a';
    g.font = `800 21px ${FONT}`;
    g.fillText('Press Space to dig again', VIEW.width / 2, 486);
    g.fillStyle = 'rgba(143,252,241,0.75)';
    g.font = `700 14px ${FONT}`;
    g.fillText(HINT, VIEW.width / 2, 518);
    g.textAlign = 'left';
  }

  // -------------------------------------------------------------- frame

  function draw(current, pointer, best) {
    scene = current;
    const t = scene.run.time;
    const shake = scene.camera.shake;
    cam.x = scene.camera.x + (shake > 0 ? Math.sin(t * 93 + 1.3) * shake * 0.55 : 0);
    cam.y = scene.camera.y + (shake > 0 ? Math.cos(t * 107 + 0.7) * shake * 0.5 : 0);

    paintSky(scene, t);
    paintTiles(scene);
    paintDust(scene);
    if (scene.run.mode === MODE.PLAY) paintAim(scene, pointer);
    paintDigger(scene);
    paintTags(scene);

    const mode = scene.run.mode;
    if (mode === MODE.PLAY) paintHud(scene);
    else if (mode === MODE.PAUSED) {
      paintHud(scene);
      paintPaused();
    } else if (mode === MODE.TITLE) paintTitle(best);
    else if (mode === MODE.WON) paintWon(scene, best);
    else if (mode === MODE.LOST) paintLost(scene, best);

    if (scene.camera.flash > 0) {
      g.fillStyle = `rgba(${scene.camera.flashColor},${Math.min(0.7, scene.camera.flash)})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    const vignette = g.createRadialGradient(
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
      VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.78,
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  return { draw };
}
