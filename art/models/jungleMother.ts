import { fbm, noise3 } from '../../src/shared/noise.ts';
import { MOTHER, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, shape, sphere } from '../../src/shared/sdf.ts';
import { add, limb, mix, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  blade,
  CAP,
  cord,
  curve,
  dome,
  EYE,
  knots,
  LEAF,
  LUMEN,
  PETAL,
  ROOT,
  STALK,
  VENOM,
} from '../parts/jungle.ts';

const { abs, atan2, cos, hypot, max, PI, sin, sqrt } = Math;
const P = MOTHER;

const FLESH = material('#8d9a7c', {
  rough: 0.68,
  detail: 'skin',
  edge: hex('#e3ebc8'),
  wear: 0.35,
  crease: 0.9,
  vary: 0.4,
});
/** Skirts of thin skin, one over the other. */
const VEIL = vary(FLESH, { color: hex('#5f7a74'), edge: hex('#b9e6d6'), rough: 0.55 });

/** She walks slowly and hums. Whatever falls from her hat begins to move. */
function jungleMother(): Sculpt {
  const s = new Sculptor();
  // ---- A long dress of three rings, each torn at its hem
  const cloth = s.layer(VEIL, {
    relief: (x, y, z) => abs(sin(atan2(x, z) * 9 + noise3(x * 4, y * 4, z * 4) * 1.5)) * 0.02 - 0.008,
    reliefMax: 0.02,
    weights: (_x, y, z) => {
      // It follows the hips above and swings after the legs below.
      const low = Math.min(1, max(0, (0.72 - y) / 0.6));
      const left = Math.min(1, max(0, 0.5 + _x * 3));
      void z;
      return [
        ['hips', 1 - low * 0.8],
        ['kneeL', low * 0.8 * left],
        ['kneeR', low * 0.8 * (1 - left)],
      ];
    },
  });
  const ring = (top: number, low: number, r0: number, r1: number, seed: number): void => {
    cloth.add(
      shape(
        (x, y, z) => {
          const a = atan2(x, z);
          const t = Math.min(1, max(0, (top - y) / (top - low)));
          const r = r0 + (r1 - r0) * t ** 1.5;
          const hem = low + abs(sin(a * 5 + seed)) * 0.07 + noise3(a * 3, seed, 2) * 0.04;
          return max((hypot(x, z) - r) * 0.75, y - top, (hem - y) * 0.7);
        },
        [0, (top + low) / 2, 0],
        hypot((top - low) / 2, r1) + 0.06,
      ),
      undefined,
      0.01,
    );
  };
  ring(0.96, 0.56, 0.13, 0.27, 1);
  ring(0.68, 0.3, 0.2, 0.33, 2.3);
  ring(0.42, 0.05, 0.26, 0.42, 4);
  // A bodice of the same skin
  s.layer(VEIL, {
    soften: 0.05,
    relief: (x, y, z) => abs(sin(atan2(x, z) * 9)) * 0.014 + fbm(x * 9, y * 9, z * 9, 2) * 0.01,
    reliefMax: 0.016,
  })
    .add(ellipsoid([0, 1.19, 0], [0.178, 0.135, 0.128]), 'chest', 0.05)
    .add(capsule([0, 0.96, 0], [0, 1.1, 0], 0.112, 0.118), 'spine', 0.05);
  // ---- Body
  const flesh = s.layer(FLESH, {
    relief: (x, y, z) => fbm(x * 12, y * 6, z * 12, 3) * 0.018,
    reliefMax: 0.015,
    soften: 0.05,
  });
  flesh
    .add(ellipsoid([0, 0.9, 0], [0.135, 0.12, 0.115]), 'hips', 0.05)
    .add(capsule([0, 0.96, 0], [0, 1.08, 0.0], 0.1, 0.105), 'spine', 0.05)
    .add(ellipsoid([0, 1.21, 0], [0.165, 0.14, 0.115]), 'chest', 0.06)
    .add(capsule([0, 1.28, 0.01], [0, 1.42, 0.05], 0.06, 0.055), 'chest', 0.04)
    .add(ellipsoid([0, 1.46, 0.07], [0.105, 0.125, 0.105]), 'head', 0.04)
    .add(capsule([0, 1.45, 0.17], [0, 1.41, 0.215], 0.026, 0.014), 'head', 0.03)
    .add(ellipsoid([0, 1.37, 0.12], [0.055, 0.04, 0.05]), 'head', 0.03)
    .cut(ellipsoid([0.045, 1.475, 0.17], [0.034, 0.026, 0.04]))
    .cut(ellipsoid([-0.045, 1.475, 0.17], [0.034, 0.026, 0.04]))
    .cut(ellipsoid([0, 1.375, 0.175], [0.036, 0.008, 0.04]));
  s.layer(EYE, { bone: 'head', stiff: true })
    .add(ellipsoid([0.045, 1.475, 0.135], [0.022, 0.016, 0.018]), 'head', 0)
    .add(ellipsoid([-0.045, 1.475, 0.135], [0.022, 0.016, 0.018]), 'head', 0);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    flesh.add(sphere(a, 0.062), `arm${tag}`, 0.04);
    for (const c of limb(a, e, 0.046, 0.05, 0.034)) flesh.add(c, `arm${tag}`, 0.03);
    for (const c of limb(e, h, 0.036, 0.042, 0.028)) flesh.add(c, `elbow${tag}`, 0.03);
    flesh.add(ellipsoid(add(h, [0.008 * k, -0.035, 0.01]), [0.026, 0.046, 0.038]), `hand${tag}`, 0.02);
    for (let i = 0; i < 4; i++) {
      const from = add(h, [0.01 * k, -0.065, -0.022 + i * 0.022]);
      flesh.add(capsule(from, add(from, [0.016 * k, -0.11, 0.014]), 0.012, 0.005), `hand${tag}`, 0.008);
    }
    // Sleeves like the skin of a mushroom
    const sleeve = s.layer(VEIL, { soften: 0.05 });
    sleeve.add(
      place(
        shape(
          (x, y, z) => {
            const q = hypot(x, z);
            const t = -y / 0.26;
            const r = 0.05 + max(0, t) * 0.09 + sin(atan2(x, z) * 6) * 0.01;
            return max(abs(q - r) - 0.013, y - 0.02, -y - 0.26 + sin(atan2(x, z) * 4) * 0.02) * 0.75;
          },
          [0, -0.12, 0],
          0.24,
        ),
        mix(a, e, 0.42),
        [0.02, 0, 0.55 * k],
      ),
      `arm${tag}`,
      0.01,
    );
    // Pods with children in them hang from her belt.
    const pod = s.layer(vary(VENOM, { glow: 0.5 }), { bone: 'hips', stiff: true });
    const strap = s.layer(ROOT, { bone: 'hips', stiff: true });
    for (let i = 0; i < 2; i++) {
      const w = (0.7 + i * 0.75) * k;
      const p: V3 = [sin(w) * 0.21, 0.76 - i * 0.05, cos(w) * 0.2];
      pod.add(ellipsoid(p, [0.052, 0.072, 0.052]), 'hips', 0);
      strap.add(capsule(add(p, [0, 0.06, 0]), [sin(w) * 0.13, 0.93, cos(w) * 0.12], 0.012), 'hips', 0.005);
      strap.add(ellipsoid(add(p, [0, 0.062, 0]), [0.03, 0.018, 0.03]), 'hips', 0.005);
    }
  }
  s.layer(ROOT, { ...knots(0.008), bone: 'hips' }).add(
    shape((x, y, z) => hypot(hypot(x, z) - 0.135, y - 0.92) - 0.026, [0, 0.92, 0], 0.17),
    'hips',
    0.01,
  );
  // ---- The hat: a mushroom so wide that it keeps the rain off a family
  const R = 0.62;
  const wave = (a: number): number => sin(a * 4 + 0.7) * 0.03 + sin(a * 7) * 0.014;
  const cap = s.layer(CAP, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      fbm(x * 8, y * 8, z * 8, 3) * 0.022 - max(0, fbm(x * 3.4 + 2, y * 3, z * 3.4, 2) - 0.1) * 0.08,
    reliefMax: 0.05,
  });
  const roof = (q: number): number =>
    1.66 + sqrt(max(0, 1 - q * q * 0.86)) * 0.34 - 0.13 + (q < 0.3 ? (0.3 - q) * 0.35 : 0);
  cap.add(
    shape(
      (x, y, z) => {
        const q = hypot(x, z - 0.02) / R;
        const a = atan2(x, z - 0.02);
        const w = wave(a) * q * q;
        const under = 1.64 - q ** 3 * 0.12 + w;
        return max(q * R - R * (1 + sin(a * 9) * 0.02), (y - roof(q) - w) * 0.7, (under - y) * 0.7) * 0.85;
      },
      [0, 1.7, 0.02],
      0.75,
    ),
    'head',
    0.01,
  );
  s.layer(vary(LUMEN, { glow: 0.65 }), {
    bone: 'head',
    stiff: true,
    relief: (x, _y, z) => (0.5 - 0.5 * cos(atan2(x, z - 0.02) * 40)) * 0.028,
    reliefMax: 0.028,
  }).add(
    shape(
      (x, y, z) => {
        const q = hypot(x, z - 0.02) / R;
        const at = 1.635 - q ** 3 * 0.12 + wave(atan2(x, z - 0.02)) * q * q;
        return max(q * R - R * 0.94, abs(y - at + 0.012) - 0.018 - (1 - q) * 0.045) * 0.75;
      },
      [0, 1.6, 0.02],
      0.68,
    ),
    'head',
    0,
  );
  const dots = s.layer(vary(LUMEN, { glow: 0.95 }), { bone: 'head', stiff: true });
  for (let i = 0; i < 18; i++) {
    const a = i * 2.399 + 0.4;
    const q = sqrt((i + 0.5) / 18) * 0.9;
    const e = 0.018 + (i % 4) * 0.009;
    dots.add(
      ellipsoid([sin(a) * q * R, roof(q) + wave(a) * q * q + 0.002, cos(a) * q * R + 0.02], [e, e * 0.45, e]),
      'head',
      0,
    );
  }
  // Threads hang down from the rim like a veil.
  const thread = s.layer(vary(STALK, { glow: 0.05 }), { bone: 'head', stiff: true });
  for (let i = 0; i < 15; i++) {
    const a = 0.75 + (i / 14) * (PI * 2 - 1.5);
    const from: V3 = [sin(a) * R * 0.93, 1.56 + wave(a), cos(a) * R * 0.93 + 0.02];
    const drop = 0.13 + abs(noise3(i * 1.7, 3, 1)) * 0.26;
    thread.add(
      capsule(from, add(from, [sin(a) * 0.015, -drop, cos(a) * 0.015]), 0.009, 0.004),
      'head',
      0.004,
    );
  }
  // Small ones grow on the big one, and a blossom that somebody gave her.
  const small = s.layer(CAP, { bone: 'head', stiff: true });
  const stalk = s.layer(STALK, { bone: 'head', stiff: true });
  for (const [x, z, r, h] of [
    [-0.24, -0.16, 0.085, 0.12],
    [-0.34, 0.02, 0.055, 0.08],
    [-0.14, -0.3, 0.06, 0.09],
  ] as const) {
    const y = roof(hypot(x, z) / R);
    stalk.add(capsule([x, y - 0.03, z], [x * 1.1, y + h, z * 1.1], r * 0.28, r * 0.2), 'head', 0.01);
    small.add(dome([x * 1.1, y + h, z * 1.1], r, r * 0.75), 'head', 0.004);
  }
  const petal = s.layer(PETAL, { bone: 'head', stiff: true });
  for (let i = 0; i < 6; i++)
    petal.add(
      place(
        blade(0.13, 0.042, { rise: 0.7, bend: 0.7, fold: 0.35, thick: 0.01 }),
        [0.27, roof(0.5) + 0.015, 0.16],
        [0, (i / 6) * PI * 2, 0],
      ),
      'head',
      0.004,
    );
  const leaf = s.layer(LEAF, { bone: 'chest', stiff: true });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * PI * 2 + 0.24;
    leaf.add(
      place(
        blade(0.24, 0.062, { rise: -0.1, bend: 0.9, fold: 0.3, thick: 0.012 }),
        [sin(a) * 0.09, 1.31, cos(a) * 0.07],
        [0, a, 0],
      ),
      'chest',
      0.004,
    );
  }
  // A few roots that drag behind her
  const root = s.layer(ROOT, { ...knots(0.01), weights: () => [['hips', 1]] });
  for (let i = 0; i < 4; i++) {
    const a = PI + (i - 1.5) * 0.5;
    cord(
      root,
      curve(
        [
          [sin(a) * 0.3, 0.2, cos(a) * 0.3],
          [sin(a) * 0.45, 0.06, cos(a) * 0.45],
          [sin(a + 0.2) * 0.62, 0.03, cos(a + 0.2) * 0.62],
        ],
        3,
      ),
      0.03,
      0.01,
      0.02,
    );
  }
  return {
    name: 'jungleMother',
    layers: s.layers,
    min: [-0.72, -0.02, -0.72],
    max: [0.72, 2.06, 0.72],
    cell: 0.0112,
    vertices: 8200,
    rig: RIGS.jungleMother,
  };
}

export const MODELS = { jungleMother };
