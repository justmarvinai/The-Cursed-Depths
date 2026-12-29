import { smoothstep } from '../../src/shared/math.ts';
import { noise3 } from '../../src/shared/noise.ts';
import type { V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { add, fist, limb, mix, unit } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { beltRing, faceOpening, joints, legWeights, SIDES, worn } from '../parts/armour.ts';

const { abs, atan2, hypot, max, min, sin, PI } = Math;

/** Quilted dark cloth on torso and thighs, and on the arms unless they are `bare`. */
function suit(s: Sculptor, bare: boolean): void {
  const quilt = (x: number, y: number, z: number): number =>
    (1 - abs(sin(y * 62 + sin(atan2(z, x) * 6) * 0.5))) ** 6 * 0.004;
  const cloth = s.layer(M.darkCloth, { relief: quilt, reliefMax: 0.004 });
  cloth
    .add(ellipsoid([0, 1.02, 0], [0.165, 0.13, 0.125]), 'hips', 0.06)
    .add(ellipsoid([0, 1.16, 0.004], [0.155, 0.14, 0.118]), 'spine', 0.06)
    .add(ellipsoid([0, 1.35, 0.005], [0.205, 0.165, 0.138]), 'chest', 0.07)
    .add(capsule([0, 1.46, -0.012], [0, 1.515, -0.012], 0.072, 0.063), 'chest', 0.04);
  for (const k of SIDES) {
    const { tag, arm, elbow, hand, leg, knee, foot, down } = joints(k);
    cloth.add(sphere(add(arm, [0, 0.005, 0]), 0.088), `arm${tag}`, 0.05);
    for (const l of limb(leg, knee, 0.108, 0.102, 0.068, [0.008 * k, 0, 0.012]))
      cloth.add(l, `leg${tag}`, 0.05);
    for (const l of limb(knee, foot, 0.066, 0.076, 0.05, [0, 0, -0.018])) cloth.add(l, `knee${tag}`, 0.03);
    // Boots hide the feet. Only the shadows of the hero show them.
    cloth.add(
      capsule(add(foot, [0, -0.03, -0.01]), add(foot, [0.012 * k, -0.045, 0.13]), 0.048, 0.042),
      `foot${tag}`,
      0.03,
    );
    if (bare) continue;
    for (const l of limb(arm, elbow, 0.076, 0.073, 0.056)) cloth.add(l, `arm${tag}`, 0.03);
    for (const l of limb(elbow, hand, 0.056, 0.058, 0.043)) cloth.add(l, `elbow${tag}`, 0.03);
    // The same for gloves and hands
    cloth.add(sphere(add(hand, [down[0] * 0.05, down[1] * 0.05, 0.01]), 0.047), `hand${tag}`, 0.03);
  }
}

/** Belts, pouches and the small lantern on the hip: the hero carries their own light. */
function belts(s: Sculptor): void {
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
  const lamp: V3 = [-0.215, 0.87, 0.045];
  const iron = s.layer(M.iron, { bone: 'hips', stiff: true });
  iron
    .add(box(add(lamp, [0, 0.05, 0]), [0.034, 0.008, 0.034], 0.004), 'hips', 0)
    .add(box(add(lamp, [0, -0.05, 0]), [0.034, 0.009, 0.034], 0.004), 'hips', 0)
    .add(capsule(add(lamp, [0, 0.058, 0]), add(lamp, [0.012, 0.1, 0]), 0.006), 'hips', 0);
  for (const x of SIDES)
    for (const z of SIDES)
      iron.add(box(add(lamp, [0.026 * x, 0, 0.026 * z]), [0.005, 0.05, 0.005], 0.002), 'hips', 0);
  s.layer(vary(M.flame, { glow: 5 }), { bone: 'hips', stiff: true }).add(
    ellipsoid(lamp, [0.021, 0.036, 0.021]),
    'hips',
    0,
  );
}

/** What everybody wears under their armour. */
function hero(): Sculpt {
  const s = new Sculptor();
  suit(s, false);
  belts(s);
  return worn('hero', s, [-0.68, -0.02, -0.28], [0.68, 1.6, 0.3], 7600, 0.0078);
}

/** For those who go down there without sleeves. */
function heroBare(): Sculpt {
  const s = new Sculptor();
  suit(s, true);
  belts(s);
  return worn('heroBare', s, [-0.36, -0.02, -0.28], [0.36, 1.6, 0.3], 6200, 0.0078);
}

/** Strong arms that show every muscle. Bandages around the wrists. */
function heroArms(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, arm, elbow, hand, down } = joints(k);
    const out = unit([down[1] * -k, down[0] * k, 0]);
    const skin = s.layer(M.skin, {
      relief: (x, y, z) => noise3(x * 60, y * 60, z * 60) * 0.0006,
      reliefMax: 0.001,
    });
    skin
      // Shoulder muscle, with a line below it
      .add(ellipsoid(add(arm, [0.022 * k, -0.02, 0.004]), [0.079, 0.088, 0.079]), `arm${tag}`, 0)
      .add(capsule(mix(arm, elbow, 0.1), elbow, 0.062, 0.05), `arm${tag}`, 0.03)
      // The front and the back of the upper arm
      .add(
        ellipsoid(add(mix(arm, elbow, 0.56), [-0.004 * k, 0.004, 0.026]), [0.047, 0.076, 0.046]),
        `arm${tag}`,
        0.016,
      )
      .add(
        ellipsoid(add(mix(arm, elbow, 0.45), [0.012 * k, 0.006, -0.026]), [0.046, 0.08, 0.044]),
        `arm${tag}`,
        0.018,
      )
      .add(sphere(add(elbow, [0.012 * k, 0, -0.022]), 0.036), `elbow${tag}`, 0.03)
      // The forearm is thick near the elbow.
      .add(capsule(mix(elbow, hand, 0.06), mix(elbow, hand, 0.42), 0.051, 0.057), `elbow${tag}`, 0.028)
      .add(capsule(mix(elbow, hand, 0.42), hand, 0.054, 0.037), `elbow${tag}`, 0.02)
      .add(
        capsule(
          add(mix(elbow, hand, -0.02), [out[0] * 0.026, out[1] * 0.026, 0.02]),
          add(mix(elbow, hand, 0.5), [out[0] * 0.018, out[1] * 0.018, 0.012]),
          0.027,
          0.02,
        ),
        `elbow${tag}`,
        0.018,
      );
    for (const f of fist(hand, down, [0, 0.28, 1], 1, [k, 0, 0])) skin.add(f, `hand${tag}`, 0.008);
  }
  return worn('heroArms', s, [-0.68, 0.84, -0.13], [0.68, 1.58, 0.16], 5200, 0.0062);
}

/** Cloth without a colour. The game dyes it. */
const PLAIN = vary(M.redCloth, { color: hex('#a3a09a'), edge: hex('#d8d4cc') });
/** Two metres of torn cloth, front and back. They lie on the thighs, or the knees come through while running. */
const drape = legWeights(1, 0.8, 0.08);
const hemOf = (x: number, seed: number): number => 0.43 + noise3(x * 17, seed, 0) * 0.13 + abs(x) * 0.25;
const panel = (dir: number, top: number): Shape =>
  shape(
    (x, y, z) => {
      const drop = max(0, 1.02 - y);
      const half = 0.115 + drop * 0.09;
      const wave =
        sin(x * 34 + drop * 4) * 0.011 * min(1, drop * 4) + sin(drop * 13 + x * 5) * 0.012 * min(1, drop * 2);
      const plane = 0.182 + min(drop, 0.26) * 0.27 + max(0, drop - 0.26) * 0.1 + wave - x * x * 0.9;
      return max(abs(z * dir - plane) - 0.0085, abs(x) - half, y - top, hemOf(x, dir * 3.1) - y) * 0.85;
    },
    [0, 0.74, dir * 0.24],
    0.42,
  );
const seam = (dir: number, top: number): Shape => {
  const q = panel(dir, top);
  return shape(
    (x, y, z) => {
      const half = 0.115 + max(0, 1.02 - y) * 0.09;
      const e = min(abs(abs(x) - half + 0.012), abs(y - hemOf(x, dir * 3.1) - 0.02));
      return max(q.d(x, y, z) - 0.0035, e - 0.0065);
    },
    q.c,
    q.r,
  );
};

/** Tabard and mantle. The game colours them for each class, together with the cape. */
function heroCloth(): Sculpt {
  const s = new Sculptor();
  s.layer(PLAIN, { weights: drape }).add(panel(1, 1.02), 'hips', 0).add(panel(-1, 1.0), 'hips', 0);
  // The mantle over the shoulders stays, whatever is worn on the head
  const mantleHem = (x: number, z: number): number =>
    1.355 + noise3(x * 9, 7.7, z * 9) * 0.055 + abs(x) * 0.22;
  const mantle = shape(
    (x, y, z) => {
      const a = atan2(x, z);
      const drop = max(0, 1.6 - y);
      const folds = sin(a * 9 + drop * 5) * 0.011 * min(1, drop * 6);
      const r = 0.085 + drop * 0.82 - drop * drop * 0.65 + folds;
      const d = (hypot(x / 1.32, (z + 0.008) / 0.98) - r) * 0.72;
      return max(abs(d) - 0.0105, y - 1.555, mantleHem(x, z) - y);
    },
    [0, 1.47, 0],
    0.36,
  );
  s.layer(PLAIN, {
    weights: (x) => {
      const out = smoothstep(0.16, 0.34, abs(x)) * 0.55;
      return [
        ['chest', 1 - out],
        [x > 0 ? 'armL' : 'armR', out],
      ];
    },
  })
    .add(mantle, 'chest', 0)
    // A rolled collar around the throat
    .add(place(torus([0, 0, 0], 0.083, 0.021), [0, 1.542, -0.006], [0.16, 0, 0]), 'chest', 0.02);
  return worn('heroCloth', s, [-0.4, 0.34, -0.36], [0.4, 1.6, 0.36], 5200, 0.0078);
}

/** The clasp that holds the mantle, and the golden seam of the tabard. */
function heroClasp(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.gold, { color: hex('#8a6a34'), metal: 0.3, rough: 0.7, detail: 'cloth' }), {
    weights: drape,
  })
    .add(seam(1, 1.02), 'hips', 0)
    .add(seam(-1, 1.0), 'hips', 0);
  s.layer(M.gold, { bone: 'chest', stiff: true })
    .add(place(ellipsoid([0, 0, 0], [0.036, 0.036, 0.014]), [0, 1.495, 0.17], [-0.6, 0, 0]), 'chest', 0)
    .add(place(torus([0, 0, 0], 0.031, 0.0065), [0, 1.4995, 0.1775], [PI / 2 - 0.6, 0, 0]), 'chest', 0);
  s.layer(vary(M.redCloth, { glow: 0.8, rough: 0.2, detail: 'none' }), { bone: 'chest', stiff: true }).add(
    sphere([0, 1.501, 0.181], 0.0165),
    'chest',
    0,
  );
  return worn('heroClasp', s, [-0.3, 0.34, -0.4], [0.3, 1.55, 0.4], 2400, 0.0066);
}

/** A hood for the shadows and ghosts of the hero, who have no face. */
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

export const MODELS = { hero, heroBare, heroArms, heroCloth, heroClasp, hood };
