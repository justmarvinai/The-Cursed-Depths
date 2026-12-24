import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  ellipsoid,
  extrude,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  smoothMin,
  sphere,
  subtract,
  type Vec3,
} from '../../src/shared/sdf.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import type { Layer } from '../lib/sculpt.ts';

const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;

/** Stone as pale as bone. Damp has run down over it for a very long time. */
export const PALE = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 2.6, y * 2.6, z * 2.6, 4) * 1.3 + 0.55, 0, 1);
    const stain = smoothstep(0.08, 0.5, fbm(x * 5 + 3, y * 0.9, z * 5, 3));
    return blend(blend(hex('#87818a'), hex('#c6bfba'), t), hex('#4d4656'), stain * 0.5);
  },
  { rough: 0.8, detail: 'stone', edge: hex('#f3eee6'), wear: 0.55, crease: 0.9, vary: 0.22 },
);
/** The same, where hands have touched it. */
export const POLISHED = vary(PALE, { rough: 0.5, wear: 0.7 });
/** Black stone that swallows light. Thin violet lines run through it. */
export const ONYX = material(
  (x, y, z) => {
    const vein = 1 - min(1, abs(noise3(x * 5, y * 4, z * 5)) * 26);
    const t = clamp(fbm(x * 4, y * 4, z * 4, 3) + 0.45, 0, 1);
    return blend(blend(hex('#0d0b13'), hex('#26212f'), t), hex('#6d3cae'), vein * 0.5);
  },
  { rough: 0.24, metal: 0.12, edge: hex('#8f80a8'), wear: 0.7, crease: 0.6, vary: 0.2 },
);
export const VIOLET = vary(M.crystal, { color: hex('#6a2ad2'), glow: 0.85, edge: hex('#c39aff') });
/** Light without any warmth. */
export const SOUL = material(
  (x, y, z) => blend(hex('#3b3df0'), hex('#8f8bff'), clamp(fbm(x * 6, y * 5, z * 6, 2) + 0.5, 0, 1)),
  { rough: 0.5, glow: 1.5, wear: 0, crease: 0, vary: 0 },
);
/** Silver that nobody has polished for four hundred winters. */
export const TARNISH = vary(M.steel, {
  color: hex('#5d5966'),
  edge: hex('#d9d4e2'),
  rough: 0.4,
  wear: 0.75,
  crease: 0.9,
  vary: 0.4,
});
export const SHROUD = material('#8b8490', {
  rough: 0.96,
  detail: 'cloth',
  edge: hex('#cfc8cf'),
  wear: 0.45,
  crease: 0.85,
  vary: 0.4,
});
export const DARK_SHROUD = vary(SHROUD, { color: hex('#3a3346'), edge: hex('#857a96') });
export const OLD_BONE = vary(M.bone, { color: hex('#b7ab95'), edge: hex('#efe6d2'), crease: 0.95 });
export const VOID_BLACK = vary(M.black, { color: hex('#07050c') });
export const DUST = material('#6d6671', { rough: 0.98, detail: 'stone', wear: 0.2, crease: 0.6, vary: 0.35 });

/** Chips and small dents. */
export const worn = (f: number, k: number): Partial<Layer> => ({
  relief: (x, y, z) => fbm(x * f, y * f, z * f, 3) * k,
  reliefMax: k,
});

/** A block with corners that time has knocked off. */
export function hewn(h: readonly [number, number, number], seed: number, chips = 3): Shape {
  let s = box([0, 0, 0], h, 0.018);
  for (let i = 0; i < chips; i++) {
    const a = seed * 3.1 + i * 2.4;
    const n: Vec3 = [cos(a) * 0.62, sin(seed * 1.7 + i) > 0 ? 0.55 : -0.55, sin(a) * 0.56];
    const l = hypot(...n);
    const reach = (abs(n[0]) * h[0] + abs(n[1]) * h[1] + abs(n[2]) * h[2]) / l;
    s = intersect(s, halfSpace([n[0] / l, n[1] / l, n[2] / l], reach * (0.8 + 0.12 * sin(seed * 5 + i * 3))));
  }
  return s;
}

/**
 * Cloth that hangs from shoulders: rings of [height, half width, half depth], with folds that grow towards the floor.
 */
export function drape(rings: readonly Vec3[], folds: number, deep: number, seed = 0): Shape {
  const top = rings[rings.length - 1][0];
  const low = rings[0][0];
  const at = (y: number): [number, number] => {
    for (let i = 1; i < rings.length; i++) {
      const [y0, w0, d0] = rings[i - 1];
      const [y1, w1, d1] = rings[i];
      if (y > y1 && i < rings.length - 1) continue;
      const t = smoothstep(0, 1, clamp((y - y0) / (y1 - y0), 0, 1));
      return [w0 + (w1 - w0) * t, d0 + (d1 - d0) * t];
    }
    return [rings[0][1], rings[0][2]];
  };
  const wide = max(...rings.map((r) => max(r[1], r[2])));
  return shape(
    (x, y, z) => {
      const [w, d] = at(y);
      const a = atan2(x / w, z / d);
      const down = clamp((top - y) / (top - low), 0, 1);
      const fold =
        (sin(a * folds + seed + sin(y * 3 + seed) * 0.5) * 0.65 + sin(a * folds * 2.3 + seed * 3) * 0.35) *
        deep *
        (0.25 + down * 0.75);
      const r = hypot(x / w, z / d);
      return max((r - 1 - fold / min(w, d)) * min(w, d) * 0.72, y - top, low - y);
    },
    [0, (top + low) / 2, 0],
    hypot(wide * 1.25, (top - low) / 2),
  );
}

/** The sign of the seals: a cross of thorns. Lies in the xy plane and looks along +z. */
export function thornCross(size: number, deep: number): Shape {
  const arms: Shape[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    const [s, c] = [sin(a), cos(a)];
    const long = i === 2 ? 1.35 : 1;
    arms.push(capsule([0, 0, 0], [s * size * long, c * size * long, 0], deep * 1.1, deep * 0.45));
    for (const [t, side] of [
      [0.42, 1],
      [0.6, -1],
      [0.76, 1],
    ] as const) {
      const [x, y] = [s * size * long * t, c * size * long * t];
      const b = a + side * 0.9;
      arms.push(
        capsule([x, y, 0], [x + sin(b) * size * 0.26, y + cos(b) * size * 0.26, 0], deep * 0.75, deep * 0.2),
      );
    }
  }
  return shape(
    (x, y, z) => arms.reduce((d, s) => min(d, s.d(x, y, z)), 1e3),
    [0, -size * 0.15, 0],
    size * 1.4 + deep,
  );
}

/** Lies flat on something, seen from above. Its long arm points to +z. */
export const crossOnTop = (size: number, deep: number, at: Vec3): Shape =>
  place(thornCross(size, deep), at, [-PI / 2, 0, 0]);

/** A skull that looks along +z. */
export function skull(
  layer: { add: (s: Shape, bone?: string, k?: number) => unknown },
  at: Vec3,
  turn = 0,
  size = 1,
  tip = 0,
): void {
  const k = size;
  const head = shape(
    (x, y, z) => {
      const dome = ellipsoid([0, 0.02 * k, -0.02 * k], [0.082 * k, 0.088 * k, 0.1 * k]).d(x, y, z);
      const face = box([0, -0.05 * k, 0.05 * k], [0.048 * k, 0.045 * k, 0.034 * k], 0.02 * k).d(x, y, z);
      let d = smoothMin(dome, face, 0.03 * k);
      for (const side of [-1, 1])
        d = max(d, -sphere([side * 0.034 * k, -0.012 * k, 0.088 * k], 0.024 * k).d(x, y, z));
      d = max(d, -ellipsoid([0, -0.045 * k, 0.092 * k], [0.01 * k, 0.016 * k, 0.02 * k]).d(x, y, z));
      return max(d, -box([0, -0.082 * k, 0.09 * k], [0.032 * k, 0.003 * k, 0.02 * k], 0.001).d(x, y, z));
    },
    [0, 0, 0],
    0.15 * k,
  );
  layer.add(place(head, at, [tip, turn, 0]), undefined, 0.004);
}

/** The shape of a coffin, seen from above: shoulders near -z, feet at +z. */
export const coffinShape = (wide: number, long: number, half: number, bevel = 0.012): Shape =>
  place(
    extrude(
      [
        [-wide * 0.6, -long],
        [wide * 0.6, -long],
        [wide, -long * 0.42],
        [wide * 0.52, long],
        [-wide * 0.52, long],
        [-wide, -long * 0.42],
      ],
      half,
      bevel,
    ),
    [0, 0, 0],
    [PI / 2, 0, 0],
  );

/** Something with a hollow inside. */
export const hollow = (outside: Shape, inside: Shape): Shape => subtract(outside, inside);
