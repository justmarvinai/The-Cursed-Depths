import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { DRILLER, RIGS } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  intersect,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, arms, gem, legs, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, hypot, max, min, sin, PI } = Math;
const P = DRILLER;

/** Leather from head to foot, round glasses, and a coil of rope. The machine does the rest. */
function driller(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number =>
    fbm(x * 15, y * 8, z * 15, 3) * 0.008 + abs(sin(y * 24 + x * 13)) * 0.003;
  arms(s, P, M.deadSkin, 1.18, 1.5, sinew);
  legs(s, P, vary(M.rags, { color: [0.075, 0.06, 0.05] }), M.darkLeather, M.black, 1.08, 1.24, sinew);

  // ---- Chest: broad, under a quilted jacket without sleeves
  s.layer(vary(M.leather, { color: [0.17, 0.095, 0.05] }), {
    relief: (x, y, z) => {
      const a = atan2(x, z);
      return -max(0, 1 - abs(sin(a * 7)) * 9) * 0.006 - max(0, 1 - abs(sin(y * 24)) * 7) * 0.005;
    },
    reliefMax: 0.012,
  })
    .add(ellipsoid([0, 1.27, 0.01], [0.27, 0.2, 0.19]), 'chest', 0.06)
    .add(ellipsoid([0, 1.05, 0.01], [0.205, 0.17, 0.155]), 'spine', 0.08)
    .add(ellipsoid([0.2, 1.4, 0.0], [0.115, 0.09, 0.11]), 'chest', 0.05)
    .add(ellipsoid([-0.2, 1.4, 0.0], [0.115, 0.09, 0.11]), 'chest', 0.05)
    .add(capsule([0, 1.38, 0.05], [0, 1.47, 0.11], 0.09, 0.08), 'chest', 0.05);

  // ---- Long apron, scorched and oily
  const apron = shape(
    (x, y, z) => {
      const low = max(0, 1.0 - y);
      const r = 0.196 + low * 0.1;
      const folds = sin(x * 34 + y * 3) * 0.008 * smoothstep(1.05, 0.5, y);
      const d = (hypot(x / 1.12, z - 0.01) - r) * 0.9 + folds;
      const wide = 0.185 + low * 0.03 - abs(x) - (y > 1.1 ? (y - 1.1) * 0.35 : 0);
      return max(abs(d) - 0.0125, y - 1.36, 0.42 + noise3(x * 10, 2, 0) * 0.05 - y, -wide, -z) * 0.8;
    },
    [0, 0.9, 0.15],
    0.55,
  );
  s.layer(vary(M.darkLeather, { color: [0.095, 0.055, 0.034], wear: 0.7 }), {
    weights: (x, y) => {
      const up = smoothstep(1.08, 1.22, y);
      const mid = smoothstep(0.94, 1.06, y) * (1 - up);
      const leg = smoothstep(0.9, 0.55, y) * 0.6 * smoothstep(0, 0.1, abs(x));
      return [
        ['chest', up],
        ['spine', mid],
        ['hips', max(0, 1 - up - mid - leg)],
        [x > 0 ? 'legL' : 'legR', leg],
      ];
    },
  }).add(apron, 'hips', 0);
  s.layer(M.darkLeather, { bone: 'hips', stiff: true }).add(
    shape(
      (x, y, z) =>
        max(abs((hypot(x / 0.222, z / 0.186) - 1) * 0.186) - 0.012, abs(y - 0.965 - x * 0.05) - 0.03),
      [0, 0.965, 0],
      0.24,
    ),
    'hips',
    0,
  );
  s.layer(M.brass, { bone: 'hips', stiff: true })
    .add(box([0, 0.965, 0.195], [0.042, 0.036, 0.011], 0.008), 'hips', 0)
    .add(cylinder([0.19, 0.9, 0.09], 0.036, 0.055, 0.008), 'hips', 0);

  // ---- Coil of rope over one shoulder
  const rope = s.layer(M.sackcloth, {
    bone: 'chest',
    stiff: true,
    relief: (x, y, z) => sin((x - y) * 150 + z * 120) * 0.0028,
    reliefMax: 0.003,
  });
  for (let i = 0; i < 4; i++)
    rope.add(
      place(
        shape((x, y, z) => hypot((hypot(x / 0.3, y / 0.335) - 1) * 0.3, z) - 0.02, [0, 0, 0], 0.38),
        [0.02 + i * 0.012, 1.2 - i * 0.006, -0.012 + i * 0.008],
        [PI / 2 - 1.38 + i * 0.05, 0.12, -0.72 - i * 0.045],
      ),
      'chest',
      0.004,
    );

  // ---- Leather hood with two round glasses and a filter in front of the mouth
  const hood = ellipsoid([0, 1.63, 0.15], [0.146, 0.165, 0.158]);
  s.layer(vary(M.leather, { color: [0.13, 0.075, 0.042] }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      -max(0, 1 - abs(x) * 55) * 0.005 * (z > 0.05 ? 0 : 1) + fbm(x * 22, y * 22, z * 22, 2) * 0.004,
    reliefMax: 0.008,
  })
    .add(hood, 'head', 0)
    .add(capsule([0, 1.5, 0.12], [0, 1.45, 0.1], 0.105, 0.12), 'head', 0.05)
    .add(capsule([0, 1.56, 0.27], [0, 1.545, 0.335], 0.058, 0.05), 'head', 0.03);
  const brass = s.layer(M.brass, { bone: 'head', stiff: true });
  for (const k of [1, -1]) {
    brass.add(
      place(torus([0, 0, 0], 0.051, 0.013), [0.063 * k, 1.665, 0.284], [PI / 2 - 0.12, 0, -0.32 * k]),
      'head',
      0,
    );
    brass.add(sphere([0.142 * k, 1.665, 0.15], 0.024), 'head', 0);
  }
  brass
    .add(place(cylinder([0, 0, 0], 0.052, 0.018, 0.006), [0, 1.542, 0.348], [PI / 2 + 0.1, 0, 0]), 'head', 0)
    .add(intersect(shell(hood, 0.009), box([0, 1.665, 0.15], [0.2, 0.016, 0.3], 0.003)), 'head', 0);
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    place(cylinder([0, 0, 0], 0.036, 0.021, 0.004), [0, 1.542, 0.349], [PI / 2 + 0.1, 0, 0]),
    'head',
    0,
  );
  const glass = s.layer(vary(M.curseEye, { glow: 3.2 }), { bone: 'head', stiff: true });
  for (const k of [1, -1]) glass.add(ellipsoid([0.063 * k, 1.665, 0.281], [0.043, 0.043, 0.018]), 'head', 0);

  // ---- Gloves with wide cuffs, studs on the shoulders
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [e, h] = [side(k, P.elbow), side(k, P.hand)];
    s.layer(M.leather, { bone: `elbow${tag}`, stiff: true }).add(
      shell(capsule(mix(e, h, 0.38), mix(e, h, 0.86), 0.098, 0.066), 0.011),
      `elbow${tag}`,
      0,
    );
    s.layer(M.iron, { bone: `elbow${tag}`, stiff: true }).add(
      capsule(mix(e, h, 0.4), mix(e, h, 0.44), 0.104, 0.102),
      `elbow${tag}`,
      0,
    );
    const pad = s.layer(M.rust, { bone: `arm${tag}`, stiff: true });
    const a = side(k, P.arm);
    pad.add(
      intersect(
        shell(ellipsoid(add(a, [0.015 * k, 0.005, 0]), [0.128, 0.115, 0.13]), 0.011),
        box(add(a, [0.03 * k, 0.09, 0]), [0.15, 0.09, 0.2], 0.01),
      ),
      `arm${tag}`,
      0,
    );
    for (let i = 0; i < 3; i++)
      pad.add(
        sphere(add(a, [(0.09 - i * 0.02) * k, 0.095 + i * 0.012, -0.05 + i * 0.05]), 0.014),
        `arm${tag}`,
        0,
      );
  }

  // ---- The curse
  s.layer(M.crystal, { bone: 'chest', stiff: true })
    .add(place(gem(0.04, 0.2), [-0.1, 1.4, -0.14], [-0.85, 0, 0.3]), 'chest', 0)
    .add(place(gem(0.03, 0.14), [-0.02, 1.35, -0.17], [-1.1, 0, -0.1]), 'chest', 0)
    .add(place(gem(0.027, 0.12), [-0.17, 1.34, -0.13], [-1.0, 0, 0.7]), 'chest', 0);

  return {
    name: 'driller',
    layers: s.layers,
    min: [-0.78, -0.02, -0.44],
    max: [0.78, 1.84, 0.46],
    cell: 0.0094,
    vertices: 9000,
    crowd: 0.4,
    rig: RIGS.driller,
  };
}

/** Half machine, half bone: a screw as long as an arm. The front hand holds it at y = 0. */
function handDrill(): Sculpt {
  const s = new Sculptor();
  // The housing with cooling ribs
  s.layer(M.iron, {
    relief: (_x, y) => -max(0, sin(y * 130)) * 0.006 * (y > -0.18 && y < 0.1 ? 1 : 0),
    reliefMax: 0.006,
  })
    .add(cylinder([0, -0.05, 0], 0.098, 0.15, 0.02), undefined, 0)
    .add(cylinder([0, 0.15, 0], 0.072, 0.06, 0.012), undefined, 0.02);
  s.layer(M.brass)
    .add(torus([0, 0.105, 0], 0.092, 0.013))
    .add(torus([0, -0.2, 0], 0.09, 0.013))
    .add(cylinder([0, 0.235, 0], 0.052, 0.035, 0.008))
    .add(place(cylinder([0, 0, 0], 0.04, 0.02, 0.006), [0, -0.05, 0.105], [PI / 2, 0, 0]));
  s.layer(vary(M.curseEye, { glow: 2.4 })).add(
    place(cylinder([0, 0, 0], 0.028, 0.024, 0.006), [0, -0.05, 0.106], [PI / 2, 0, 0]),
  );
  // Handles
  s.layer(M.oldWood)
    .add(capsule([-0.2, 0, 0], [-0.1, 0, 0], 0.022))
    .add(capsule([0.1, 0, 0], [0.2, 0, 0], 0.022))
    .add(capsule([0, -0.42, 0], [0, -0.2, 0], 0.024));
  s.layer(M.rust)
    .add(capsule([-0.085, -0.42, 0], [0.085, -0.42, 0], 0.02))
    .add(sphere([0.2, 0, 0], 0.028))
    .add(sphere([-0.2, 0, 0], 0.028));
  s.layer(M.crystal)
    .add(place(gem(0.028, 0.13), [0.07, 0.11, -0.03], [-0.3, 0, -0.9]))
    .add(place(gem(0.021, 0.09), [0.06, 0.16, 0.03], [0.4, 0, -0.7]));
  return {
    name: 'handDrill',
    layers: s.layers,
    min: [-0.25, -0.47, -0.16],
    max: [0.25, 0.34, 0.16],
    cell: 0.0078,
    vertices: 3200,
    crowd: 0.4,
  };
}

/** The part that turns. It sits in front of the housing. */
function drillBit(): Sculpt {
  const s = new Sculptor();
  // The screw
  const LONG = 0.78;
  const FROM = 0.26;
  s.layer(vary(M.steel, { color: [0.3, 0.29, 0.29], wear: 0.9 })).add(
    shape(
      (x, y, z) => {
        const t = max(0, min(1, (y - FROM) / LONG));
        const r = 0.105 * (1 - t) ** 0.85 + 0.004;
        const a = atan2(z, x);
        const turn = (((a / (PI * 2) + y * 7.5) % 1) + 1) % 1;
        const blade = abs(turn - 0.5) * 2;
        const core = r * 0.52;
        const flank = core + (r - core) * max(0, 1 - blade * 2.4) ** 0.6;
        return max((hypot(x, z) - flank) * 0.42, FROM - y, y - FROM - LONG);
      },
      [0, FROM + LONG / 2, 0],
      LONG / 2 + 0.12,
    ),
  );
  return {
    name: 'drillBit',
    layers: s.layers,
    min: [-0.13, 0.24, -0.13],
    max: [0.13, 1.06, 0.13],
    cell: 0.0072,
    vertices: 2400,
    crowd: 0.4,
  };
}

export const MODELS = { driller, handDrill, drillBit };
