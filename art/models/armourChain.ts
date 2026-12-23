import { smoothstep } from '../../src/shared/math.ts';
import { noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  inflate,
  intersect,
  place,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix, mul } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  band,
  faceOpening,
  joints,
  leatherGrain,
  legWeights,
  mailFolds,
  onOval,
  pauldron,
  plateShape,
  SIDES,
  skirt,
  slab,
  torso,
  worn,
} from '../parts/armour.ts';

const { sin } = Math;
/** Rings of iron, rubbed bright where they move. */
const MAIL = vary(M.darkSteel, {
  color: hex('#7c828b'),
  rough: 0.42,
  wear: 0.5,
  crease: 0.9,
  detail: 'mail',
});

/** A mail coif under a steel cap with a nose guard. */
function helmet(): Sculpt {
  const s = new Sculptor();
  const coif = ellipsoid([0, 1.71, 0.008], [0.13, 0.17, 0.148]);
  s.layer(MAIL, {
    relief: mailFolds,
    reliefMax: 0.004,
    weights: (_x, y) => [
      ['head', smoothstep(1.55, 1.63, y)],
      ['chest', 1 - smoothstep(1.55, 1.63, y)],
    ],
  })
    .add(shell(coif, 0.01), undefined, 0)
    .add(shell(capsule([0, 1.64, 0], [0, 1.54, -0.004], 0.118, 0.142), 0.01), undefined, 0.02)
    .cut(faceOpening)
    .cut(halfSpace([0, 1, 0], 1.54));
  const cap = ellipsoid([0, 1.745, 0.01], [0.139, 0.142, 0.158]);
  s.layer(M.steel, { bone: 'head', stiff: true })
    .add(intersect(shell(cap, 0.009), halfSpace([0, -1, 0], -1.762)), undefined, 0)
    .add(slab([0, 1.728, 0.172], [0.011, 0.052, 0.007], [-0.1, 0, 0]), undefined, 0.01)
    .add(capsule([0, 1.885, 0.01], [0, 1.925, 0.005], 0.017, 0.006), undefined, 0.02);
  const gold = s.layer(M.gold, { bone: 'head', stiff: true });
  gold.add(intersect(shell(cap, 0.0125), box([0, 1.772, 0], [0.3, 0.013, 0.3], 0.003)), undefined, 0);
  gold.add(
    intersect(
      shell(cap, 0.0125),
      intersect(box([0, 1.85, 0], [0.009, 0.1, 0.3]), halfSpace([0, -1, 0], -1.765)),
    ),
    undefined,
    0,
  );
  const studs = s.layer(M.steel, { bone: 'head', stiff: true });
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    studs.add(sphere(onOval(a, 1.772, 0.15, 0.169, 0.01), 0.0075), undefined, 0);
  }
  return worn('chain-helmet', s, [-0.18, 1.52, -0.19], [0.18, 1.94, 0.21], 3600);
}

/** A mail shirt down to the thighs, with one steel shoulder and a strap across the chest. */
function chest(): Sculpt {
  const s = new Sculptor();
  const shirt = s.layer(MAIL, { relief: mailFolds, reliefMax: 0.004 });
  for (const t of torso(0.016)) shirt.add(t.shape, t.bone, t.k);
  for (const k of SIDES) {
    const { tag, arm, elbow } = joints(k);
    const sleeve = s.layer(MAIL, { relief: mailFolds, reliefMax: 0.004 });
    sleeve.add(sphere(add(arm, [0, 0.005, 0]), 0.102), `arm${tag}`, 0.05);
    sleeve.add(capsule(arm, mix(arm, elbow, 0.62), 0.09, 0.084), `arm${tag}`, 0.03);
  }
  s.layer(MAIL, { weights: legWeights(0.85), relief: mailFolds, reliefMax: 0.004 }).add(
    skirt(0.765),
    undefined,
    0,
  );
  // A round steel plate over the heart, held by leather
  const strap = (tilt: number) =>
    intersect(
      shell(inflate(plateShape, 0.012), 0.006),
      place(box([0, 0, 0], [0.5, 0.021, 0.5], 0.004), [0, 1.27, 0], [0, 0, tilt]),
    );
  s.layer(M.darkLeather, { bone: 'chest', stiff: true })
    .add(strap(0.72), undefined, 0)
    .add(strap(-0.72), undefined, 0);
  s.layer(M.steel, { bone: 'chest', stiff: true })
    .add(ellipsoid([0, 1.27, 0.196], [0.07, 0.07, 0.02]), undefined, 0)
    .add(sphere([0, 1.27, 0.214], 0.016), undefined, 0.012);
  s.layer(M.gold, { bone: 'chest', stiff: true }).add(
    place(torus([0, 0, 0], 0.068, 0.0075), [0, 1.27, 0.199], [Math.PI / 2, 0, 0]),
    undefined,
    0,
  );
  const left = pauldron(1, 1.0, 3, 1.05);
  s.layer(M.steel, { bone: 'armL', stiff: true }).add(left.plate, undefined, 0);
  s.layer(M.gold, { bone: 'armL', stiff: true }).add(left.rim, undefined, 0);
  const right = pauldron(-1, 0.92, 2, 0.9);
  s.layer(M.leather, { bone: 'armR', stiff: true }).add(right.plate, undefined, 0);
  s.layer(M.darkSteel, { bone: 'armR', stiff: true }).add(right.rim, undefined, 0);
  return worn('chain-chest', s, [-0.47, 0.72, -0.28], [0.47, 1.66, 0.3], 8500);
}

/** Mail sleeves and a steel plate on the back of the hand. The Gloves of Rage glow between their spikes. */
function gloves(rage: boolean): Sculpt {
  const s = new Sculptor();
  const palm = rage ? vary(M.redCloth, { detail: 'leather', rough: 0.6 }) : M.darkLeather;
  const plate = rage ? M.iron : M.steel;
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    s.layer(MAIL, { bone, stiff: true, relief: mailFolds, reliefMax: 0.004 }).add(
      shell(capsule(mix(elbow, hand, 0.16), mix(elbow, hand, 0.94), 0.069, 0.059), 0.008),
      undefined,
      0,
    );
    s.layer(M.darkLeather, { bone, stiff: true })
      .add(band(elbow, hand, 0.42, 0.074, 0.011, 0.006), undefined, 0)
      .add(band(elbow, hand, 0.72, 0.069, 0.011, 0.006), undefined, 0);
    s.layer(plate, { bone, stiff: true })
      .add(band(elbow, hand, 0.93, 0.066, 0.017, 0.006), undefined, 0)
      .add(
        slab(add(mix(elbow, hand, 0.57), [0.056 * k, 0.03, 0]), [0.007, 0.056, 0.024], [0, 0, 0.5 * k]),
        undefined,
        0,
      );
    const glove = s.layer(palm, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.13, [k, 0, 0])) glove.add(f, undefined, 0.008);
    s.layer(plate, { bone: `hand${tag}`, stiff: true })
      .add(
        ellipsoid(add(add(hand, mul(down, 0.045)), [0.034 * k, 0, 0.01]), [0.021, 0.042, 0.047]),
        undefined,
        0,
      )
      .add(
        ellipsoid(add(add(hand, mul(down, 0.085)), [0.031 * k, 0, 0.012]), [0.019, 0.017, 0.045]),
        undefined,
        0,
      );
    if (!rage) continue;
    const spikes = s.layer(M.steel, { bone: `hand${tag}`, stiff: true });
    const heat = s.layer(vary(M.flame, { color: hex('#ff3a10'), glow: 1.5 }), {
      bone: `hand${tag}`,
      stiff: true,
    });
    for (let i = 0; i < 4; i++) {
      const g = 0.05 - i * 0.031;
      const at = add(add(hand, mul(down, 0.088)), [0.024 * k, g * 0.28, g]);
      spikes.add(capsule(at, add(add(at, mul(down, 0.062)), [0.02 * k, 0, 0]), 0.0135, 0.0015), undefined, 0);
      if (i < 3) heat.add(sphere(add(at, [0.012 * k, -0.004, -0.0155]), 0.0095), undefined, 0);
    }
    heat.add(band(elbow, hand, 0.82, 0.066, 0.0045, 0.006), undefined, 0);
    for (let i = 0; i < 3; i++) {
      const at = mix(elbow, hand, 0.36 + i * 0.2);
      spikes.add(
        capsule(add(at, [0.05 * k, 0.02, 0]), add(at, [0.115 * k, 0.062, 0]), 0.016, 0.0015),
        undefined,
        0,
      );
    }
  }
  return rage
    ? worn('gloves-of-rage', s, [-0.72, 0.8, -0.14], [0.72, 1.27, 0.2], 6200)
    : worn('chain-gloves', s, [-0.68, 0.82, -0.14], [0.68, 1.27, 0.2], 5200);
}

/**
 * Mail over the thighs and a steel disc on each knee. The Powderman's Trousers are burnt cloth
 * with small charges strapped to them.
 */
function trousers(powder: boolean): Sculpt {
  const s = new Sculptor();
  const cloth = powder
    ? vary(M.ragsBlue, {
        color: (x, y, z) =>
          blend(
            hex('#15110f'),
            hex('#4a4741'),
            smoothstep(0.5, 0.78, y + noise3(x * 12, y * 12, z * 12) * 0.16),
          ),
      })
    : MAIL;
  for (const k of SIDES) {
    const { tag, leg, knee, foot } = joints(k);
    const upper = s.layer(cloth, { relief: mailFolds, reliefMax: 0.004 });
    for (const l of limb(leg, knee, 0.122, 0.116, 0.082, [0.008 * k, 0, 0.012]))
      upper.add(l, `leg${tag}`, 0.05);
    const lower = s.layer(cloth, { relief: mailFolds, reliefMax: 0.004 });
    for (const l of limb(knee, foot, 0.081, 0.088, 0.062, [0, 0, -0.018])) lower.add(l, `knee${tag}`, 0.03);
    s.layer(M.darkLeather, { bone: `leg${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 })
      .add(band(leg, knee, 0.72, 0.112, 0.012, 0.0065), undefined, 0)
      .add(
        slab(add(leg, [0.112 * k, -0.06, 0.02]), [0.012, 0.085, 0.07], [0, 0, 0.1 * k], 0.01),
        undefined,
        0,
      );
    s.layer(M.leather, { bone: `knee${tag}`, stiff: true }).add(
      band(knee, foot, 0.2, 0.098, 0.012, 0.006),
      undefined,
      0,
    );
    s.layer(M.steel, { bone: `knee${tag}`, stiff: true })
      .add(ellipsoid(add(knee, [0, 0.008, 0.045]), [0.071, 0.078, 0.052]), undefined, 0)
      .add(
        capsule(add(knee, [0, 0.055, 0.084]), add(knee, [0, -0.05, 0.09]), 0.012, 0.008),
        undefined,
        0.012,
      );
    s.layer(M.gold, { bone: `knee${tag}`, stiff: true }).add(
      place(torus([0, 0, 0], 0.066, 0.0065), add(knee, [0, 0.006, 0.066]), [Math.PI / 2, 0, 0]),
      undefined,
      0,
    );
    if (!powder) continue;
    const straps = s.layer(M.leather, { bone: `leg${tag}`, stiff: true });
    straps
      .add(band(leg, knee, 0.3, 0.131, 0.014, 0.0065), undefined, 0)
      .add(band(leg, knee, 0.5, 0.126, 0.014, 0.0065), undefined, 0);
    const wood = s.layer(vary(M.redCloth, { detail: 'wood', rough: 0.8 }), {
      bone: `leg${tag}`,
      stiff: true,
    });
    const hoops = s.layer(M.brass, { bone: `leg${tag}`, stiff: true });
    const fuse = s.layer(M.sackcloth, { bone: `leg${tag}`, stiff: true });
    for (let i = 0; i < 3; i++) {
      const a = (0.25 + i * 0.62) * k;
      const c = mix(leg, knee, 0.4);
      const at: [number, number, number] = [c[0] + sin(a) * 0.155, c[1], c[2] + Math.cos(a) * 0.155];
      wood.add(cylinder(at, 0.029, 0.066, 0.008), undefined, 0);
      hoops
        .add(cylinder(add(at, [0, 0.045, 0]), 0.032, 0.008, 0.003), undefined, 0)
        .add(cylinder(add(at, [0, -0.045, 0]), 0.032, 0.008, 0.003), undefined, 0);
      fuse.add(capsule(add(at, [0, 0.06, 0]), add(at, [0.014 * k, 0.1, 0.008]), 0.006), undefined, 0);
    }
  }
  return powder
    ? worn('powdermans-trousers', s, [-0.35, 0.12, -0.17], [0.35, 1.09, 0.24], 7000)
    : worn('chain-trousers', s, [-0.31, 0.12, -0.17], [0.31, 1.09, 0.22], 5600);
}

/** Boots with steel splints around the shin and a steel toe. */
function boots(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const b = boot(foot, k, 1.12);
    const upper = s.layer(M.darkLeather, {
      relief: (x, y, z) => sin(y * 95 + z * 20) * 0.0016 * smoothstep(0.04, 0.12, y) + leatherGrain(x, y, z),
      reliefMax: 0.005,
    });
    upper.add(capsule(mix(knee, foot, 0.4), add(foot, [0, 0.03, 0]), 0.094, 0.071), `foot${tag}`, 0.02);
    for (const u of b.upper) upper.add(u, `foot${tag}`, 0.03);
    const splint = s.layer(M.steel, { bone: `knee${tag}`, stiff: true });
    const nails = s.layer(M.gold, { bone: `knee${tag}`, stiff: true });
    const [top, low] = [mix(knee, foot, 0.36), mix(knee, foot, 0.84)];
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.52;
      const out = (r: number, at: readonly [number, number, number]): [number, number, number] => [
        at[0] + sin(a) * r,
        at[1],
        at[2] + Math.cos(a) * r,
      ];
      splint.add(capsule(out(0.094, top), out(0.077, low), 0.0125, 0.0115), undefined, 0);
      nails.add(sphere(out(0.106, mix(top, low, 0.12)), 0.0075), undefined, 0);
      nails.add(sphere(out(0.09, mix(top, low, 0.86)), 0.007), undefined, 0);
    }
    s.layer(M.leather, { bone: `knee${tag}`, stiff: true })
      .add(band(knee, foot, 0.42, 0.105, 0.012, 0.0075), undefined, 0)
      .add(band(knee, foot, 0.76, 0.092, 0.012, 0.0075), undefined, 0);
    s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([foot[0], 0.02, 0.05], [0.2, 0.02, 0.4], 0.004)),
      undefined,
      0,
    );
    s.layer(M.steel, { bone: `foot${tag}`, stiff: true }).add(
      intersect(
        shell(ellipsoid([foot[0] + 0.015 * k, 0.05, foot[2] + 0.18], [0.07, 0.057, 0.079]), 0.0075),
        halfSpace([0, -1, -0.35], -0.085),
      ),
      undefined,
      0,
    );
  }
  return worn('chain-boots', s, [-0.31, -0.02, -0.16], [0.31, 0.46, 0.3], 5000);
}

export const MODELS = {
  'chain-helmet': helmet,
  'chain-chest': chest,
  'chain-gloves': () => gloves(false),
  'gloves-of-rage': () => gloves(true),
  'chain-trousers': () => trousers(false),
  'powdermans-trousers': () => trousers(true),
  'chain-boots': boots,
};
