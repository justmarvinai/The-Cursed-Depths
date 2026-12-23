import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { DOWSER, RIGS } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, intersect, place, shape, shell, sphere, torus } from '../../src/shared/sdf.ts';
import { arms, gem, legs, mix, side } from '../lib/body.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, hypot, max, sin } = Math;
const P = DOWSER;

const dress = material(
  (x, y, z) => {
    const t = fbm(x * 6, y * 3, z * 6, 3) * 0.05;
    // Mud climbs up from the hem
    const k = 0.42 + 0.58 * smoothstep(0.12, 0.7, y);
    return [(0.13 + t) * k, (0.1 + t * 0.8) * k, (0.075 + t * 0.6) * k];
  },
  { rough: 0.97, detail: 'cloth', edge: [0.42, 0.34, 0.25], wear: 0.4, crease: 0.8, vary: 0.45 },
);
const wool = material('#6d3b2c', {
  rough: 0.98,
  detail: 'cloth',
  edge: [0.62, 0.36, 0.26],
  wear: 0.5,
  crease: 0.85,
  vary: 0.4,
});

/** She once told the miners where to dig. Blindfolded, she still knows where everybody stands. */
function dowser(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number =>
    fbm(x * 20, y * 10, z * 20, 3) * 0.006 + abs(sin(y * 36 + x * 16)) * 0.0022;
  arms(s, P, vary(M.deadSkin, { color: [0.3, 0.29, 0.25] }), 0.66, 1.18, sinew);
  legs(s, P, M.rags, M.darkLeather, M.black, 0.74, 0.92, sinew);

  // ---- Heavy skirt and bodice
  const skirt = shape(
    (x, y, z) => {
      const low = max(0, 0.98 - y);
      const rx = 0.15 + low * 0.26 + max(0, y - 1.0) * 0.06;
      const rz = 0.115 + low * 0.24 + max(0, y - 1.0) * 0.05;
      const a = atan2(x, z);
      const folds =
        (sin(a * 13 + y * 2) * 0.016 + sin(a * 6 + 2) * 0.012) * smoothstep(1.0, 0.45, y) +
        sin(y * 42 + x * 12) * 0.0025;
      const d = (hypot(x / rx, (z - 0.015) / rz) - 1) * rz + folds + max(0, y - 1.22) * 0.7;
      return max(abs(d) - 0.0105, y - 1.34, 0.09 + noise3(x * 11, 1, z * 11) * 0.06 - y) * 0.72;
    },
    [0, 0.7, 0],
    0.75,
  );
  s.layer(dress, {
    weights: (x, y) => {
      const up = smoothstep(0.98, 1.12, y);
      const mid = smoothstep(0.84, 0.96, y) * (1 - up);
      const w = smoothstep(0, 0.12, abs(x)) * smoothstep(0.82, 0.45, y) * 0.7;
      const knee = smoothstep(0.52, 0.28, y) * 0.5;
      const t = x > 0 ? 'L' : 'R';
      return [
        ['chest', up],
        ['spine', mid],
        ['hips', max(0, 1 - up - mid - w)],
        [`leg${t}`, w * (1 - knee)],
        [`knee${t}`, w * knee],
      ];
    },
  }).add(skirt, 'hips', 0);
  s.layer(vary(M.sackcloth, { color: [0.2, 0.165, 0.12] }), {
    weights: (x, y) => {
      const w = smoothstep(0.8, 0.4, y) * 0.35;
      return [
        ['hips', 1 - w],
        [x > 0 ? 'legL' : 'legR', w],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const low = max(0, 0.98 - y);
        const d =
          (hypot(x / (0.163 + low * 0.26), (z - 0.015) / (0.128 + low * 0.24)) - 1) * (0.128 + low * 0.24) +
          sin(x * 48) * 0.006 * smoothstep(0.95, 0.6, y);
        return (
          max(abs(d) - 0.0085, y - 0.93, 0.4 + noise3(x * 14, 7, 0) * 0.05 - y, abs(x) - 0.12, -z) * 0.72
        );
      },
      [0, 0.68, 0.18],
      0.4,
    ),
    'hips',
    0,
  );
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    s.layer(dress, {
      relief: (x, y, z) => sin(y * 52 + x * 20) * 0.004 + noise3(x * 14, y * 14, z * 14) * 0.005,
      reliefMax: 0.008,
    })
      .add(shell(capsule(a, e, 0.076, 0.07), 0.009), `arm${tag}`, 0.02)
      .add(shell(capsule(e, mix(e, h, 0.35), 0.068, 0.078), 0.009), `elbow${tag}`, 0.03)
      .cut(sphere(mix(e, h, 0.62), 0.09));
  }

  // ---- Wool shawl with a fringe, crossed over the chest
  const shawl = shape(
    (x, y, z) => {
      const t = max(0, 1.36 - y);
      const a = atan2(x, z - 0.02);
      const r = 0.075 + t * 0.92;
      const d = (hypot(x / 1.14, (z - 0.03) / 0.86) - r) * 0.7 + sin(a * 8 + y * 12) * 0.007;
      const hem =
        1.08 +
        abs(a) * 0.012 -
        (z > 0.02 ? 0.1 * max(0, 1 - abs(x) / 0.16) : 0.05) +
        abs(sin(a * 34)) * 0.022;
      return max(abs(d) - 0.0125, y - 1.37, hem - y) * 0.78;
    },
    [0, 1.2, 0.02],
    0.42,
  );
  s.layer(wool, {
    weights: (x) => {
      const o = smoothstep(0.1, 0.22, abs(x)) * 0.6;
      return [
        ['chest', 1 - o],
        [x > 0 ? 'armL' : 'armR', o],
      ];
    },
    relief: (x, y, z) => abs(sin((x + y) * 88)) * 0.0028 + abs(sin((y - x) * 88 + z * 20)) * 0.0028,
    reliefMax: 0.006,
  }).add(shawl, 'chest', 0);
  s.layer(M.bone, { bone: 'chest', stiff: true }).add(
    place(capsule([-0.05, 0, 0], [0.05, 0, 0], 0.0075, 0.004), [0, 1.2, 0.185], [0, 0, 0.5]),
    'chest',
    0,
  );

  // ---- Face: a hooked nose, no teeth, and a strip of cloth instead of eyes
  const skin = vary(M.deadSkin, { color: [0.33, 0.31, 0.27], crease: 1 });
  s.layer(skin, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      fbm(x * 30, y * 30, z * 30, 3) * 0.005 -
      max(0, sin(y * 190 + abs(x) * 80)) * 0.0022 * (z > 0.18 ? 1 : 0),
    reliefMax: 0.007,
  })
    .add(ellipsoid([0, 1.475, 0.155], [0.082, 0.1, 0.096]), 'head', 0.02)
    .add(capsule([0, 1.4, 0.2], [0, 1.385, 0.226], 0.042, 0.026), 'head', 0.03)
    .add(capsule([0, 1.485, 0.242], [0, 1.44, 0.285], 0.014, 0.017), 'head', 0.018)
    .add(capsule([0, 1.44, 0.285], [0, 1.425, 0.274], 0.017, 0.009), 'head', 0.01)
    .add(ellipsoid([0.045, 1.452, 0.222], [0.024, 0.019, 0.022]), 'head', 0.02)
    .add(ellipsoid([-0.045, 1.452, 0.222], [0.024, 0.019, 0.022]), 'head', 0.02)
    .cut(capsule([-0.022, 1.413, 0.252], [0.022, 1.413, 0.252], 0.009));
  const skull = ellipsoid([0, 1.482, 0.155], [0.092, 0.108, 0.106]);
  s.layer(vary(M.redCloth, { color: [0.3, 0.045, 0.045] }), {
    bone: 'head',
    stiff: true,
    relief: (x, y) => sin(y * 170 + x * 20) * 0.0025,
    reliefMax: 0.003,
  }).add(
    intersect(
      shell(skull, 0.0075),
      shape((_x, y, z) => abs(y - 1.493 - (z - 0.155) * 0.05) - 0.023, [0, 1.49, 0.15], 0.24),
    ),
    'head',
    0,
  );
  // The light shines through the cloth
  s.layer(vary(M.curseEye, { glow: 2.6 }), { bone: 'head', stiff: true })
    .add(ellipsoid([0.036, 1.494, 0.2495], [0.0175, 0.011, 0.0095]), 'head', 0)
    .add(ellipsoid([-0.036, 1.494, 0.2495], [0.0175, 0.011, 0.0095]), 'head', 0);

  // ---- Headscarf, knotted under the chin, grey hair coming out
  const scarf = shape(
    (x, y, z) => {
      const back = max(0, 0.13 - z);
      const d =
        (hypot(x / (0.118 - back * 0.12), (y - 1.5) / 0.138, (z - 0.125) / (0.142 + back * 0.1)) - 1) * 0.118;
      return max(d + sin(y * 48 + z * 34) * 0.0032, 1.36 - y) * 0.8;
    },
    [0, 1.5, 0.12],
    0.24,
  );
  s.layer(vary(wool, { color: [0.115, 0.1, 0.105], edge: [0.4, 0.38, 0.4] }), { bone: 'head', stiff: true })
    .add(shell(scarf, 0.0095), 'head', 0)
    .cut(ellipsoid([0, 1.462, 0.29], [0.084, 0.108, 0.115]))
    .add(ellipsoid([0, 1.352, 0.19], [0.032, 0.024, 0.026]), 'head', 0.012)
    .add(capsule([0.015, 1.345, 0.2], [0.05, 1.27, 0.215], 0.02, 0.012), 'head', 0.01)
    .add(capsule([-0.015, 1.345, 0.2], [-0.035, 1.255, 0.218], 0.02, 0.011), 'head', 0.01);
  const hair = s.layer(vary(M.bone, { color: [0.36, 0.35, 0.34], detail: 'wood' }), {
    bone: 'head',
    stiff: true,
  });
  for (const [x, y, dx, dy] of [
    [0.062, 1.56, 0.04, -0.14],
    [0.076, 1.53, 0.03, -0.17],
    [-0.066, 1.56, -0.034, -0.16],
    [-0.078, 1.52, -0.02, -0.13],
    [0.02, 1.585, 0.052, -0.05],
  ])
    hair.add(capsule([x, y, 0.232], [x + dx, y + dy, 0.24], 0.0085, 0.003), 'head', 0.006);

  // ---- Little bags and bones on a cord, crystals in the hump
  s.layer(M.sackcloth, { bone: 'hips', stiff: true })
    .add(ellipsoid([0.165, 0.86, 0.07], [0.045, 0.055, 0.04]), 'hips', 0)
    .add(ellipsoid([-0.16, 0.85, 0.09], [0.036, 0.045, 0.034]), 'hips', 0);
  s.layer(M.darkLeather, { bone: 'hips', stiff: true }).add(
    shape(
      (x, y, z) => hypot((hypot(x / 0.17, (z - 0.015) / 0.137) - 1) * 0.14, y - 0.93 - x * 0.06) - 0.011,
      [0, 0.93, 0],
      0.2,
    ),
    'hips',
    0,
  );
  s.layer(M.bone, { bone: 'hips', stiff: true })
    .add(capsule([0.08, 0.92, 0.155], [0.088, 0.8, 0.2], 0.0085), 'hips', 0)
    .add(capsule([0.1, 0.92, 0.147], [0.115, 0.82, 0.187], 0.007), 'hips', 0);
  s.layer(M.crystal, { bone: 'chest', stiff: true })
    .add(place(gem(0.034, 0.17), [0.03, 1.26, -0.15], [-0.95, 0, -0.2]), 'chest', 0)
    .add(place(gem(0.027, 0.13), [-0.045, 1.23, -0.155], [-1.15, 0, 0.3]), 'chest', 0)
    .add(place(gem(0.02, 0.09), [0.08, 1.2, -0.14], [-1.2, 0, -0.6]), 'chest', 0);

  return {
    name: 'dowser',
    layers: s.layers,
    min: [-0.56, -0.02, -0.38],
    max: [0.56, 1.68, 0.42],
    cell: 0.0088,
    vertices: 8000,
    crowd: 0.4,
    rig: RIGS.dowser,
  };
}

/** A forked branch. The right hand holds one end at the origin, the left hand the other. */
function dowsingRod(): Sculpt {
  const s = new Sculptor();
  const W = 0.36;
  s.layer(M.oldWood, {
    relief: (x, y, z) => fbm(x * 30, y * 12, z * 30, 3) * 0.006,
    reliefMax: 0.006,
  })
    .add(capsule([-0.012, -0.09, 0], [0.01, 0.06, 0], 0.017, 0.018))
    .add(capsule([0.01, 0.06, 0], [W * 0.36, 0.27, 0.012], 0.018, 0.021), undefined, 0.012)
    .add(capsule([W * 0.36, 0.27, 0.012], [W / 2, 0.4, 0], 0.021, 0.026), undefined, 0.012)
    .add(capsule([W + 0.012, -0.09, 0], [W - 0.01, 0.06, 0], 0.017, 0.018))
    .add(capsule([W - 0.01, 0.06, 0], [W * 0.64, 0.27, -0.01], 0.018, 0.021), undefined, 0.012)
    .add(capsule([W * 0.64, 0.27, -0.01], [W / 2, 0.4, 0], 0.021, 0.026), undefined, 0.012)
    .add(capsule([W / 2, 0.4, 0], [W / 2 - 0.012, 0.66, 0.01], 0.027, 0.018), undefined, 0.02);
  s.layer(M.sackcloth)
    .add(torus([W / 2, 0.42, 0], 0.028, 0.0085))
    .add(torus([W / 2, 0.45, 0], 0.028, 0.0085))
    .add(torus([W / 2 - 0.01, 0.63, 0.01], 0.021, 0.0085));
  s.layer(vary(M.crystal, { glow: 2.2 }))
    .add(place(gem(0.034, 0.17), [W / 2 - 0.012, 0.69, 0.01], [0, 0.4, 0.05]))
    .add(place(gem(0.02, 0.09), [W / 2 + 0.014, 0.66, 0.012], [0.2, 0, -0.7]))
    .add(place(gem(0.018, 0.08), [W / 2 - 0.036, 0.66, 0.004], [-0.2, 0, 0.8]));
  // Threads with little bells of bone
  s.layer(M.bone)
    .add(capsule([W * 0.36, 0.25, 0.01], [W * 0.36, 0.15, 0.02], 0.004))
    .add(ellipsoid([W * 0.36, 0.135, 0.02], [0.013, 0.021, 0.013]))
    .add(capsule([W * 0.64, 0.25, -0.01], [W * 0.64, 0.18, 0], 0.004))
    .add(ellipsoid([W * 0.64, 0.165, 0], [0.012, 0.019, 0.012]));
  return {
    name: 'dowsingRod',
    layers: s.layers,
    min: [-0.06, -0.13, -0.09],
    max: [W + 0.06, 0.9, 0.09],
    cell: 0.0072,
    vertices: 2600,
    crowd: 0.4,
  };
}

export const MODELS = { dowser, dowsingRod };
