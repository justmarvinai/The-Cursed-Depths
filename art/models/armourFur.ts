import { smoothstep } from '../../src/shared/math.ts';
import { noise3 } from '../../src/shared/noise.ts';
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
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix, mul } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  band,
  beltRing,
  buckle,
  furry,
  joints,
  leatherGrain,
  legWeights,
  plateShape,
  SIDES,
  torso,
  worn,
} from '../parts/armour.ts';

/** What the Barbarian wears: a wolf, and as little as possible of anything else. */
const { abs, atan2, hypot, max, min, PI, sin } = Math;

const HIDE = vary(M.leather, { color: hex('#5e3c24'), edge: hex('#b5804c') });
const PELT = vary(M.rags, {
  color: (x, y, z) => {
    // Dark on the back, light at the throat and where the fur ends
    const t = max(0, min(1, 0.3 + z * 1.5 + (1.5 - y) * 0.2 + noise3(x * 8, y * 6, z * 8) * 0.5));
    return [0.082 + t * 0.15, 0.066 + t * 0.115, 0.056 + t * 0.082];
  },
  edge: hex('#a8927a'),
  wear: 0.5,
  crease: 1,
  vary: 0.5,
  detail: 'wood',
  grain: 'y',
  rough: 1,
});
const CORD = vary(M.rags, { color: hex('#a88a5c'), detail: 'cloth' });

/** The head of a wolf, worn as a hood. Its teeth hang over the forehead. */
function helmet(): Sculpt {
  const s = new Sculptor();
  const fur = s.layer(PELT, {
    relief: furry(0.017),
    reliefMax: 0.016,
    weights: (_x, y) => {
      const up = smoothstep(1.5, 1.66, y);
      return [
        ['head', up],
        ['chest', 1 - up],
      ];
    },
  });
  fur
    .add(shell(ellipsoid([0, 1.735, -0.008], [0.122, 0.13, 0.142]), 0.016), undefined, 0)
    // The neck of the animal falls over the shoulders.
    .add(
      shape(
        (x, y, z) => {
          const drop = max(0, 1.72 - y);
          const w = 0.118 + drop * 0.42;
          const d = abs(hypot(x / w, (z + 0.012) / (0.132 + drop * 0.3)) - 1) * 0.11 - 0.017;
          return (
            max(d, z - 0.045 + drop * 0.12, 1.475 + noise3(x * 30, 3, z * 30) * 0.03 - y, y - 1.75) * 0.75
          );
        },
        [0, 1.6, -0.05],
        0.3,
      ),
      undefined,
      0.03,
    )
    .cut(
      shape(
        (x, y, z) => {
          // The face is free up to the forehead.
          const e = hypot(x / 0.083, (y - 1.67) / 0.105) - 1;
          return max(e * 0.08, 0.03 - z);
        },
        [0, 1.66, 0.12],
        0.2,
      ),
    );
  // Snout and brow of the wolf
  const snout = s.layer(PELT, { bone: 'head', stiff: true, relief: furry(0.008, 1.4), reliefMax: 0.008 });
  snout
    .add(ellipsoid([0, 1.832, 0.075], [0.074, 0.044, 0.07]), undefined, 0)
    .add(capsule([0, 1.832, 0.12], [0, 1.815, 0.21], 0.043, 0.029), undefined, 0.03);
  for (const k of SIDES) {
    snout
      .add(capsule([0.03 * k, 1.862, 0.1], [0.062 * k, 1.872, 0.055], 0.017, 0.02), undefined, 0.02)
      // Ears, laid back a little
      .add(
        place(
          shape(
            (x, y, z) => {
              const t = max(0, min(1, y / 0.085));
              const w = 0.03 * (1 - t) ** 0.8;
              return max(abs(x) - w, abs(z + x * x * 14 - 0.004) - 0.0085, -y, y - 0.085) * 0.7;
            },
            [0, 0.04, 0],
            0.07,
          ),
          [0.07 * k, 1.85, 0.0],
          [-0.42, 0.35 * k, -0.42 * k],
        ),
        undefined,
        0.012,
      );
  }
  s.layer(vary(M.black, { color: hex('#17110f'), rough: 0.35 }), { bone: 'head', stiff: true })
    .add(ellipsoid([0, 1.825, 0.237], [0.0195, 0.0145, 0.0145]), undefined, 0)
    .add(ellipsoid([0.036, 1.852, 0.118], [0.0125, 0.0055, 0.015]), undefined, 0)
    .add(ellipsoid([-0.036, 1.852, 0.118], [0.0125, 0.0055, 0.015]), undefined, 0);
  // Something still looks out of those eyes.
  s.layer(vary(M.flame, { color: hex('#ffb340'), glow: 1.6 }), { bone: 'head', stiff: true })
    .add(ellipsoid([0.0365, 1.8535, 0.1235], [0.0055, 0.0035, 0.0105]), undefined, 0)
    .add(ellipsoid([-0.0365, 1.8535, 0.1235], [0.0055, 0.0035, 0.0105]), undefined, 0);
  const teeth = s.layer(M.bone, { bone: 'head', stiff: true });
  for (const k of SIDES) {
    teeth.add(capsule([0.0235 * k, 1.803, 0.205], [0.025 * k, 1.762, 0.211], 0.0065, 0.0012), undefined, 0);
    for (let i = 0; i < 4; i++)
      teeth.add(
        capsule([0.031 * k, 1.799, 0.182 - i * 0.021], [0.032 * k, 1.779, 0.183 - i * 0.021], 0.0045, 0.0012),
        undefined,
        0,
      );
  }
  for (let i = -1; i <= 1; i++)
    teeth.add(capsule([i * 0.0085, 1.803, 0.224], [i * 0.0085, 1.79, 0.226], 0.0035, 0.001), undefined, 0);
  return worn('fur-helmet', s, [-0.25, 1.42, -0.26], [0.25, 1.98, 0.26], 6800, 0.0058);
}

/** Crossed straps with an iron ring, and the shoulders of a bear. */
function chest(): Sculpt {
  const s = new Sculptor();
  const vest = s.layer(HIDE, {
    relief: (x, y, z) =>
      leatherGrain(x, y, z) * 1.4 +
      max(0, 1 - abs(abs(x) - 0.075 + (y - 1.2) * 0.12) / 0.006) * 0.006 +
      (z > 0 ? max(0, 1 - abs(x) / 0.008) * 0.01 : 0),
    reliefMax: 0.014,
  });
  for (const t of torso(0.013)) vest.add(t.shape, t.bone, t.k);
  vest.cut(halfSpace([0, -1, 0.3], -1.47));
  const strap = (tilt: number, out: number) =>
    intersect(
      shell(
        shape((x, y, z) => plateShape.d(x, y, z) - out, plateShape.c, plateShape.r + 0.03),
        0.0065,
      ),
      place(box([0, 0, 0], [0.5, 0.027, 0.5], 0.004), [0, 1.285, 0], [0, 0, tilt]),
    );
  s.layer(M.darkLeather, { bone: 'chest', stiff: true })
    .add(strap(0.68, 0.006), undefined, 0)
    .add(strap(-0.68, 0.013), undefined, 0);
  const iron = s.layer(M.iron, { bone: 'chest', stiff: true });
  iron
    .add(place(torus([0, 0, 0], 0.046, 0.0105), [0, 1.285, 0.196], [PI / 2, 0, 0]), undefined, 0)
    .add(ellipsoid([0, 1.285, 0.188], [0.024, 0.024, 0.015]), undefined, 0);
  for (const k of SIDES)
    for (const [x, y] of [
      [0.095, 1.36],
      [0.095, 1.21],
    ] as const)
      iron.add(sphere([x * k, y, 0.181 - abs(y - 1.285) * 0.12], 0.0105), undefined, 0);
  // A broad belt with a skull of a rat king as its buckle
  s.layer(HIDE, { bone: 'hips', stiff: true, relief: leatherGrain, reliefMax: 0.004 }).add(
    beltRing(1.035, 0.202, 0.168, 0.046, 0.011),
    undefined,
    0,
  );
  s.layer(M.iron, { bone: 'hips', stiff: true })
    .add(beltRing(1.074, 0.205, 0.171, 0.006, 0.0125), undefined, 0)
    .add(beltRing(0.996, 0.206, 0.172, 0.006, 0.0125), undefined, 0);
  s.layer(M.bone, { bone: 'hips', stiff: true })
    .add(ellipsoid([0, 1.052, 0.186], [0.036, 0.031, 0.021]), undefined, 0)
    .add(capsule([0, 1.035, 0.194], [0, 1.004, 0.203], 0.021, 0.012), undefined, 0.012)
    .cut(sphere([0.0155, 1.052, 0.206], 0.0095))
    .cut(sphere([-0.0155, 1.052, 0.206], 0.0095));
  // The pelt over both shoulders, tied in front with cord and claws
  const pelt = s.layer(PELT, {
    relief: furry(0.024, 1.3),
    reliefMax: 0.023,
    weights: (x, y) => {
      const out = smoothstep(0.15, 0.3, abs(x)) * smoothstep(1.62, 1.5, y) * 0.8;
      return [
        ['chest', 1 - out],
        [x > 0 ? 'armL' : 'armR', out],
      ];
    },
  });
  pelt.add(
    shape(
      (x, y, z) => {
        const drop = max(0, 1.585 - y);
        const r = 0.098 + drop * 1.02 - drop * drop * 0.6;
        const d = (hypot(x / 1.36, (z + 0.016) / 0.98) - r) * 0.7;
        // Open in front, long over the shoulders and on the back
        const gap = z > 0 ? 0.052 + drop * 0.42 - abs(x) : -1;
        const hem = 1.335 + noise3(x * 26, 9, z * 26) * 0.045 - max(0, -z) * 0.55 + abs(x) * 0.05 - y;
        return max(abs(d) - 0.022, y - 1.575, hem, gap) * 0.85;
      },
      [0, 1.42, -0.02],
      0.46,
    ),
    undefined,
    0,
  );
  for (const k of SIDES) {
    const { tag, arm } = joints(k);
    s.layer(PELT, { bone: `arm${tag}`, stiff: true, relief: furry(0.024), reliefMax: 0.023 }).add(
      ellipsoid(add(arm, [0.018 * k, 0.004, 0]), [0.112, 0.116, 0.118]),
      undefined,
      0,
    );
  }
  const cord = s.layer(CORD, { bone: 'chest', stiff: true });
  cord.add(capsule([-0.09, 1.462, 0.158], [0.09, 1.468, 0.158], 0.0085), undefined, 0);
  const claw = s.layer(M.bone, { bone: 'chest', stiff: true });
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.03;
    const long = 0.052 - abs(i) * 0.008;
    claw
      .add(capsule([x, 1.458, 0.166], [x + i * 0.003, 1.458 - long * 0.6, 0.18], 0.0072, 0.006), undefined, 0)
      .add(
        capsule(
          [x + i * 0.003, 1.458 - long * 0.6, 0.18],
          [x + i * 0.005, 1.458 - long, 0.173],
          0.006,
          0.001,
        ),
        undefined,
        0.004,
      );
  }
  return worn('fur-chest', s, [-0.5, 0.94, -0.4], [0.5, 1.66, 0.32], 11000, 0.0066);
}

/** Bandaged fists, and fur around the forearms. */
function gloves(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    const glove = s.layer(vary(M.darkLeather, { color: hex('#3c281b') }), {
      bone: `hand${tag}`,
      stiff: true,
      relief: (x, y, z) => sin((x * down[0] + y * down[1] + z * down[2]) * 330) * 0.0014,
      reliefMax: 0.002,
    });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.1, [k, 0, 0])) glove.add(f, undefined, 0.012);
    s.layer(HIDE, { bone, stiff: true, relief: leatherGrain, reliefMax: 0.004 }).add(
      shell(capsule(mix(elbow, hand, 0.4), mix(elbow, hand, 0.98), 0.0655, 0.0485), 0.009),
      undefined,
      0,
    );
    s.layer(PELT, { bone, stiff: true, relief: furry(0.018, 1.2), reliefMax: 0.017 }).add(
      shell(capsule(mix(elbow, hand, 0.24), mix(elbow, hand, 0.4), 0.074, 0.071), 0.017),
      undefined,
      0,
    );
    const strap = s.layer(CORD, { bone, stiff: true });
    for (const t of [0.52, 0.66, 0.8])
      strap.add(band(elbow, hand, t, 0.074 - (t - 0.4) * 0.032, 0.0055, 0.0055), undefined, 0);
    // Three studs of iron over the knuckles
    const studs = s.layer(M.iron, { bone: `hand${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      studs.add(
        ellipsoid(
          add(add(hand, mul(down, 0.078)), [0.047 * k, 0.012 - i * 0.008, 0.036 - i * 0.029]),
          [0.012, 0.012, 0.012],
        ),
        undefined,
        0,
      );
  }
  return worn('fur-gloves', s, [-0.68, 0.82, -0.15], [0.68, 1.26, 0.2], 5600);
}

/** A kilt of fur over trousers that have seen better days. */
function trousers(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee, foot } = joints(k);
    const cloth = s.layer(vary(M.rags, { color: hex('#46382b') }), {
      relief: (x, y, z) => sin(y * 60 + sin(x * 30) * 2) * 0.0024 + noise3(x * 24, y * 24, z * 24) * 0.004,
      reliefMax: 0.007,
    });
    for (const l of limb(leg, knee, 0.117, 0.111, 0.08, [0.008 * k, 0, 0.012]))
      cloth.add(l, `leg${tag}`, 0.05);
    for (const l of limb(knee, foot, 0.078, 0.086, 0.06, [0, 0, -0.018])) cloth.add(l, `knee${tag}`, 0.03);
    const wrap = s.layer(HIDE, { bone: `knee${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 });
    wrap.add(ellipsoid(add(knee, [0, 0.002, 0.043]), [0.068, 0.076, 0.05]), undefined, 0);
    s.layer(CORD, { bone: `knee${tag}`, stiff: true })
      .add(band(knee, foot, 0.1, 0.091, 0.0055, 0.0055), undefined, 0)
      .add(band(knee, foot, 0.15, 0.092, 0.0055, 0.0055), undefined, 0);
  }
  const hem = (x: number, z: number): number =>
    0.66 + noise3(x * 22, 5, z * 22) * 0.05 - (z > 0 ? max(0, 1 - abs(x) / 0.09) * 0.1 : 0) + abs(x) * 0.12;
  s.layer(PELT, { weights: legWeights(0.95, 0.72), relief: furry(0.019, 1.3), reliefMax: 0.018 }).add(
    shape(
      (x, y, z) => {
        const drop = max(0, 1.02 - y);
        const r = 0.172 + drop * 0.3 + sin(atan2(x, z) * 7) * 0.008 * min(1, drop * 6);
        const d = (hypot(x / 1.12, z / 0.96) - r) * 0.9;
        return max(abs(d) - 0.017, y - 1.02, hem(x, z) - y) * 0.9;
      },
      [0, 0.84, 0],
      0.42,
    ),
    undefined,
    0,
  );
  return worn('fur-trousers', s, [-0.36, 0.12, -0.36], [0.36, 1.05, 0.38], 7000, 0.0072);
}

/** Fur boots, tied crosswise. */
function boots(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const b = boot(foot, k, 1.12);
    const hide = s.layer(HIDE, { relief: leatherGrain, reliefMax: 0.004 });
    for (const u of b.upper) hide.add(u, `foot${tag}`, 0.03);
    s.layer(PELT, { bone: `knee${tag}`, stiff: true, relief: furry(0.018, 1.1), reliefMax: 0.017 })
      .add(shell(capsule(mix(knee, foot, 0.4), mix(knee, foot, 0.82), 0.099, 0.082), 0.014), undefined, 0)
      .add(place(torus([0, 0, 0], 0.092, 0.024), mix(knee, foot, 0.37), [0.05, 0, 0]), undefined, 0.02);
    const cord = s.layer(CORD, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 4; i++) {
      const t = 0.47 + i * 0.105;
      const r = 0.116 - i * 0.0065;
      cord
        .add(place(torus([0, 0, 0], r, 0.0065), mix(knee, foot, t), [0.3, 0, 0.12]), undefined, 0)
        .add(place(torus([0, 0, 0], r, 0.0065), mix(knee, foot, t), [-0.3, 0, -0.12]), undefined, 0);
    }
    s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([foot[0], 0.02, 0.05], [0.2, 0.02, 0.4], 0.004)),
      undefined,
      0,
    );
    s.layer(M.iron, { bone: `foot${tag}`, stiff: true })
      .add(intersect(shell(b.upper[2], 0.006), halfSpace([0, 0, -1], -(foot[2] + 0.165))), undefined, 0)
      .add(buckle(add(foot, [0.062 * k, 0.0, 0.05]), [0, 1.2 * k, 0], 1.1), undefined, 0);
  }
  return worn('fur-boots', s, [-0.33, -0.02, -0.19], [0.33, 0.47, 0.31], 6200);
}

export const MODELS = {
  'fur-helmet': helmet,
  'fur-chest': chest,
  'fur-gloves': gloves,
  'fur-trousers': trousers,
  'fur-boots': boots,
};
