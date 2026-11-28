// The quarry grid, and how a seed becomes a place.
//
// Two islands: a floor island you can walk on and dig into, and a hanging island overhead
// whose underside is a second floor once gravity points up. Between them is the open quarry,
// and past the hanging island's ends the sky is a void. Loose blocks (sand, gravel) always
// drop the way gravity points, so a flip turns a ceiling of sand into a rockslide.
import {
  AIR, BEDROCK, BLOCKS, CRYSTAL, DIRT, FLIPSTONE, GEM, GEMS, GEMS_ABOVE, GEMS_BELOW,
  GRASS, GRAVEL, LAVA, SAND, STONE, WORLD,
} from './config.js';

const W = WORLD.width;
const H = WORLD.height;

const HANGING = { left: 6, right: 6, underside: 16, thickness: 7 };
const FLOOR = { surface: 28 };

export const SPAWN_COLUMN = Math.floor(W / 2);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createWorld(random) {
  const cells = new Uint8Array(W * H);
  const state = {
    cells,
    gems: [],                       // [x, y] of every flip-gem still in the rock
    surface: new Int16Array(W).fill(-1),  // floor island top row, -1 where there is none
    ceiling: new Int16Array(W).fill(-1),  // hanging island underside row
    gravity: 1,
  };
  const spawn = { x: SPAWN_COLUMN };

  const index = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const set = (x, y, id) => { if (inside(x, y)) cells[index(x, y)] = id; };
  const solid = (x, y) => (inside(x, y) ? BLOCKS[cells[index(x, y)]].solid : false);
  const isLava = (x, y) => get(x, y) === LAVA;

  // ---------------------------------------------------------------- generation

  function carveIslands() {
    state.surface.fill(-1);
    state.ceiling.fill(-1);

    // The hanging island: a ragged slab whose underside is a walkable ceiling.
    let under = HANGING.underside;
    for (let x = HANGING.left; x < W - HANGING.right; x += 1) {
      under += Math.round((random() - 0.5) * 2.2);
      under = clamp(under, HANGING.underside - 2, HANGING.underside + 2);
      state.ceiling[x] = under;
      const top = under - HANGING.thickness + 1;
      for (let y = top; y <= under; y += 1) {
        const depth = under - y;
        set(x, y, depth === 0 ? GRASS : depth <= 2 ? DIRT : STONE);
      }
      // Stalactites give the ceiling a skyline instead of a ruler edge.
      if (random() < 0.14) set(x, under + 1, STONE);
      if (random() < 0.05) set(x, under + 2, STONE);
    }

    // The floor island: the spawn column is flattened so a new run always starts on level ground.
    let ground = FLOOR.surface;
    for (let x = 0; x < W; x += 1) {
      ground += Math.round((random() - 0.5) * 2);
      ground = clamp(ground, FLOOR.surface - 2, FLOOR.surface + 3);
      if (Math.abs(x - SPAWN_COLUMN) <= 2) ground = FLOOR.surface;
      state.surface[x] = ground;
      for (let y = ground; y < H; y += 1) {
        const depth = y - ground;
        set(x, y, depth === 0 ? GRASS : depth <= 2 ? DIRT : STONE);
      }
      set(x, H - 1, BEDROCK);
      set(x, H - 2, BEDROCK);
      set(x, H - 3, STONE);
    }
  }

  function carveCaves() {
    for (let n = 0; n < 5; n += 1) {
      let x = 12 + Math.floor(random() * (W - 24));
      let y = clamp(state.surface[x] + 4 + Math.floor(random() * 5), 4, H - 6);
      let dir = random() < 0.5 ? -1 : 1;
      const length = 28 + Math.floor(random() * 34);
      for (let i = 0; i < length; i += 1) {
        const radius = random() < 0.24 ? 2 : 1;
        for (let dx = -radius; dx <= radius; dx += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            const cx = clamp(x + dx, 2, W - 3);
            const cy = clamp(y + dy, 2, H - 5);
            if (cy > state.surface[cx] + 2) set(cx, cy, AIR);
          }
        }
        x = clamp(x + dir, 3, W - 4);
        if (random() < 0.2) dir = -dir;
        if (random() < 0.55) y += random() < 0.5 ? 1 : -1;
        y = clamp(y, state.surface[x] + 3, H - 6);
      }
    }
  }

  function sprinkle(id, blobs, size, xMin, xMax, yMin, yMax) {
    for (let b = 0; b < blobs; b += 1) {
      let x = xMin + Math.floor(random() * (xMax - xMin));
      let y = yMin + Math.floor(random() * (yMax - yMin));
      for (let i = 0; i < size; i += 1) {
        const here = get(x, y);
        if (here === STONE || here === DIRT) set(x, y, id);
        x = clamp(x + Math.floor(random() * 3) - 1, 1, W - 2);
        y = clamp(y + Math.floor(random() * 3) - 1, 1, H - 2);
      }
    }
  }

  function carveLava() {
    for (let pool = 0; pool < 5; pool += 1) {
      const cx = 14 + Math.floor(random() * (W - 28));
      const cy = H - 7 + Math.floor(random() * 3);
      const half = 2 + Math.floor(random() * 3);
      for (let dx = -half; dx <= half; dx += 1) {
        for (let dy = 0; dy < 2; dy += 1) {
          const x = cx + dx;
          const y = cy + dy;
          if (x > 1 && x < W - 2 && y < H - 3) {
            set(x, y, LAVA);
            if (dy === 0 && get(x, y - 1) === AIR) set(x, y - 1, STONE);
          }
        }
      }
    }
  }

  function buryGems() {
    state.gems.length = 0;

    for (let i = 0; i < GEMS_BELOW; i += 1) {
      const x = clamp(Math.round(9 + ((i + 0.5) / GEMS_BELOW) * (W - 18) + (random() - 0.5) * 9), 3, W - 4);
      const y = clamp(state.surface[x] + 5 + Math.floor(random() * 5), 6, H - 8);
      set(x, y, GEM);
      // Seat it in rock so it reads as buried, and never in lava.
      if (!BLOCKS[get(x, y - 1)].solid) set(x, y - 1, STONE);
      if (!BLOCKS[get(x, y + 1)].solid) set(x, y + 1, STONE);
      state.gems.push([x, y]);
    }

    for (let i = 0; i < GEMS_ABOVE; i += 1) {
      const x = clamp(Math.round(12 + ((i + 0.5) / GEMS_ABOVE) * (W - 26) + (random() - 0.5) * 9), HANGING.left + 2, W - HANGING.right - 3);
      const top = state.ceiling[x] - HANGING.thickness + 1;
      const y = clamp(top + 1 + Math.floor(random() * (HANGING.thickness - 3)), top + 1, state.ceiling[x] - 1);
      set(x, y, GEM);
      state.gems.push([x, y]);
    }
  }

  function sweepLavaAround() {
    // A gem must never sit in lava, and the spawn must never be a lava bath.
    for (const [gx, gy] of state.gems) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          if (get(gx + dx, gy + dy) === LAVA) set(gx + dx, gy + dy, STONE);
        }
      }
    }
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dy = 0; dy < 4; dy += 1) {
        if (isLava(spawn.x + dx, state.surface[spawn.x] - dy)) set(spawn.x + dx, state.surface[spawn.x] - dy, AIR);
      }
    }
  }

  function generate() {
    cells.fill(AIR);
    carveIslands();
    carveCaves();
    // Sand and gravel sit shallow; the good ore is deeper. The hanging island has its own veins.
    sprinkle(SAND, 5, 12, 4, W - 4, FLOOR.surface + 1, FLOOR.surface + 9);
    sprinkle(GRAVEL, 5, 10, 4, W - 4, FLOOR.surface + 3, H - 8);
    sprinkle(CRYSTAL, 6, 9, 4, W - 4, FLOOR.surface + 7, H - 7);
    sprinkle(FLIPSTONE, 7, 8, 4, W - 4, FLOOR.surface + 9, H - 6);
    sprinkle(SAND, 2, 8, HANGING.left + 1, W - HANGING.right - 1, HANGING.underside - 6, HANGING.underside - 1);
    sprinkle(CRYSTAL, 2, 6, HANGING.left + 1, W - HANGING.right - 1, HANGING.underside - 6, HANGING.underside - 1);
    sprinkle(FLIPSTONE, 2, 5, HANGING.left + 1, W - HANGING.right - 1, HANGING.underside - 6, HANGING.underside - 1);
    carveLava();
    buryGems();
    sweepLavaAround();
    spawn.x = SPAWN_COLUMN;
    return state;
  }

  // ---------------------------------------------------------------- play

  // Breaks a cell and hands back what it held. Bedrock and lava refuse.
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || id === BEDROCK || id === LAVA || !inside(x, y)) return AIR;
    set(x, y, AIR);
    if (id === GEM) state.gems = state.gems.filter(([gx, gy]) => gx !== x || gy !== y);
    return id;
  }

  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  // One tick of falling stone in the direction gravity points. Returns the blocks that moved,
  // so the run can kick up dust and crush whoever stands in the way.
  function settle(gravity) {
    state.gravity = gravity;
    const step = gravity > 0 ? 1 : -1;
    const moved = [];
    const yStart = gravity > 0 ? H - 2 : 1;
    const yEnd = gravity > 0 ? 0 : H - 1;
    for (let y = yStart; y !== yEnd; y -= step) {
      if (y < 1 || y > H - 2) continue;
      for (let x = 1; x < W - 1; x += 1) {
        const id = get(x, y);
        if (!BLOCKS[id].loose) continue;
        const target = get(x, y + step);
        if (target === AIR) {
          set(x, y + step, id);
          set(x, y, AIR);
          moved.push({ x, y: y + step, id, vanished: false });
        } else if (target === LAVA) {
          set(x, y, AIR);
          moved.push({ x, y: y + step, id, vanished: true });
        }
      }
    }
    return moved;
  }

  function findSurface(x) {
    if (x < 0 || x >= W) return H - 1;
    if (state.surface[x] >= 0) return state.surface[x];
    for (let y = 0; y < H; y += 1) if (solid(x, y)) return y;
    return H - 1;
  }

  function findCeiling(x) {
    if (x < 0 || x >= W) return -1;
    return state.ceiling[x];
  }

  generate();

  return {
    width: W, height: H, state, spawn,
    get, set, solid, inside, dig, place, settle, generate, findSurface, findCeiling,
  };
}
