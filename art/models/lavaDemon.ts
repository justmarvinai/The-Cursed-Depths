import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { DEMON, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, type Shape, shape, sphere } from '../../src/shared/sdf.ts';
import { add, limb, mix, side } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { BASALT, COPPER, flame, HOT, MELT } from '../parts/lava.ts';

const { abs, atan2, hypot, max, min, sin } = Math;
const P = DEMON;

/** Skin like the inside of an oven. */
const skin = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 9, y * 9, z * 9, 3) * 1.4 + 0.45, 0, 1);
    // Hands and feet are burnt black.
    const far = smoothstep(0.32, 0.5, hypot(x, (y - 1.25) * 0.62));
    return blend(blend(hex('#5a1710'), hex('#94301a'), t), hex('#1c1312'), far * 0.85);
  },
  { rough: 0.62, detail: 'skin', edge: hex('#e08a54'), wear: 0.5, crease: 0.9, vary: 0.4 },
);

/** A wing that has burnt to rags: long fingers with torn skin between them. */
function wing(k: number): { bones: Shape[]; skin: Shape } {
  const root: V3 = [0.09 * k, 1.46, -0.13];
  const wrist: V3 = [0.36 * k, 1.78, -0.3];
  const ends: V3[] = [
    [0.68 * k, 1.46, -0.44],
    [0.58 * k, 1.04, -0.44],
    [0.36 * k, 0.8, -0.38],
  ];
  const bones = [
    capsule(root, wrist, 0.034, 0.024),
    capsule(wrist, add(wrist, [0.02 * k, 0.12, 0.03]), 0.021, 0.002),
    ...ends.map((e) => capsule(wrist, e, 0.019, 0.005)),
  ];
  const membrane = shape(
    (x, y, z) => {
      // Measured in the plane of the wing, which leans back a little.
      const u = x * k;
      const back = z + 0.13 + (u - 0.09) * 0.52 + sin(u * 16) * 0.012;
      const upper = 1.46 + (min(u, 0.36) - 0.09) * 1.18 - max(0, u - 0.36) * 1.0;
      const lower = u < 0.36 ? 1.32 - (u - 0.09) * 1.9 : 0.8 + (u - 0.36) * 1.5 - max(0, u - 0.58) * -2.4;
      const torn = abs(sin(u * 21 + 0.6)) * 0.11 + noise3(x * 12, y * 5, 3) * 0.06;
      const holes = noise3(x * 9 + 4, y * 9, 8) - 0.42;
      return max(abs(back) - 0.006, y - upper, lower + torn - y, 0.1 - u, u - 0.66, holes * 0.12) * 0.55;
    },
    [0.38 * k, 1.28, -0.29],
    0.68,
  );
  return { bones, skin: membrane };
}

/** Throws fire from a distance. Somebody taught it manners once, so it keeps its arms folded while it waits. */
function lavaDemon(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number =>
    fbm(x * 16, y * 8, z * 16, 3) * 0.008 + abs(sin(y * 42 + x * 16)) * 0.0024;
  const flesh = s.layer(skin, { relief: sinew, reliefMax: 0.01, soften: 0.045 });
  flesh
    .add(ellipsoid([0, 1.0, 0], [0.125, 0.1, 0.095]), 'hips', 0.05)
    .add(ellipsoid([0, 1.13, 0.0], [0.092, 0.1, 0.072]), 'spine', 0.06)
    .add(ellipsoid([0, 1.36, -0.02], [0.17, 0.14, 0.105]), 'chest', 0.06)
    .add(ellipsoid([0.082, 1.4, 0.07], [0.078, 0.06, 0.046]), 'chest', 0.03)
    .add(ellipsoid([-0.082, 1.4, 0.07], [0.078, 0.06, 0.046]), 'chest', 0.03)
    .add(capsule([0, 1.45, 0.0], [0, 1.6, 0.08], 0.066, 0.056), 'chest', 0.04);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const [l, n, f] = [side(k, P.leg), side(k, P.knee), side(k, P.foot)];
    flesh.add(sphere(a, 0.076), `arm${tag}`, 0.05);
    for (const c of limb(a, e, 0.058, 0.063, 0.04)) flesh.add(c, `arm${tag}`, 0.03);
    for (const c of limb(e, h, 0.044, 0.056, 0.036)) flesh.add(c, `elbow${tag}`, 0.03);
    flesh.add(ellipsoid(add(h, [0.012 * k, -0.045, 0.01]), [0.03, 0.056, 0.047]), `hand${tag}`, 0.02);
    const claws = s.layer(HOT, { bone: `hand${tag}`, stiff: true });
    for (let i = 0; i < 4; i++) {
      const from = add(h, [0.016 * k, -0.085, -0.03 + i * 0.027]);
      const middle = add(from, [0.016 * k, -0.07, 0.01 + i * 0.004]);
      const tip = add(middle, [-0.012 * k, -0.082, 0.016]);
      flesh
        .add(capsule(from, middle, 0.0165, 0.0145), `hand${tag}`, 0.01)
        .add(capsule(middle, mix(middle, tip, 0.5), 0.0145, 0.012), `hand${tag}`, 0.008);
      claws.add(capsule(mix(middle, tip, 0.42), add(tip, [0, -0.02, 0]), 0.012, 0.002), `hand${tag}`, 0);
    }
    flesh.add(
      capsule(add(h, [0, -0.03, 0.035]), add(h, [-0.004 * k, -0.09, 0.09]), 0.016, 0.009),
      `hand${tag}`,
      0.01,
    );
    for (const c of limb(l, n, 0.085, 0.083, 0.052)) flesh.add(c, `leg${tag}`, 0.04);
    for (const c of limb(n, f, 0.052, 0.056, 0.036, [0, 0, -0.02])) flesh.add(c, `knee${tag}`, 0.03);
    // Hooves
    const hoof = s.layer(BASALT, { bone: `foot${tag}`, stiff: true });
    flesh.add(capsule(f, add(f, [0, -0.03, 0.05]), 0.044, 0.05), `foot${tag}`, 0.02);
    for (const c of [-1, 1])
      hoof.add(
        capsule(add(f, [c * 0.022, -0.05, 0.035]), add(f, [c * 0.03, -0.085, 0.115]), 0.046, 0.034),
        `foot${tag}`,
        0.004,
      );
    hoof.cut(place(ellipsoid([0, 0, 0], [0.4, 0.1, 0.4]), [f[0], -0.1, 0]));
    // Spurs at elbow and knee
    s.layer(BASALT, { bone: `elbow${tag}`, stiff: true }).add(
      capsule(add(e, [0, 0, -0.02]), add(e, [0.03 * k, 0.05, -0.15]), 0.026, 0.002),
      `elbow${tag}`,
      0,
    );
    // Cuffs of copper: it belongs to somebody
    s.layer(COPPER, { bone: `elbow${tag}`, stiff: true }).add(
      capsule(mix(e, h, 0.66), mix(e, h, 0.84), 0.057, 0.052),
      `elbow${tag}`,
      0,
    );
  }
  // ---- The breast is split, and fire is behind it
  flesh.cut(place(ellipsoid([0, 0, 0], [0.026, 0.13, 0.07]), [0, 1.3, 0.1], [0.16, 0, 0.04]));
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++)
      flesh.cut(
        place(
          ellipsoid([0, 0, 0], [0.055, 0.0095, 0.05]),
          [0.066 * k, 1.315 - i * 0.052, 0.09 - i * 0.008],
          [0, 0, -0.42 * k],
        ),
      );
  s.layer(vary(HOT, { glow: 1.1 }), { bone: 'chest', stiff: true })
    .add(ellipsoid([0, 1.3, 0.024], [0.112, 0.13, 0.066]), 'chest', 0)
    .add(ellipsoid([0, 1.18, 0.02], [0.06, 0.06, 0.05]), 'chest', 0.03);

  // ---- Wings, folded
  for (const k of [-1, 1]) {
    const w = wing(k);
    const arm = s.layer(skin, { bone: 'chest', stiff: true });
    for (const b of w.bones) arm.add(b, 'chest', 0.014);
    s.layer(
      material(
        (x, y) => {
          // Rags glow where they still burn.
          const hem = clamp(noise3(x * 12, y * 9, 2) * 1.6, 0, 1) * smoothstep(1.45, 0.95, y);
          return blend(hex('#2a0f0c'), hex('#ff5a10'), hem * 0.7);
        },
        {
          rough: 0.85,
          detail: 'cloth',
          edge: hex('#ff8a3a'),
          wear: 0.7,
          crease: 0.4,
          vary: 0.35,
          glow: 0.05,
        },
      ),
      { bone: 'chest', stiff: true },
    ).add(w.skin, 'chest', 0);
  }
  // ---- A cloth of chains round the hips
  s.layer(vary(M.darkLeather, { color: hex('#2b1a14') }), {
    weights: (x, y) => {
      const w = smoothstep(0.94, 0.6, y) * 0.7;
      return [
        ['hips', 1 - w],
        [x > 0 ? 'legL' : 'legR', w],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const a = atan2(x, z);
        const t = max(0, 1.02 - y);
        const d = (hypot(x / (0.15 + t * 0.14), z / (0.12 + t * 0.16)) - 1) * 0.13 + sin(a * 10) * 0.009;
        const hem = 0.62 + abs(sin(a * 3.5)) * 0.14 + noise3(x * 11, 2, z * 11) * 0.05;
        return max(abs(d) - 0.009, y - 1.03, hem + smoothstep(0.55, 1, abs(sin(a))) * 0.14 - y) * 0.66;
      },
      [0, 0.84, 0],
      0.34,
    ),
    'hips',
    0,
  );
  s.layer(COPPER, { bone: 'hips', stiff: true })
    .add(
      shape(
        (x, y, z) => max(abs((hypot(x / 0.158, z / 0.128) - 1) * 0.13) - 0.012, abs(y - 1.03) - 0.032) * 0.8,
        [0, 1.03, 0],
        0.2,
      ),
      'hips',
      0,
    )
    .add(ellipsoid([0, 1.02, 0.14], [0.045, 0.05, 0.022]), 'hips', 0);

  // ---- Head: narrow, with horns like a crown and a flame between them
  const H = P.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  const face = s.layer(skin, { bone: 'head', stiff: true, relief: sinew, reliefMax: 0.01 });
  face
    .add(ellipsoid(at(0, 0.09, 0), [0.088, 0.1, 0.108]), 'head', 0.03)
    .add(ellipsoid(at(0, 0.015, 0.045), [0.062, 0.062, 0.076]), 'head', 0.04)
    .add(capsule(at(0, -0.03, 0.09), at(0, -0.085, 0.12), 0.028, 0.006), 'head', 0.02)
    .add(capsule(at(0.07, 0.116, 0.066), at(0.014, 0.085, 0.108), 0.022, 0.017), 'head', 0.015)
    .add(capsule(at(-0.07, 0.116, 0.066), at(-0.014, 0.085, 0.108), 0.022, 0.017), 'head', 0.015)
    .add(capsule(at(0, 0.075, 0.1), at(0, 0.03, 0.13), 0.013, 0.017), 'head', 0.012)
    .add(capsule(at(0.08, 0.07, 0.0), at(0.18, 0.12, -0.05), 0.027, 0.003), 'head', 0.015)
    .add(capsule(at(-0.08, 0.07, 0.0), at(-0.18, 0.12, -0.05), 0.027, 0.003), 'head', 0.015)
    .cut(ellipsoid(at(0.04, 0.07, 0.106), [0.026, 0.0155, 0.03]))
    .cut(ellipsoid(at(-0.04, 0.07, 0.106), [0.026, 0.0155, 0.03]))
    .cut(ellipsoid(at(0, -0.008, 0.115), [0.042, 0.015, 0.04]));
  s.layer(HOT, { bone: 'head', stiff: true }).add(
    ellipsoid(at(0, -0.006, 0.075), [0.042, 0.018, 0.034]),
    'head',
    0,
  );
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere(at(0.04, 0.071, 0.088), 0.0185), 'head', 0)
    .add(sphere(at(-0.04, 0.071, 0.088), 0.0185), 'head', 0);
  const horns = s.layer(BASALT, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => abs(sin(hypot(x * 1.2, y - H[1] - 0.05, z) * 105)) * 0.004,
    reliefMax: 0.004,
  });
  for (const k of [-1, 1]) {
    let from = at(0.05 * k, 0.15, 0.02);
    const path: V3[] = [
      at(0.13 * k, 0.24, -0.02),
      at(0.2 * k, 0.34, -0.03),
      at(0.2 * k, 0.45, 0.02),
      at(0.15 * k, 0.53, 0.07),
    ];
    path.forEach((to, i) => {
      horns.add(capsule(from, to, 0.042 - i * 0.009, 0.034 - i * 0.0098), 'head', 0.012);
      from = to;
    });
    horns.add(capsule(at(0.045 * k, 0.155, 0.06), at(0.075 * k, 0.24, 0.12), 0.02, 0.002), 'head', 0.01);
  }
  const fire = s.layer(vary(MELT, { glow: 0.7 }), { bone: 'head', stiff: true });
  for (const [x, z, r, h, i] of [
    [0, -0.01, 0.05, 0.27, 1],
    [0.035, -0.05, 0.036, 0.2, 2],
    [-0.035, -0.045, 0.036, 0.22, 3],
    [0.0, -0.09, 0.038, 0.17, 4],
  ])
    fire.add(place(flame(r, h, i), at(x, 0.15, z), [-0.32 - i * 0.05, 0, -x * 3]), 'head', 0.012);
  // ---- A tail with an arrowhead
  let from: V3 = [0, 0.99, -0.08];
  const path: V3[] = [
    [0.02, 0.86, -0.24],
    [0.05, 0.66, -0.34],
    [0.1, 0.48, -0.46],
    [0.17, 0.42, -0.62],
    [0.24, 0.5, -0.74],
  ];
  path.forEach((to, i) => {
    flesh.add(capsule(from, to, 0.036 - i * 0.005, 0.031 - i * 0.005), 'hips', 0.01);
    from = to;
  });
  s.layer(HOT, { bone: 'hips', stiff: true }).add(
    place(flame(0.034, 0.17, 5), [0.23, 0.47, -0.72], [-0.7, 0, -0.4]),
    'hips',
    0,
  );
  return {
    name: 'lavaDemon',
    layers: s.layers,
    min: [-0.86, -0.02, -0.96],
    max: [0.86, 2.22, 0.36],
    cell: 0.0098,
    vertices: 10500,
    crowd: 0.42,
    rig: RIGS.lavaDemon,
  };
}

export const MODELS = { lavaDemon };
