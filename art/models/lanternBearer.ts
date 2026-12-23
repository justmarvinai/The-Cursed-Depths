import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { LANTERN, RIGS } from '../../src/shared/rigs.ts';
import {
  capsule,
  ellipsoid,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { arms, gem, legs, side } from '../lib/body.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, hypot, max, min, PI, sin } = Math;
const P = LANTERN;

const robe = material(
  (x, y, z) => {
    const t = max(0, min(1, fbm(x * 5, y * 3, z * 5, 3) + 0.5));
    // Darker and dirtier towards the hem
    const k = 0.55 + 0.45 * smoothstep(0.1, 0.9, y);
    return [(0.075 + t * 0.03) * k, (0.05 + t * 0.018) * k, (0.105 + t * 0.045) * k];
  },
  { rough: 0.96, detail: 'cloth', edge: [0.26, 0.2, 0.34], wear: 0.45, crease: 0.8, vary: 0.35 },
);
const trim = material('#8d7a52', {
  rough: 0.9,
  detail: 'cloth',
  edge: [0.6, 0.5, 0.34],
  wear: 0.5,
  crease: 0.8,
});

/** Once the shift's lamp keeper. Now a starving monk who feeds the dark. */
function lanternBearer(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number =>
    fbm(x * 18, y * 9, z * 18, 3) * 0.006 + abs(sin(y * 30 + x * 14)) * 0.002;
  arms(s, P, vary(M.deadSkin, { color: [0.24, 0.24, 0.27] }), 0.72, 1.3, sinew);
  legs(s, P, M.darkCloth, M.darkLeather, M.black, 0.78, 1.05, sinew);

  // ---- Long robe, open at the front, torn at the hem
  const weights = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.2, 1.36, y);
    const mid = smoothstep(1.02, 1.16, y) * (1 - up);
    const low = smoothstep(1.0, 0.6, y);
    const w = smoothstep(0, 0.12, abs(x)) * low * 0.75;
    const knee = smoothstep(0.62, 0.35, y) * 0.55;
    const sideways = x > 0 ? 'L' : 'R';
    const out = smoothstep(0.16, 0.25, abs(x)) * up * 0.55;
    return [
      ['chest', up - out],
      [`arm${sideways}`, out],
      ['spine', mid],
      ['hips', max(0, 1 - up - mid - w)],
      [`leg${sideways}`, w * (1 - knee)],
      [`knee${sideways}`, w * knee],
    ];
  };
  const cloth = shape(
    (x, y, z) => {
      const rx = y > 1.12 ? 0.17 + max(0, 1.52 - y) * 0.02 : 0.165 + (1.12 - y) * 0.2;
      const rz = y > 1.12 ? 0.125 : 0.135 + (1.12 - y) * 0.2;
      const a = atan2(x, z - 0.01);
      const folds =
        (sin(a * 11 + y * 2) * 0.017 + sin(a * 5 + 1) * 0.012) * smoothstep(1.15, 0.5, y) +
        sin(y * 38 + x * 14) * 0.003;
      const d = (hypot(x / rx, (z - 0.01) / rz) - 1) * rz + folds + max(0, y - 1.46) * 0.8;
      const hem = 0.13 + noise3(x * 9, 1, z * 9) * 0.09 + abs(sin(a * 7)) * 0.05;
      const slit = y < 0.92 && z > 0 ? 0.012 + (0.92 - y) * 0.09 - abs(x + 0.02) : -1;
      return max(abs(d) - 0.0105, y - 1.6, hem - y, slit) * 0.7;
    },
    [0, 0.85, 0],
    0.82,
  );
  s.layer(robe, { weights }).add(cloth, 'chest', 0);
  // Wide sleeves that fall open at the elbow
  const sleeves = s.layer(robe, {
    relief: (x, y, z) => sin(y * 46 + x * 18) * 0.004 + noise3(x * 12, y * 12, z * 12) * 0.006,
    reliefMax: 0.009,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const m: [number, number, number] = [
      e[0] + (h[0] - e[0]) * 0.55,
      e[1] + (h[1] - e[1]) * 0.55 - 0.03,
      e[2] + (h[2] - e[2]) * 0.55 - 0.02,
    ];
    sleeves
      .add(shell(capsule(a, e, 0.085, 0.082), 0.01), `arm${tag}`, 0.02)
      .add(shell(capsule(e, m, 0.08, 0.115), 0.01), `elbow${tag}`, 0.03);
    sleeves.cut(
      sphere([m[0] + (h[0] - m[0]) * 0.75, m[1] + (h[1] - m[1]) * 0.75, m[2] + (h[2] - m[2]) * 0.75], 0.112),
    );
  }

  // ---- Shoulder cape and a deep, pointed hood
  const mantle: Shape = shape(
    (x, y, z) => {
      const t = max(0, 1.66 - y);
      const r = 0.1 + t * 0.95;
      const a = atan2(x, z - 0.02);
      const d = (hypot(x / 1.12, (z - 0.02) / 0.86) - r) * 0.68 + sin(a * 9) * 0.008;
      return (
        max(abs(d) - 0.011, y - 1.65, 1.42 + noise3(x * 11, 4, z * 11) * 0.035 + abs(sin(a * 6)) * 0.03 - y) *
        0.8
      );
    },
    [0, 1.52, 0.02],
    0.42,
  );
  s.layer(vary(robe, { color: [0.062, 0.036, 0.085] }), {
    weights: (x) => {
      const o = smoothstep(0.13, 0.26, abs(x)) * 0.6;
      return [
        ['chest', 1 - o],
        [x > 0 ? 'armL' : 'armR', o],
      ];
    },
  }).add(mantle, 'chest', 0);
  const inside = ellipsoid([0, 1.755, 0.1], [0.108, 0.148, 0.142]);
  const hood = shape(
    (x, y, z) => {
      // Drawn out to the back and up into a tip
      const back = max(0, 0.08 - z);
      const w = 0.135 - back * 0.32;
      const d =
        (hypot(
          x / max(0.03, w),
          (y - 1.76 - back * 0.55) / max(0.04, 0.175 - back * 0.4),
          (z - 0.075) / 0.21,
        ) -
          1) *
        0.115;
      return max(d + sin(y * 60 + z * 25) * 0.0022, 1.585 - y) * 0.75;
    },
    [0, 1.77, 0.03],
    0.32,
  );
  const mouth = ellipsoid([0, 1.735, 0.27], [0.094, 0.138, 0.13]);
  s.layer(robe, { bone: 'head', stiff: true }).add(shell(hood, 0.012), 'head', 0).cut(mouth);
  s.layer(trim, { bone: 'head', stiff: true }).add(
    intersect(shell(mouth, 0.012), shell(hood, 0.021)),
    'head',
    0,
  );
  s.layer(M.black, { bone: 'head', stiff: true }).add(inside, 'head', 0);
  // Only a skull-like chin and two lights are visible
  s.layer(M.bone, { bone: 'head', stiff: true })
    .add(ellipsoid([0, 1.665, 0.215], [0.044, 0.034, 0.04]), 'head', 0.01)
    .add(capsule([-0.045, 1.7, 0.205], [0.045, 1.7, 0.205], 0.017), 'head', 0.02);
  s.layer(vary(M.curseEye, { glow: 6 }), { bone: 'head', stiff: true })
    .add(ellipsoid([0.037, 1.752, 0.232], [0.016, 0.012, 0.012]), 'head', 0)
    .add(ellipsoid([-0.037, 1.752, 0.232], [0.016, 0.012, 0.012]), 'head', 0);

  // ---- Rope belt with keys, stole with worn signs, small candles on the shoulders
  const rope = s.layer(trim, { bone: 'hips', stiff: true });
  for (const y of [1.115, 1.145])
    rope.add(
      shape(
        (x, py, z) => hypot((hypot(x / 0.176, (z - 0.01) / 0.145) - 1) * 0.15, py - y) - 0.014,
        [0, y, 0],
        0.2,
      ),
      'hips',
      0.004,
    );
  rope.add(capsule([-0.08, 1.12, 0.145], [-0.1, 0.78, 0.21], 0.013), 'hips', 0.01);
  const keys = s.layer(M.rust, { bone: 'hips', stiff: true });
  for (let i = 0; i < 3; i++)
    keys.add(
      capsule(
        [0.1 + i * 0.022, 1.09, 0.14 - i * 0.012],
        [0.105 + i * 0.03, 0.97 - i * 0.02, 0.165 - i * 0.01],
        0.0085,
      ),
      'hips',
      0,
    );
  keys.add(place(torus([0, 0, 0], 0.026, 0.006), [0.11, 1.1, 0.145], [PI / 2, 0, 0]), 'hips', 0);
  const wax = s.layer(vary(M.bone, { color: [0.6, 0.54, 0.44], glow: 0.25 }), { bone: 'chest', stiff: true });
  const lit = s.layer(vary(M.curseEye, { glow: 5 }), { bone: 'chest', stiff: true });
  for (const [x, z, h] of [
    [0.17, 0.02, 0.07],
    [0.2, -0.04, 0.05],
    [0.13, -0.06, 0.06],
    [-0.18, -0.02, 0.06],
    [-0.14, -0.07, 0.08],
  ]) {
    const y = 1.6 - abs(x) * 0.42;
    wax.add(capsule([x, y, z], [x, y + h, z], 0.018, 0.0145), 'chest', 0.01);
    lit.add(capsule([x, y + h + 0.022, z], [x, y + h + 0.05, z], 0.0105, 0.002), 'chest', 0);
  }
  const crystals = s.layer(M.crystal, { bone: 'chest', stiff: true });
  crystals
    .add(place(gem(0.03, 0.17), [0.03, 1.5, -0.13], [-1.0, 0, -0.15]), 'chest', 0)
    .add(place(gem(0.024, 0.13), [-0.05, 1.46, -0.13], [-1.2, 0, 0.35]), 'chest', 0);

  return {
    name: 'lanternBearer',
    layers: s.layers,
    min: [-0.64, -0.02, -0.42],
    max: [0.64, 2.02, 0.42],
    cell: 0.0092,
    vertices: 10000,
    crowd: 0.4,
    rig: RIGS.lanternBearer,
  };
}

export const MODELS = { lanternBearer };
