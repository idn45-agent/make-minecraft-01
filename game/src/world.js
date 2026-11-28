// The block grid. A seed gives the same world every time: a stone island resting at the bottom of
// the world and an upside-down stone island hanging above it, a wide gap between the two, and air
// past their edges (walk off and there is nothing holding you). Also: reading and writing cells,
// digging and placing, and the twist's loose blocks, which fall the way gravity points.
import { AIR, BEDROCK, BLOCKS, CRYSTAL, DIRT, GEM, GEMS_ABOVE, GEMS_BELOW, GRASS, LAVA, SAND, STONE, WORLD } from './config.js';

const TOP_ISLAND = { left: 5, thick: 7 };
const BOTTOM_ISLAND = { left: 2, surface: 23 };

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = {
    cells,
    gems: [],
    surface: new Int16Array(w).fill(-1),  // top row of the bottom island, -1 where there is none
    ceiling: new Int16Array(w).fill(-1),  // bottom row of the top island, -1 where there is none
    fallClock: 0,
    gravity: 1,
  };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const set = (x, y, id) => { if (inside(x, y)) cells[index(x, y)] = id; };
  const solid = (x, y) => (inside(x, y) ? BLOCKS[cells[index(x, y)]].solid : false);

  function carveOre(cx, cy, id, tries, test) {
    for (let i = 0; i < tries; i += 1) {
      const x = cx + Math.floor(random() * 5) - 2;
      const y = cy + Math.floor(random() * 3) - 1;
      if (test(x, y) && get(x, y) === STONE) set(x, y, id);
    }
  }

  function generate() {
    cells.fill(AIR);
    state.gems.length = 0;
    state.surface.fill(-1);
    state.ceiling.fill(-1);

    // The bottom island: rolling grass on top, a dirt crust, stone beneath, bedrock at the floor.
    let ground = BOTTOM_ISLAND.surface;
    for (let x = BOTTOM_ISLAND.left; x < w - BOTTOM_ISLAND.left; x += 1) {
      ground += Math.round((random() - 0.5) * 2.4);
      ground = Math.max(BOTTOM_ISLAND.surface - 3, Math.min(BOTTOM_ISLAND.surface + 3, ground));
      state.surface[x] = ground;
      for (let y = ground; y < h; y += 1) {
        const depth = y - ground;
        set(x, y, depth === 0 ? GRASS : depth < 4 ? DIRT : STONE);
      }
      set(x, h - 1, BEDROCK);
    }

    // The upside-down island: its flat top sits near the roof, its underside rolls.
    let underside = 9;
    for (let x = TOP_ISLAND.left; x < w - TOP_ISLAND.left; x += 1) {
      underside += Math.round((random() - 0.5) * 2.4);
      underside = Math.max(8, Math.min(11, underside));
      state.ceiling[x] = underside;
      for (let y = underside - TOP_ISLAND.thick + 1; y <= underside; y += 1) {
        const depth = underside - y;
        set(x, y, depth === 0 ? GRASS : depth < 4 ? DIRT : STONE);
      }
    }

    // Sand and crystal veins in both islands; both kinds fall when nothing holds them up.
    for (let vein = 0; vein < 16; vein += 1) {
      const id = random() < 0.55 ? SAND : CRYSTAL;
      const x = Math.floor(random() * w);
      const upper = state.ceiling[x] >= 0 && random() < 0.4;
      const y = upper ? state.ceiling[x] - Math.floor(random() * 6) : state.surface[x] + Math.floor(random() * 8);
      carveOre(x, y, id, 9, () => true);
    }

    // Lava pools in the floor of the bottom island: dig into one and the run ends.
    for (let pool = 0; pool < 4; pool += 1) {
      const cx = 10 + Math.floor(random() * (w - 20));
      for (let dx = -3; dx <= 3; dx += 1) for (let dy = 0; dy < 2; dy += 1) set(cx + dx, h - 3 - dy, LAVA);
    }

    // Three flip-gems buried below, three in the roof above.
    for (let i = 0; i < GEMS_BELOW; i += 1) {
      const x = Math.round(8 + ((i + 0.5) / GEMS_BELOW) * (w - 16) + (random() - 0.5) * 7);
      const px = Math.max(1, Math.min(w - 2, x));
      const from = (state.surface[px] >= 0 ? state.surface[px] : BOTTOM_ISLAND.surface) + 5;
      const y = Math.min(h - 5, from + Math.floor(random() * 7));
      set(px, y, GEM);
      state.gems.push([px, y]);
    }
    for (let i = 0; i < GEMS_ABOVE; i += 1) {
      const x = Math.round(10 + ((i + 0.5) / GEMS_ABOVE) * (w - 20) + (random() - 0.5) * 7);
      const px = Math.max(1, Math.min(w - 2, x));
      const ceilingRow = state.ceiling[px] >= 0 ? state.ceiling[px] : 9;
      const y = Math.max(2, ceilingRow - 2 - Math.floor(random() * 6));
      set(px, y, GEM);
      state.gems.push([px, y]);
    }
  }

  /** Dig the cell; returns the block that was there (grass digs out as dirt), or AIR when nothing could be dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || id === BEDROCK || id === LAVA || !inside(x, y)) return AIR;
    set(x, y, AIR);
    return id === GRASS ? DIRT : id;
  }

  /** Place block `id` in an empty cell; false when the cell is taken. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /** The twist: every loose block with nothing under it (the way gravity points) drops one tile. */
  function settle(dt, gravity) {
    state.gravity = gravity;
    state.fallClock += dt;
    if (state.fallClock < 0.11) return 0;
    state.fallClock -= 0.12;
    let fell = 0;
    const step = gravity >= 0 ? 1 : -1;
    for (let n = 0; n < h - 1; n += 1) {
      const y = gravity >= 0 ? h - 2 - n : 1 + n;
      for (let x = 0; x < w; x += 1) {
        const id = get(x, y);
        if (!BLOCKS[id].loose) continue;
        const below = get(x, y + step);
        if (below === AIR || below === LAVA) {
          set(x, y + step, below === LAVA ? STONE : id);
          set(x, y, AIR);
          fell += 1;
        }
      }
    }
    return fell;
  }

  /** The first solid row of column x from the top (the bottom island's surface). */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  /** The underside of the top island in column x: the last solid row of the run that starts at the roof. */
  function bottomAt(x) {
    let y = 0;
    while (y < h && !solid(x, y)) y += 1;
    if (y >= h) return 0;
    while (y + 1 < h && solid(x, y + 1)) y += 1;
    return y;
  }

  generate();
  return { state, get, set, solid, dig, place, settle, topAt, bottomAt, generate, width: w, height: h };
}
