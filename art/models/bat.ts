import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, extrude, place, type Shape, shape, sphere } from '../../src/shared/sdf.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, max, min, sin, sqrt } = Math;

const fur = material('#2a2430', {
  rough: 0.96,
  detail: 'cloth',
  edge: [0.34, 0.28, 0.36],
  wear: 0.6,
  crease: 0.75,
  vary: 0.4,
});
const skin = material(
  (x, y, z) => {
    // Veins and thin spots let the wing look like stretched skin.
    const t = max(0, min(1, fbm(x * 9, y * 9, z * 9, 3) * 1.4 + 0.45));
    return [0.055 + t * 0.085, 0.022 + t * 0.022, 0.05 + t * 0.045];
  },
  { rough: 0.55, detail: 'leather', edge: [0.24, 0.12, 0.2], wear: 0.55, crease: 0.6, vary: 0.35 },
);

/** Wing seen from above, left side: x points outwards, y stands for the body's z. */
const WING: [number, number][] = [
  [0.024, 0.07],
  [0.112, 0.1],
  [0.2, 0.115],
  [0.352, 0.165],
  [0.48, 0.15],
  [0.624, 0.075],
  [0.752, -0.07],
  [0.64, -0.055],
  [0.56, -0.11],
  [0.524, -0.24],
  [0.444, -0.15],
  [0.376, -0.165],
  [0.32, -0.3],
  [0.248, -0.18],
  [0.176, -0.18],
  [0.104, -0.26],
  [0.04, -0.15],
];
const arch = (x: number, z: number): number => 0.045 * smoothstep(0, 0.25, x) - (z - 0.05) ** 2 * 0.35;

/** A bat grown fat on darkness: huge ears, torn wings, crystals between the shoulders. */
function bat(): Sculpt {
  const s = new Sculptor();
  const hair = (x: number, y: number, z: number): number =>
    abs(sin(z * 95 + noise3(x * 26, y * 26, z * 12) * 5)) * 0.007 + fbm(x * 30, y * 30, z * 30, 2) * 0.006;
  s.layer(fur, { relief: hair, reliefMax: 0.012 })
    .add(ellipsoid([0, 0, 0], [0.095, 0.085, 0.135]), 'body', 0.03)
    .add(ellipsoid([0, 0.012, 0.075], [0.105, 0.085, 0.08]), 'body', 0.04)
    .add(ellipsoid([0, -0.012, -0.11], [0.062, 0.055, 0.07]), 'body', 0.04);
  const head = s.layer(fur, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => hair(x, y, z) * 0.6,
    reliefMax: 0.008,
  });
  head
    .add(ellipsoid([0, 0.05, 0.165], [0.062, 0.056, 0.062]), 'head', 0.02)
    .cut(ellipsoid([0, 0.02, 0.232], [0.036, 0.02, 0.034]));
  s.layer(skin, { bone: 'head', stiff: true })
    .add(ellipsoid([0, 0.05, 0.215], [0.032, 0.024, 0.028]), 'head', 0.015)
    .add(capsule([0, 0.06, 0.235], [0, 0.088, 0.232], 0.012, 0.004), 'head', 0.01);
  s.layer(skin, { bone: 'jaw', stiff: true }).add(
    ellipsoid([0, 0.004, 0.205], [0.032, 0.012, 0.034]),
    'jaw',
    0.01,
  );
  // Ears like sails
  for (const k of [1, -1]) {
    const ear = shape(
      (x, y, z) => {
        const u = x * k - 0.045 - y * 0.32;
        const w = 0.042 * sqrt(max(0.02, 1 - (y / 0.15) ** 2));
        return max(abs(z + u * u * 9 - y * 0.12) - 0.0065, abs(u) - w, y - 0.15, -y) * 0.7;
      },
      [0.06 * k, 0.07, 0],
      0.12,
    );
    s.layer(skin, { bone: 'head', stiff: true }).add(place(ear, [0, 0.075, 0.15], [-0.28, 0, 0]), 'head', 0);
  }
  s.layer(vary(M.curseEye, { glow: 5 }), { bone: 'head', stiff: true })
    .add(sphere([0.034, 0.066, 0.21], 0.0135), 'head', 0)
    .add(sphere([-0.034, 0.066, 0.21], 0.0135), 'head', 0);
  const teeth = s.layer(M.bone, { stiff: true });
  for (const k of [1, -1])
    teeth
      .add(capsule([0.015 * k, 0.034, 0.23], [0.013 * k, 0.004, 0.234], 0.0062, 0.0025), 'head', 0)
      .add(capsule([0.02 * k, 0.008, 0.225], [0.018 * k, 0.028, 0.23], 0.005, 0.0025), 'jaw', 0);

  // ---- Wings: one sheet of skin, held by arm and fingers
  const outline = extrude(WING, 0.0062);
  const weights = (x: number): [string, number][] => {
    const side = x > 0 ? 'L' : 'R';
    const u = abs(x);
    const a = smoothstep(0.03, 0.1, u);
    const b = smoothstep(0.155, 0.235, u);
    const c = smoothstep(0.31, 0.39, u);
    return [
      ['body', 1 - a],
      [`wing${side}1`, a * (1 - b)],
      [`wing${side}2`, b * (1 - c)],
      [`wing${side}3`, c],
    ];
  };
  const sheet = s.layer(skin, { weights });
  const bones = s.layer(vary(fur, { detail: 'leather', color: [0.13, 0.085, 0.12] }), { weights });
  const claws = s.layer(M.bone, { weights });
  for (const k of [1, -1]) {
    const wing: Shape = shape(
      (x, y, z) => {
        const u = x * k;
        const tear = 0.014 - abs(u - 0.48 + z * 0.3) - max(0, z + 0.1) * 0.35;
        return max(outline.d(u, z, y - arch(u, z)), tear > 0 ? tear : -1) * 0.8;
      },
      [0.39 * k, 0.03, -0.05],
      0.48,
    );
    sheet.add(wing, undefined, 0);
    const p = (x: number, z: number, up = 0.004): [number, number, number] => [x * k, arch(x, z) + up, z];
    bones
      .add(capsule(p(0.05, 0.05), p(0.192, 0.09), 0.024, 0.016), undefined, 0.02)
      .add(capsule(p(0.192, 0.09), p(0.352, 0.145), 0.016, 0.012), undefined, 0.012);
    const wrist: [number, number] = [0.352, 0.14];
    for (const [mx, mz, tx, tz] of [
      [0.544, 0.11, 0.736, -0.065],
      [0.48, 0.01, 0.52, -0.225],
      [0.376, -0.04, 0.32, -0.285],
    ]) {
      bones.add(capsule(p(...wrist), p(mx, mz), 0.011, 0.0085), undefined, 0.01);
      bones.add(capsule(p(mx, mz), p(tx, tz), 0.0085, 0.0045), undefined, 0.006);
    }
    claws.add(capsule(p(0.352, 0.16), p(0.38, 0.215, 0.012), 0.009, 0.003), undefined, 0);
  }
  // Feet
  const feet = s.layer(M.bone, { bone: 'feet', stiff: true });
  for (const k of [1, -1])
    for (const t of [-1, 0, 1])
      feet.add(
        capsule(
          [0.03 * k, -0.05, -0.15],
          [0.03 * k + t * 0.014, -0.085, -0.165 + abs(t) * 0.008],
          0.008,
          0.003,
        ),
        'feet',
        0.006,
      );
  // The curse
  const gem = (r: number, h: number): Shape =>
    extrude(
      [
        [-r, -h * 0.4],
        [r, -h * 0.4],
        [r * 0.86, h * 0.6],
        [0, h],
        [-r * 0.86, h * 0.6],
      ],
      r * 0.8,
      r * 0.7,
    );
  s.layer(M.crystal, { bone: 'body', stiff: true })
    .add(place(gem(0.017, 0.085), [0.018, 0.072, 0.035], [-0.45, 0, -0.25]), 'body', 0)
    .add(place(gem(0.014, 0.065), [-0.024, 0.07, 0.0], [-0.7, 0, 0.4]), 'body', 0)
    .add(place(gem(0.011, 0.05), [0.012, 0.066, -0.045], [-1.0, 0, -0.1]), 'body', 0);
  return {
    name: 'bat',
    layers: s.layers,
    min: [-0.79, -0.11, -0.33],
    max: [0.79, 0.26, 0.29],
    cell: 0.0062,
    vertices: 6000,
    crowd: 0.4,
    rig: RIGS.bat,
  };
}

export const MODELS = { bat };
