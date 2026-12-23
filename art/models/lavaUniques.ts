import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { box, capsule, cylinder, ellipsoid, place, shape, sphere, torus } from '../../src/shared/sdf.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets } from '../parts/frost.ts';
import { COPPER, CRUST, cracks, HOT, SCALED_IRON } from '../parts/lava.ts';

/** Weapons and trinkets of the Lava Chambers. */
const { abs, atan2, hypot, max, min, PI, sin } = Math;

/** Metal that has just left the fire: white-hot in the middle, grey at the edge. */
const glowing = (from: number, to: number, wide: number) =>
  material(
    (x: number, y: number, z: number): Rgb => {
      const t = clamp((y - from) / (to - from), 0, 1);
      const heat = clamp((1 - abs(x) / wide) * 1.1 + noise3(x * 30, y * 9, z * 30) * 0.5 - t * 0.35, 0, 1);
      return heat < 0.45
        ? blend(hex('#2a1d1a'), hex('#d23a08'), heat / 0.45)
        : blend(hex('#d23a08'), hex('#ffc060'), (heat - 0.45) / 0.55);
    },
    { rough: 0.5, metal: 0.15, glow: 0.42, edge: hex('#ffcf80'), wear: 0.35, crease: 0.2, vary: 0.15 },
  );

const wound = (x: number, y: number, z: number): number => sin(y * 200 + atan2(z, x)) * 0.0016;

/** One of two, struck from one bar. A line of ember runs through the blade. */
function twins(): Sculpt {
  const s = new Sculptor();
  const from = 0.075;
  const tip = 0.6;
  const bend = (t: number): number => t * t * 0.09 - sin(t * PI) * 0.012;
  const half = (t: number): number => (0.037 + sin(t * 9) * 0.0045) * (1 - smoothstep(0.55, 1, t) * 0.97);
  s.layer(vary(SCALED_IRON, { rough: 0.3, metal: 0.55, edge: hex('#ffd2a0'), wear: 0.9 })).add(
    shape(
      (x, y, z) => {
        const t = clamp((y - from) / (tip - from), 0, 1);
        const w = max(0.0016, half(t));
        const px = x - bend(t);
        const u = abs(px) / w;
        const groove = 0.0045 * (1 - smoothstep(0.24, 0.42, u)) * (1 - smoothstep(0.78, 0.9, t));
        const thick = 0.0118 * (1 - min(1, u) * 0.74) - groove;
        return max((abs(z) - thick) * 0.85, (abs(px) - w) * 0.85, y - tip, from - 0.03 - y);
      },
      [0.03, 0.34, 0],
      0.36,
    ),
  );
  s.layer(vary(HOT, { glow: 0.75 })).add(
    shape(
      (x, y, z) => {
        const t = clamp((y - from) / (tip - from), 0, 1);
        const w = 0.0105 * (1 - smoothstep(0.5, 0.88, t)) + 0.0006;
        return (
          max(abs(x - bend(t)) - w - noise3(0, y * 30, 2) * 0.0022, abs(z) - 0.0091, y - 0.53, 0.08 - y) *
          0.85
        );
      },
      [0.02, 0.3, 0],
      0.26,
    ),
  );
  s.layer(COPPER)
    .add(box([0, 0.064, 0], [0.036, 0.017, 0.023], 0.007))
    .add(capsule([0.02, 0.064, 0], [0.075, 0.105, 0], 0.0135, 0.004), undefined, 0.01)
    .add(capsule([-0.02, 0.064, 0], [-0.07, 0.03, 0], 0.0135, 0.005), undefined, 0.01)
    .add(torus([0, -0.118, 0], 0.013, 0.0075))
    .add(ellipsoid([0, -0.148, 0], [0.023, 0.028, 0.023]));
  s.layer(vary(HOT, { glow: 0.9 }))
    .add(sphere([0, 0.066, 0.022], 0.0095))
    .add(sphere([0, 0.066, -0.022], 0.0095));
  s.layer(vary(M.darkLeather, { color: hex('#38201a'), edge: hex('#a0623e') }), {
    relief: wound,
    reliefMax: 0.002,
  }).add(capsule([0, -0.108, 0], [0, 0.047, 0], 0.0178, 0.0168));
  return {
    name: 'ember-twins',
    layers: s.layers,
    min: [-0.12, -0.2, -0.05],
    max: [0.16, 0.63, 0.05],
    cell: 0.0038,
    vertices: 4200,
  };
}

/** A bar of steel that somebody forgot in the oven. It has an edge, but no end. */
function furnaceBlade(): Sculpt {
  const s = new Sculptor();
  const from = 0.2;
  const tip = 1.72;
  const steel = glowing(from, tip, 0.075);
  const width = (y: number): number => {
    const t = clamp((y - from) / (tip - from), 0, 1);
    return 0.071 + noise3(0, y * 6, 4) * 0.012 + smoothstep(0.75, 0.95, t) * 0.014;
  };
  s.layer(steel, {
    relief: (x, y, z) => fbm(x * 22, y * 12, z * 22, 3) * 0.006,
    reliefMax: 0.008,
  }).add(
    shape(
      (x, y, z) => {
        const w = width(y);
        const u = min(1, abs(x) / w);
        const thick = 0.02 * (1 - u * 0.62);
        // Never finished: the end is as it left the hammer.
        const end = y - tip + abs(x + 0.02) * 0.55 + noise3(x * 26, 3, 0) * 0.028;
        return max((abs(z) - thick) * 0.85, (abs(x) - w) * 0.85, end * 0.8, from - 0.04 - y);
      },
      [0, (from + tip) / 2, 0],
      0.86,
    ),
  );
  // Scale and slag still cling to it.
  const crust = s.layer(CRUST, cracks(0.05, 0.012, 0.16, 3));
  for (const [x, y, w, h] of [
    [0.052, 0.42, 0.034, 0.12],
    [-0.056, 0.7, 0.03, 0.14],
    [0.058, 1.02, 0.03, 0.11],
    [-0.05, 1.28, 0.034, 0.12],
    [0.046, 1.5, 0.04, 0.1],
    [-0.054, 0.36, 0.028, 0.08],
  ])
    crust.add(ellipsoid([x, y, 0], [w, h, 0.0225]), undefined, 0.004);
  s.layer(SCALED_IRON)
    .add(box([0, 0.165, 0], [0.066, 0.034, 0.038], 0.01))
    .add(capsule([0.05, 0.165, 0], [0.19, 0.2, 0], 0.025, 0.018), undefined, 0.02)
    .add(capsule([-0.05, 0.165, 0], [-0.19, 0.2, 0], 0.025, 0.018), undefined, 0.02)
    .add(capsule([0.19, 0.2, 0], [0.225, 0.285, 0], 0.019, 0.005), undefined, 0.012)
    .add(capsule([-0.19, 0.2, 0], [-0.225, 0.285, 0], 0.019, 0.005), undefined, 0.012)
    .add(capsule([0, -0.4, 0], [0, 0.14, 0], 0.0205))
    .add(place(box([0, 0, 0], [0.04, 0.04, 0.032], 0.01), [0, -0.445, 0], [0, 0, PI / 4]));
  s.layer(vary(HOT, { glow: 1.1 }))
    .add(sphere([0, 0.165, 0.037], 0.017))
    .add(sphere([0, 0.165, -0.037], 0.017))
    .add(sphere([0, -0.445, 0.03], 0.013))
    .add(sphere([0, -0.445, -0.03], 0.013));
  s.layer(vary(M.darkLeather, { color: hex('#2d1c17'), edge: hex('#8f5a3c') }), {
    relief: wound,
    reliefMax: 0.002,
  }).add(capsule([0, -0.37, 0], [0, 0.1, 0], 0.0235, 0.0245));
  s.layer(COPPER)
    .add(torus([0, -0.385, 0], 0.022, 0.0085))
    .add(torus([0, -0.135, 0], 0.0245, 0.0065))
    .add(torus([0, 0.112, 0], 0.0245, 0.008));
  return {
    name: 'furnace-blade',
    layers: s.layers,
    min: [-0.27, -0.52, -0.07],
    max: [0.27, 1.78, 0.07],
    cell: 0.006,
    vertices: 6400,
  };
}

/** Poured, not forged: drops still hang from it, and a grain of gold sits where a stone should be. */
function smelter(): Sculpt {
  const s = new Sculptor();
  const band = torus([0, 0, 0], 0.115, 0.024);
  const gold = vary(M.gold, { rough: 0.24, edge: hex('#fff0b8'), wear: 0.8 });
  s.layer(gold, {
    relief: (x, y, z) => noise3(x * 19, y * 19, z * 19) * 0.009,
    reliefMax: 0.01,
  })
    .add(place(band, [0, 0.14, 0], [PI / 2, 0, 0]), undefined, 0)
    .add(capsule([-0.09, 0.055, 0.004], [-0.094, 0.018, 0.006], 0.017, 0.012), undefined, 0.016)
    .add(sphere([-0.0945, 0.01, 0.006], 0.016), undefined, 0.008)
    .add(capsule([0.045, 0.028, 0], [0.047, -0.004, 0.002], 0.015, 0.0095), undefined, 0.014)
    .add(cylinder([0, 0.262, 0], 0.052, 0.018, 0.012), undefined, 0.026);
  // A crucible instead of a setting, with melted gold in it
  s.layer(SCALED_IRON)
    .add(
      shape(
        (x, y, z) => {
          const r = 0.045 + (y - 0.28) * 0.34;
          return max(abs(hypot(x, z) - r) - 0.0085, 0.272 - y, y - 0.345) * 0.9;
        },
        [0, 0.31, 0],
        0.09,
      ),
    )
    .add(cylinder([0, 0.278, 0], 0.044, 0.009, 0.004))
    .add(torus([0, 0.343, 0], 0.0665, 0.0085));
  s.layer(vary(HOT, { color: hex('#ffa030'), glow: 1.1 }), {
    relief: (x, y, z) => noise3(x * 40, y * 40, z * 40) * 0.005,
    reliefMax: 0.006,
  })
    .add(ellipsoid([0, 0.325, 0], [0.058, 0.02, 0.058]))
    .add(capsule([0.05, 0.335, 0.02], [0.077, 0.29, 0.03], 0.0125, 0.0105), undefined, 0.012)
    .add(sphere([0.079, 0.272, 0.031], 0.0145), undefined, 0.008);
  const nuggets = s.layer(gold);
  for (const [x, z, r, n] of [
    [-0.018, 0.01, 0.021, 1],
    [0.016, -0.018, 0.018, 4],
    [0.01, 0.026, 0.014, 7],
  ])
    nuggets.add(place(facets(r, r * 1.5, 6, n), [x, 0.335, z], [0.3 * n, n, 0.2]), undefined, 0);
  return {
    name: 'smelters-ring',
    layers: s.layers,
    min: [-0.16, -0.03, -0.1],
    max: [0.16, 0.4, 0.1],
    cell: 0.005,
    vertices: 2900,
  };
}

export const MODELS = { 'ember-twins': twins, 'furnace-blade': furnaceBlade, 'smelters-ring': smelter };
