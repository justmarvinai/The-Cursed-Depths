import { clamp, smoothstep } from '../../src/shared/math.ts';
import { cells3, fbm, noise3 } from '../../src/shared/noise.ts';
import { inflate, type Shape, shape } from '../../src/shared/sdf.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import type { Layer } from '../lib/sculpt.ts';

const { abs, ceil, cos, hypot, max, min, PI, sin } = Math;

/** Black rock of the deep. Rust sits in it like old blood. */
export const BASALT = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 3.2, y * 3.2, z * 3.2, 4) * 1.4 + 0.45, 0, 1);
    const rust = smoothstep(0.12, 0.5, fbm(x * 2 + 9, y * 1.4, z * 2, 3));
    return blend(blend(hex('#1d1b20'), hex('#3a363b'), t), hex('#5a3524'), rust * 0.55);
  },
  { rough: 0.84, detail: 'stone', edge: hex('#8c8288'), wear: 0.6, crease: 0.85, vary: 0.35 },
);
/** The skin of something that is melted inside. */
export const CRUST = vary(BASALT, {
  color: (x: number, y: number, z: number): Rgb =>
    blend(hex('#17120f'), hex('#3b2a22'), clamp(fbm(x * 9, y * 9, z * 9, 3) * 1.5 + 0.4, 0, 1)),
  edge: hex('#8a4a2a'),
  wear: 0.55,
});
const cool = hex('#8f1602');
const warm = hex('#ff4408');
const white = hex('#ffb347');
/** Melted rock. Bright where it is deep. */
export const MELT = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 5, y * 5, z * 5, 3) * 1.5 + 0.5, 0, 1);
    return t < 0.55 ? blend(cool, warm, t / 0.55) : blend(warm, white, ((t - 0.55) / 0.45) * 0.6);
  },
  { rough: 0.6, glow: 0.42, edge: white, wear: 0.3, crease: 0, vary: 0.2 },
);
/** The same, seen through a small gap. */
export const HOT = vary(MELT, { glow: 0.85 });
export const ASH = material('#453f3d', {
  rough: 0.98,
  detail: 'stone',
  edge: hex('#665e5a'),
  wear: 0.25,
  crease: 0.6,
  vary: 0.3,
});
/** People and beasts that have turned to ash and coal. */
export const CHARRED = material(
  (x, y, z) => blend(hex('#1a1614'), hex('#4a403b'), clamp(fbm(x * 11, y * 11, z * 11, 3) * 1.4 + 0.4, 0, 1)),
  { rough: 0.95, detail: 'stone', edge: hex('#93857c'), wear: 0.5, crease: 0.85, vary: 0.4 },
);
export const COPPER = material('#8a4526', {
  rough: 0.42,
  metal: 0.68,
  detail: 'metal',
  edge: hex('#f0a070'),
  wear: 0.75,
  crease: 0.9,
  vary: 0.45,
});
/** Iron that has been red-hot a thousand times. */
export const SCALED_IRON = vary(M.iron, {
  color: (x: number, y: number, z: number): Rgb =>
    blend(hex('#2c2a2c'), hex('#5a3a2c'), clamp(fbm(x * 8, y * 8, z * 8, 4) * 1.6 + 0.35, 0, 1)),
  edge: hex('#a98f80'),
});
export const FIREBRICK = material(
  (x, y, z) => blend(hex('#3b2620'), hex('#6d3d2c'), clamp(fbm(x * 6, y * 6, z * 6, 3) * 1.3 + 0.5, 0, 1)),
  { rough: 0.94, detail: 'stone', edge: hex('#a8745c'), wear: 0.45, crease: 0.85, vary: 0.4 },
);

/** Pushes the surface in along the borders of broken plates. `size` is the width of a plate. */
export const cracks = (size: number, deep: number, wide = 0.14, seed = 0): Partial<Layer> => {
  const c = { d1: 0, d2: 0, id: 0 };
  const f = 1 / size;
  return {
    relief: (x, y, z) => {
      const bend = noise3(x * f * 1.3, y * f * 1.3 + seed, z * f * 1.3) * 0.35;
      cells3(x * f + bend + seed, y * f - bend, z * f + bend, c);
      const gap = max(0, 1 - (c.d2 - c.d1) / wide);
      return gap * deep + (c.id - 0.5) * deep * 0.35;
    },
    reliefMax: deep * 1.2,
  };
};

/** What lies below such a crust: the same shape, a little smaller. */
export const under = (s: Shape, by: number): Shape => inflate(s, -by);

/** One basalt column along +y. The head is flat, broken off at an angle, and has a sharp rim. */
export function column(r: number, h: number, seed = 1, lean = 0): Shape {
  const n = 5 + (abs(ceil(seed * 7)) % 2);
  const sides: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.22 * sin(seed * 7.3 + i * 2.9)) / n) * PI * 2 + seed;
    sides.push([cos(a), sin(a), r * (0.88 + 0.12 * sin(seed * 3.7 + i * 5.1))]);
  }
  const tx = sin(seed * 11.3) * 0.28;
  const tz = cos(seed * 5.7) * 0.28;
  return shape(
    (x, y, z) => {
      const px = x - lean * y;
      let d = -y - 0.4;
      for (const [cx, cz, reach] of sides) d = max(d, px * cx + z * cz - reach);
      // Joints run around it every now and then.
      const joint = abs(((y * 2.3 + seed) % 1) - 0.5);
      d += max(0, 0.05 - joint) * 0.24;
      return max(d, (y - h + px * tx + z * tz) * 0.95) * 0.94;
    },
    [lean * h * 0.4, h * 0.4, 0],
    hypot(r * 1.1, h * 0.62 + 0.4) + abs(lean) * h,
  );
}

/** Tongues of a flame along +y. */
export function flame(r: number, h: number, seed = 1): Shape {
  return shape(
    (x, y, z) => {
      const t = clamp(y / h, 0, 1);
      const bx = sin(t * 5 + seed) * r * 0.5 * t;
      const bz = cos(t * 4 + seed * 2) * r * 0.4 * t;
      const w = r * (1 - t) ** 0.9 * (0.75 + 0.5 * sin(min(1, t * 1.6) * PI));
      return max((hypot(x - bx, z - bz) - w) * 0.75, y - h, -y - r * 0.4);
    },
    [0, h * 0.5, 0],
    h * 0.55 + r * 1.4,
  );
}
