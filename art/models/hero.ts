import { smoothstep } from '../../src/shared/math.ts';
import { noise3 } from '../../src/shared/noise.ts';
import { HERO } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { beltRing, faceOpening, joints, legWeights, SIDES, worn } from '../parts/armour.ts';

const { abs, atan2, hypot, max, min, sin, PI } = Math;
const P = HERO;

/** The volunteer under all armour: padded cloth, a torn red tabard, belts, a lantern and the mantle. */
function hero(): Sculpt {
  const s = new Sculptor();

  // ---- Undersuit: quilted dark cloth on arms, torso and thighs
  const quilt = (x: number, y: number, z: number): number =>
    (1 - abs(sin(y * 62 + sin(atan2(z, x) * 6) * 0.5))) ** 6 * 0.004;
  const suit = s.layer(M.darkCloth, { relief: quilt, reliefMax: 0.004 });
  suit
    .add(ellipsoid([0, 1.02, 0], [0.165, 0.13, 0.125]), 'hips', 0.06)
    .add(ellipsoid([0, 1.16, 0.004], [0.155, 0.14, 0.118]), 'spine', 0.06)
    .add(ellipsoid([0, 1.35, 0.005], [0.205, 0.165, 0.138]), 'chest', 0.07)
    .add(capsule([0, 1.46, -0.005], [0, 1.58, 0.012], 0.066, 0.056), 'chest', 0.04);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const arm = side(k, P.arm);
    const elbow = side(k, P.elbow);
    const hand = side(k, P.hand);
    suit.add(sphere(add(arm, [0, 0.005, 0]), 0.088), `arm${tag}`, 0.05);
    for (const l of limb(arm, elbow, 0.076, 0.073, 0.056)) suit.add(l, `arm${tag}`, 0.03);
    for (const l of limb(elbow, hand, 0.056, 0.058, 0.043)) suit.add(l, `elbow${tag}`, 0.03);
    const leg = side(k, P.leg);
    const knee = side(k, P.knee);
    const foot = side(k, P.foot);
    for (const l of limb(leg, knee, 0.108, 0.102, 0.068, [0.008 * k, 0, 0.012]))
      suit.add(l, `leg${tag}`, 0.05);
    for (const l of limb(knee, foot, 0.066, 0.076, 0.05, [0, 0, -0.018])) suit.add(l, `knee${tag}`, 0.03);
  }

  // ---- A long torn tabard, front and back. It lies on the thighs, or the knees come through while running.
  const cloth = legWeights(1, 0.8, 0.08);
  const hem = (x: number, seed: number): number => 0.43 + noise3(x * 17, seed, 0) * 0.13 + abs(x) * 0.25;
  const panel = (dir: number, top: number) =>
    shape(
      (x, y, z) => {
        const drop = max(0, 1.02 - y);
        const half = 0.115 + drop * 0.09;
        const wave =
          sin(x * 34 + drop * 4) * 0.011 * min(1, drop * 4) +
          sin(drop * 13 + x * 5) * 0.012 * min(1, drop * 2);
        const plane = 0.182 + min(drop, 0.26) * 0.27 + max(0, drop - 0.26) * 0.1 + wave - x * x * 0.9;
        return max(abs(z * dir - plane) - 0.0085, abs(x) - half, y - top, hem(x, dir * 3.1) - y) * 0.85;
      },
      [0, 0.74, dir * 0.24],
      0.42,
    );
  const front = panel(1, 1.02);
  const tail = panel(-1, 1.0);
  s.layer(M.redCloth, { weights: cloth }).add(front, 'hips', 0).add(tail, 'hips', 0);
  const trim = (q: typeof front, dir: number) =>
    shape(
      (x, y, z) => {
        const half = 0.115 + max(0, 1.02 - y) * 0.09;
        const e = min(abs(abs(x) - half + 0.014), abs(y - hem(x, dir * 3.1) - 0.024));
        return max(q.d(x, y, z) - 0.003, e - 0.007);
      },
      q.c,
      q.r,
    );
  s.layer(vary(M.gold, { metal: 0.3, rough: 0.7, detail: 'cloth' }), { weights: cloth })
    .add(trim(front, 1), 'hips', 0)
    .add(trim(tail, -1), 'hips', 0);

  // ---- Belts, buckle, pouches
  s.layer(M.leather, { bone: 'hips', stiff: true })
    .add(beltRing(1.015, 0.193, 0.158, 0.027, 0.011), 'hips', 0)
    .add(place(beltRing(0, 0.204, 0.168, 0.02, 0.009), [0, 0.968, 0], [0.03, 0, 0.14]), 'hips', 0)
    .add(box([0.16, 0.935, 0.085], [0.05, 0.05, 0.034], 0.018), 'hips', 0)
    .add(box([0.16, 0.965, 0.092], [0.054, 0.027, 0.036], 0.014), 'hips', 0)
    .add(box([-0.115, 0.94, -0.135], [0.06, 0.045, 0.034], 0.018), 'hips', 0);
  s.layer(M.gold, { bone: 'hips', stiff: true })
    .add(
      subtract(
        box([0, 1.015, 0.168], [0.036, 0.032, 0.012], 0.008),
        box([0, 1.015, 0.168], [0.022, 0.018, 0.03], 0.004),
      ),
      'hips',
      0,
    )
    .add(box([0, 1.015, 0.172], [0.005, 0.026, 0.007], 0.002), 'hips', 0)
    .add(sphere([0.16, 0.95, 0.131], 0.01), 'hips', 0);

  // ---- A small miner's lantern on the hip: the hero carries their own light
  const lamp: [number, number, number] = [-0.215, 0.87, 0.045];
  s.layer(M.iron, { bone: 'hips', stiff: true })
    .add(box(add(lamp, [0, 0.05, 0]), [0.034, 0.008, 0.034], 0.004), 'hips', 0)
    .add(box(add(lamp, [0, -0.05, 0]), [0.034, 0.009, 0.034], 0.004), 'hips', 0)
    .add(capsule(add(lamp, [0, 0.058, 0]), add(lamp, [0.012, 0.1, 0]), 0.006), 'hips', 0)
    .add(box(add(lamp, [0.026, 0, 0.026]), [0.005, 0.05, 0.005], 0.002), 'hips', 0)
    .add(box(add(lamp, [-0.026, 0, 0.026]), [0.005, 0.05, 0.005], 0.002), 'hips', 0)
    .add(box(add(lamp, [0.026, 0, -0.026]), [0.005, 0.05, 0.005], 0.002), 'hips', 0)
    .add(box(add(lamp, [-0.026, 0, -0.026]), [0.005, 0.05, 0.005], 0.002), 'hips', 0);
  s.layer(vary(M.flame, { glow: 5 }), { bone: 'hips', stiff: true }).add(
    ellipsoid(lamp, [0.021, 0.036, 0.021]),
    'hips',
    0,
  );

  // ---- Bare hands with bandages, and rags around the feet
  for (const k of SIDES) {
    const { tag, elbow, hand, foot, knee, down } = joints(k);
    const skin = s.layer(M.skin, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(hand, down, [0, 0.28, 1], 1, [k, 0, 0])) skin.add(f, `hand${tag}`, 0.008);
    const wrap = s.layer(M.rags, {
      bone: `elbow${tag}`,
      stiff: true,
      relief: (x, y, z) => sin(y * 170 + x * 60 + noise3(x * 20, y * 20, z * 20) * 2) * 0.0022,
      reliefMax: 0.003,
    });
    wrap.add(shell(capsule(mix(elbow, hand, 0.55), mix(elbow, hand, 1), 0.053, 0.044), 0.006), undefined, 0);
    const rag = s.layer(M.rags, {
      relief: (x, y, z) => sin(y * 130 + z * 40 + noise3(x * 14, y * 14, z * 14) * 2) * 0.003,
      reliefMax: 0.004,
    });
    const b = boot(foot, k, 0.98);
    rag.add(capsule(mix(knee, foot, 0.7), add(foot, [0, 0.03, 0]), 0.06, 0.06), `knee${tag}`, 0.02);
    for (const u of b.upper) rag.add(u, `foot${tag}`, 0.03);
    s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([foot[0], 0.018, 0.05], [0.2, 0.018, 0.4], 0.004)),
      `foot${tag}`,
      0,
    );
  }

  // ---- Face: half hidden, a scarf over nose and mouth
  const face = s.layer(M.skin, { bone: 'head', stiff: true });
  face
    .add(ellipsoid([0, 1.7, 0.03], [0.092, 0.122, 0.105]), 'head', 0.02)
    .add(capsule([-0.05, 1.738, 0.115], [0.05, 1.738, 0.115], 0.017), 'head', 0.025)
    .add(capsule([0, 1.728, 0.128], [0, 1.69, 0.147], 0.012, 0.016), 'head', 0.018)
    .cut(sphere([0.036, 1.716, 0.136], 0.015))
    .cut(sphere([-0.036, 1.716, 0.136], 0.015));
  s.layer(vary(M.bone, { wear: 0, crease: 0, rough: 0.25, glow: 0.25 }), { bone: 'head', stiff: true })
    .add(sphere([0.036, 1.716, 0.122], 0.0125), 'head', 0)
    .add(sphere([-0.036, 1.716, 0.122], 0.0125), 'head', 0);
  s.layer(M.black, { bone: 'head', stiff: true })
    .add(sphere([0.035, 1.715, 0.1315], 0.0062), 'head', 0)
    .add(sphere([-0.035, 1.715, 0.1315], 0.0062), 'head', 0);
  s.layer(vary(M.darkCloth, { color: [0.055, 0.045, 0.05] }), {
    relief: (x, y, z) => sin(y * 90 + sin(x * 26) * 1.6 + z * 12) * 0.0035,
    reliefMax: 0.004,
    weights: (_x, y) => [
      ['head', smoothstep(1.56, 1.64, y)],
      ['chest', 1 - smoothstep(1.56, 1.64, y)],
    ],
  })
    .add(
      intersect(
        shell(ellipsoid([0, 1.69, 0.035], [0.103, 0.132, 0.122]), 0.009),
        halfSpace([0, 1, -0.12], 1.675),
      ),
      'head',
      0,
    )
    .add(torus([0, 1.585, 0.02], 0.082, 0.034), 'chest', 0.03);

  // ---- The mantle over the shoulders stays, whatever is worn on the head
  const mantleHem = (x: number, z: number): number =>
    1.355 + noise3(x * 9, 7.7, z * 9) * 0.055 + abs(x) * 0.22;
  const mantle = shape(
    (x, y, z) => {
      const a = atan2(x, z);
      const drop = max(0, 1.6 - y);
      const folds = sin(a * 9 + drop * 5) * 0.011 * min(1, drop * 6);
      const r = 0.085 + drop * 0.82 - drop * drop * 0.65 + folds;
      const d = (hypot(x / 1.32, (z + 0.008) / 0.98) - r) * 0.72;
      return max(abs(d) - 0.0105, y - 1.6, mantleHem(x, z) - y);
    },
    [0, 1.47, 0],
    0.36,
  );
  s.layer(M.redCloth, {
    weights: (x) => {
      const out = smoothstep(0.16, 0.34, abs(x)) * 0.55;
      return [
        ['chest', 1 - out],
        [x > 0 ? 'armL' : 'armR', out],
      ];
    },
  }).add(mantle, 'chest', 0);
  s.layer(M.gold, { bone: 'chest', stiff: true })
    .add(place(ellipsoid([0, 0, 0], [0.036, 0.036, 0.014]), [0, 1.495, 0.17], [-0.6, 0, 0]), 'chest', 0)
    .add(place(torus([0, 0, 0], 0.031, 0.0065), [0, 1.4995, 0.1775], [PI / 2 - 0.6, 0, 0]), 'chest', 0);
  s.layer(vary(M.redCloth, { glow: 0.8, rough: 0.2, detail: 'none' }), { bone: 'chest', stiff: true }).add(
    sphere([0, 1.501, 0.181], 0.0165),
    'chest',
    0,
  );

  return worn('hero', s, [-0.68, -0.02, -0.36], [0.68, 1.87, 0.36], 13000, 0.0078);
}

/** The red hood of the volunteer, for a head without a helmet. */
function hood(): Sculpt {
  const s = new Sculptor();
  const hoodFolds = (x: number, y: number, z: number): number =>
    sin(atan2(x, z + 0.05) * 7 + y * 16) * 0.0045 + noise3(x * 9, y * 7, z * 9) * 0.008;
  s.layer(M.redCloth, {
    relief: hoodFolds,
    reliefMax: 0.012,
    weights: (_x, y, z) => {
      const up = smoothstep(1.52, 1.66, y - z * 0.1);
      return [
        ['head', up],
        ['chest', 1 - up],
      ];
    },
  })
    .add(shell(ellipsoid([0, 1.725, 0.012], [0.144, 0.165, 0.158]), 0.0125), 'head', 0)
    .add(shell(capsule([0, 1.8, -0.045], [0, 1.77, -0.165], 0.088, 0.024), 0.012), 'head', 0.06)
    .cut(faceOpening)
    .cut(ellipsoid([0, 1.72, 0.02], [0.118, 0.14, 0.13]));
  s.layer(vary(M.gold, { metal: 0.35, rough: 0.7, detail: 'cloth' }), { bone: 'head', stiff: true }).add(
    intersect(shell(ellipsoid([0, 1.725, 0.012], [0.147, 0.168, 0.161]), 0.012), shell(faceOpening, 0.009)),
    'head',
    0,
  );
  return worn('hood', s, [-0.2, 1.5, -0.24], [0.2, 1.93, 0.22], 2600);
}

export const MODELS = { hero, hood };
