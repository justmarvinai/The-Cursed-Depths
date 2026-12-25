import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { MINER, RIGS } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  extrude,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix, side, sub } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, hypot, max, min, sin, PI } = Math;
const P = MINER;

/** A worker the deep has swallowed: hunched, ragged, crystals growing out of the back. */
function miner(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number =>
    fbm(x * 16, y * 9, z * 16, 3) * 0.007 +
    abs(sin(y * 26 + x * 14 + noise3(x * 8, y * 8, z * 8) * 3)) * 0.0035;

  // ---- Body: grey, sinewy arms and neck
  const flesh = s.layer(M.deadSkin, { relief: sinew, reliefMax: 0.01 });
  flesh.add(ellipsoid([0, 1.22, 0.02], [0.2, 0.17, 0.15]), 'chest', 0.05);
  flesh.add(capsule([0, 1.36, 0.045], [0, 1.47, 0.1], 0.066, 0.056), 'chest', 0.05);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const arm = side(k, P.arm);
    const elbow = side(k, P.elbow);
    const hand = side(k, P.hand);
    flesh.add(sphere(arm, 0.085), `arm${tag}`, 0.05);
    for (const l of limb(arm, elbow, 0.072, 0.077, 0.052)) flesh.add(l, `arm${tag}`, 0.03);
    for (const l of limb(elbow, hand, 0.052, 0.068, 0.042)) flesh.add(l, `elbow${tag}`, 0.03);
    flesh.add(sphere(add(elbow, [0.01 * k, 0, -0.026]), 0.037), `elbow${tag}`, 0.03);
    for (const f of fist(hand, sub(hand, elbow), [0, 0.28, 1], 1.32, [k, 0, 0]))
      flesh.add(f, `hand${tag}`, 0.012);
  }
  // Ribs show where the shirt is torn
  for (let i = 0; i < 4; i++)
    flesh.add(
      place(torus([0, 0, 0], 0.158 - i * 0.004, 0.012), [0, 1.27 - i * 0.043, 0.018], [0.18, 0, 0]),
      'chest',
      0.018,
    );

  // ---- Head: gaunt, jaw hanging open
  const head = s.layer(M.deadSkin, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 3) * 0.005,
    reliefMax: 0.005,
  });
  head
    .add(ellipsoid([0, 1.585, 0.115], [0.094, 0.112, 0.112]), 'head', 0.02)
    .add(ellipsoid([0, 1.5, 0.175], [0.056, 0.046, 0.057]), 'head', 0.035)
    .add(capsule([-0.052, 1.612, 0.196], [0.052, 1.612, 0.196], 0.02), 'head', 0.022)
    .add(capsule([0, 1.6, 0.212], [0, 1.562, 0.234], 0.012, 0.0165), 'head', 0.016)
    .add(ellipsoid([0.07, 1.558, 0.175], [0.024, 0.017, 0.03]), 'head', 0.02)
    .add(ellipsoid([-0.07, 1.558, 0.175], [0.024, 0.017, 0.03]), 'head', 0.02)
    .cut(ellipsoid([0.04, 1.582, 0.216], [0.023, 0.018, 0.024]))
    .cut(ellipsoid([-0.04, 1.582, 0.216], [0.023, 0.018, 0.024]))
    .cut(ellipsoid([0, 1.507, 0.232], [0.034, 0.023, 0.034]));
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.04, 1.582, 0.203], 0.0145), 'head', 0)
    .add(sphere([-0.04, 1.582, 0.203], 0.0145), 'head', 0);
  const teeth = s.layer(M.bone, { bone: 'head', stiff: true });
  for (let i = -2; i <= 2; i++)
    teeth.add(
      capsule(
        [i * 0.0115, 1.525, 0.219 - abs(i) * 0.004],
        [i * 0.0115, 1.512, 0.221 - abs(i) * 0.004],
        0.0052,
        0.003,
      ),
      'head',
      0,
    );
  // Wild beard
  s.layer(vary(M.darkCloth, { color: [0.05, 0.042, 0.037], detail: 'wood', edge: [0.2, 0.18, 0.16] }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => abs(sin(x * 150 + noise3(x * 20, y * 9, z * 20) * 4)) * 0.008,
    reliefMax: 0.008,
  })
    .add(ellipsoid([0, 1.455, 0.182], [0.062, 0.052, 0.046]), 'head', 0.02)
    .add(capsule([0, 1.44, 0.19], [0.012, 1.36, 0.205], 0.042, 0.009), 'head', 0.03)
    .add(capsule([-0.035, 1.45, 0.18], [-0.05, 1.385, 0.19], 0.028, 0.006), 'head', 0.02)
    .add(capsule([0.04, 1.45, 0.18], [0.052, 1.39, 0.19], 0.026, 0.006), 'head', 0.02);

  // ---- Dented helmet with a candle that still burns
  const dome = shape(
    (x, y, z) => {
      const dent = Math.exp(-((x - 0.07) ** 2 + (z - 0.03) ** 2) / 0.0016) * 0.018;
      const ridge = max(0, 1 - abs(x) / 0.016) * 0.011;
      return (hypot(x / 0.124, (y - 1.61) / 0.128, (z - 0.1) / 0.146) - 1) * 0.12 + dent - ridge;
    },
    [0, 1.61, 0.1],
    0.17,
  );
  s.layer(M.brass, { bone: 'head', stiff: true })
    .add(intersect(shell(dome, 0.0075), halfSpace([0, -1, 0.12], -1.612)), 'head', 0)
    .add(
      intersect(
        place(
          shape(
            (x, y, z) => max(hypot(x / 1, z / 1.14) - 0.172, abs(y + (x * x + z * z) * 0.9) - 0.0065),
            [0, 0, 0],
            0.2,
          ),
          [0, 1.638, 0.1],
          [0.1, 0, 0],
        ),
        shape(
          (x, y, z) => -((hypot(x / 0.112, (y - 1.61) / 0.12, (z - 0.1) / 0.134) - 1) * 0.11),
          [0, 1.62, 0.1],
          0.25,
        ),
      ),
      'head',
      0,
    )
    .add(box([0, 1.688, 0.232], [0.034, 0.008, 0.026], 0.004), 'head', 0.01);
  const rivets = s.layer(M.iron, { bone: 'head', stiff: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.4;
    rivets.add(sphere([sin(a) * 0.129, 1.655, 0.1 + Math.cos(a) * 0.15], 0.009), 'head', 0);
  }
  s.layer(vary(M.bone, { glow: 0.6, detail: 'none' }), { bone: 'head', stiff: true }).add(
    capsule([0, 1.7, 0.234], [0, 1.745, 0.234], 0.0155, 0.014),
    'head',
    0,
  );
  s.layer(M.flame, { bone: 'head', stiff: true }).add(
    capsule([0, 1.768, 0.234], [0, 1.802, 0.234], 0.0125, 0.002),
    'head',
    0,
  );

  // ---- Torn shirt and one brace
  const torn = (x: number, y: number, z: number): number =>
    noise3(x * 7 + 4, y * 7, z * 7) + noise3(x * 19, y * 19, z * 19 + 5) * 0.4;
  const shirt = shape(
    (x, y, z) => {
      const t = max(0, min(1, (1.36 - y) / 0.42));
      const folds = sin(atan2(x, z) * 9 + y * 14) * 0.007 + sin(y * 40 + x * 12) * 0.003;
      const rx = 0.216 - t * 0.03;
      const rz = 0.168 - t * 0.02;
      const d = (hypot(x / rx, (z - 0.018) / rz) - 1) * rz + folds + max(0, y - 1.3) * 0.62;
      const hole = 0.19 - torn(x, y, z);
      return (
        max(
          abs(d) - 0.009,
          y - 1.45,
          0.86 + noise3(x * 13, 0, z * 13) * 0.09 - y,
          hole < 0 && y < 1.3 ? 0.012 : -1,
        ) * 0.8
      );
    },
    [0, 1.15, 0.02],
    0.42,
  );
  const torsoWeights = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.05, 1.2, y);
    const down = smoothstep(0.98, 0.86, y);
    const mid = max(0, 1 - up - down);
    const out = smoothstep(0.17, 0.26, abs(x)) * 0.5;
    return [
      ['chest', up * (1 - out)],
      [x > 0 ? 'armL' : 'armR', up * out],
      ['spine', mid],
      ['hips', down],
    ];
  };
  s.layer(M.rags, { weights: torsoWeights }).add(shirt, 'chest', 0);
  const sleeve = s.layer(M.rags, {
    relief: (x, y, z) => sin(y * 55 + x * 20) * 0.004 + noise3(x * 14, y * 14, z * 14) * 0.006,
    reliefMax: 0.009,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const arm = side(k, P.arm);
    const elbow = side(k, P.elbow);
    sleeve.add(
      shell(capsule(arm, mix(arm, elbow, k > 0 ? 0.62 : 0.4), 0.09, 0.083), 0.009),
      `arm${tag}`,
      0.02,
    );
    sleeve.cut(sphere(add(mix(arm, elbow, k > 0 ? 0.86 : 0.64), [0.03 * k, -0.03, 0]), 0.075));
    // Bandages around the forearm
    const hand = side(k, P.hand);
    const wrap = s.layer(M.sackcloth, { bone: `elbow${tag}`, stiff: true });
    for (let i = 0; i < 4; i++)
      wrap.add(
        place(torus([0, 0, 0], 0.056 - i * 0.0035, 0.0115), mix(elbow, hand, 0.52 + i * 0.12), [
          -0.3 + (i % 2) * 0.2,
          0,
          k * 0.5,
        ]),
        `elbow${tag}`,
        0.008,
      );
  }
  const strap = s.layer(M.darkLeather, { bone: 'chest', stiff: true });
  strap.add(
    intersect(
      shell(ellipsoid([0, 1.22, 0.02], [0.226, 0.25, 0.186]), 0.007),
      box([0.095, 1.22, 0.02], [0.02, 0.24, 0.3], 0.004),
    ),
    'chest',
    0,
  );
  s.layer(M.brass, { bone: 'chest', stiff: true }).add(
    box([0.095, 1.25, 0.187], [0.022, 0.016, 0.008], 0.004),
    'chest',
    0,
  );

  // ---- Trousers, belt, boots
  const pants = s.layer(M.ragsBlue, {
    relief: (x, y, z) => sin(y * 38 + z * 22 + x * 9) * 0.005 + noise3(x * 11, y * 11, z * 11) * 0.007,
    reliefMax: 0.011,
  });
  pants.add(ellipsoid([0, 0.92, 0.0], [0.176, 0.125, 0.14]), 'hips', 0.06);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const leg = side(k, P.leg);
    const knee = side(k, P.knee);
    const foot = side(k, P.foot);
    for (const l of limb(leg, knee, 0.107, 0.108, 0.08)) pants.add(l, `leg${tag}`, 0.05);
    for (const l of limb(knee, foot, 0.078, 0.087, 0.076, [0, 0, -0.014])) pants.add(l, `knee${tag}`, 0.03);
    s.layer(M.leather, { bone: `knee${tag}`, stiff: true }).add(
      ellipsoid(add(knee, [0, 0, 0.056]), [0.06, 0.071, 0.038]),
      `knee${tag}`,
      0,
    );
    const b = boot(foot, k, 1.16);
    const upper = s.layer(M.darkLeather, {
      relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.006,
      reliefMax: 0.006,
    });
    upper.add(
      shell(capsule(mix(knee, foot, 0.62), add(foot, [0, 0.03, 0]), 0.092, 0.075), 0.012),
      `knee${tag}`,
      0.02,
    );
    for (const u of b.upper) upper.add(u, `foot${tag}`, 0.03);
    s.layer(M.black, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([foot[0], 0.02, 0.05], [0.2, 0.02, 0.4], 0.004)),
      `foot${tag}`,
      0,
    );
  }
  s.layer(M.leather, { bone: 'hips', stiff: true })
    .add(
      shape(
        (x, y, z) =>
          max(abs((hypot(x / 0.2, z / 0.168) - 1) * 0.168) - 0.011, abs(y - 0.975 - x * 0.08) - 0.026),
        [0, 0.975, 0],
        0.22,
      ),
      'hips',
      0,
    )
    .add(box([0.17, 0.9, 0.09], [0.045, 0.055, 0.035], 0.016), 'hips', 0);
  s.layer(M.iron, { bone: 'hips', stiff: true }).add(
    box([0, 0.975, 0.173], [0.033, 0.029, 0.011], 0.006),
    'hips',
    0,
  );
  // A length of chain swings from the belt
  const chain = s.layer(M.rust, { bone: 'hips', stiff: true });
  for (let i = 0; i < 6; i++)
    chain.add(
      place(
        torus([0, 0, 0], 0.017, 0.0055),
        [-0.175 - i * 0.003, 0.94 - i * 0.026, 0.075],
        [i % 2 ? PI / 2 : 0, 0, PI / 2],
      ),
      'hips',
      0,
    );

  // ---- The curse: crystals break out of the back and shoulder
  const gem = (r: number, h: number) =>
    extrude(
      [
        [-r, -h * 0.4],
        [r, -h * 0.4],
        [r * 0.86, h * 0.62],
        [0, h],
        [-r * 0.86, h * 0.62],
      ],
      r * 0.8,
      r * 0.7,
    );
  const crystals = s.layer(M.crystal, { bone: 'chest', stiff: true });
  const spikes: [number, number, number, number, number, number, number, number][] = [
    [0.05, 1.36, -0.125, -0.75, 0, -0.18, 0.04, 0.2],
    [-0.07, 1.33, -0.13, -0.95, 0, 0.36, 0.034, 0.165],
    [0.115, 1.29, -0.115, -1.05, 0.2, -0.55, 0.028, 0.13],
    [-0.01, 1.25, -0.135, -1.25, 0, 0.12, 0.031, 0.14],
    [-0.145, 1.37, -0.055, -0.45, 0, 0.72, 0.026, 0.12],
    [0.05, 1.17, -0.13, -1.45, 0.2, -0.3, 0.022, 0.09],
    [0.0, 1.41, -0.085, -0.55, 0.4, 0.1, 0.024, 0.11],
  ];
  for (const [x, y, z, rx, ry, rz, r, h] of spikes)
    crystals.add(place(gem(r, h), [x, y, z], [rx, ry, rz]), 'chest', 0);
  crystals.add(place(gem(0.021, 0.085), [-0.31, 1.33, -0.045], [-0.8, 0, 0.7]), 'armR', 0);
  crystals.add(place(gem(0.017, 0.065), [-0.35, 1.27, -0.05], [-1.0, 0, 1.0]), 'armR', 0);

  return {
    name: 'miner',
    layers: s.layers,
    min: [-0.72, -0.02, -0.42],
    max: [0.72, 1.84, 0.36],
    cell: 0.0088,
    vertices: 10000,
    crowd: 0.4,
    rig: RIGS.miner,
  };
}

export const MODELS = { miner };
