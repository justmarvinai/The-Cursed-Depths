import { clamp, smoothstep } from '../../shared/math.ts';
import { cells3, fbm, noise3 } from '../../shared/noise.ts';
import type { RailPoint } from '../../shared/rail.ts';
import { Rng } from '../../shared/rng.ts';
import { surfaceNets } from '../../shared/surfaceNets.ts';
import { evenGround } from './ground.ts';

/** Edge length of one square of the world, in metres. */
export const CHUNK = 16;
/** Corners are stored in small whole steps. The size is chosen so that a chunk is a whole number of them. */
export const STEP_SCALE = (65535 * CHUNK) / 57344;

/** Everything the builder has to know about a map. */
export interface GroundPlan {
  walls: Float32Array;
  cols: number;
  rows: number;
  cell: number;
  x0: number;
  z0: number;
  /** Shifts the pattern of gravel and puddles. */
  seed: number;
  /** Places with their amount of water: left, top, right, bottom, amount. */
  water: readonly (readonly [number, number, number, number, number])[];
  rails: readonly RailPoint[];
  /** Outdoors: distance to the edge of the woods, and points along the trodden ways with their width. */
  clearing: Float32Array | null;
  roads: readonly (readonly [number, number, number])[];
  /** A world of ice: the walls break into tall faces, snow lies where elsewhere there is gravel. */
  frozen: boolean;
  /** A world of fire: walls are basalt columns, ash lies where elsewhere there is gravel. */
  molten: boolean;
  /** A world of roots: they run over the walls, moss grows where elsewhere there is gravel. */
  wild: boolean;
  /** A tomb: walls are courses of hewn blocks, dust lies where elsewhere there is gravel. */
  hewn: boolean;
  /** Distance to the edge of the lava, of the poison, of the clear water and of the void, positive in it. */
  lava: Float32Array | null;
  bog: Float32Array | null;
  pond: Float32Array | null;
  chasm: Float32Array | null;
  /** Deep water: distance to its edge, how deep it is and how steep its banks are. */
  basins: readonly { map: Float32Array; depth: number; slope: number }[];
  /** Distance to the edge of slippery ground, positive on it. */
  ice: Float32Array | null;
  /** Crystals: x, z and strength. */
  crystals: readonly (readonly [number, number, number])[];
}

/** New distances to the rock for a rectangle of the map: first column and row, and its width in cells. */
export interface RockChange {
  c0: number;
  r0: number;
  w: number;
  walls: Float32Array;
}

export interface RockPart {
  position: Uint16Array;
  normal: Int8Array;
  /** Occlusion, edge wear, distance into the rock, height. */
  data: Int8Array;
  /** The full triangles, and after them a simple version for shadows. */
  index: Uint32Array;
  full: number;
}
export interface FloorPart {
  position: Float32Array;
  /** Distance to walls, gravel, water, curse. In the frozen world: walls, snow, ice, curse. In the world of fire: walls, ash, lava, heat. In the jungle: walls, moss, poison, clear water. In the tomb: walls, dust, void, curse. */
  zone: Uint8Array;
  /** Distance to the edge of a pit, and depth of the water above. */
  land: Uint8Array;
  /** Straight up, except on the banks of deep water. Short where the ground lies hidden under the rock. */
  normal: Int8Array;
  index: Uint32Array;
}
/** Loose stones: a matrix and a brightness for each, sorted by kind. */
export interface PebblePart {
  matrix: Float32Array;
  shade: Float32Array;
  /** Number of stones of kind A, B and C. */
  count: readonly [number, number, number];
}
export interface ChunkPart {
  rock: RockPart | null;
  floor: FloorPart | null;
  pebbles: PebblePart;
}

/** Metres that the ground goes down where it ends. */
export const PIT_DEPTH = 8;

/** Cells along one side of a chunk. Blocks of five fit in evenly. */
const N = 120;
const H = CHUNK / N;
const BLOCK = 5;
/** Extra cells around a chunk, so light and shadow match at the borders. */
const RIM = 10;
const NX = N + RIM * 2 + 1;
const Y0 = -0.35;
const NY = 36;
/** So many metres behind the near edge of the void the glow would show below the rock. */
const LID = 9;
/** Rock deeper than this is completely dark, so nobody misses it. */
const DEEP = -2.8;
/** The height of the rock depends on open ground up to this many cells further north. */
const NORTH = 40;

/** The masonry of the tomb: height of a course, and half the length of a block. The texture has the same pattern. */
const COURSE = { tall: 0.6, half: 0.6 } as const;
/** One number between 0 and 1 for each block of the world. */
const hash = (x: number, y: number, z: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Edge length of the blocks that become one corner in the shadow version, in steps. */
const LUMP = (H * 2.4 * 65535) / STEP_SCALE;
/** Corners this close to the border of a square stay as they are, so shadows have no gaps there. */
const HEM = (H * 0.8 * 65535) / STEP_SCALE;

/**
 * The same surface with a fifth of the triangles. All corners in a block become the one that lies deepest
 * in the rock: the simple surface is never in front of the real one, so the rock casts no shadow on itself.
 */
export function simplify(position: Uint16Array, normal: Int8Array, index: Uint32Array): Uint32Array {
  const count = position.length / 4;
  const low = (1 / STEP_SCALE) * 65535;
  const high = ((CHUNK + 1) / STEP_SCALE) * 65535;
  const lump = new Int32Array(count);
  const lumps = new Map<number, number>();
  const sum: number[] = [];
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [position[v * 4], position[v * 4 + 1], position[v * 4 + 2]];
    const border =
      Math.min(Math.abs(x - low), Math.abs(x - high), Math.abs(z - low), Math.abs(z - high)) < HEM;
    const key = border
      ? -1 - v
      : Math.floor(x / LUMP) + 1024 * (Math.floor(y / LUMP) + 1024 * Math.floor(z / LUMP));
    let id = lumps.get(key);
    if (id === undefined) {
      id = lumps.size;
      lumps.set(key, id);
      sum.push(0, 0, 0);
    }
    lump[v] = id;
    for (let k = 0; k < 3; k++) sum[id * 3 + k] += normal[v * 4 + k];
  }
  const deepest = new Float64Array(lumps.size).fill(Number.POSITIVE_INFINITY);
  const chosen = new Uint32Array(lumps.size);
  for (let v = 0; v < count; v++) {
    const id = lump[v];
    let out = 0;
    for (let k = 0; k < 3; k++) out += position[v * 4 + k] * sum[id * 3 + k];
    if (out >= deepest[id]) continue;
    deepest[id] = out;
    chosen[id] = v;
  }
  const result = new Uint32Array(index.length);
  let n = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [lump[index[i]], lump[index[i + 1]], lump[index[i + 2]]];
    if (a === b || b === c || a === c) continue;
    result[n++] = chosen[a];
    result[n++] = chosen[b];
    result[n++] = chosen[c];
  }
  return result.slice(0, n);
}

export class ChunkMesher {
  private readonly plan: GroundPlan;

  constructor(plan: GroundPlan) {
    this.plan = plan;
  }

  /** Rock has fallen, or somebody has put it back. */
  change({ c0, r0, w, walls }: RockChange): void {
    for (let i = 0; i < walls.length; i += w)
      this.plan.walls.set(walls.subarray(i, i + w), (r0 + i / w) * this.plan.cols + c0);
  }

  build(cx: number, cz: number): ChunkPart {
    return { rock: this.rock(cx, cz), floor: this.floor(cx, cz), pebbles: this.pebbles(cx, cz) };
  }

  private wall(x: number, z: number, map = this.plan.walls): number {
    const q = this.plan;
    const gx = clamp((x - q.x0) / q.cell, 0, q.cols - 1.001);
    const gz = clamp((z - q.z0) / q.cell, 0, q.rows - 1.001);
    const cx = Math.floor(gx);
    const cz = Math.floor(gz);
    const fx = gx - cx;
    const fz = gz - cz;
    const i = cz * q.cols + cx;
    const w = map;
    return (
      (w[i] * (1 - fx) + w[i + 1] * fx) * (1 - fz) + (w[i + q.cols] * (1 - fx) + w[i + q.cols + 1] * fx) * fz
    );
  }

  /** How high the rock stands. Walls between the camera and the ground are cut low, so they hide nothing. */
  private tops(gx: number, gz: number): Float32Array {
    const pad = 4;
    const w = NX + pad * 2;
    const d = NX + pad * 2 + NORTH;
    let tops = new Float32Array(w * d);
    for (let i = 0; i < w; i++) {
      let since = 9;
      for (let k = 0; k < d; k++) {
        const x = (gx + i - pad) * H;
        const z = (gz + k - pad - NORTH) * H;
        since = this.wall(x, z) > 0 ? 0 : since + H;
        const open = 0.55 + since * 0.95;
        const tall = 3.15 + fbm(x * 0.45, 1.5, z * 0.45, 3) * 1.5;
        tops[i + w * k] = Math.min(tall, open + fbm(x * 0.9, 8, z * 0.9, 2) * 0.5);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      const next = new Float32Array(tops.length);
      for (let k = 0; k < d; k++)
        for (let i = 0; i < w; i++) {
          let sum = 0;
          for (let n = -pad; n <= pad; n++)
            sum += pass === 0 ? tops[clamp(i + n, 0, w - 1) + w * k] : tops[i + w * clamp(k + n, 0, d - 1)];
          next[i + w * k] = sum / 9;
        }
      tops = next;
    }
    const out = new Float32Array(NX * NX);
    for (let k = 0; k < NX; k++)
      for (let i = 0; i < NX; i++) out[i + NX * k] = tops[i + pad + w * (k + pad + NORTH)];
    return out;
  }

  /**
   * Carves the rock. The outline comes from the collision map,
   * so the foot of the wall is exactly where the player is stopped.
   */
  private rock(cx: number, cz: number): RockPart | null {
    // Whole numbers for the whole world: neighbours calculate exactly the same values at their border.
    const gx = cx * N - RIM;
    const gz = cz * N - RIM;
    const columns = new Float32Array(NX * NX);
    const skip = new Uint8Array(NX * NX);
    let any = false;
    for (let k = 0; k < NX; k++)
      for (let i = 0; i < NX; i++) {
        const w = this.wall((gx + i) * H, (gz + k) * H);
        columns[i + NX * k] = w;
        if (w < DEEP) skip[i + NX * k] = 1;
        else if (w < 0.8) any = true;
      }
    if (!any) return null;
    const tops = this.tops(gx, gz);

    const { frozen, molten, wild, hewn } = this.plan;
    const cell = { d1: 0, d2: 0, id: 0 };
    /** Columns do not stand quite straight, and whole groups of them lean the same way. */
    const lean = (x: number, z: number): number => noise3(x * 0.11, 3.3, z * 0.11) * 0.42;
    const column = (x: number, y: number, z: number): void => {
      const bend = lean(x, z) * y;
      const wx = x + bend + noise3(x * 0.5, 1.5, z * 0.5) * 0.3;
      cells3(wx * 1.02, 4.5, (z + bend * 0.5) * 1.02 + noise3(x * 0.5, 7.5, z * 0.5) * 0.3, cell);
    };
    if (molten)
      for (let i = 0; i < tops.length; i++) {
        // Each of them has broken off somewhere else.
        column((gx + (i % NX)) * H, 2.4, (gz + Math.floor(i / NX)) * H);
        tops[i] += (((cell.id * 13.7) % 1) - 0.42) * 1.25;
      }
    if (hewn)
      for (let i = 0; i < tops.length; i++) {
        // Walls end with whole courses. Here and there the last ones are missing.
        const x = Math.floor(((gx + (i % NX)) * H) / COURSE.half);
        const z = Math.floor(((gz + Math.floor(i / NX)) * H) / COURSE.half);
        const lost = hash(x, 3, z) < 0.24 ? 1 : 0;
        tops[i] = Math.max(1, Math.round(tops[i] / COURSE.tall) - lost) * COURSE.tall;
      }
    const [batter, bevel] = hewn ? [0.03, 0.14] : [0.16, 0.35];
    const coarse = (side0: number, top: number, y: number): number => {
      const side = side0 + Math.max(0, y) * batter;
      const above = (y - top) * 0.8;
      const m = Math.max(side, above);
      return m + Math.max(0, bevel - Math.abs(side - above)) ** 2 * 0.7;
    };
    /** Roots that crawl over the rock: thick ones that hang down, and thinner ones across them. */
    const roots = (x: number, y: number, z: number): number => {
      const bx = noise3(x * 0.55, y * 0.6, z * 0.55 + 4) * 0.9;
      const a = Math.abs(noise3((x + bx) * 0.72, y * 0.2 + 2.5, (z + bx) * 0.72));
      const b = Math.abs(noise3((x - bx) * 0.95 + 20, y * 0.75, (z + bx) * 0.95));
      const thick = Math.sqrt(Math.max(0, 1 - (a / 0.13) ** 2)) * 0.34;
      const thin = Math.sqrt(Math.max(0, 1 - (b / 0.085) ** 2)) * 0.17;
      return Math.max(thick, thin);
    };
    /** Blocky layers of stone with cracks between them. */
    const detail = (base: number, x: number, y: number, z: number): number => {
      if (Math.abs(base) > 1.1) return base;
      if (molten) {
        column(x, y, z);
        const face = (cell.id - 0.5) * 0.95;
        const gap = Math.max(0, 1 - (cell.d2 - cell.d1) / 0.2) * 0.2;
        const piece = Math.floor(y * 1.35 + cell.id * 9);
        const joint = ((piece * 0.618 + cell.id * 31.7) % 1) * 0.09;
        const foot = smoothstep(-0.1, 0.35, y) * 0.8 + 0.2;
        return base + (face + gap + joint) * foot + fbm(x * 2.1, y * 1.6, z * 2.1, 3) * 0.07;
      }
      // Where the masonry has crumbled, the rock behind it comes out.
      const ruin = hewn ? smoothstep(0.1, 0.34, fbm(x * 0.24, y * 0.3 + 3, z * 0.24, 3)) : 0;
      if (hewn && ruin < 1) {
        const row = Math.floor(y / COURSE.tall);
        const shift = (row & 1) * COURSE.half;
        const id = hash(
          Math.floor((x + shift) / (COURSE.half * 2)),
          row,
          Math.floor((z + shift) / (COURSE.half * 2)),
        );
        // Each block sits a little deeper or further out. Some have fallen out.
        const sits = (id - 0.5) * 0.17 + (id > 0.94 && row > 0 ? 0.3 : 0) - (y > 0 && y < 0.3 ? 0.07 : 0);
        const block = base + sits + fbm(x * 2.4, y * 2.4, z * 2.4, 3) * 0.07;
        if (ruin <= 0) return block;
        cells3(x * 1.3, y * 1.7, z * 1.3, cell);
        return block + ruin * (cell.id * 0.5 + 0.05 + fbm(x * 1.7, y * 1.9, z * 1.7, 3) * 0.3);
      }
      const wx = x + noise3(x * 0.8, y * 0.8, z * 0.8) * 0.5;
      const wy = y + noise3(x * 0.8 + 9, y * 0.8, z * 0.8) * 0.35;
      const wz = z + noise3(x * 0.8, y * 0.8, z * 0.8 + 9) * 0.5;
      if (frozen) {
        // Split along tall faces, like a glacier.
        cells3(wx * 1.05, wy * 0.42, wz * 1.05, cell);
        const face = (cell.id - 0.5) * 0.62;
        const split = Math.max(0, 1 - (cell.d2 - cell.d1) / 0.2) * 0.16;
        const up = smoothstep(-0.1, 0.7, y) * 0.8 + 0.2;
        return base + (face + split) * up + fbm(x * 1.7, y * 0.9, z * 1.7, 3) * 0.2 * up;
      }
      if (wild) {
        // Soft boulders below, and the roots that hold them on top.
        cells3(wx * 0.7, wy * 0.95, wz * 0.7, cell);
        const lump = (cell.id - 0.5) * 0.36 + Math.max(0, 1 - (cell.d2 - cell.d1) / 0.3) * 0.12;
        const up = smoothstep(-0.1, 0.8, y) * 0.75 + 0.25;
        return (
          base +
          lump * up +
          fbm(x * 1.3, y * 1.5, z * 1.3, 4) * 0.3 * up -
          roots(x, y, z) * (0.35 + up * 0.65)
        );
      }
      cells3(wx * 0.82, wy * 1.25, wz * 0.82, cell);
      const chunk = (cell.id - 0.5) * 0.4;
      const crack = Math.max(0, 1 - (cell.d2 - cell.d1) / 0.16) * 0.13;
      const strength = smoothstep(-0.1, 0.9, y) * 0.75 + 0.25;
      return base + (chunk + crack) * strength + fbm(x * 1.4, y * 1.9, z * 1.4, 4) * 0.36 * strength;
    };

    const field = new Float32Array(NX * NY * NX);
    const half = (BLOCK * H * Math.sqrt(3)) / 2;
    const mid = (BLOCK - 1) >> 1;
    for (let K = 0; K * BLOCK < NX; K++)
      for (let I = 0; I * BLOCK < NX; I++) {
        const center = clamp(I * BLOCK + mid, 0, NX - 1) + NX * clamp(K * BLOCK + mid, 0, NX - 1);
        const side = columns[center];
        for (let J = 0; J * BLOCK < NY; J++) {
          const c = coarse(side, tops[center], Y0 + (J * BLOCK + mid) * H);
          const far = side < DEEP - 0.9 || Math.abs(c) > half * 1.25 + (molten ? 1.25 : wild ? 1 : 0.75);
          for (let k = K * BLOCK; k < Math.min(NX, (K + 1) * BLOCK); k++)
            for (let j = J * BLOCK; j < Math.min(NY, (J + 1) * BLOCK); j++)
              for (let i = I * BLOCK; i < Math.min(NX, (I + 1) * BLOCK); i++) {
                const col = i + NX * k;
                const y = Y0 + j * H;
                field[i + NX * (j + NY * k)] = far
                  ? c
                  : detail(coarse(columns[col], tops[col], y), (gx + i) * H, y, (gz + k) * H);
              }
        }
      }
    const raw = surfaceNets(field, NX, NY, NX, { i0: RIM, i1: RIM + N, k0: RIM, k1: RIM + N, skip });
    if (raw.indices.length === 0) return null;
    return this.finish(raw.positions, raw.indices, field, cx * CHUNK, cz * CHUNK);
  }

  /** Works out light and wear for every corner, and packs everything into small numbers. */
  private finish(
    positions: Float32Array,
    index: Uint32Array,
    field: Float32Array,
    ox: number,
    oz: number,
  ): RockPart {
    const count = positions.length / 3;
    const position = new Uint16Array(count * 4);
    const normal = new Int8Array(count * 4);
    const data = new Int8Array(count * 4);
    const slab = NX * NY;
    const at = (px: number, py: number, pz: number): number => {
      const x = clamp(px, 0, NX - 1.001);
      const y = clamp(py, 0, NY - 1.001);
      const z = clamp(pz, 0, NX - 1.001);
      const i = Math.floor(x);
      const j = Math.floor(y);
      const k = Math.floor(z);
      const fx = x - i;
      const fy = y - j;
      const fz = z - k;
      const o = i + NX * (j + NY * k);
      const a = field[o] * (1 - fx) + field[o + 1] * fx;
      const b = field[o + NX] * (1 - fx) + field[o + NX + 1] * fx;
      const c = field[o + slab] * (1 - fx) + field[o + slab + 1] * fx;
      const d = field[o + slab + NX] * (1 - fx) + field[o + slab + NX + 1] * fx;
      return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz;
    };
    const pack = (value: number): number => Math.round(clamp(value, -1, 1) * 127);
    for (let v = 0; v < count; v++) {
      const px = positions[v * 3];
      const py = positions[v * 3 + 1];
      const pz = positions[v * 3 + 2];
      let nx = at(px + 0.7, py, pz) - at(px - 0.7, py, pz);
      let ny = at(px, py + 0.7, pz) - at(px, py - 0.7, pz);
      let nz = at(px, py, pz + 0.7) - at(px, py, pz - 0.7);
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      const x = (px - RIM) * H;
      const y = Y0 + py * H;
      const z = (pz - RIM) * H;
      let ao = 1;
      for (let s = 1; s <= 4; s++) {
        const t = s * 1.6;
        const free = Math.min(at(px + nx * t, py + ny * t, pz + nz * t), y + ny * t * H + 0.02);
        ao -= Math.max(0, 1 - free / (t * H)) * (0.34 / s);
      }
      const near =
        at(px + 1.4, py, pz) +
        at(px - 1.4, py, pz) +
        at(px, py + 1.4, pz) +
        at(px, py - 1.4, pz) +
        at(px, py, pz + 1.4) +
        at(px, py, pz - 1.4);
      const o = v * 4;
      position[o] = Math.round(((x + 1) / STEP_SCALE) * 65535);
      position[o + 1] = Math.round(((y + 1) / STEP_SCALE) * 65535);
      position[o + 2] = Math.round(((z + 1) / STEP_SCALE) * 65535);
      normal[o] = pack(nx);
      normal[o + 1] = pack(ny);
      normal[o + 2] = pack(nz);
      data[o] = pack(Math.max(0.05, ao));
      data[o + 1] = pack((near / 6 / H) * 1.2);
      data[o + 2] = pack(this.wall(ox + x, oz + z) / 4);
      data[o + 3] = pack(y / 5);
    }
    const simple = simplify(position, normal, index);
    const all = new Uint32Array(index.length + simple.length);
    all.set(index);
    all.set(simple, index.length);
    return { position, normal, data, index: all, full: index.length };
  }

  /** Metres that the ground lies below the floor, because water stands there. */
  private sunken(x: number, z: number): number {
    let down = 0;
    for (const b of this.plan.basins)
      down = Math.max(down, Math.min(b.depth, Math.max(0, this.wall(x, z, b.map)) * b.slope));
    return down;
  }

  private waterAt(x: number, z: number): number {
    let sum = 0;
    let weight = 0;
    for (const [x0, z0, x1, z1, amount] of this.plan.water) {
      const out = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
      const w = Math.max(0, 1 - out / 5) ** 2;
      sum += w * amount;
      weight += w;
    }
    return weight > 0 ? sum / weight : 0.35;
  }

  /** The floor, with a note at every corner about gravel, water and the curse. */
  private floor(cx: number, cz: number): FloorPart | null {
    const q = this.plan;
    const cells = 80;
    const size = CHUNK / cells;
    const n = cells + 1;
    const ox = cx * CHUNK;
    const oz = cz * CHUNK;
    const near = <T extends { x: number; z: number }>(p: T, by: number): boolean =>
      p.x > ox - by && p.x < ox + CHUNK + by && p.z > oz - by && p.z < oz + CHUNK + by;
    const rails = q.rails.filter((p) => near(p, 3.2));
    const crystals = q.crystals.filter(([x, z]) => near({ x, z }, 4));
    const roads = q.roads.filter(([x, z]) => near({ x, z }, 4));
    const wall = new Float32Array(n * n);
    let any = false;
    for (let k = 0; k < n; k++)
      for (let i = 0; i < n; i++) {
        wall[i + n * k] = this.wall(ox + i * size, oz + k * size);
        if (wall[i + n * k] > -0.7) any = true;
      }
    const lids = this.lids(wall, n, (i, k) => [ox + i * size, oz + k * size]);
    if (!any && lids.length === 0) return null;
    const position: number[] = [];
    const zone: number[] = [];
    const land: number[] = [];
    const normal: number[] = [];
    // The edge of the void has to be a clean line: corners next to it move onto it.
    const { chasm } = q;
    const snap = (x: number, z: number): [number, number] => {
      if (!chasm) return [x, z];
      const l = this.wall(x, z, chasm);
      if (Math.abs(l) > size * 0.56) return [x, z];
      const e = size * 0.5;
      const dx = this.wall(x + e, z, chasm) - this.wall(x - e, z, chasm);
      const dz = this.wall(x, z + e, chasm) - this.wall(x, z - e, chasm);
      const g = Math.hypot(dx, dz);
      return g < 1e-4 ? [x, z] : [x - (dx / g) * l, z - (dz / g) * l];
    };
    const slot = new Int32Array(n * n).fill(-1);
    const corner = (i: number, k: number): number => {
      const o = i + n * k;
      if (slot[o] >= 0) return slot[o];
      const [x, z] = snap(ox + i * size, oz + k * size);
      const d = wall[o];
      let toRail = 9;
      for (const v of rails) toRail = Math.min(toRail, Math.hypot(v.x - x, v.z - z));
      const rough = fbm(x * 0.5 + q.seed, 11, z * 0.5, 4);
      let toRoad = 9;
      for (const [rx, rz, half] of roads) toRoad = Math.min(toRoad, Math.hypot(rx - x, rz - z) - half);
      const snow = q.frozen
        ? Math.max(
            smoothstep(1.5, 0.1, d + rough * 1.5) * (0.55 + this.waterAt(x, z) * 0.45),
            smoothstep(0.34, -0.1, 0.34 - this.waterAt(x, z) * 0.75 - rough) * 0.95,
          )
        : 0;
      const gravel = Math.max(
        smoothstep(1.75, 0.5, toRail + rough * 1.1),
        smoothstep(1.1, 0.1, d + rough * 1.3) * 0.9,
        // Meadows are earth only where people walk.
        q.clearing ? smoothstep(0.75, -0.35, toRoad + rough * 1.5) : smoothstep(0.12, 0.42, rough) * 0.85,
      );
      // It is dark under the trees.
      const shade = q.clearing ? smoothstep(-2.6, 0.9, this.wall(x, z, q.clearing)) : 1;
      const dry = (0.35 - this.waterAt(x, z)) * 0.42;
      const puddle =
        smoothstep(0.16 + dry, 0.36 + dry, fbm(x * 0.36 + 40 + q.seed, 5, z * 0.36 + 9, 3)) *
        smoothstep(0.9, 1.7, d) *
        smoothstep(1.1, 1.9, toRail);
      let curse = 0;
      for (const [lx, lz, strength] of crystals) {
        const reach = 1.1 + strength * 1.7;
        curse = Math.max(curse, smoothstep(reach, 0.3, Math.hypot(lx - x, lz - z) + rough * 0.9));
      }
      slot[o] = position.length / 3;
      // Broken rock has teeth, cut stone has not.
      const teeth = chasm && !q.hewn ? fbm(x * 1.9 + 7, 8.3, z * 1.9, 2) * 0.24 : 0;
      const pit = chasm ? this.wall(x, z, chasm) + teeth : -9;
      const sunk = this.sunken(x, z);
      // The floor of the tomb falls into the void by itself.
      const fall = q.hewn ? 0 : smoothstep(0.02, 0.16, pit) * PIT_DEPTH;
      position.push(x, evenGround(x, z) - sunk - fall, z);
      // Banks are lit as round slopes, not as single triangles.
      const e = size * 1.5;
      const bank = new Float32Array([0, 1, 0]);
      if (sunk > 0) {
        bank[0] = (this.sunken(x + e, z) - this.sunken(x - e, z)) / (2 * e);
        bank[2] = (this.sunken(x, z + e) - this.sunken(x, z - e)) / (2 * e);
      }
      // The bed of the water reaches a little under the rock. A short arrow tells the material to stay black there.
      const hidden = d < (sunk > 0.6 ? 0.3 : 0.02) && sunk > 0;
      const long = (hidden ? 19 : 127) / Math.hypot(...bank);
      normal.push(Math.round(bank[0] * long), Math.round(bank[1] * long), Math.round(bank[2] * long), 0);
      for (const value of [pit / 4 + 0.5, sunk / 4]) land.push(Math.round(clamp(value, 0, 1) * 255));
      const lava = q.lava ? this.wall(x, z, q.lava) : -9;
      const ash = Math.max(
        smoothstep(1.5, 0.1, d + rough * 1.5) * (0.6 + this.waterAt(x, z) * 0.4),
        smoothstep(0.5, 0.02, 0.42 - this.waterAt(x, z) * 0.45 - rough) * 0.8,
      );
      const moss = Math.max(
        smoothstep(1.7, 0.1, d + rough * 2) * (0.65 + this.waterAt(x, z) * 0.35),
        smoothstep(0.3, -0.06, 0.43 - this.waterAt(x, z) * 0.3 - rough * 1.3) * 0.85,
      );
      const ground = q.hewn
        ? [
            d / 2,
            Math.max(
              smoothstep(1.3, 0.05, d + rough * 1.7) * (0.55 + this.waterAt(x, z) * 0.45),
              smoothstep(0.36, 0, 0.4 - this.waterAt(x, z) * 0.4 - rough * 1.2) * 0.8,
            ),
            chasm ? pit / 4 + 0.5 : 0,
            curse,
          ]
        : q.wild
          ? [
              d / 2,
              moss,
              q.bog ? this.wall(x, z, q.bog) / 4 + 0.5 : 0,
              q.pond ? this.wall(x, z, q.pond) / 4 + 0.5 : 0,
            ]
          : q.molten
            ? [
                d / 2,
                // The heat of the lava blows it away.
                ash * smoothstep(-0.25, -1.1, lava),
                lava / 4 + 0.5,
                Math.max(curse, smoothstep(-1.9, -0.1, lava + rough * 1.6)),
              ]
            : q.frozen
              ? [d / 2, snow, q.ice ? this.wall(x, z, q.ice) * 0.5 + 0.5 : 0, curse]
              : [(d / 2) * shade, gravel, q.clearing ? 0 : puddle, curse];
      for (const value of ground) zone.push(Math.round(clamp(value, 0, 1) * 255));
      return slot[o];
    };
    const index: number[] = [];
    for (let k = 0; k < cells; k++)
      for (let i = 0; i < cells; i++) {
        const o = i + n * k;
        if (Math.max(wall[o], wall[o + 1], wall[o + n], wall[o + n + 1]) < -0.7) continue;
        const a = corner(i, k);
        const b = corner(i + 1, k);
        const c = corner(i, k + 1);
        const d = corner(i + 1, k + 1);
        index.push(a, c, b, b, c, d);
      }
    const over = new Int32Array(n * n).fill(-1);
    const lid = (i: number, k: number): number => {
      const o = i + n * k;
      if (over[o] >= 0) return over[o];
      over[o] = position.length / 3;
      position.push(ox + i * size, 0, oz + k * size);
      land.push(0, 0);
      normal.push(0, 127, 0, 0);
      // The material knows this mark and stays black.
      zone.push(0, 255, 0, 255);
      return over[o];
    };
    for (const [i, k] of lids) {
      const [a, b, c, d] = [lid(i, k), lid(i + 1, k), lid(i, k + 1), lid(i + 1, k + 1)];
      index.push(a, c, b, b, c, d);
    }
    return {
      position: new Float32Array(position),
      zone: new Uint8Array(zone),
      land: new Uint8Array(land),
      normal: new Int8Array(normal),
      index: new Uint32Array(index),
    };
  }

  /**
   * The void of a tomb glows far below. Seen from the side its light would come out behind the rock at the near edge,
   * where nothing is built any more. A black lid covers these cells.
   */
  private lids(
    wall: Float32Array,
    n: number,
    at: (i: number, k: number) => [number, number],
  ): [number, number][] {
    const { chasm, hewn } = this.plan;
    const cells: [number, number][] = [];
    if (!chasm || !hewn) return cells;
    for (let k = 0; k < n - 1; k++)
      for (let i = 0; i < n - 1; i++) {
        const o = i + n * k;
        if (Math.max(wall[o], wall[o + 1], wall[o + n], wall[o + n + 1]) >= -0.7) continue;
        const [x, z] = at(i, k);
        for (let up = 1; up <= LID; up++)
          if (this.wall(x, z - up, chasm) > -0.5) {
            cells.push([i, k]);
            break;
          }
      }
    return cells;
  }

  /** Loose stones, thick along the walls and thin in the open. */
  private pebbles(cx: number, cz: number): PebblePart {
    const rng = new Rng(88 + cx * 731 + cz * 9137, 2);
    const kinds: { matrix: number[]; shade: number[] }[] = [0, 1, 2].map(() => ({ matrix: [], shade: [] }));
    const { molten, wild, hewn } = this.plan;
    const wet = [this.plan.lava, this.plan.bog, this.plan.pond, this.plan.chasm].filter((w) => w !== null);
    for (let i = 0; i < 800; i++) {
      const x = (cx + rng.next()) * CHUNK;
      const z = (cz + rng.next()) * CHUNK;
      const d = this.wall(x, z);
      if (d < -0.05 || wet.some((w) => this.wall(x, z, w) > -0.12)) continue;
      if (!rng.chance(d < 0.5 ? 0.95 : d < 1.2 ? 0.4 : 0.075)) continue;
      const size =
        (d < 0.7 ? rng.range(0.5, 2.6) : rng.range(0.3, 1.0)) * (rng.chance(0.06) && d < 0.8 ? 1.7 : 1);
      const flat = size * rng.range(0.7, 1);
      // Any direction is as good as any other.
      let [qx, qy, qz, qw] = [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)];
      const l = Math.hypot(qx, qy, qz, qw) || 1;
      qx /= l;
      qy /= l;
      qz /= l;
      qw /= l;
      const kind = kinds[rng.int(0, 2)];
      kind.matrix.push(
        (1 - 2 * (qy * qy + qz * qz)) * size,
        2 * (qx * qy + qw * qz) * size,
        2 * (qx * qz - qw * qy) * size,
        0,
        2 * (qx * qy - qw * qz) * flat,
        (1 - 2 * (qx * qx + qz * qz)) * flat,
        2 * (qy * qz + qw * qx) * flat,
        0,
        2 * (qx * qz + qw * qy) * size,
        2 * (qy * qz - qw * qx) * size,
        (1 - 2 * (qx * qx + qy * qy)) * size,
        0,
        x,
        evenGround(x, z) - this.sunken(x, z) + 0.012 * size,
        z,
        1,
      );
      kind.shade.push(rng.range(0.8, 1.15) * (molten ? 0.5 : wild ? 0.6 : hewn ? 1.7 : 1));
    }
    const [a, b, c] = kinds;
    return {
      matrix: new Float32Array([...a.matrix, ...b.matrix, ...c.matrix]),
      shade: new Float32Array([...a.shade, ...b.shade, ...c.shade]),
      count: [a.shade.length, b.shade.length, c.shade.length],
    };
  }
}
