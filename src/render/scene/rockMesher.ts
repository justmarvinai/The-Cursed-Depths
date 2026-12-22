import { clamp, smoothstep } from '../../shared/math.ts';
import { cells3, fbm, noise3 } from '../../shared/noise.ts';
import { surfaceNets } from '../../shared/surfaceNets.ts';

export interface RockRequest {
  walls: Float32Array;
  cols: number;
  rows: number;
  cell: number;
  halfWidth: number;
  halfDepth: number;
}
export interface RockResult {
  position: Float32Array;
  normal: Float32Array;
  /** Occlusion, edge wear, distance into the rock, height. */
  data: Float32Array;
  index: Uint32Array;
}

const H = 0.13;
const X0 = -16;
const Z0 = -10.6;
const Y0 = -0.35;
const NX = Math.round(32 / H) + 1;
const NZ = Math.round(21 / H) + 1;
const NY = Math.round(4.6 / H) + 1;
const BLOCK = 5;

/**
 * Carves the rock around a room. The outline comes from the collision map,
 * so the foot of the wall is exactly where the player is stopped.
 */
export function buildRock(q: RockRequest): RockResult {
  const wall = (x: number, z: number): number => {
    const gx = clamp((x + q.halfWidth) / q.cell, 0, q.cols - 1.001);
    const gz = clamp((z + q.halfDepth) / q.cell, 0, q.rows - 1.001);
    const cx = Math.floor(gx);
    const cz = Math.floor(gz);
    const fx = gx - cx;
    const fz = gz - cz;
    const i = cz * q.cols + cx;
    const w = q.walls;
    return (
      (w[i] * (1 - fx) + w[i + 1] * fx) * (1 - fz) + (w[i + q.cols] * (1 - fx) + w[i + q.cols + 1] * fx) * fz
    );
  };

  // How high the rock stands. Walls between the camera and the room are cut low, so they hide nothing.
  let tops = new Float32Array(NX * NZ);
  for (let i = 0; i < NX; i++) {
    let since = 9;
    for (let k = 0; k < NZ; k++) {
      const x = X0 + i * H;
      const z = Z0 + k * H;
      since = wall(x, z) > 0 ? 0 : since + H;
      const open = 0.55 + since * 0.95;
      const tall = 3.15 + fbm(x * 0.45, 1.5, z * 0.45, 3) * 1.5;
      tops[i + NX * k] = Math.min(tall, open + fbm(x * 0.9, 8, z * 0.9, 2) * 0.5);
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(tops.length);
    for (let k = 0; k < NZ; k++)
      for (let i = 0; i < NX; i++) {
        let sum = 0;
        for (let d = -4; d <= 4; d++)
          sum += pass === 0 ? tops[clamp(i + d, 0, NX - 1) + NX * k] : tops[i + NX * clamp(k + d, 0, NZ - 1)];
        next[i + NX * k] = sum / 9;
      }
    tops = next;
  }
  const topAt = (x: number, z: number): number =>
    tops[clamp(Math.round((x - X0) / H), 0, NX - 1) + NX * clamp(Math.round((z - Z0) / H), 0, NZ - 1)];

  const cell = { d1: 0, d2: 0, id: 0 };
  const coarse = (x: number, y: number, z: number): number => {
    const side = wall(x, z) + Math.max(0, y) * 0.16;
    const above = (y - topAt(x, z)) * 0.8;
    const m = Math.max(side, above);
    return m + Math.max(0, 0.35 - Math.abs(side - above)) ** 2 * 0.7;
  };
  /** Blocky layers of stone with cracks between them. */
  const rock = (x: number, y: number, z: number): number => {
    const base = coarse(x, y, z);
    if (Math.abs(base) > 1.1) return base;
    const wx = x + noise3(x * 0.8, y * 0.8, z * 0.8) * 0.5;
    const wy = y + noise3(x * 0.8 + 9, y * 0.8, z * 0.8) * 0.35;
    const wz = z + noise3(x * 0.8, y * 0.8, z * 0.8 + 9) * 0.5;
    cells3(wx * 0.82, wy * 1.25, wz * 0.82, cell);
    const chunk = (cell.id - 0.5) * 0.4;
    const crack = Math.max(0, 1 - (cell.d2 - cell.d1) / 0.16) * 0.13;
    const strength = smoothstep(-0.1, 0.9, y) * 0.75 + 0.25;
    return base + (chunk + crack) * strength + fbm(x * 1.4, y * 1.9, z * 1.4, 4) * 0.36 * strength;
  };

  const field = new Float32Array(NX * NY * NZ);
  const half = (BLOCK * H * Math.sqrt(3)) / 2;
  for (let K = 0; K * BLOCK < NZ; K++)
    for (let J = 0; J * BLOCK < NY; J++)
      for (let I = 0; I * BLOCK < NX; I++) {
        const c = coarse(X0 + (I + 0.5) * BLOCK * H, Y0 + (J + 0.5) * BLOCK * H, Z0 + (K + 0.5) * BLOCK * H);
        const far = Math.abs(c) > half * 1.25 + 0.62;
        for (let k = K * BLOCK; k < Math.min(NZ, (K + 1) * BLOCK); k++)
          for (let j = J * BLOCK; j < Math.min(NY, (J + 1) * BLOCK); j++)
            for (let i = I * BLOCK; i < Math.min(NX, (I + 1) * BLOCK); i++)
              field[i + NX * (j + NY * k)] = far ? c : rock(X0 + i * H, Y0 + j * H, Z0 + k * H);
      }

  const raw = surfaceNets(field, NX, NY, NZ);
  const count = raw.positions.length / 3;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const data = new Float32Array(count * 4);
  const at = (gx: number, gy: number, gz: number): number => {
    const x = clamp(gx, 0, NX - 1.001);
    const y = clamp(gy, 0, NY - 1.001);
    const z = clamp(gz, 0, NZ - 1.001);
    const i = Math.floor(x);
    const j = Math.floor(y);
    const k = Math.floor(z);
    const fx = x - i;
    const fy = y - j;
    const fz = z - k;
    const o = i + NX * (j + NY * k);
    const a = field[o] * (1 - fx) + field[o + 1] * fx;
    const b = field[o + NX] * (1 - fx) + field[o + NX + 1] * fx;
    const s = NX * NY;
    const c = field[o + s] * (1 - fx) + field[o + s + 1] * fx;
    const d = field[o + s + NX] * (1 - fx) + field[o + s + NX + 1] * fx;
    return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz;
  };
  for (let v = 0; v < count; v++) {
    const gx = raw.positions[v * 3];
    const gy = raw.positions[v * 3 + 1];
    const gz = raw.positions[v * 3 + 2];
    let nx = at(gx + 0.7, gy, gz) - at(gx - 0.7, gy, gz);
    let ny = at(gx, gy + 0.7, gz) - at(gx, gy - 0.7, gz);
    let nz = at(gx, gy, gz + 0.7) - at(gx, gy, gz - 0.7);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const x = X0 + gx * H;
    const y = Y0 + gy * H;
    const z = Z0 + gz * H;
    position.set([x, y, z], v * 3);
    normal.set([nx, ny, nz], v * 3);
    let ao = 1;
    for (let s = 1; s <= 4; s++) {
      const t = s * 1.6;
      const free = Math.min(at(gx + nx * t, gy + ny * t, gz + nz * t), y + ny * t * H + 0.02);
      ao -= Math.max(0, 1 - free / (t * H)) * (0.34 / s);
    }
    const near =
      at(gx + 1.4, gy, gz) +
      at(gx - 1.4, gy, gz) +
      at(gx, gy + 1.4, gz) +
      at(gx, gy - 1.4, gz) +
      at(gx, gy, gz + 1.4) +
      at(gx, gy, gz - 1.4);
    data.set([clamp(ao, 0.05, 1), clamp((near / 6 / H) * 1.2, -1, 1), wall(x, z), y], v * 4);
  }
  return { position, normal, data, index: raw.indices };
}
