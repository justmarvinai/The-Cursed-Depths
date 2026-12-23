import { clamp } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { type Shape, shape } from '../../src/shared/sdf.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';

const { abs, cos, hypot, max, min, PI, sin } = Math;

const deep = hex('#1c5c86');
const mid = hex('#5fb0d6');
const pale = hex('#c4ecf8');

/** Ice: dark where it is thick, pale where it cracked, white along every edge. */
export const ICE = material(
  (x, y, z) => {
    const vein = 1 - min(1, abs(noise3(x * 7, y * 5, z * 7)) * 17);
    const t = clamp(fbm(x * 6, y * 5, z * 6, 3) * 1.3 + 0.45, 0, 1);
    return blend(blend(deep, mid, t), pale, vein * 0.4);
  },
  { rough: 0.13, metal: 0.12, glow: 0.03, edge: hex('#f4fdff'), wear: 0.95, crease: 0.35, vary: 0.2 },
);
/** The same ice with cold light inside. */
export const LIT_ICE = vary(ICE, { glow: 0.13, crease: 0 });
/** Old ice out of the depth, nearly black. */
export const DARK_ICE = material(
  (x, y, z) => {
    const vein = 1 - min(1, abs(noise3(x * 3.4, y * 3.4, z * 3.4)) * 22);
    const t = clamp(fbm(x * 4, y * 4, z * 4, 4) + 0.45, 0, 1);
    return blend(blend(hex('#16293d'), hex('#2d566f'), t), hex('#7cc6e4'), vein * 0.4);
  },
  { rough: 0.2, metal: 0.1, glow: 0.008, edge: hex('#bfe9f7'), wear: 0.8, crease: 0.7, vary: 0.3 },
);
export const SNOW = material('#dbe7f0', {
  rough: 0.92,
  detail: 'stone',
  edge: hex('#ffffff'),
  wear: 0.35,
  crease: 0.55,
  vary: 0.12,
});
export const FROZEN_SKIN = material('#6d8ea3', {
  rough: 0.5,
  detail: 'skin',
  edge: hex('#d3e8f2'),
  wear: 0.45,
  crease: 0.85,
  vary: 0.4,
});
export const WHITE_FUR = material('#b9c0c4', {
  rough: 0.97,
  detail: 'cloth',
  edge: hex('#f1f5f7'),
  wear: 0.5,
  crease: 0.9,
  vary: 0.4,
});
export const GREY_FUR = material('#6a6f76', {
  rough: 0.97,
  detail: 'cloth',
  edge: hex('#b4bbc2'),
  wear: 0.5,
  crease: 0.9,
  vary: 0.45,
});
/** What the miners wore when the ice took them. */
export const OLD_COAT = material('#51382e', {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#b9cdd8'),
  wear: 0.6,
  crease: 0.75,
  vary: 0.5,
});
/** Wool and canvas of people who came prepared for the cold, and not well enough. */
export const EXPEDITION = material('#33506a', {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#93b3c8'),
  wear: 0.5,
  crease: 0.75,
  vary: 0.45,
});
export const FROZEN_LEATHER = vary(M.darkLeather, { color: hex('#2b2c33'), edge: hex('#9fb4c4'), wear: 0.7 });
export const FROZEN_IRON = vary(M.iron, { color: hex('#46525e'), edge: hex('#d9eef8'), wear: 0.8 });

/** Strands of fur, all of them hanging down. */
export const strands =
  (size: number, count = 60) =>
  (x: number, y: number, z: number): number =>
    abs(sin((x + z * 0.8) * count + noise3(x * 14, y * 9, z * 14) * 5)) * size * 0.6 +
    noise3(x * 30, y * 9, z * 30) * size * 0.7;

/**
 * A crystal with real facets, growing along +y from the ground: `n` sides, each cut at another height.
 * `lean` makes the tip sit off the middle.
 */
export function facets(r: number, h: number, n = 6, seed = 1, lean = 0): Shape {
  const sides: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.35 * sin(seed * 7.3 + i * 2.9)) / n) * PI * 2;
    sides.push([cos(a), sin(a), r * (0.84 + 0.16 * sin(seed * 3.7 + i * 5.1))]);
  }
  return shape(
    (x, y, z) => {
      let d = -y - h * 0.25;
      const t = clamp(y / h, 0, 1);
      const px = x - lean * t * h;
      for (const [cx, cz, reach] of sides) {
        const out = px * cx + z * cz;
        // The flank leans in a little, the cut at the top leans in a lot.
        d = max(d, out - reach * (1 - t * 0.22), (out + (y - h) * ((reach * 1.25) / (h * 0.42))) * 0.55);
      }
      return d * 0.86;
    },
    [lean * h * 0.4, h * 0.4, 0],
    hypot(r * 1.15, h * 0.72) + abs(lean) * h,
  );
}

/** An icicle, growing along +y, with rings where the water froze again and again. */
export function icicle(r: number, h: number, seed = 1): Shape {
  return shape(
    (x, y, z) => {
      const t = clamp(y / h, 0, 1);
      const bend = sin(t * 2.4 + seed) * r * 0.35 * t;
      const ring = sin(y * (46 / (0.4 + h)) + seed * 3) * r * 0.09 * (1 - t);
      const round = hypot(x - bend, z) - r * (1 - t) ** 0.8 - ring;
      return max(round * 0.8, -y - r * 0.4, y - h);
    },
    [0, h * 0.5, 0],
    h * 0.5 + r * 1.3,
  );
}

/** A block with flat faces, as if somebody had split it off a glacier. `cut` 1 is nearly round, 0.7 has large faces. */
export function boulder(r: readonly [number, number, number], seed: number, cut = 0.8, faces = 16): Shape {
  const planes: [number, number, number, number][] = [];
  for (let i = 0; i < faces; i++) {
    // Evenly spread directions, each a little off.
    const y = 1 - ((i + 0.5) / faces) * 2;
    const a = i * 2.39996 + seed * 1.7 + sin(seed * 5.1 + i * 3.3) * 0.35;
    const w = Math.sqrt(1 - y * y);
    const n = [(cos(a) * w) / r[0], y / r[1], (sin(a) * w) / r[2]];
    const l = hypot(...n);
    planes.push([
      n[0] / l,
      n[1] / l,
      n[2] / l,
      (cut + (1 - cut) * (0.5 + 0.5 * sin(seed * 9.1 + i * 7.7))) / l,
    ]);
  }
  return shape(
    (x, y, z) => {
      let d = -1e3;
      for (const [a, b, c, reach] of planes) d = max(d, x * a + y * b + z * c - reach);
      return d * 0.9;
    },
    [0, 0, 0],
    max(...r) * 1.35,
  );
}
