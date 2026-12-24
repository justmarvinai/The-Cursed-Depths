import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { box, capsule, cylinder, ellipsoid, place, shape, sphere, torus } from '../../src/shared/sdf.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { cord, curve } from '../parts/jungle.ts';
import { flame } from '../parts/lava.ts';
import {
  hewn,
  OLD_BONE,
  ONYX,
  SHROUD,
  skull,
  TARNISH,
  thornCross,
  VIOLET,
  VOID_BLACK,
  worn,
} from '../parts/tomb.ts';
import { WAX, WICK } from './tombWear.ts';

/** Weapons and trinkets from the Origin of the Curse. */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
type P = [number, number, number];

const wound = (x: number, y: number, z: number): number => sin(y * 200 + atan2(z, x)) * 0.0016;
const pitted = worn(34, 0.0022);

/** A thin blade of silver. Behind it lies a second one that is only an outline. */
function shadowBlade(): Sculpt {
  const s = new Sculptor();
  const [from, tip] = [0.075, 0.74];
  const half = (t: number): number => (0.0305 - t * 0.006) * (1 - smoothstep(0.78, 1, t) * 0.96);
  /** One blade, moved aside and up a little. The second one is broken into pieces that no longer touch. */
  const steel = (dx: number, dy: number, dz: number, thick: number, torn: boolean) =>
    shape(
      (x, y, z) => {
        const [px, py, pz] = [x - dx, y - dy, z - dz];
        const t = clamp((py - from) / (tip - from), 0, 1);
        const w = max(0.0015, half(t));
        const u = min(1, abs(px) / w);
        const d = max(
          (abs(pz) - thick * (1 - u * 0.86)) * 0.85,
          (abs(px) - w) * 0.9,
          py - tip,
          from - 0.03 - py,
        );
        if (!torn) return d;
        const cut = abs(((py * 9.5 + px * 3.4 + 10) % 1) - 0.5) * 0.1 - 0.006;
        return max(d, -cut * 0.8);
      },
      [dx, (from + tip) / 2 + dy, dz],
      0.42,
    );
  const bright = material(
    (x, y, z): Rgb => {
      const t = clamp((y - from) / (tip - from), 0, 1);
      const old = clamp(fbm(x * 24, y * 9, z * 24, 3) * 1.3 + 0.35, 0, 1);
      return blend(blend(hex('#c9c6d6'), hex('#7d7892'), old), hex('#2a1d4a'), smoothstep(0.35, 0, t) * 0.8);
    },
    { rough: 0.2, metal: 0.6, detail: 'metal', edge: hex('#ffffff'), wear: 0.85, crease: 0.5, vary: 0.12 },
  );
  const groove = (x: number, y: number): number =>
    smoothstep(0.0062, 0.002, abs(x)) * smoothstep(0.62, 0.5, y) * -0.0024;
  s.layer(bright, { relief: groove, reliefMax: 0.003 }).add(steel(0, 0, 0, 0.0095, false));
  const shade = vary(VIOLET, { color: hex('#5a22c8'), glow: 0.55, edge: hex('#d2b4ff'), rough: 0.35 });
  s.layer(shade).add(steel(0.036, 0.042, 0, 0.0062, true), undefined, 0);
  // Splinters that have come loose
  for (const [x, y, r] of [
    [0.082, 0.7, 0.011],
    [0.09, 0.52, 0.0085],
    [0.074, 0.8, 0.0075],
    [0.088, 0.34, 0.007],
  ])
    s.layer(shade).add(
      place(box([0, 0, 0], [r * 0.6, r * 1.7, r * 0.45], 0.001), [x, y, 0], [0, 0, 0.35]),
      undefined,
      0,
    );
  // Two thin horns instead of a guard. One of them is only a shadow too.
  const silver = s.layer(TARNISH, pitted);
  for (const k of [1, -1])
    cord(
      k > 0 ? s.layer(shade) : silver,
      curve(
        [
          [0, 0.066, 0],
          [0.052 * k, 0.06, 0],
          [0.094 * k, 0.082, 0],
          [0.108 * k, 0.13, 0],
        ],
        4,
      ),
      0.0135,
      0.0032,
      0.004,
    );
  silver
    .add(ellipsoid([0, 0.066, 0], [0.031, 0.021, 0.022]), undefined, 0.01)
    .add(torus([0, -0.115, 0], 0.0165, 0.0055), undefined, 0.002)
    .add(ellipsoid([0, -0.139, 0], [0.0205, 0.0225, 0.0205]), undefined, 0.004);
  s.layer(vary(M.darkLeather, { color: hex('#241c30'), edge: hex('#8a7ba6') }), {
    relief: wound,
    reliefMax: 0.002,
  }).add(capsule([0, -0.115, 0], [0, 0.05, 0], 0.0155, 0.017));
  for (const z of [0.021, -0.021])
    s.layer(VIOLET).add(ellipsoid([0, 0.066, z], [0.0105, 0.0125, 0.007]), undefined, 0);
  return {
    name: 'shadow-blade',
    layers: s.layers,
    min: [-0.13, -0.18, -0.04],
    max: [0.13, 0.84, 0.04],
    cell: 0.0042,
    vertices: 4600,
  };
}

/** The pick of whoever dug all of these graves. One notch for each of them, and there is still room. */
function pick(): Sculpt {
  const s = new Sculptor();
  const head = 0.93;
  const iron = s.layer(
    material(
      (x, y, z): Rgb => {
        const rust = clamp(fbm(x * 12, y * 12, z * 12, 4) * 1.7 + 0.3, 0, 1);
        return blend(hex('#4d4a56'), hex('#5e3d33'), rust * 0.7);
      },
      { rough: 0.46, metal: 0.55, detail: 'metal', edge: hex('#dcd7e4'), wear: 0.9, crease: 0.85, vary: 0.3 },
    ),
    worn(22, 0.004),
  );
  // On one side a point that has gone into stone ten thousand times
  const beak = curve(
    [
      [0.03, head + 0.012, 0],
      [0.13, head + 0.036, 0],
      [0.235, head + 0.012, 0],
      [0.335, head - 0.075, 0],
    ],
    5,
  );
  cord(iron, beak, 0.0435, 0.0055, 0.012);
  // On the other a gravestone, broken off and bound to the iron
  iron
    .add(box([0, head, 0], [0.058, 0.052, 0.046], 0.012), undefined, 0.012)
    .add(capsule([0, head + 0.04, 0], [0, head + 0.092, 0], 0.03, 0.012), undefined, 0.01);
  s.layer(
    vary(OLD_BONE, { color: hex('#8d8794'), edge: hex('#e8e3ea'), detail: 'stone', rough: 0.85 }),
    worn(17, 0.007),
  ).add(place(hewn([0.082, 0.094, 0.074], 3.4, 5), [-0.128, head, 0], [0, 0, 0.05]), undefined, 0);
  for (const k of [1, -1])
    s.layer(VIOLET).add(
      place(thornCross(0.034, 0.0062), [-0.128, head + 0.004, 0.0735 * k], [0, k > 0 ? 0 : PI, 0]),
      undefined,
      0,
    );
  // Two iron bands hold the stone
  for (const x of [-0.078, -0.176])
    iron
      .add(box([x, head + 0.093, 0], [0.012, 0.006, 0.079], 0.003), undefined, 0.002)
      .add(box([x, head - 0.093, 0], [0.012, 0.006, 0.079], 0.003), undefined, 0.002)
      .add(box([x, head, 0.075], [0.012, 0.096, 0.006], 0.003), undefined, 0.002)
      .add(box([x, head, -0.075], [0.012, 0.096, 0.006], 0.003), undefined, 0.002);
  iron.add(box([-0.09, head + 0.03, 0], [0.09, 0.016, 0.022], 0.004), undefined, 0.004);
  // The haft with a notch for every grave
  const notches = (_x: number, y: number, z: number): number => {
    const i = y * 34;
    return z > 0 && y > 0.16 && y < 0.72 ? smoothstep(0.24, 0.1, abs(i - Math.round(i))) * -0.0052 : 0;
  };
  s.layer(vary(M.wood, { color: hex('#4a3a34'), edge: hex('#a18a74') }), {
    relief: (x, y, z) => notches(x, y, z) + noise3(x * 50, y * 7, z * 50) * 0.002,
    reliefMax: 0.007,
  }).add(
    shape(
      (x, y, z) =>
        hypot(x - sin(y * 4.4) * 0.006, z) -
        0.0215 -
        smoothstep(0.1, -0.3, y) * 0.004 +
        max(0, abs(y - 0.3) - 0.62),
      [0, 0.3, 0],
      0.66,
    ),
  );
  s.layer(SHROUD, worn(40, 0.002))
    .add(capsule([0, -0.21, 0], [0, 0.07, 0], 0.0265, 0.0265))
    .add(capsule([0, 0.75, 0], [0, 0.83, 0], 0.028, 0.0275))
    .add(
      place(box([0, -0.06, 0], [0.0135, 0.062, 0.0032], 0.002), [0.022, 0.76, 0.012], [0.1, 0.3, 0.22]),
      undefined,
      0,
    )
    .add(
      place(box([0, -0.045, 0], [0.012, 0.046, 0.0032], 0.002), [0.0, 0.76, 0.026], [-0.18, 0, -0.12]),
      undefined,
      0,
    );
  skull(s.layer(OLD_BONE, pitted), [0, -0.33, 0.004], 0, 0.42, 0.1);
  s.layer(TARNISH)
    .add(torus([0, -0.278, 0], 0.023, 0.0075))
    .add(torus([0, 0.86, 0], 0.028, 0.008));
  return {
    name: 'gravediggers-pick',
    layers: s.layers,
    min: [-0.25, -0.4, -0.13],
    max: [0.38, 1.07, 0.13],
    cell: 0.0064,
    vertices: 6200,
  };
}

/** A ring, and the same ring once more, a little later. */
function echoRing(): Sculpt {
  const s = new Sculptor();
  const ring = (r: number, thick: number) => torus([0, 0, 0], r, thick);
  const engraved = {
    relief: (x: number, y: number, z: number): number =>
      sin(atan2(x, y) * 26) * sin(z * 260) * 0.0022 + fbm(x * 40, y * 40, z * 40, 2) * 0.0018,
    reliefMax: 0.004,
  };
  const up: P = [0, 0.145, 0];
  s.layer(vary(TARNISH, { color: hex('#8d889a') }), engraved).add(
    place(ring(0.112, 0.0185), up, [PI / 2, 0, 0]),
  );
  // Echoes: thinner and wider each time
  const [first, second] = [0.62, 0.42].map((glow) =>
    vary(VIOLET, { color: hex('#5a22c8'), glow, edge: hex('#d9c2ff') }),
  );
  s.layer(first).add(place(ring(0.133, 0.0072), [0.022, 0.156, -0.028], [PI / 2, 0, 0.1]), undefined, 0);
  s.layer(second).add(place(ring(0.151, 0.0042), [0.042, 0.167, -0.056], [PI / 2, 0, 0.2]), undefined, 0);
  // A mouth that holds a black stone
  const silver = s.layer(vary(TARNISH, { color: hex('#8d889a') }), pitted);
  silver.add(ellipsoid([0, 0.262, 0.004], [0.052, 0.03, 0.04]), undefined, 0.012);
  s.layer(ONYX).add(ellipsoid([0, 0.29, 0.004], [0.038, 0.034, 0.031]), undefined, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    const [x, z] = [sin(a), cos(a)];
    silver.add(
      capsule([x * 0.043, 0.262, 0.004 + z * 0.036], [x * 0.027, 0.314, 0.004 + z * 0.023], 0.0078, 0.0034),
      undefined,
      0.003,
    );
  }
  s.layer(VIOLET).add(ellipsoid([0, 0.29, 0.034], [0.019, 0.0055, 0.0045]), undefined, 0);
  return {
    name: 'echo-ring',
    layers: s.layers,
    min: [-0.17, -0.01, -0.08],
    max: [0.21, 0.35, 0.06],
    cell: 0.0045,
    vertices: 3800,
  };
}

/** The lantern of the man who lit every candle. A last stump burns in it. */
function grace(): Sculpt {
  const s = new Sculptor();
  const silver = s.layer(M.brass, pitted);
  const foot = 0.055;
  const roof = 0.265;
  silver
    .add(cylinder([0, foot - 0.02, 0], 0.084, 0.0105, 0.004), undefined, 0.004)
    .add(cylinder([0, foot - 0.005, 0], 0.07, 0.008, 0.003), undefined, 0.004)
    .add(torus([0, roof, 0], 0.074, 0.0085), undefined, 0.003);
  // A roof like the one of a chapel
  silver.add(
    shape(
      (x, y, z) => {
        const t = clamp((y - roof) / 0.075, 0, 1);
        const a = atan2(x, z);
        const r = 0.086 * (1 - t) ** 0.7 + 0.012;
        return max((hypot(x, z) * (1 + 0.035 * cos(a * 6)) - r) * 0.7, y - roof - 0.075, roof - y);
      },
      [0, roof + 0.035, 0],
      0.11,
    ),
    undefined,
    0.004,
  );
  silver.add(sphere([0, roof + 0.083, 0], 0.0145), undefined, 0.006);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const [x, z] = [sin(a) * 0.071, cos(a) * 0.071];
    silver.add(capsule([x, foot, z], [x, roof, z], 0.0062, 0.0062), undefined, 0.003);
  }
  silver.add(place(torus([0, 0, 0], 0.032, 0.0062), [0, roof + 0.124, 0], [PI / 2, 0, 0]), undefined, 0.002);
  // The door stands open.
  silver
    .add(capsule([0.036, foot + 0.02, 0.066], [0.082, foot + 0.02, 0.1], 0.0048, 0.0048), undefined, 0.002)
    .add(capsule([0.036, roof - 0.02, 0.066], [0.082, roof - 0.02, 0.1], 0.0048, 0.0048), undefined, 0.002)
    .add(capsule([0.082, foot + 0.02, 0.1], [0.082, roof - 0.02, 0.1], 0.0052, 0.0052), undefined, 0.002);
  const wax = s.layer(WAX);
  wax
    .add(cylinder([0, 0.107, 0], 0.036, 0.047, 0.008), undefined, 0.004)
    .add(ellipsoid([0, 0.063, 0], [0.058, 0.014, 0.055]), undefined, 0.016);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.13 + 0.3;
    wax.add(
      capsule(
        [sin(a) * 0.035, 0.145, cos(a) * 0.035],
        [sin(a) * 0.039, 0.08 + ((i * 5) % 4) * 0.012, cos(a) * 0.039],
        0.006,
        0.0088,
      ),
      undefined,
      0.006,
    );
  }
  s.layer(VOID_BLACK).add(capsule([0, 0.15, 0], [0.002, 0.172, 0], 0.0035, 0.003), undefined, 0);
  s.layer(vary(WICK, { glow: 1.25 })).add(place(flame(0.0225, 0.082, 2), [0, 0.172, 0]), undefined, 0);
  // A name is scratched into the foot, and the thorn cross hangs from the ring.
  s.layer(TARNISH).add(
    place(thornCross(0.026, 0.0046), [0.05, roof + 0.045, 0.062], [0, 0.3, 0.12]),
    undefined,
    0,
  );
  s.layer(M.darkLeather).add(
    capsule([0.02, roof + 0.1, 0.012], [0.05, roof + 0.07, 0.058], 0.003, 0.003),
    undefined,
    0,
  );
  return {
    name: 'lanternbearers-grace',
    layers: s.layers,
    min: [-0.1, 0, -0.1],
    max: [0.12, 0.44, 0.13],
    cell: 0.0044,
    vertices: 4600,
  };
}

export const MODELS = {
  'shadow-blade': shadowBlade,
  'gravediggers-pick': pick,
  'echo-ring': echoRing,
  'lanternbearers-grace': grace,
};
