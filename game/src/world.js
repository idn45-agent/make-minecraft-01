// The quarry grid and the seed-to-terrain pipeline.
//
// Layout: a hanging island near the top whose underside is a walkable "floor" once gravity
// points up, and a ground island across the bottom. In between is open chasm; past the hanging
// island's ends there is nothing at all, so an over-confident flip over the gap is fatal.
// Sand and gravel count as loose, so they always fall the way gravity points.

import {
  AIR, BEDROCK, BLOCKS, CRYSTAL, DIRT, FLIPSTONE, GEM, GEMS_ABOVE, GEMS_BELOW,
  GRASS, GRAVEL, LAVA, SAND, STONE, WORLD,
} from './config.js';

const W = WORLD.width;
const H = WORLD.height;

// Hanging island: how far in from each end, the underside row, and slab thickness.
const HANG = { inset: 6, underside: 16, depth: 7 };
const GROUND = 28;
const SPAWN = Math.floor(W / 2);

const between = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createWorld(random) {
  const cells = new Uint8Array(W * H);
  const spawn = { x: SPAWN };

  const state = {
    cells,
    spawnX: SPAWN,
    gravity: 1,
    gems: [],
    surface: new Int16Array(W).fill(-1),
    ceiling: new Int16Array(W).fill(-1),
  };

  const idx = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const get = (x, y) => (inside(x, y) ? cells[idx(x, y)] : AIR);
  const solid = (x, y) => inside(x, y) && BLOCKS[cells[idx(x, y)]].solid === true;

  function put(x, y, id) {
    if (inside(x, y)) cells[idx(x, y)] = id;
  }

  // ---------------------------------------------------------------- stages

  function shapeHanging() {
    let under = HANG.underside;
    for (let x = HANG.inset; x < W - HANG.inset; x += 1) {
      under = between(under + Math.round((random() - 0.5) * 2.2), HANG.underside - 2, HANG.underside + 2);
      state.ceiling[x] = under;
      const top = under - HANG.depth + 1;
      for (let y = top; y <= under; y += 1) {
        const depth = under - y;
        put(x, y, depth === 0 ? GRASS : depth < 3 ? DIRT : STONE);
      }
      // Drip a few stalactites so the underside is not a ruler-straight edge.
      if (random() < 0.14) put(x, under + 1, STONE);
      if (random() < 0.05) put(x, under + 2, STONE);
    }
  }

  function shapeGround() {
    let top = GROUND;
    for (let x = 0; x < W; x += 1) {
      top = between(top + Math.round((random() - 0.5) * 2), GROUND - 2, GROUND + 3);
      if (Math.abs(x - SPAWN) <= 2) top = GROUND; // flat spawn pad, every run
      state.surface[x] = top;
      for (let y = top; y < H; y += 1) {
        const depth = y - top;
        put(x, y, depth === 0 ? GRASS : depth < 3 ? DIRT : STONE);
      }
      put(x, H - 1, BEDROCK);
      put(x, H - 2, BEDROCK);
      put(x, H - 3, STONE);
    }
  }

  function shapeCaves() {
    for (let c = 0; c < 5; c += 1) {
      let x = 12 + Math.floor(random() * (W - 24));
      let y = between(state.surface[x] + 4 + Math.floor(random() * 5), 4, H - 6);
      let heading = random() < 0.5 ? -1 : 1;
      const run = 28 + Math.floor(random() * 34);
      for (let step = 0; step < run; step += 1) {
        const radius = random() < 0.24 ? 2 : 1;
        for (let dx = -radius; dx <= radius; dx += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            const cx = between(x + dx, 2, W - 3);
            const cy = between(y + dy, 2, H - 5);
            if (cy > state.surface[cx] + 2) put(cx, cy, AIR);
          }
        }
        x = between(x + heading, 3, W - 4);
        if (random() < 0.2) heading = -heading;
        if (random() < 0.55) y += random() < 0.5 ? 1 : -1;
        y = between(y, state.surface[x] + 3, H - 6);
      }
    }
  }

  // A vein is a short random walk that swaps rock for ore; it never eats the surface skin.
  function vein(id, veins, length, box) {
    const [ax, bx, ay, by] = box;
    for (let v = 0; v < veins; v += 1) {
      let x = ax + Math.floor(random() * (bx - ax));
      let y = ay + Math.floor(random() * (by - ay));
      for (let i = 0; i < length; i += 1) {
        const here = get(x, y);
        if (here === STONE || here === DIRT) put(x, y, id);
        x = between(x + Math.floor(random() * 3) - 1, 1, W - 2);
        y = between(y + Math.floor(random() * 3) - 1, 1, H - 2);
      }
    }
  }

  function pourLava() {
    for (let pool = 0; pool < 5; pool += 1) {
      const cx = 14 + Math.floor(random() * (W - 28));
      const cy = H - 7 + Math.floor(random() * 3);
      const half = 2 + Math.floor(random() * 3);
      for (let dx = -half; dx <= half; dx += 1) {
        for (let dy = 0; dy < 2; dy += 1) {
          const x = cx + dx;
          const y = cy + dy;
          if (x <= 1 || x >= W - 2 || y >= H - 3) continue;
          put(x, y, LAVA);
          if (dy === 0 && get(x, y - 1) === AIR) put(x, y - 1, STONE);
        }
      }
    }
  }

  function seatGems() {
    state.gems.length = 0;

    // Buried under the ground island: spread along the width, deep enough to need digging.
    for (let i = 0; i < GEMS_BELOW; i += 1) {
      const base = 9 + ((i + 0.5) / GEMS_BELOW) * (W - 18) + (random() - 0.5) * 9;
      const x = between(Math.round(base), 3, W - 4);
      const y = between(state.surface[x] + 5 + Math.floor(random() * 5), 6, H - 8);
      put(x, y, GEM);
      if (!BLOCKS[get(x, y - 1)].solid) put(x, y - 1, STONE);
      if (!BLOCKS[get(x, y + 1)].solid) put(x, y + 1, STONE);
      state.gems.push([x, y]);
    }

    // Wedged inside the hanging island, reachable only from below after a flip.
    for (let i = 0; i < GEMS_ABOVE; i += 1) {
      const base = 12 + ((i + 0.5) / GEMS_ABOVE) * (W - 26) + (random() - 0.5) * 9;
      const x = between(Math.round(base), HANG.inset + 2, W - HANG.inset - 3);
      const top = state.ceiling[x] - HANG.depth + 1;
      const y = between(top + 1 + Math.floor(random() * (HANG.depth - 3)), top + 1, state.ceiling[x] - 1);
      put(x, y, GEM);
      state.gems.push([x, y]);
    }
  }

  function clearLavaNearGemsAndSpawn() {
    for (const [gx, gy] of state.gems) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          if (get(gx + dx, gy + dy) === LAVA) put(gx + dx, gy + dy, STONE);
        }
      }
    }
    const mouth = state.surface[SPAWN];
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dy = 0; dy < 4; dy += 1) {
        if (get(SPAWN + dx, mouth - dy) === LAVA) put(SPAWN + dx, mouth - dy, AIR);
      }
    }
  }

  function generate() {
    cells.fill(AIR);
    state.surface.fill(-1);
    state.ceiling.fill(-1);
    shapeHanging();
    shapeGround();
    shapeCaves();

    const islandBox = [4, W - 4, GROUND + 1, H - 6];
    vein(SAND, 5, 12, [4, W - 4, GROUND + 1, GROUND + 10]);
    vein(GRAVEL, 5, 10, islandBox);
    vein(CRYSTAL, 6, 9, [4, W - 4, GROUND + 7, H - 7]);
    vein(FLIPSTONE, 7, 8, [4, W - 4, GROUND + 9, H - 6]);

    const hangBox = [HANG.inset + 1, W - HANG.inset - 1, HANG.underside - 6, HANG.underside];
    vein(SAND, 2, 8, hangBox);
    vein(CRYSTAL, 2, 6, hangBox);
    vein(FLIPSTONE, 2, 5, hangBox);

    pourLava();
    seatGems();
    clearLavaNearGemsAndSpawn();
    state.gravity = 1;
    spawn.x = SPAWN;
    return state;
  }

  // ---------------------------------------------------------------- play

  /** Remove a cell; returns the id that was there (AIR if it refused). */
  function dig(x, y) {
    if (!inside(x, y)) return AIR;
    const id = cells[idx(x, y)];
    if (id === AIR || id === BEDROCK || id === LAVA) return AIR;
    put(x, y, AIR);
    if (id === GEM) state.gems = state.gems.filter(([gx, gy]) => gx !== x || gy !== y);
    return id;
  }

  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    put(x, y, id);
    return true;
  }

  /**
   * One pass of loose-block settling in the gravity direction.
   * Returns the cells that moved so the caller can dust them and crush whatever stands there.
   */
  function settle(gravity) {
    state.gravity = gravity;
    const dir = gravity > 0 ? 1 : -1;
    const moved = [];
    const from = gravity > 0 ? H - 2 : 1;
    const to = gravity > 0 ? 0 : H - 1;
    for (let y = from; y !== to; y -= dir) {
      if (y < 1 || y > H - 2) continue;
      for (let x = 1; x < W - 1; x += 1) {
        const id = cells[idx(x, y)];
        if (BLOCKS[id].loose !== true) continue;
        const ahead = get(x, y + dir);
        if (ahead === AIR) {
          put(x, y + dir, id);
          put(x, y, AIR);
          moved.push({ x, y: y + dir, id, gone: false });
        } else if (ahead === LAVA) {
          put(x, y, AIR);
          moved.push({ x, y: y + dir, id, gone: true });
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
    width: W,
    height: H,
    state,
    spawn,
    get,
    put,
    solid,
    inside,
    dig,
    place,
    settle,
    generate,
    findSurface,
    findCeiling,
  };
}
