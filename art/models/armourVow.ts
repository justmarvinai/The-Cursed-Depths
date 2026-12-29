import { smoothstep } from '../../src/shared/math.ts';
import type { V3 } from '../../src/shared/rigs.ts';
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
import { add, boot, fist, limb, mix, mul } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  band,
  frontPlate,
  joints,
  legWeights,
  mailFolds,
  pauldron,
  plateShape,
  SIDES,
  skirt,
  torso,
  worn,
} from '../parts/armour.ts';

/** What the Templar wears: pale steel, brass, and a vow that is written all over it. */
const { abs, hypot, max, min, PI, sin } = Math;

const PALE = vary(M.steel, { color: hex('#b4b9ba'), edge: hex('#ffffff'), rough: 0.33 });
const BRASS = vary(M.gold, { color: hex('#b58a3c') });
const MAIL = vary(M.darkSteel, {
  color: hex('#868d95'),
  rough: 0.42,
  wear: 0.5,
  crease: 0.9,
  detail: 'mail',
});

/** A cross with wide ends, `size` from its middle to every end. Below 0 is inside. */
const cross = (x: number, y: number, size: number): number => {
  const arm = (a: number, b: number): number =>
    max(abs(a) - size * (0.17 + (abs(b) / size) ** 2 * 0.24), abs(b) - size);
  return min(arm(x, y), arm(y, x));
};

/** A bucket of steel. Nobody has ever seen a face in it. */
function helmet(): Sculpt {
  const s = new Sculptor();
  const pot = shape(
    (x, y, z) => {
      const up = (y - 1.7) / 0.17;
      const r = 1 - max(0, up) ** 3 * 0.17 - max(0, -up) * 0.03;
      const nose = max(0, 1 - abs(x) / 0.05) * 0.016 * smoothstep(-0.02, 0.06, z);
      const wall = (hypot(x / (0.132 * r), (z - 0.004) / ((0.148 + nose) * r)) - 1) * 0.125;
      const top = y - 1.878 + (hypot(x, z) / 0.13) ** 2 * 0.018;
      return max(wall, top, 1.56 + max(0, -z) * 0.06 - y) * 0.9;
    },
    [0, 1.72, 0],
    0.23,
  );
  const steel = s.layer(PALE, { bone: 'head', stiff: true });
  const skin = intersect(shell(pot, 0.0085), halfSpace([0, -1, 0], -1.57));
  steel.add(skin, undefined, 0);
  for (const k of SIDES) steel.cut(box([0.044 * k, 1.708, 0.17], [0.036, 0.0062, 0.09], 0.002));
  for (const k of SIDES)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        if (k > 0 || i + j < 3)
          steel.cut(
            capsule(
              [k * (0.028 + i * 0.019), 1.662 - j * 0.019, 0.08],
              [k * (0.034 + i * 0.026), 1.662 - j * 0.019, 0.22],
              0.0042,
            ),
          );
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid([0, 1.7, 0.02], [0.104, 0.08, 0.112]),
    undefined,
    0,
  );
  // The cross runs from the top to the chin and along the slit.
  const brass = s.layer(BRASS, { bone: 'head', stiff: true });
  const front = halfSpace([0, 0, -1], -0.02);
  const lines = shape(
    (x, y) => {
      const down = max(abs(x) - 0.0095, 1.58 - y, y - 1.86);
      const across = max(abs(y - 1.7265) - 0.0065 - max(0, abs(x) - 0.05) * 0.09, abs(x) - 0.112);
      const under = max(abs(y - 1.6895) - 0.0052, abs(x) - 0.098);
      return min(down, across, under);
    },
    [0, 1.71, 0.1],
    0.24,
  );
  brass
    .add(intersect(intersect(shell(pot, 0.0135), lines), front), undefined, 0)
    .add(intersect(shell(pot, 0.0125), box([0, 1.584, 0], [0.3, 0.0095, 0.3], 0.003)), undefined, 0)
    .add(intersect(shell(pot, 0.012), box([0, 1.848, 0], [0.3, 0.0055, 0.3], 0.002)), undefined, 0);
  const rivets = s.layer(BRASS, { bone: 'head', stiff: true });
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * PI * 2;
    rivets.add(sphere([sin(a) * 0.139, 1.61, Math.cos(a) * 0.156 + 0.004], 0.0055), undefined, 0);
  }
  // A small crown of wings on both sides
  for (const k of SIDES)
    for (let i = 0; i < 3; i++) {
      const long = 0.105 - i * 0.02;
      brass.add(
        place(
          shape(
            (x, y, z) => {
              const t = max(0, min(1, y / long));
              const w = 0.0125 * (1 - t ** 3) + 0.002;
              return max(abs(z - t * t * -0.02) - w, abs(x) - 0.0042, -y, y - long) * 0.7;
            },
            [0, long / 2, 0],
            long * 0.75,
          ),
          [0.141 * k, 1.752 + i * 0.006, -0.012 - i * 0.02],
          [-0.5 - i * 0.35, 0, -0.16 * k],
        ),
        undefined,
        0.003,
      );
    }
  return worn('vow-helmet', s, [-0.2, 1.54, -0.19], [0.2, 1.94, 0.2], 6000, 0.0054);
}

/** A breastplate with a cross, a high guard for the neck, and round shoulders. */
function chest(): Sculpt {
  const s = new Sculptor();
  const mail = s.layer(MAIL, { relief: mailFolds, reliefMax: 0.004 });
  for (const t of torso(0.01)) mail.add(t.shape, t.bone, t.k);
  s.layer(MAIL, { weights: legWeights(0.85), relief: mailFolds, reliefMax: 0.004 }).add(
    skirt(0.79),
    undefined,
    0,
  );
  const area = subtract(
    subtract(box([0, 1.31, 0], [0.24, 0.2, 0.3], 0.07), sphere([0.205, 1.525, 0.02], 0.105)),
    sphere([-0.205, 1.525, 0.02], 0.105),
  );
  s.layer(PALE, { bone: 'chest', stiff: true }).add(
    intersect(shell(inflate(plateShape, 0.007), 0.011), area),
    undefined,
    0,
  );
  const brass = s.layer(BRASS, { bone: 'chest', stiff: true });
  brass
    .add(
      intersect(
        shell(inflate(plateShape, 0.012), 0.0095),
        shape((x, y, z) => max(cross(x, (y - 1.29) * 0.82, 0.082), -z) * 0.8, [0, 1.29, 0.12], 0.2),
      ),
      undefined,
      0,
    )
    .add(
      intersect(shell(inflate(plateShape, 0.009), 0.0135), box([0, 1.122, 0], [0.3, 0.0105, 0.3], 0.004)),
      undefined,
      0,
    );
  s.layer(vary(M.redCloth, { color: hex('#7fd0e8'), glow: 0.55, rough: 0.15, detail: 'none' }), {
    bone: 'chest',
    stiff: true,
  }).add(ellipsoid([0, 1.29, 0.206], [0.0165, 0.0165, 0.012]), undefined, 0);
  // Three plates over the belly
  const belly = s.layer(PALE, { bone: 'spine', stiff: true });
  for (let i = 0; i < 3; i++)
    belly.add(
      intersect(
        shell(ellipsoid([0, 1.1 - i * 0.041, 0.004], [0.178 + i * 0.008, 0.14, 0.149 + i * 0.006]), 0.008),
        box([0, 1.094 - i * 0.041, 0], [0.3, 0.0235, 0.3], 0.004),
      ),
      undefined,
      0,
    );
  // The guard around the neck stands higher on the left: that is where the blows come from.
  const collar = shape(
    (x, y, z) => {
      const r = 0.152 + (y - 1.5) * 0.3;
      const high = 1.575 + x * 0.22 - max(0, z) * 0.4;
      return max(abs((hypot(x / 1.14, (z + 0.01) / 1.02) - r) * 0.88) - 0.009, y - high, 1.47 - y);
    },
    [0, 1.54, 0],
    0.26,
  );
  s.layer(PALE, { bone: 'chest', stiff: true }).add(collar, undefined, 0);
  brass.add(
    shape(
      (x, y, z) => max(collar.d(x, y, z) - 0.004, 1.562 + x * 0.22 - max(0, z) * 0.4 - y),
      collar.c,
      collar.r,
    ),
    undefined,
    0,
  );
  for (const k of SIDES) {
    const { tag, arm, elbow } = joints(k);
    s.layer(MAIL, { relief: mailFolds, reliefMax: 0.004 }).add(
      capsule(arm, mix(arm, elbow, 0.62), 0.088, 0.082),
      `arm${tag}`,
      0.03,
    );
    const big = pauldron(k, 1.16, 4, 1.1);
    s.layer(PALE, { bone: `arm${tag}`, stiff: true }).add(big.plate, undefined, 0);
    s.layer(BRASS, { bone: `arm${tag}`, stiff: true }).add(big.rim, undefined, 0);
    // A round shield before the armpit
    const at: V3 = [0.178 * k, 1.405, 0.158];
    s.layer(PALE, { bone: 'chest', stiff: true }).add(
      place(ellipsoid([0, 0, 0], [0.054, 0.054, 0.013]), at, [-0.1, 0.5 * k, 0]),
      undefined,
      0,
    );
    brass
      .add(place(torus([0, 0, 0], 0.052, 0.006), at, [PI / 2 - 0.1, 0, -0.5 * k]), undefined, 0)
      .add(sphere(add(at, [0.007 * k, 0, 0.014]), 0.0115), undefined, 0);
  }
  return worn('vow-chest', s, [-0.49, 0.75, -0.3], [0.49, 1.7, 0.3], 10500, 0.0062);
}

/** Gauntlets with a wide cuff. A word is engraved on every finger. */
function gloves(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    s.layer(PALE, { bone, stiff: true })
      .add(shell(capsule(mix(elbow, hand, 0.24), mix(elbow, hand, 0.72), 0.069, 0.058), 0.0085), undefined, 0)
      // Like an hourglass
      .add(shell(capsule(mix(elbow, hand, 0.5), mix(elbow, hand, 0.9), 0.092, 0.053), 0.0078), undefined, 0)
      .cut(ellipsoid(mix(elbow, hand, 0.26), [0.099, 0.055, 0.099]))
      .add(ellipsoid(add(elbow, [0.03 * k, 0.004, -0.024]), [0.058, 0.064, 0.056]), undefined, 0);
    s.layer(BRASS, { bone, stiff: true })
      .add(band(elbow, hand, 0.45, 0.096, 0.0065, 0.0092), undefined, 0)
      .add(band(elbow, hand, 0.86, 0.065, 0.0075, 0.0085), undefined, 0)
      .add(sphere(add(elbow, [0.078 * k, 0.006, -0.03]), 0.0135), undefined, 0);
    const glove = s.layer(M.darkLeather, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.09, [k, 0, 0])) glove.add(f, undefined, 0.008);
    const steel = s.layer(PALE, { bone: `hand${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      steel.add(
        ellipsoid(add(add(hand, mul(down, 0.012 + i * 0.03)), [0.034 * k, 0, 0.009]), [0.026, 0.026, 0.052]),
        undefined,
        0,
      );
    for (let i = 0; i < 4; i++) {
      const g = 0.047 - i * 0.03;
      const at = add(add(hand, mul(down, 0.092)), [0.028 * k, g * 0.28, g]);
      steel
        .add(ellipsoid(at, [0.0215, 0.0195, 0.0152]), undefined, 0)
        .add(
          ellipsoid(add(add(at, mul(down, 0.028)), [-0.01 * k, 0, 0]), [0.0205, 0.0165, 0.0142]),
          undefined,
          0,
        );
    }
  }
  return worn('vow-gloves', s, [-0.7, 0.8, -0.16], [0.7, 1.31, 0.2], 6600, 0.006);
}

/** Mail over the legs, plates in front of the thighs and shins, and brass knees. */
function trousers(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee, foot } = joints(k);
    const mail = s.layer(MAIL, { relief: mailFolds, reliefMax: 0.004 });
    for (const l of limb(leg, knee, 0.118, 0.112, 0.079, [0.008 * k, 0, 0.012]))
      mail.add(l, `leg${tag}`, 0.05);
    for (const l of limb(knee, foot, 0.077, 0.086, 0.06, [0, 0, -0.018])) mail.add(l, `knee${tag}`, 0.03);
    const [top, low] = [mix(leg, knee, 0.26), mix(leg, knee, 0.82)];
    s.layer(PALE, { bone: `leg${tag}`, stiff: true })
      .add(frontPlate(top, low, 0.132, 0.1, 0.009, 0.03), undefined, 0)
      .add(capsule(add(top, [0, 0.01, 0.136]), add(low, [0, 0, 0.104]), 0.0085, 0.007), undefined, 0.012);
    s.layer(BRASS, { bone: `leg${tag}`, stiff: true }).add(
      intersect(band(leg, knee, 0.84, 0.107, 0.0075, 0.008), halfSpace([0, 0, -1], 0.02)),
      undefined,
      0,
    );
    s.layer(PALE, { bone: `knee${tag}`, stiff: true }).add(
      ellipsoid(add(knee, [0, 0.006, 0.046]), [0.075, 0.082, 0.055]),
      undefined,
      0,
    );
    s.layer(BRASS, { bone: `knee${tag}`, stiff: true })
      .add(
        intersect(
          shell(ellipsoid(add(knee, [0, 0.006, 0.046]), [0.079, 0.086, 0.059]), 0.006),
          shape((x, y) => cross(x - knee[0], y - knee[1] - 0.006, 0.05), add(knee, [0, 0, 0.09]), 0.09),
        ),
        undefined,
        0,
      )
      .add(ellipsoid(add(knee, [0.083 * k, 0.002, 0.022]), [0.0115, 0.044, 0.042]), undefined, 0);
  }
  return worn('vow-trousers', s, [-0.33, 0.12, -0.17], [0.33, 1.09, 0.23], 6400);
}

/** Round shin armour and shoes of narrow plates. */
function boots(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const [top, low] = [mix(knee, foot, 0.28), mix(knee, foot, 0.84)];
    s.layer(PALE, { bone: `knee${tag}`, stiff: true })
      .add(shell(capsule(top, low, 0.097, 0.075), 0.009), undefined, 0)
      .cut(halfSpace([0, -1, 0], -(top[1] + 0.05)));
    s.layer(BRASS, { bone: `knee${tag}`, stiff: true })
      .add(band(knee, foot, 0.25, 0.1, 0.0085, 0.0095), undefined, 0)
      .add(band(knee, foot, 0.86, 0.083, 0.0075, 0.009), undefined, 0)
      .add(capsule(add(top, [0, 0.0, 0.104]), add(low, [0, 0, 0.083]), 0.0068, 0.0055), undefined, 0);
    const b = boot(foot, k, 1.08);
    const inner = s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true });
    for (const u of b.upper) inner.add(u, undefined, 0.03);
    inner.add(intersect(b.sole[0], box([foot[0], 0.018, 0.06], [0.2, 0.018, 0.4], 0.004)), undefined, 0);
    const shoe = s.layer(PALE, { bone: `foot${tag}`, stiff: true });
    for (let i = 0; i < 6; i++) {
      const z = foot[2] + 0.02 + i * 0.035;
      shoe.add(
        intersect(
          shell(
            ellipsoid([foot[0] + 0.004 * k * i, 0.045, z], [0.079 - i * 0.003, 0.082 - i * 0.0075, 0.056]),
            0.0075,
          ),
          intersect(
            halfSpace([0, -1, 0], -0.026),
            shape((_x, _y, pz) => max(z - 0.012 - pz, pz - z - 0.09), [foot[0], 0.05, z + 0.04], 0.2),
          ),
        ),
        undefined,
        0,
      );
    }
    // Round toes: a Templar kicks doors in.
    shoe.add(
      intersect(
        ellipsoid([foot[0] + 0.02 * k, 0.045, foot[2] + 0.212], [0.062, 0.042, 0.05]),
        halfSpace([0, -1, 0], -0.018),
      ),
      undefined,
      0.008,
    );
    shoe.add(ellipsoid([foot[0], 0.075, foot[2] - 0.045], [0.068, 0.06, 0.05]), undefined, 0);
    s.layer(BRASS, { bone: `foot${tag}`, stiff: true }).add(
      intersect(
        shell(ellipsoid([foot[0] + 0.02 * k, 0.045, foot[2] + 0.212], [0.064, 0.044, 0.052]), 0.005),
        box([foot[0], 0.045, foot[2] + 0.2], [0.1, 0.05, 0.006], 0.002),
      ),
      undefined,
      0,
    );
  }
  return worn('vow-boots', s, [-0.31, -0.02, -0.17], [0.31, 0.48, 0.3], 6000);
}

export const MODELS = {
  'vow-helmet': helmet,
  'vow-chest': chest,
  'vow-gloves': gloves,
  'vow-trousers': trousers,
  'vow-boots': boots,
};
