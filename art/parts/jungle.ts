import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import {
  capsule,
  ellipsoid,
  halfSpace,
  intersect,
  type Shape,
  shape,
  type Vec3,
} from '../../src/shared/sdf.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { material, vary } from '../lib/materials.ts';
import type { Layer } from '../lib/sculpt.ts';

const { abs, cos, hypot, max, min, PI, sin, sqrt } = Math;

/** Roots and bark. Dark and wet in the grooves, worn to grey-brown on top. */
export const ROOT = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 8, y * 5, z * 8, 4) * 1.5 + 0.42, 0, 1);
    const green = smoothstep(0.1, 0.5, fbm(x * 2.4 + 7, y * 2.4, z * 2.4, 3));
    return blend(blend(hex('#2b2119'), hex('#6a523a'), t), hex('#3d4a26'), green * 0.45);
  },
  { rough: 0.9, detail: 'wood', edge: hex('#a38b68'), wear: 0.55, crease: 0.9, vary: 0.35 },
);
/** Young wood: the inner arms of plants. */
export const VINE = material(
  (x, y, z) =>
    blend(hex('#26351a'), hex('#5b6a2c'), clamp(fbm(x * 12, y * 12, z * 12, 3) * 1.4 + 0.45, 0, 1)),
  { rough: 0.7, edge: hex('#9db25a'), wear: 0.4, crease: 0.8, vary: 0.3 },
);
export const MOSS = material(
  (x, y, z) =>
    blend(hex('#26401a'), hex('#6d8f32'), clamp(fbm(x * 14, y * 14, z * 14, 3) * 1.5 + 0.45, 0, 1)),
  { rough: 0.98, detail: 'cloth', edge: hex('#88a03c'), wear: 0.5, crease: 0.85, vary: 0.4 },
);
/** Big leaves: dark, a little shiny. */
export const LEAF = material(
  (x, y, z) => blend(hex('#0f2a19'), hex('#2f6231'), clamp(fbm(x * 4, y * 4, z * 4, 3) * 1.4 + 0.45, 0, 1)),
  { rough: 0.55, edge: hex('#7fb05a'), wear: 0.45, crease: 0.55, vary: 0.35 },
);
/** The same with blue in it: plants that never see the sun. */
export const DEEP_LEAF = vary(LEAF, {
  color: (x: number, y: number, z: number): Rgb =>
    blend(hex('#0a2a2b'), hex('#1f6660'), clamp(fbm(x * 4, y * 4, z * 4, 3) * 1.4 + 0.45, 0, 1)),
  edge: hex('#5fc0a8'),
});
/** The head of a great mushroom. */
export const CAP = material(
  (x, y, z) => blend(hex('#12404a'), hex('#38878c'), clamp(fbm(x * 3, y * 3, z * 3, 4) * 1.5 + 0.42, 0, 1)),
  { rough: 0.5, glow: 0.1, detail: 'skin', edge: hex('#8fd4c8'), wear: 0.4, crease: 0.7, vary: 0.3 },
);
export const STALK = material('#8f9a86', {
  rough: 0.75,
  detail: 'skin',
  edge: hex('#d5dcc4'),
  wear: 0.35,
  crease: 0.8,
  vary: 0.35,
});
/** Cold light that lives in mushrooms and pods. The way finder of the jungle. */
export const LUMEN = material(
  (x, y, z) => blend(hex('#0c9a7e'), hex('#7dffdc'), clamp(fbm(x * 8, y * 8, z * 8, 3) * 1.4 + 0.4, 0, 1)),
  { rough: 0.5, glow: 0.75, edge: hex('#d2fff0'), wear: 0.3, crease: 0, vary: 0.2 },
);
/** Magenta blossoms. Beautiful, and never harmless. */
export const PETAL = material(
  (x, y, z) => {
    const q = clamp(hypot(x, z) * 1.6, 0, 1);
    return blend(hex('#ff5aa8'), hex('#8d0f52'), clamp(q + fbm(x * 9, y * 9, z * 9, 3) * 0.7, 0, 1));
  },
  { rough: 0.6, glow: 0.12, detail: 'skin', edge: hex('#ffb3d8'), wear: 0.4, crease: 0.6, vary: 0.25 },
);
/** The middle of such a blossom. */
export const NECTAR = material('#ff8ac0', { rough: 0.4, glow: 1.7, wear: 0, crease: 0, vary: 0.1 });
/** Stone that has stood in the wet for a thousand years. */
export const WET_STONE = material(
  (x, y, z) =>
    blend(hex('#2f3a37'), hex('#5d6b62'), clamp(fbm(x * 3.4, y * 3.4, z * 3.4, 4) * 1.4 + 0.45, 0, 1)),
  { rough: 0.85, detail: 'stone', edge: hex('#94a596'), wear: 0.5, crease: 0.9, vary: 0.3 },
);
/** Yellow-green: everything that carries poison. */
export const VENOM = material(
  (x, y, z) => blend(hex('#4c6a08'), hex('#d3f03a'), clamp(fbm(x * 9, y * 9, z * 9, 3) * 1.4 + 0.45, 0, 1)),
  { rough: 0.35, glow: 0.7, edge: hex('#f4ffa0'), wear: 0.3, crease: 0, vary: 0.2 },
);

/** Grooves along a root. `axis` is the way it runs. */
export const bark = (k = 0.02, axis: 'x' | 'y' | 'z' = 'y'): Partial<Layer> => ({
  relief: (x, y, z) => {
    const [u, v, w] = axis === 'y' ? [x, y, z] : axis === 'x' ? [y, x, z] : [x, z, y];
    return (abs(noise3(u * 17, v * 3.2, w * 17)) * 1.7 - 0.4 + fbm(u * 30, v * 9, w * 30, 2) * 0.5) * k;
  },
  reliefMax: k * 1.6,
});

interface Cord {
  add: (s: Shape, bone?: string, soft?: number) => unknown;
}

/** The skin of roots that run in all directions: knots and shallow folds. */
export const knots = (k = 0.02): Partial<Layer> => ({
  relief: (x, y, z) =>
    (fbm(x * 7, y * 7, z * 7, 3) * 1.1 + abs(noise3(x * 19, y * 19, z * 19)) * 0.55 - 0.15) * k,
  reliefMax: k,
});

/** A cord through several points, thinner towards its end. */
export function cord(layer: Cord, points: readonly Vec3[], r0: number, r1: number, soft = 0.05): void {
  const n = points.length - 1;
  for (let i = 0; i < n; i++) {
    const a = r0 + ((r1 - r0) * i) / n;
    const b = r0 + ((r1 - r0) * (i + 1)) / n;
    layer.add(capsule(points[i], points[i + 1], a, b), undefined, soft);
  }
}

/** Points on a smooth curve through the given ones. */
export function curve(points: readonly Vec3[], steps: number): Vec3[] {
  const out: Vec3[] = [];
  const at = (i: number): Vec3 => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const f = (n: 0 | 1 | 2): number =>
        0.5 *
        (2 * b[n] +
          (c[n] - a[n]) * t +
          (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
          (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
      out.push([f(0), f(1), f(2)]);
    }
  out.push(points[points.length - 1]);
  return out;
}

export interface BladeLook {
  /** How steeply it rises, and how much its own weight pulls it down again. */
  rise?: number;
  bend?: number;
  /** Folded along the middle, like a paper boat. */
  fold?: number;
  /** Number of small leaves on each side. 0: smooth. */
  teeth?: number;
  thick?: number;
  /** Where it is widest, 0 to 1. */
  belly?: number;
}

/** A leaf along +z, from the origin. */
export function blade(len: number, wide: number, look: BladeLook = {}): Shape {
  const { rise = 0.6, bend = 0.7, fold = 0.35, teeth = 0, thick = 0.013, belly = 0.4 } = look;
  const p = Math.log(0.5) / Math.log(belly);
  return shape(
    (x, y, z) => {
      const t = clamp(z / len, 0, 1);
      const side = abs(x);
      const w = max(0.001, wide * sin(PI * max(0.0001, t) ** p) ** 0.75);
      let out = side - w;
      if (teeth > 0) {
        // Small leaves that point forwards, with a gap between one and the next.
        const pitch = len / teeth;
        const u = (z - side * 0.62) / pitch;
        const off = abs(u - Math.round(u)) * pitch;
        out = max(out, (off - pitch * 0.4 * sqrt(max(0, 1 - side / w))) * 0.85);
      }
      out = min(out, side - thick * 1.5 * (1 - t * 0.6));
      const mid = (rise * t - bend * t * t) * len + side * fold;
      const slope = sqrt(1 + (rise - 2 * bend * t) ** 2 + fold * fold);
      const rib = max(0, 1 - side / (wide * 0.14)) * thick * 0.7;
      return max(out, abs(y - mid) / slope - thick * (1 - t * 0.3) - rib, -z, z - len) * 0.68;
    },
    [0, (rise * 0.5 - bend * 0.25) * len, len / 2],
    hypot(len * 0.56, wide, (rise + bend) * len * 0.4) + 0.05,
  );
}

/** The dome of a mushroom, open below. The rim hangs down a little. */
export const dome = (c: Vec3, r: number, h: number, tilt: Vec3 = [0, 1, 0]): Shape =>
  intersect(
    ellipsoid(c, [r, h, r]),
    halfSpace(
      [-tilt[0], -tilt[1], -tilt[2]],
      -(c[0] * tilt[0] + c[1] * tilt[1] + c[2] * tilt[2]) / hypot(...tilt),
    ),
  );

/** Folds below the head of a mushroom, around the y axis. */
export const gills = (n: number, k: number): Partial<Layer> => ({
  relief: (x, _y, z) => (0.5 - 0.5 * cos(Math.atan2(x, z) * n)) * k * min(1, hypot(x, z) * 5),
  reliefMax: k,
});

/** Thorns, claws and the blades of insects. */
export const THORN = material(
  (_x, y, _z) => blend(hex('#5a4326'), hex('#cdbb8c'), clamp(0.5 + sin(y * 40) * 0.2, 0, 1)),
  { rough: 0.42, detail: 'skin', edge: hex('#f2e8c8'), wear: 0.6, crease: 0.7, vary: 0.3 },
);

/** The eyes of everybody down here. */
export const EYE = material('#ff1f78', { rough: 0.3, glow: 2.1, wear: 0, crease: 0, vary: 0.1 });
