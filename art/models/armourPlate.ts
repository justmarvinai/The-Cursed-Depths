import { noise3 } from '../../src/shared/noise.ts';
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
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, mix, mul, sub } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { band, frontPlate, joints, pauldron, plateShape, SIDES, worn } from '../parts/armour.ts';

const { abs, atan2, hypot, max, sin, PI } = Math;

/** A closed helmet with a pointed visor and a red crest. */
function helmet(): Sculpt {
  const s = new Sculptor();
  const skull = ellipsoid([0, 1.735, 0.002], [0.137, 0.162, 0.158]);
  const visor = shape(
    (x, y, z) => {
      const nose = max(0, 1 - abs(x) / 0.1) * 0.05;
      const low = max(0, 1.66 - y);
      return (hypot(x / 0.122, (y - 1.69) / 0.125, (z - 0.045) / (0.132 + nose - low * 0.3)) - 1) * 0.105;
    },
    [0, 1.69, 0.06],
    0.2,
  );
  const front = halfSpace([0, 0.1, -1], 0.13);
  const slit = box([0, 1.728, 0.2], [0.086, 0.0075, 0.09], 0.003);
  s.layer(M.steel, { bone: 'head', stiff: true })
    .add(intersect(shell(skull, 0.009), halfSpace([0, -1, 0], -1.6)), undefined, 0)
    .add(
      shape(
        (x, y, z) =>
          max(abs(x) - 0.008, abs(hypot(y - 1.72, (z + 0.002) * 0.98) - 0.176) - 0.02, 1.76 - y - z * 0.4),
        [0, 1.74, 0],
        0.24,
      ),
      undefined,
      0.01,
    )
    .cut(intersect(visor, front));
  const mask = s.layer(M.steel, { bone: 'head', stiff: true });
  mask.add(intersect(shell(visor, 0.009), front), undefined, 0).cut(slit);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++)
      for (const k of SIDES)
        mask.cut(
          capsule(
            [k * (0.03 + i * 0.019), 1.655 - j * 0.02, 0.1],
            [k * (0.034 + i * 0.024), 1.655 - j * 0.02, 0.3],
            0.0048,
          ),
        );
  // The eyes in the dark behind the slit
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid([0, 1.72, 0.05], [0.1, 0.06, 0.1]),
    undefined,
    0,
  );
  const gold = s.layer(M.gold, { bone: 'head', stiff: true });
  gold
    .add(
      intersect(shell(visor, 0.0125), intersect(front, box([0, 1.747, 0.1], [0.2, 0.0055, 0.2], 0.002))),
      undefined,
      0,
    )
    .add(intersect(shell(skull, 0.013), box([0, 1.608, 0], [0.3, 0.009, 0.3], 0.003)), undefined, 0);
  for (const k of SIDES) gold.add(ellipsoid([k * 0.137, 1.73, 0.03], [0.014, 0.025, 0.025]), undefined, 0);
  // Neck plates, one over the other
  const neck = s.layer(M.darkSteel, { bone: 'head', stiff: true });
  for (let i = 0; i < 3; i++)
    neck.add(
      intersect(
        shell(
          ellipsoid([0, 1.65 - i * 0.026, -0.016 - i * 0.012], [0.142 + i * 0.008, 0.1, 0.152 + i * 0.006]),
          0.007,
        ),
        intersect(box([0, 1.61 - i * 0.026, -0.12], [0.2, 0.017, 0.13], 0.004), halfSpace([0, 0, 1], 0.0)),
      ),
      undefined,
      0,
    );
  // The crest: horsehair that falls back over the neck
  const hair = (y: number, z: number): [number, number] => {
    const a = atan2(y - 1.7, z + 0.01);
    return [a < -PI / 2 ? a + PI * 2 : a, hypot(y - 1.7, z + 0.01)];
  };
  s.layer(vary(M.redCloth, { wear: 0.7, crease: 0.9, vary: 0.6 }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => {
      const [a, r] = hair(y, z);
      const strands = sin(r * 420 + sin(x * 210) * 1.4 + noise3(a * 5, x * 30, 0) * 5) * 0.0028;
      return strands + noise3(a * 13, x * 40, 4) * 0.012 * Math.min(1, max(0, (r - 0.2) / 0.03));
    },
    reliefMax: 0.014,
  }).add(
    shape(
      (x, y, z) => {
        const [a, r] = hair(y, z);
        const t = (a - 0.95) / 2.5;
        const grow = Math.min(1, 0.45 + max(0, t) * 1.3);
        const oval =
          (hypot(x / (0.017 + 0.012 * grow), (r - 0.196 - 0.012 * grow) / (0.034 * grow)) - 1) * 0.017;
        return max(oval, (0.95 - a) * 0.2, (a - 3.45) * 0.2) * 0.8;
      },
      [0, 1.74, -0.03],
      0.3,
    ),
    undefined,
    0,
  );
  return worn('plate-helmet', s, [-0.19, 1.52, -0.29], [0.19, 1.97, 0.26], 5600);
}

/** The Guardian: a flat-topped great helm with a golden cross, wings and light behind the slits. */
function guardian(): Sculpt {
  const s = new Sculptor();
  const drum = shape(
    (x, y, z) => {
      const r = 0.142 - max(0, y - 1.76) * 0.16 - max(0, 1.66 - y) * 0.05;
      const wall = (hypot(x / 0.96, (z - 0.012) / 1.12) - r) * 0.92;
      const top = y - 1.885 - (0.142 - Math.min(0.142, hypot(x, z - 0.012))) * 0.14;
      return max(wall, top) + 0.006 * max(0, 1 - max(abs(wall), abs(top)) / 0.02);
    },
    [0, 1.72, 0.01],
    0.26,
  );
  const slit = shape(
    (x, y, z) => max(abs(y - 1.727 - abs(x) * 0.08) - 0.0085, abs(abs(x) - 0.056) - 0.044, -z),
    [0, 1.727, 0.15],
    0.2,
  );
  const wall = intersect(shell(drum, 0.0095), halfSpace([0, -1, 0.12], -1.585));
  const helm = s.layer(M.steel, { bone: 'head', stiff: true });
  helm.add(wall, undefined, 0).cut(slit);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      for (const k of SIDES)
        helm.cut(
          capsule(
            [k * (0.034 + i * 0.022), 1.675 - j * 0.023, 0.1],
            [k * (0.04 + i * 0.028), 1.675 - j * 0.023, 0.3],
            0.005,
          ),
        );
  const gold = s.layer(M.gold, { bone: 'head', stiff: true });
  const front = halfSpace([0, 0, -1], -0.05);
  gold
    .add(
      intersect(shell(drum, 0.014), intersect(box([0, 1.744, 0.2], [0.0115, 0.146, 0.2], 0.003), front)),
      undefined,
      0,
    )
    .add(
      intersect(
        shell(drum, 0.014),
        intersect(
          shape((x, y) => max(abs(abs(y - 1.727 - abs(x) * 0.08) - 0.0155) - 0.0065), [0, 1.727, 0.1], 0.3),
          front,
        ),
      ),
      undefined,
      0,
    )
    .add(intersect(shell(drum, 0.0145), box([0, 1.878, 0], [0.3, 0.012, 0.3], 0.003)), undefined, 0)
    .add(intersect(shell(drum, 0.0145), box([0, 1.602, 0], [0.3, 0.009, 0.3], 0.003)), undefined, 0);
  // Three golden feathers on each side
  for (const k of SIDES)
    for (let i = 0; i < 3; i++) {
      const long = 0.2 - i * 0.045;
      const feather = extrude(
        [
          [-0.016, 0],
          [0.018, 0.004],
          [0.026, long * 0.6],
          [0.004, long],
          [-0.018, long * 0.66],
        ],
        0.0075,
        0.016,
      );
      gold.add(
        place(
          place(feather, [0, 0, 0], [0, PI / 2, 0]),
          [k * (0.15 + i * 0.006), 1.735 - i * 0.016, 0.012 - i * 0.018],
          [-0.5 - i * 0.36, 0, -0.2 * k],
        ),
        undefined,
        0,
      );
    }
  for (const k of SIDES) gold.add(ellipsoid([k * 0.148, 1.722, 0.018], [0.013, 0.027, 0.027]), undefined, 0);
  s.layer(vary(M.flame, { color: hex('#bfe4ff'), glow: 3.2 }), { bone: 'head', stiff: true }).add(
    intersect(
      shell(ellipsoid([0, 1.727, 0.02], [0.112, 0.05, 0.13]), 0.006),
      box([0, 1.727, 0.15], [0.09, 0.02, 0.1]),
    ),
    undefined,
    0,
  );
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid([0, 1.7, 0.01], [0.11, 0.12, 0.12]),
    undefined,
    0,
  );
  return worn('helm-of-the-guardian', s, [-0.22, 1.55, -0.24], [0.22, 1.98, 0.21], 5200);
}

/** Breastplate, belly plates, a high collar and two great shoulder pieces. */
function chest(): Sculpt {
  const s = new Sculptor();
  const area = subtract(
    subtract(
      intersect(box([0, 1.3, 0], [0.3, 0.19, 0.3]), box([0, 1.33, 0], [0.24, 0.24, 0.3], 0.08)),
      sphere([0.2, 1.52, 0.02], 0.1),
    ),
    sphere([-0.2, 1.52, 0.02], 0.1),
  );
  s.layer(M.steel, { bone: 'chest', stiff: true }).add(
    intersect(shell(plateShape, 0.011), area),
    undefined,
    0,
  );
  s.layer(M.gold, { bone: 'chest', stiff: true })
    .add(intersect(shell(plateShape, 0.017), box([0, 1.128, 0], [0.3, 0.011, 0.3], 0.004)), undefined, 0)
    .add(intersect(shell(plateShape, 0.0165), box([0, 1.31, 0.2], [0.008, 0.19, 0.16], 0.002)), undefined, 0)
    .add(
      intersect(
        shell(plateShape, 0.0165),
        shape((x, y, z) => max(abs(y - 1.335 + abs(x) * 0.6) - 0.0085, -z) * 0.8, [0, 1.3, 0.1], 0.3),
      ),
      undefined,
      0,
    );
  const belly = s.layer(M.darkSteel, { bone: 'spine', stiff: true });
  for (let i = 0; i < 3; i++)
    belly.add(
      intersect(
        shell(ellipsoid([0, 1.1 - i * 0.043, 0.004], [0.174 + i * 0.008, 0.14, 0.144 + i * 0.006]), 0.009),
        box([0, 1.095 - i * 0.043, 0], [0.3, 0.025, 0.3], 0.004),
      ),
      undefined,
      0,
    );
  // The collar guards the neck from the sides
  const collar = shape(
    (x, y, z) => {
      const r = 0.15 + (y - 1.5) * 0.22;
      const high = 1.6 - max(0, z) * 0.75 + abs(x) * 0.12;
      return max(abs((hypot(x / 1.12, (z + 0.01) / 1.02) - r) * 0.9) - 0.009, y - high, 1.47 - y);
    },
    [0, 1.54, 0],
    0.25,
  );
  s.layer(M.steel, { bone: 'chest', stiff: true }).add(collar, undefined, 0);
  s.layer(M.gold, { bone: 'chest', stiff: true }).add(
    shape(
      (x, y, z) => max(collar.d(x, y, z) - 0.004, 1.588 - max(0, z) * 0.75 + abs(x) * 0.12 - y),
      collar.c,
      collar.r,
    ),
    undefined,
    0,
  );
  for (const k of SIDES) {
    const tag = k > 0 ? 'L' : 'R';
    const big = pauldron(k, 1.2, 3, 1.35);
    s.layer(M.steel, { bone: `arm${tag}`, stiff: true }).add(big.plate, undefined, 0);
    s.layer(M.gold, { bone: `arm${tag}`, stiff: true }).add(big.rim, undefined, 0);
  }
  return worn('plate-chest', s, [-0.5, 0.94, -0.28], [0.5, 1.71, 0.28], 11000, 0.0052);
}

/** Elbow plates, arm guards and gauntlets with moving fingers. */
function gloves(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    s.layer(M.steel, { bone, stiff: true })
      .add(
        subtract(
          ellipsoid(add(elbow, [0.012 * k, 0.004, -0.018]), [0.07, 0.074, 0.07]),
          halfSpace([0, 0, -1], -0.02),
        ),
        undefined,
        0,
      )
      .add(ellipsoid(add(elbow, [0.062 * k, 0.01, -0.02]), [0.016, 0.052, 0.052]), undefined, 0)
      .add(shell(capsule(mix(elbow, hand, 0.28), mix(elbow, hand, 0.78), 0.068, 0.056), 0.009), undefined, 0)
      // The cuff opens like a bell
      .add(shell(capsule(mix(elbow, hand, 0.66), mix(elbow, hand, 0.94), 0.08, 0.055), 0.0075), undefined, 0)
      .cut(ellipsoid(mix(elbow, hand, 0.44), [0.079, 0.05, 0.079]));
    s.layer(M.gold, { bone, stiff: true })
      .add(place(torus([0, 0, 0], 0.069, 0.0085), mix(elbow, hand, 0.27), [0, 0, k * 0.5]), undefined, 0)
      .add(band(elbow, hand, 0.68, 0.082, 0.007, 0.0085), undefined, 0)
      .add(sphere(add(elbow, [0.08 * k, 0.01, -0.02]), 0.014), undefined, 0);
    const glove = s.layer(M.darkLeather, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.1, [k, 0, 0])) glove.add(f, undefined, 0.008);
    const steel = s.layer(M.steel, { bone: `hand${tag}`, stiff: true });
    steel
      .add(
        ellipsoid(add(add(hand, mul(down, 0.02)), [0.032 * k, 0, 0.008]), [0.026, 0.03, 0.05]),
        undefined,
        0,
      )
      .add(
        ellipsoid(add(add(hand, mul(down, 0.055)), [0.036 * k, 0, 0.012]), [0.024, 0.028, 0.052]),
        undefined,
        0,
      );
    for (let i = 0; i < 4; i++) {
      const g = 0.047 - i * 0.03;
      const at = add(add(hand, mul(down, 0.088)), [0.028 * k, g * 0.28, g]);
      steel
        .add(ellipsoid(at, [0.0215, 0.02, 0.0155]), undefined, 0)
        .add(
          ellipsoid(add(add(at, mul(down, 0.028)), [-0.01 * k, 0, 0]), [0.021, 0.017, 0.0145]),
          undefined,
          0,
        );
    }
  }
  return worn('plate-gloves', s, [-0.7, 0.8, -0.16], [0.7, 1.31, 0.2], 6500);
}

/** Hip plates, thigh plates and winged knees. */
function trousers(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee } = joints(k);
    const tasset = s.layer(M.steel, { bone: `leg${tag}`, stiff: true });
    const edge = s.layer(M.gold, { bone: `leg${tag}`, stiff: true });
    for (let i = 0; i < 3; i++) {
      const at: [number, number, number] = [k * (0.204 + i * 0.026), 0.93 - i * 0.068, 0.035];
      const cap = intersect(
        shell(ellipsoid([0, 0, 0], [0.05, 0.2, 0.132 - i * 0.008]), 0.008),
        intersect(
          box([k * 0.04, 0, 0], [0.04, 0.047, 0.119 - i * 0.008], 0.014),
          halfSpace([-k, 0, 0], -0.012),
        ),
      );
      tasset.add(place(cap, sub(at, [k * 0.04, 0, 0]), [0, 0, k * 0.24]), undefined, 0);
      const low = intersect(
        shell(ellipsoid([0, 0, 0], [0.052, 0.2, 0.134 - i * 0.008]), 0.0105),
        intersect(
          box([k * 0.04, -0.04, 0], [0.05, 0.007, 0.116 - i * 0.008], 0.003),
          halfSpace([-k, 0, 0], -0.012),
        ),
      );
      edge.add(place(low, sub(at, [k * 0.04, 0, 0]), [0, 0, k * 0.24]), undefined, 0);
    }
    const [top, low] = [mix(leg, knee, 0.28), mix(leg, knee, 0.84)];
    tasset
      .add(frontPlate(top, low, 0.133, 0.1, 0.0095, 0.05), undefined, 0)
      .add(capsule(add(top, [0, 0.02, 0.138]), add(low, [0, 0, 0.105]), 0.009, 0.007), undefined, 0.012);
    edge.add(
      intersect(band(leg, knee, 0.86, 0.106, 0.008, 0.0085), halfSpace([0, 0, -1], 0.035)),
      undefined,
      0,
    );
    s.layer(M.darkLeather, { bone: `leg${tag}`, stiff: true }).add(
      band(leg, knee, 0.55, 0.127, 0.012, 0.006),
      undefined,
      0,
    );
    s.layer(M.steel, { bone: `knee${tag}`, stiff: true })
      .add(ellipsoid(add(knee, [0, 0.008, 0.045]), [0.073, 0.082, 0.056]), undefined, 0)
      .add(
        capsule(add(knee, [0, 0.058, 0.086]), add(knee, [0, -0.055, 0.092]), 0.013, 0.008),
        undefined,
        0.012,
      )
      .add(ellipsoid(add(knee, [0.082 * k, 0.002, 0.022]), [0.013, 0.058, 0.056]), undefined, 0.01);
    const plates = s.layer(M.darkSteel, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 2; i++)
      plates.add(
        intersect(
          shell(ellipsoid(add(knee, [0, -0.07 - i * 0.026, 0.02]), [0.083 - i * 0.004, 0.08, 0.075]), 0.007),
          intersect(
            box(add(knee, [0, -0.072 - i * 0.026, 0.06]), [0.1, 0.017, 0.07], 0.003),
            halfSpace([0, 0, -1], -0.03),
          ),
        ),
        undefined,
        0,
      );
    s.layer(M.gold, { bone: `knee${tag}`, stiff: true }).add(
      sphere(add(knee, [0.095 * k, 0.002, 0.022]), 0.013),
      undefined,
      0,
    );
  }
  return worn('plate-trousers', s, [-0.34, 0.36, -0.16], [0.34, 1.04, 0.22], 6500);
}

/** Closed shin armour and pointed iron shoes. */
function boots(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const [top, low] = [mix(knee, foot, 0.26), mix(knee, foot, 0.82)];
    s.layer(M.steel, { bone: `knee${tag}`, stiff: true })
      .add(shell(capsule(top, low, 0.096, 0.076), 0.009), undefined, 0)
      .add(capsule(add(top, [0, 0.03, 0.1]), add(low, [0, -0.01, 0.082]), 0.011, 0.008), undefined, 0.014)
      .cut(halfSpace([0, -1, 0], -(top[1] + 0.05)));
    s.layer(M.gold, { bone: `knee${tag}`, stiff: true })
      .add(band(knee, foot, 0.24, 0.099, 0.008, 0.0095), undefined, 0)
      .add(band(knee, foot, 0.84, 0.083, 0.008, 0.009), undefined, 0);
    s.layer(M.darkLeather, { bone: `knee${tag}`, stiff: true }).add(
      band(knee, foot, 0.55, 0.095, 0.011, 0.006),
      undefined,
      0,
    );
    const b = boot(foot, k, 1.08);
    const inner = s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true });
    for (const u of b.upper) inner.add(u, undefined, 0.03);
    inner.add(intersect(b.sole[0], box([foot[0], 0.018, 0.06], [0.2, 0.018, 0.4], 0.004)), undefined, 0);
    const shoe = s.layer(M.steel, { bone: `foot${tag}`, stiff: true });
    for (let i = 0; i < 5; i++) {
      const z = foot[2] + 0.03 + i * 0.04;
      const r = 0.079 - i * 0.004;
      shoe.add(
        intersect(
          shell(ellipsoid([foot[0] + 0.004 * k * i, 0.045, z], [r, 0.082 - i * 0.008, 0.06]), 0.0075),
          intersect(
            halfSpace([0, -1, 0], -0.026),
            shape((_x, _y, pz) => max(z - 0.012 - pz, pz - z - 0.1), [foot[0], 0.05, z + 0.04], 0.2),
          ),
        ),
        undefined,
        0,
      );
    }
    shoe.add(
      intersect(
        capsule(
          [foot[0] + 0.018 * k, 0.045, foot[2] + 0.2],
          [foot[0] + 0.02 * k, 0.034, foot[2] + 0.275],
          0.05,
          0.012,
        ),
        halfSpace([0, -1, 0], -0.02),
      ),
      undefined,
      0.01,
    );
    shoe.add(ellipsoid([foot[0], 0.075, foot[2] - 0.045], [0.068, 0.06, 0.05]), undefined, 0);
  }
  return worn('plate-boots', s, [-0.31, -0.02, -0.17], [0.31, 0.5, 0.34], 6000);
}

export const MODELS = {
  'plate-helmet': helmet,
  'helm-of-the-guardian': guardian,
  'plate-chest': chest,
  'plate-gloves': gloves,
  'plate-trousers': trousers,
  'plate-boots': boots,
};
