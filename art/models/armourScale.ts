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
import { add, boot, fist, limb, mix } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  around,
  band,
  beltRing,
  furry,
  joints,
  leatherGrain,
  legWeights,
  mailFolds,
  onOval,
  pauldron,
  SIDES,
  scales,
  skirt,
  torso,
  worn,
} from '../parts/armour.ts';

/** What the Viking wears: scales like a dragon, wool, and iron with knots of bronze. */
const { abs, atan2, hypot, max, min, PI, sin } = Math;

const SCALE = vary(M.steel, {
  color: hex('#6d7d86'),
  edge: hex('#dbe9ef'),
  rough: 0.4,
  wear: 0.85,
  crease: 1,
});
const BRONZE = vary(M.brass, { color: hex('#a8743a'), edge: hex('#ffd99a'), rough: 0.36, wear: 0.8 });
const MAIL = vary(M.darkSteel, {
  color: hex('#757c86'),
  rough: 0.42,
  wear: 0.5,
  crease: 0.9,
  detail: 'mail',
});
const WOOL = vary(M.ragsBlue, { color: hex('#2f4a60'), edge: hex('#7fa3bb') });
const PELT = vary(M.rags, {
  color: hex('#54402c'),
  edge: hex('#a58860'),
  rough: 1,
  wear: 0.5,
  crease: 1,
  vary: 0.6,
  detail: 'wood',
});
const HIDE = vary(M.leather, { color: hex('#4f3421'), edge: hex('#a5764a') });
/** A line that winds around another one: the ornament of the north. */
const knot = (u: number, v: number): number =>
  max(0, 1 - abs(v - sin(u) * 0.55) / 0.26) + max(0, 1 - abs(v + sin(u) * 0.55) / 0.26);

/** An iron cap with a mask around the eyes, two horns, and mail over the neck. */
function helmet(): Sculpt {
  const s = new Sculptor();
  const cap = shape(
    (x, y, z) => {
      const up = max(0, y - 1.76);
      return (hypot(x / 0.13, (y - 1.735) / (0.15 + up * 0.12), (z + 0.004) / 0.15) - 1) * 0.12;
    },
    [0, 1.745, 0],
    0.18,
  );
  const iron = s.layer(M.steel, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => noise3(x * 40, y * 40, z * 40) * 0.0012,
    reliefMax: 0.002,
  });
  iron.add(intersect(shell(cap, 0.009), halfSpace([0, -1, 0], -1.757)), undefined, 0);
  // Two bows of iron cross on top.
  const bands = s.layer(BRONZE, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => -knot(atan2(z, y - 1.7) * 11, x / 0.0125) * 0.0028 * (abs(x) < 0.0125 ? 1 : 0),
    reliefMax: 0.004,
  });
  bands
    .add(
      intersect(
        shell(cap, 0.0155),
        intersect(box([0, 1.87, 0], [0.0145, 0.13, 0.3], 0.003), halfSpace([0, -1, 0], -1.757)),
      ),
      undefined,
      0,
    )
    .add(
      intersect(
        shell(cap, 0.0145),
        intersect(box([0, 1.87, 0.0], [0.3, 0.13, 0.0135], 0.003), halfSpace([0, -1, 0], -1.757)),
      ),
      undefined,
      0,
    )
    .add(intersect(shell(cap, 0.0165), box([0, 1.768, 0], [0.3, 0.0145, 0.3], 0.004)), undefined, 0)
    .add(capsule([0, 1.898, -0.002], [0, 1.925, -0.002], 0.0135, 0.006), undefined, 0.012);
  // The mask: rings around the eyes, and a guard for the nose
  const mask = s.layer(M.steel, { bone: 'head', stiff: true });
  mask
    .add(
      intersect(
        shape(
          (x, y, z) => {
            const q = abs(x);
            const eye = abs(hypot((q - 0.0345) / 1.16, y - 1.7) - 0.0285) - 0.0062;
            const surface = abs(hypot(x / 0.118, (z - 0.0) / 0.135) - 1) * 0.12 - 0.0062;
            return max(eye, surface) * 0.75;
          },
          [0, 1.7, 0.1],
          0.13,
        ),
        halfSpace([0, 0, -1], -0.06),
      ),
      undefined,
      0,
    )
    .add(
      place(box([0, 0, 0], [0.0095, 0.042, 0.0065], 0.004), [0, 1.713, 0.138], [-0.14, 0, 0]),
      undefined,
      0.008,
    );
  bands.add(capsule([-0.056, 1.738, 0.121], [0, 1.732, 0.142], 0.0062, 0.0075), undefined, 0.004);
  bands.add(capsule([0.056, 1.738, 0.121], [0, 1.732, 0.142], 0.0062, 0.0075), undefined, 0.004);
  // Horns. Everybody in the village has told them that no real warrior wears any.
  const horn = s.layer(vary(M.bone, { color: hex('#b7a27c'), edge: hex('#f2e8cf') }), {
    bone: 'head',
    stiff: true,
    relief: (x) => sin(abs(x) * 330) * 0.0016,
    reliefMax: 0.002,
  });
  for (const k of SIDES) {
    const path: [number, number, number][] = [
      [0.116 * k, 1.79, 0.004],
      [0.168 * k, 1.802, 0.01],
      [0.206 * k, 1.842, 0.018],
      [0.216 * k, 1.9, 0.026],
      [0.2 * k, 1.955, 0.032],
    ];
    for (let i = 0; i < 4; i++)
      horn.add(capsule(path[i], path[i + 1], 0.027 - i * 0.0058, 0.0212 - i * 0.0058), undefined, 0.008);
    bands.add(
      place(torus([0, 0, 0], 0.0275, 0.0085), [0.128 * k, 1.792, 0.005], [0, 0, 1.35 * k]),
      undefined,
      0,
    );
  }
  // Mail falls from the rim onto the shoulders.
  s.layer(MAIL, {
    relief: mailFolds,
    reliefMax: 0.004,
    weights: (_x, y) => [
      ['head', smoothstep(1.55, 1.64, y)],
      ['chest', 1 - smoothstep(1.55, 1.64, y)],
    ],
  }).add(
    shape(
      (x, y, z) => {
        const drop = max(0, 1.76 - y);
        const d =
          abs(hypot(x / (0.13 + drop * 0.17), (z + 0.006) / (0.146 + drop * 0.12)) - 1) * 0.13 - 0.0082;
        return max(d, y - 1.765, 1.53 + sin(atan2(x, z) * 9) * 0.008 - y, z - 0.028) * 0.85;
      },
      [0, 1.64, -0.04],
      0.24,
    ),
    undefined,
    0,
  );
  const studs = s.layer(M.steel, { bone: 'head', stiff: true });
  for (let i = 0; i < 12; i++)
    studs.add(sphere(onOval(((i + 0.5) / 12) * PI * 2, 1.768, 0.144, 0.164, -0.004), 0.0062), undefined, 0);
  return worn('scale-helmet', s, [-0.25, 1.5, -0.2], [0.25, 1.98, 0.19], 6200, 0.0056);
}

/** A shirt of scales with sleeves of mail, fur on the shoulders and a broad belt. */
function chest(): Sculpt {
  const s = new Sculptor();
  const plates = (x: number, y: number, z: number): number =>
    scales((atan2(x, z) / (PI * 2)) * 22, y * 21, 0.0105) + 0.0105;
  const shirt = s.layer(SCALE, { relief: plates, reliefMax: 0.011 });
  for (const t of torso(0.024)) shirt.add(t.shape, t.bone, t.k);
  s.layer(SCALE, { weights: legWeights(0.85), relief: plates, reliefMax: 0.011 }).add(
    skirt(0.755, 1.2),
    undefined,
    0,
  );
  for (const k of SIDES) {
    const { tag, arm, elbow } = joints(k);
    s.layer(MAIL, { relief: mailFolds, reliefMax: 0.004 })
      .add(sphere(add(arm, [0, 0.005, 0]), 0.101), `arm${tag}`, 0.05)
      .add(capsule(arm, mix(arm, elbow, 0.5), 0.089, 0.086), `arm${tag}`, 0.03);
    const cap = pauldron(k, 1.04, 2, 0.9);
    s.layer(HIDE, { bone: `arm${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 }).add(
      cap.plate,
      undefined,
      0,
    );
    s.layer(BRONZE, { bone: `arm${tag}`, stiff: true }).add(cap.rim, undefined, 0);
    // A ring for the arm: whoever gives it away has a friend.
    s.layer(BRONZE, { bone: `arm${tag}`, stiff: true }).add(
      band(arm, elbow, 0.76, 0.0735, 0.011, 0.0075),
      undefined,
      0,
    );
  }
  s.layer(PELT, {
    bone: 'chest',
    stiff: true,
    relief: furry(0.022),
    reliefMax: 0.021,
  }).add(
    shape(
      (x, y, z) => {
        const r = hypot(x / 1.42, (z + 0.014) / 1.04);
        const fall = 1.548 - max(0, r - 0.11) * 0.85 + (z < 0 ? 0.012 : -0.024);
        return (hypot(max(abs(r - 0.146) - 0.045, 0), y - fall) - 0.029) * 0.9;
      },
      [0, 1.52, 0],
      0.34,
    ),
    undefined,
    0,
  );
  const clasp = s.layer(BRONZE, {
    bone: 'chest',
    stiff: true,
    relief: (x, y) => -max(0, 1 - abs(sin(hypot(abs(x) - 0.075, y - 1.468) * 260)) / 0.5) * 0.002,
    reliefMax: 0.002,
  });
  for (const k of SIDES)
    clasp.add(
      place(ellipsoid([0, 0, 0], [0.03, 0.03, 0.012]), [0.075 * k, 1.462, 0.17], [-0.5, 0.35 * k, 0]),
      undefined,
      0,
    );
  for (let i = 0; i < 2; i++)
    clasp.add(
      capsule(
        [-0.065, 1.452 - i * 0.012, 0.183 - i * 0.002],
        [0.065, 1.452 - i * 0.012, 0.183 - i * 0.002],
        0.0036,
      ),
      undefined,
      0,
    );
  s.layer(HIDE, { bone: 'hips', stiff: true, relief: leatherGrain, reliefMax: 0.004 }).add(
    beltRing(1.025, 0.21, 0.176, 0.04, 0.011),
    undefined,
    0,
  );
  const buckle = s.layer(BRONZE, {
    bone: 'hips',
    stiff: true,
    relief: (x, y) => -knot(atan2(y - 1.025, x) * 4, (hypot(x, y - 1.025) - 0.034) / 0.014) * 0.0026,
    reliefMax: 0.005,
  });
  buckle.add(ellipsoid([0, 1.025, 0.186], [0.056, 0.056, 0.016]), undefined, 0);
  for (const k of SIDES)
    for (let i = 0; i < 3; i++)
      buckle.add(sphere(onOval((0.45 + i * 0.32) * k, 1.025, 0.222, 0.188), 0.0105), undefined, 0);
  return worn('scale-chest', s, [-0.47, 0.72, -0.3], [0.47, 1.66, 0.32], 11000, 0.0062);
}

/** Leather with bars of iron over the forearm, and a hand that knows a hammer. */
function gloves(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    const glove = s.layer(HIDE, { bone: `hand${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.1, [k, 0, 0])) glove.add(f, undefined, 0.008);
    s.layer(vary(HIDE, { color: hex('#3d2718') }), {
      bone,
      stiff: true,
      relief: leatherGrain,
      reliefMax: 0.004,
    }).add(
      shell(capsule(mix(elbow, hand, 0.26), mix(elbow, hand, 0.98), 0.066, 0.049), 0.0085),
      undefined,
      0,
    );
    const at = around(elbow, hand);
    // Eight narrow bars, held by two rings
    s.layer(M.steel, { bone, stiff: true }).add(
      shape(
        (x, y, z) => {
          const [angle, along] = at(x, y, z);
          const skin = capsule(elbow, hand, 0.0835, 0.052).d(x, y, z);
          const bar = abs(((angle / (PI / 4)) % 1) - 0.5 * Math.sign(angle || 1)) * (PI / 4) * 0.06 - 0.0085;
          return max(abs(skin) - 0.0072, bar, abs(along - 0.165) - 0.072) * 0.8;
        },
        mix(elbow, hand, 0.55),
        0.17,
      ),
      undefined,
      0,
    );
    s.layer(BRONZE, { bone, stiff: true })
      .add(band(elbow, hand, 0.36, 0.0785, 0.011, 0.0075), undefined, 0)
      .add(band(elbow, hand, 0.8, 0.0675, 0.0095, 0.0075), undefined, 0);
    s.layer(PELT, { bone, stiff: true, relief: furry(0.012, 1.3), reliefMax: 0.012 }).add(
      place(torus([0, 0, 0], 0.066, 0.0145), mix(elbow, hand, 0.24), [0, 0, 0.62 * k]),
      undefined,
      0,
    );
  }
  return worn('scale-gloves', s, [-0.68, 0.82, -0.14], [0.68, 1.27, 0.2], 6200, 0.006);
}

/** Woollen trousers. Leather bands cross from the ankle to the knee. */
function trousers(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee, foot } = joints(k);
    const wool = s.layer(WOOL, {
      relief: (x, y, z) => {
        const loose = smoothstep(0.56, 0.72, y);
        return (
          sin(y * 40 + sin(atan2(z, x - knee[0]) * 3) * 1.6) * 0.005 * loose +
          noise3(x * 20, y * 14, z * 20) * 0.006
        );
      },
      reliefMax: 0.011,
    });
    for (const l of limb(leg, knee, 0.124, 0.124, 0.09, [0.01 * k, 0, 0.012])) wool.add(l, `leg${tag}`, 0.05);
    for (const l of limb(knee, foot, 0.082, 0.085, 0.06, [0, 0, -0.018])) wool.add(l, `knee${tag}`, 0.03);
    s.layer(HIDE, { bone: `knee${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 }).add(
      ellipsoid(add(knee, [0, 0.0, 0.046]), [0.072, 0.082, 0.05]),
      undefined,
      0,
    );
    const wraps = s.layer(HIDE, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 3; i++) {
      const t = 0.24 + i * 0.15;
      wraps
        .add(
          place(torus([0, 0, 0], 0.094 - i * 0.004, 0.0072), mix(knee, foot, t), [0.36, 0, 0.1]),
          undefined,
          0,
        )
        .add(
          place(torus([0, 0, 0], 0.094 - i * 0.004, 0.0072), mix(knee, foot, t), [-0.36, 0, -0.1]),
          undefined,
          0,
        );
    }
  }
  return worn('scale-trousers', s, [-0.33, 0.12, -0.19], [0.33, 1.09, 0.23], 6000, 0.0068);
}

/** Turned leather with fur inside and iron on the toes. */
function boots(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const b = boot(foot, k, 1.13);
    const hide = s.layer(HIDE, {
      relief: (x, y, z) => leatherGrain(x, y, z) + sin(y * 90 + z * 24) * 0.0018 * smoothstep(0.05, 0.12, y),
      reliefMax: 0.006,
    });
    hide.add(capsule(mix(knee, foot, 0.55), add(foot, [0, 0.03, 0]), 0.093, 0.073), `knee${tag}`, 0.02);
    for (const u of b.upper) hide.add(u, `foot${tag}`, 0.03);
    s.layer(PELT, { bone: `knee${tag}`, stiff: true, relief: furry(0.016, 1.1), reliefMax: 0.015 }).add(
      place(torus([0, 0, 0], 0.087, 0.026), mix(knee, foot, 0.5), [0.05, 0, 0]),
      undefined,
      0,
    );
    s.layer(BRONZE, { bone: `knee${tag}`, stiff: true })
      .add(band(knee, foot, 0.68, 0.0935, 0.0085, 0.0065), undefined, 0)
      .add(sphere(add(mix(knee, foot, 0.68), [0.05 * k, 0, 0.085]), 0.0145), undefined, 0);
    s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([foot[0], 0.02, 0.05], [0.2, 0.02, 0.4], 0.004)),
      undefined,
      0,
    );
    const iron = s.layer(M.steel, { bone: `foot${tag}`, stiff: true });
    iron.add(intersect(shell(b.upper[2], 0.0065), halfSpace([0, 0, -1], -(foot[2] + 0.16))), undefined, 0);
    for (let i = 0; i < 3; i++)
      iron.add(
        sphere(add(foot, [(0.012 + (i - 1) * 0.03) * k, -0.052 - min(1, abs(i - 1)) * 0.004, 0.173]), 0.0068),
        undefined,
        0,
      );
  }
  return worn('scale-boots', s, [-0.32, -0.02, -0.17], [0.32, 0.4, 0.31], 5000);
}

export const MODELS = {
  'scale-helmet': helmet,
  'scale-chest': chest,
  'scale-gloves': gloves,
  'scale-trousers': trousers,
  'scale-boots': boots,
};
