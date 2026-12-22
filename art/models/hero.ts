import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { HERO, RIGS } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  halfSpace,
  inflate,
  intersect,
  place,
  shape,
  shell,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix, mul, side, sub, unit } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;
const P = HERO;

/** The volunteer: hood and torn red cloth over old plate armour. */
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

  // ---- Breastplate with a central ridge
  const plateShape = shape(
    (x, y, z) => {
      const w = 0.215 - max(0, 1.33 - y) * 0.27;
      const front =
        0.158 + 0.024 * (1 - min(1, abs(x) / 0.16)) - max(0, y - 1.42) * 0.35 - max(0, 1.22 - y) * 0.35;
      const depth = z > 0 ? front : 0.145;
      return (hypot(x / w, z / depth) - 1) * min(w, depth) * 0.85;
    },
    [0, 1.3, 0],
    0.34,
  );
  const plateArea = subtract(
    subtract(
      intersect(box([0, 1.3, 0], [0.3, 0.19, 0.3]), box([0, 1.33, 0], [0.24, 0.24, 0.3], 0.08)),
      sphere([0.2, 1.52, 0.02], 0.1),
    ),
    sphere([-0.2, 1.52, 0.02], 0.1),
  );
  s.layer(M.steel, { bone: 'chest', stiff: true }).add(
    intersect(shell(plateShape, 0.011), plateArea),
    'chest',
    0,
  );
  s.layer(M.gold, { bone: 'chest', stiff: true })
    .add(intersect(shell(plateShape, 0.017), box([0, 1.128, 0], [0.3, 0.011, 0.3], 0.004)), 'chest', 0)
    .add(intersect(shell(plateShape, 0.0165), box([0, 1.31, 0.2], [0.008, 0.19, 0.16], 0.002)), 'chest', 0);
  // Segmented plates over the belly
  const belly = s.layer(M.darkSteel, { bone: 'spine', stiff: true });
  for (let i = 0; i < 2; i++)
    belly.add(
      intersect(
        shell(ellipsoid([0, 1.1 - i * 0.045, 0.004], [0.172 + i * 0.006, 0.14, 0.142 + i * 0.004]), 0.009),
        box([0, 1.095 - i * 0.045, 0], [0.3, 0.026, 0.3], 0.004),
      ),
      'spine',
      0,
    );

  // ---- Short mail skirt, a long torn tabard in front, armour plates on the hips
  const legWeights =
    (share: number) =>
    (x: number, y: number): [string, number][] => {
      const leg = smoothstep(1.0, 0.68, y) * share;
      const left = smoothstep(-0.1, 0.1, x);
      return [
        ['hips', 1 - leg],
        ['legL', leg * left],
        ['legR', leg * (1 - left)],
      ];
    };
  s.layer(vary(M.darkSteel, { rough: 0.5, wear: 0.9, crease: 0.9, detail: 'none' }), {
    weights: legWeights(0.85),
    relief: (x, y, z) => {
      const row = y * 62;
      return (abs(sin(atan2(x, z) * 34 + floor(row) * PI * 0.5)) * abs(sin(row * PI)) - 0.5) * 0.007;
    },
    reliefMax: 0.004,
  }).add(
    shape(
      (x, y, z) => {
        const drop = max(0, 1.0 - y);
        const r = 0.168 + drop * 0.24 + sin(atan2(x, z) * 8) * 0.006 * min(1, drop * 6);
        const d = (hypot(x / 1.12, z / 0.93) - r) * 0.93;
        return max(abs(d) - 0.009, y - 1.0, 0.765 + sin(atan2(x, z) * 9) * 0.012 - y);
      },
      [0, 0.88, 0],
      0.36,
    ),
    'hips',
    0,
  );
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
  s.layer(M.redCloth, { weights: legWeights(0.7) })
    .add(front, 'hips', 0)
    .add(tail, 'hips', 0);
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
  s.layer(vary(M.gold, { metal: 0.3, rough: 0.7, detail: 'cloth' }), { weights: legWeights(0.7) })
    .add(trim(front, 1), 'hips', 0)
    .add(trim(tail, -1), 'hips', 0);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const tasset = s.layer(M.steel, { bone: `leg${tag}`, stiff: true });
    const edge = s.layer(M.gold, { bone: `leg${tag}`, stiff: true });
    for (let i = 0; i < 3; i++) {
      const at: [number, number, number] = [k * (0.198 + i * 0.026), 0.93 - i * 0.068, 0.035];
      const curve = shell(place(ellipsoid([0, 0, 0], [0.05, 0.2, 0.128 - i * 0.008]), [0, 0, 0]), 0.008);
      const cap = intersect(
        curve,
        intersect(
          box([k * 0.04, 0, 0], [0.04, 0.047, 0.115 - i * 0.008], 0.014),
          halfSpace([-k, 0, 0], -0.012),
        ),
      );
      tasset.add(place(cap, sub(at, [k * 0.04, 0, 0]), [0, 0, k * 0.24]), `leg${tag}`, 0);
      const low = intersect(
        shell(place(ellipsoid([0, 0, 0], [0.052, 0.2, 0.13 - i * 0.008]), [0, 0, 0]), 0.0105),
        intersect(
          box([k * 0.04, -0.04, 0], [0.05, 0.007, 0.112 - i * 0.008], 0.003),
          halfSpace([-k, 0, 0], -0.012),
        ),
      );
      edge.add(place(low, sub(at, [k * 0.04, 0, 0]), [0, 0, k * 0.24]), `leg${tag}`, 0);
    }
  }

  // ---- Belts, buckle, pouches
  const beltRing = (y: number, rx: number, rz: number, h: number, t: number) =>
    shape((x, py, z) => max(abs((hypot(x / rx, z / rz) - 1) * rz) - t, abs(py - y) - h), [0, y, 0], rx + t);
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
  // Diagonal strap across the plate
  s.layer(M.darkLeather, { bone: 'chest', stiff: true }).add(
    intersect(
      shell(inflate(plateShape, 0.012), 0.006),
      place(box([0, 0, 0], [0.5, 0.021, 0.5], 0.004), [0, 1.3, 0], [0, 0, 0.72]),
    ),
    'chest',
    0,
  );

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

  // ---- Shoulders: layered plates, each lapping over the next
  const sweep = (k: number, x: number, y: number): number => (atan2(k * x, y) + 0.75) / 2.3;
  const pauldron = (k: number, size: number, plates: number, flare: number) => {
    const tilt = 0.3 * k;
    const at: [number, number, number] = [k * 0.262, 1.452, 0];
    const body = shape(
      (x, y, z) => {
        const step = (max(0, sweep(k, x, y)) * plates) % 1;
        const r = 0.112 * size + 0.021 * step ** 1.5 * flare;
        const ridge = max(0, 1 - abs(z) / 0.02) * 0.007;
        return (hypot(x / 1.05, y / 0.98, z / 1.2) - r - ridge) * 0.72;
      },
      [0, 0, 0],
      0.2 * size,
    );
    const area = shape(
      (x, y, z) => max(abs(sweep(k, x, y) - 0.5) - 0.5, 0) * 0.2 - 0.0005 + max(0, abs(z) - 0.2),
      [0, 0, 0],
      0.3,
    );
    const zone = intersect(area, halfSpace([0, -1, 0], 0.035));
    return { plate: place(intersect(shell(body, 0.0085), zone), at, [0, 0, -tilt]), body, at, tilt, zone };
  };
  const big = pauldron(1, 1.12, 3, 1.25);
  const rimOf = (q: typeof big, k: number, plates: number) =>
    place(
      intersect(
        shape(
          (x, y, z) =>
            max(q.body.d(x, y, z) - 0.011, (0.87 - ((max(0, sweep(k, x, y)) * plates) % 1)) * 0.07),
          [0, 0, 0],
          0.22,
        ),
        intersect(shell(q.body, 0.011), q.zone),
      ),
      q.at,
      [0, 0, -q.tilt],
    );
  s.layer(M.steel, { bone: 'armL', stiff: true })
    .add(big.plate, 'armL', 0)
    .add(place(box([0, 0, 0], [0.012, 0.055, 0.088], 0.008), [0.17, 1.585, 0], [0, 0, 0.34]), 'armL', 0);
  s.layer(M.gold, { bone: 'armL', stiff: true })
    .add(rimOf(big, 1, 3), 'armL', 0)
    .add(place(box([0, 0.054, 0], [0.014, 0.006, 0.09], 0.004), [0.17, 1.585, 0], [0, 0, 0.34]), 'armL', 0);
  const small = pauldron(-1, 0.94, 3, 0.9);
  s.layer(M.leather, { bone: 'armR', stiff: true }).add(small.plate, 'armR', 0);
  s.layer(M.darkSteel, { bone: 'armR', stiff: true }).add(rimOf(small, -1, 3), 'armR', 0);

  // ---- Elbows, vambraces, gloves
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const elbow = side(k, P.elbow);
    const hand = side(k, P.hand);
    const down = unit(sub(hand, elbow));
    const plate = s.layer(M.steel, { bone: `elbow${tag}`, stiff: true });
    plate
      .add(
        subtract(
          ellipsoid(add(elbow, [0.012 * k, 0.004, -0.018]), [0.063, 0.067, 0.063]),
          halfSpace([0, 0, -1], -0.0),
        ),
        `elbow${tag}`,
        0,
      )
      .add(
        shell(capsule(mix(elbow, hand, 0.28), mix(elbow, hand, 0.86), 0.063, 0.053), 0.008),
        `elbow${tag}`,
        0,
      );
    s.layer(M.gold, { bone: `elbow${tag}`, stiff: true })
      .add(place(torus([0, 0, 0], 0.062, 0.0085), mix(elbow, hand, 0.27), [0, 0, k * 0.5]), `elbow${tag}`, 0)
      .add(
        place(torus([0, 0, 0], 0.052, 0.0085), mix(elbow, hand, 0.9), [-0.3, 0, k * 0.5]),
        `elbow${tag}`,
        0,
      );
    s.layer(M.darkLeather, { bone: `elbow${tag}`, stiff: true })
      .add(
        place(torus([0, 0, 0], 0.066, 0.0075), mix(elbow, hand, 0.45), [-0.3, 0, k * 0.5]),
        `elbow${tag}`,
        0,
      )
      .add(
        place(torus([0, 0, 0], 0.061, 0.0075), mix(elbow, hand, 0.7), [-0.3, 0, k * 0.5]),
        `elbow${tag}`,
        0,
      );
    const glove = s.layer(M.darkLeather, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.12, [k, 0, 0])) glove.add(f, `hand${tag}`, 0.008);
    s.layer(M.steel, { bone: `hand${tag}`, stiff: true }).add(
      ellipsoid(add(add(hand, mul(down, 0.045)), [0.034 * k, 0, 0.01]), [0.021, 0.04, 0.045]),
      `hand${tag}`,
      0,
    );
  }

  // ---- Legs: knee plates, greaves, boots
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const knee = side(k, P.knee);
    const foot = side(k, P.foot);
    const shin = s.layer(M.darkSteel, { bone: `knee${tag}`, stiff: true });
    const front = halfSpace([0, 0, -1], 0.0);
    shin.add(
      intersect(shell(capsule(mix(knee, foot, 0.2), mix(knee, foot, 0.8), 0.092, 0.073), 0.009), front),
      `knee${tag}`,
      0,
    );
    s.layer(M.steel, { bone: `knee${tag}`, stiff: true })
      .add(ellipsoid(add(knee, [0, 0.008, 0.042]), [0.066, 0.077, 0.052]), `knee${tag}`, 0)
      .add(
        capsule(add(knee, [0, 0.055, 0.082]), add(knee, [0, -0.05, 0.088]), 0.012, 0.008),
        `knee${tag}`,
        0.012,
      );
    s.layer(M.leather, { bone: `knee${tag}`, stiff: true })
      .add(place(torus([0, 0, 0], 0.093, 0.0085), mix(knee, foot, 0.38), [0.05, 0, 0]), `knee${tag}`, 0)
      .add(place(torus([0, 0, 0], 0.083, 0.0085), mix(knee, foot, 0.66), [0.05, 0, 0]), `knee${tag}`, 0);
    const b = boot(foot, k, 1.12);
    const upper = s.layer(M.leather, {
      relief: (x, y, z) =>
        sin(y * 95 + z * 20) * 0.0018 * smoothstep(0.04, 0.12, y) + fbm(x * 20, y * 20, z * 20, 2) * 0.002,
      reliefMax: 0.004,
    });
    upper.add(capsule(mix(knee, foot, 0.72), add(foot, [0, 0.03, 0]), 0.076, 0.07), `foot${tag}`, 0.02);
    for (const u of b.upper) upper.add(u, `foot${tag}`, 0.03);
    s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([foot[0], 0.02, 0.05], [0.2, 0.02, 0.4], 0.004)),
      `foot${tag}`,
      0,
    );
    s.layer(M.darkSteel, { bone: `foot${tag}`, stiff: true }).add(
      intersect(
        shell(ellipsoid([foot[0] + 0.015 * k, 0.05, foot[2] + 0.18], [0.069, 0.056, 0.078]), 0.007),
        halfSpace([0, -1, -0.35], -0.085),
      ),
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

  // ---- Hood with a peak, and a mantle over the shoulders
  const hoodFolds = (x: number, y: number, z: number): number =>
    sin(atan2(x, z + 0.05) * 7 + y * 16) * 0.0045 + noise3(x * 9, y * 7, z * 9) * 0.008;
  const opening = place(ellipsoid([0, 0, 0], [0.098, 0.132, 0.16]), [0, 1.692, 0.16], [0.12, 0, 0]);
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
    .cut(opening)
    .cut(ellipsoid([0, 1.72, 0.02], [0.118, 0.14, 0.13]));
  s.layer(vary(M.gold, { metal: 0.35, rough: 0.7, detail: 'cloth' }), { bone: 'head', stiff: true }).add(
    intersect(shell(ellipsoid([0, 1.725, 0.012], [0.147, 0.168, 0.161]), 0.012), shell(opening, 0.009)),
    'head',
    0,
  );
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
    .add(ellipsoid([0, 1.5, 0.142], [0.034, 0.034, 0.014]), 'chest', 0)
    .add(place(torus([0, 0, 0], 0.03, 0.006), [0, 1.5, 0.15], [PI / 2, 0, 0]), 'chest', 0);
  s.layer(vary(M.redCloth, { glow: 0.8, rough: 0.2, detail: 'none' }), { bone: 'chest', stiff: true }).add(
    sphere([0, 1.5, 0.152], 0.0145),
    'chest',
    0,
  );

  return {
    name: 'hero',
    layers: s.layers,
    min: [-0.68, -0.02, -0.36],
    max: [0.68, 1.93, 0.36],
    cell: 0.0078,
    vertices: 19000,
    rig: RIGS.hero,
  };
}

export const MODELS = { hero };
