import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { FOREMAN, RIGS, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
  stretch,
  torus,
} from '../../src/shared/sdf.ts';
import { add, arms, gem, legs, mix, side } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;
const P = FOREMAN;

/** The black coat of honour, grey with the dust of a hundred years. */
const COAT = material(
  (x, y, z) => {
    const dust = max(0, min(1, fbm(x * 5, y * 5, z * 5, 3) * 1.3 + 0.2 + smoothstep(1.0, 0.45, y) * 0.5));
    return blend(hex('#2b2f49'), hex('#7d7068'), dust * 0.72);
  },
  { rough: 0.93, detail: 'cloth', edge: hex('#9a94a4'), wear: 0.6, crease: 0.75, vary: 0.35 },
);
const TRIM = vary(M.redCloth, { color: [0.2, 0.018, 0.02], wear: 0.5 });

/** Radius of the coat in front, at the sides and behind, for a height. */
const girth = (y: number): readonly [number, number] => {
  const belly = exp(-((y - 1.14) ** 2) / 0.03);
  const chest = smoothstep(1.12, 1.42, y) * smoothstep(1.72, 1.5, y);
  return [0.285 + belly * 0.045 + chest * 0.075, 0.245 + belly * 0.075 + chest * 0.035];
};
const front = (x: number, y: number): number => {
  const [rx, rz] = girth(y);
  return 0.035 + rz * sqrt(max(0, 1 - (x / rx) ** 2));
};

/** He led the shift that dug too deep. He still wears his coat, and he still keeps the tally. */
function foreman(): Sculpt {
  const s = new Sculptor();
  const muscle = (x: number, y: number, z: number): number =>
    fbm(x * 11, y * 7, z * 11, 3) * 0.011 +
    abs(sin(y * 20 + x * 10 + noise3(x * 6, y * 6, z * 6) * 3)) * 0.0045;
  const folds = (x: number, y: number, z: number): number =>
    sin(y * 26 + z * 16 + x * 9) * 0.007 + noise3(x * 8, y * 8, z * 8) * 0.01;
  arms(s, P, M.deadSkin, 1.85, 2.0, muscle);
  legs(s, P, M.darkCloth, M.darkLeather, M.black, 1.55, 1.62, folds);

  const torso = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.14, 1.32, y);
    const down = smoothstep(1.1, 0.98, y);
    const out = smoothstep(0.28, 0.42, abs(x)) * up * 0.45;
    return [
      ['chest', up - out],
      [x > 0 ? 'armL' : 'armR', out],
      ['spine', max(0, 1 - up - down)],
      ['hips', down],
    ];
  };
  // ---- Neck and chest, seen in the open collar
  s.layer(M.deadSkin, { weights: torso, relief: muscle, reliefMax: 0.014 })
    .add(ellipsoid([0, 1.42, 0.02], [0.33, 0.21, 0.225]), 'chest', 0.05)
    .add(capsule([0, 1.56, 0.04], [0, 1.67, 0.13], 0.125, 0.105), 'chest', 0.05);

  // ---- The coat: buttoned over the belly, torn at the hem
  const coat = shape(
    (x, y, z) => {
      const [rx, rz] = girth(y);
      const wave = sin(atan2(x, z) * 8 + y * 5) * 0.008 * smoothstep(1.3, 1.0, y);
      const d = (hypot(x / rx, (z - 0.035) / rz) - 1) * rz + wave + max(0, y - 1.5) * 0.55;
      const collar = max(0, z - 0.02) * 0.9;
      return max(abs(d) - 0.016, y - 1.66 + collar * 0.55, 0.98 - y) * 0.8;
    },
    [0, 1.32, 0.03],
    0.56,
  );
  s.layer(COAT, { weights: torso, relief: folds, reliefMax: 0.016 }).add(coat, 'chest', 0);
  const skirt = (y: number): number => (1.03 - y) * 0.27;
  s.layer(COAT, {
    relief: folds,
    reliefMax: 0.016,
    weights: (x, y, z) => {
      const low = smoothstep(1.0, 0.62, y);
      const w = smoothstep(0, 0.16, abs(x)) * (z > 0 ? 0.92 : 0.7);
      return [
        ['hips', 1 - low * w],
        [x > 0 ? 'legL' : 'legR', low * w],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const f = skirt(y);
        const a = atan2(x, z);
        const d = (hypot(x / (0.295 + f), (z - 0.03) / (0.27 + f)) - 1) * 0.27;
        const wave = sin(a * 9) * 0.022 * smoothstep(1.0, 0.7, y);
        // Open in front, so the legs can stride.
        const open = 0.035 + (1.0 - y) * 0.32 - abs(x) + (z > 0 ? 0 : 1);
        const hem = 0.44 + noise3(x * 7, 2, z * 7) * 0.09 + noise3(x * 19, 4, z * 19) * 0.04;
        return max(abs(d + wave) - 0.014, y - 1.03, hem - y, z > 0 ? open : -1) * 0.7;
      },
      [0, 0.76, 0.02],
      0.62,
    ),
    'hips',
    0,
  );
  // Red edges along the opening, and two rows of buttons. Some are missing.
  const edge = s.layer(TRIM, { weights: torso });
  const buttons = s.layer(M.gold, { bone: 'chest', stiff: true });
  for (let i = 0; i < 6; i++) {
    const y = 1.03 + i * 0.092;
    edge.add(
      capsule([0.012, y, front(0, y) + 0.012], [0.012, y + 0.092, front(0, y + 0.092) + 0.012], 0.0125),
      'chest',
      0.01,
    );
    for (const k of [1, -1]) {
      if ((i === 3 && k > 0) || (i === 0 && k < 0)) continue;
      const x = k * (0.085 + i * 0.0145);
      buttons.add(
        place(
          ellipsoid([0, 0, 0], [0.024, 0.024, 0.012]),
          [x, y + 0.03, front(x, y + 0.03) + 0.017],
          [0, k * 0.35, 0],
        ),
        i < 2 ? 'spine' : 'chest',
        0,
      );
    }
  }

  // ---- A short cape around the shoulders, fringed
  const cape = (r: number, thick: number, low: number): Shape =>
    shape(
      (x, y, z) => {
        const t = max(0, 1.63 - y);
        const rx = 0.16 + sqrt(t) * 0.66 * r;
        const rz = 0.13 + sqrt(t) * 0.42 * r;
        const a = atan2(x, z);
        const wave = sin(a * 11) * 0.011 * smoothstep(0.02, 0.2, t);
        const d = (hypot(x / rx, (z - 0.02) / rz) - 1) * min(rx, rz) * 0.9 + wave;
        const rag = noise3(x * 8, 7, z * 8) * 0.045;
        return max(abs(d) - thick, y - 1.63, low + rag - y, z > 0.06 ? 0.075 + t * 0.35 - abs(x) : -1) * 0.62;
      },
      [0, 1.5, 0.02],
      0.6,
    );
  const shoulders = (x: number, y: number): [string, number][] => {
    const out = smoothstep(0.14, 0.4, abs(x)) * 0.72;
    return [
      ['chest', 1 - out],
      [x > 0 ? 'armL' : 'armR', out * (0.55 + 0.45 * smoothstep(1.55, 1.3, y))],
    ];
  };
  s.layer(COAT, { weights: shoulders, relief: folds, reliefMax: 0.016 }).add(cape(1, 0.014, 1.3), 'chest', 0);
  s.layer(vary(M.gold, { color: [0.3, 0.19, 0.055], rough: 0.7, metal: 0.3, detail: 'cloth' }), {
    weights: shoulders,
    relief: (x, _y, z) => abs(sin(atan2(x, z) * 60)) * 0.01,
    reliefMax: 0.01,
  }).add(intersect(cape(1.03, 0.017, 1.285), halfSpace([0, 1, 0], 1.375)), 'chest', 0);

  // ---- Sleeves. The right one has burst, because of what grows underneath.
  const sleeve = s.layer(COAT, { relief: folds, reliefMax: 0.016 });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    sleeve.add(shell(capsule(a, e, 0.178, 0.142), 0.014), `arm${tag}`, 0.02);
    if (k > 0) {
      sleeve.add(shell(capsule(e, mix(e, h, 0.7), 0.142, 0.132), 0.014), `elbow${tag}`, 0.03);
      const cuff = mix(e, h, 0.72);
      s.layer(TRIM, { bone: 'elbowL', stiff: true }).add(
        shell(capsule(cuff, mix(e, h, 0.86), 0.139, 0.143), 0.012),
        'elbowL',
        0,
      );
      s.layer(M.gold, { bone: 'elbowL', stiff: true }).add(
        place(torus([0, 0, 0], 0.142, 0.011), mix(e, h, 0.88), [-0.25, 0, 0.4]),
        'elbowL',
        0,
      );
    } else sleeve.cut(sphere(add(mix(a, e, 0.92), [-0.06, -0.05, 0.02]), 0.17));
  }
  const growth = s.layer(M.crystal, { bone: 'armR', stiff: true });
  const [ra, re, rh] = [side(-1, P.arm), side(-1, P.elbow), side(-1, P.hand)];
  for (const [t, dx, dz, rx, rz, r, h] of [
    [0.02, -0.05, 0.02, 0.15, 0.55, 0.07, 0.36],
    [0.02, 0.05, -0.08, -0.35, 0.12, 0.062, 0.32],
    [0.16, -0.12, -0.05, -0.2, 1.0, 0.055, 0.27],
    [0.1, -0.06, 0.12, 0.7, 0.7, 0.046, 0.22],
    [0.42, -0.12, 0.03, 0.2, 1.25, 0.05, 0.22],
    [0.3, -0.05, -0.12, -1.0, 0.8, 0.045, 0.2],
  ])
    growth.add(place(gem(r, h), add(mix(ra, re, t), [dx, 0.05, dz]), [rx, 0, rz]), 'armR', 0);
  const lower = s.layer(M.crystal, { bone: 'elbowR', stiff: true });
  for (const [t, dx, dz, rx, rz, r, h] of [
    [0.05, -0.09, -0.02, -0.2, 1.15, 0.05, 0.22],
    [0.3, -0.09, 0.03, 0.3, 1.4, 0.04, 0.17],
    [0.55, -0.085, -0.02, -0.3, 1.5, 0.034, 0.14],
    [0.32, -0.03, -0.1, -1.3, 0.5, 0.036, 0.15],
  ])
    lower.add(place(gem(r, h), add(mix(re, rh, t), [dx, 0, dz]), [rx, 0, rz]), 'elbowR', 0);
  // Epaulette on the good shoulder
  const good = side(1, P.arm);
  s.layer(M.gold, {
    bone: 'armL',
    stiff: true,
    relief: (x, y, z) => abs(sin(atan2(z, x - good[0]) * 26)) * 0.009 * smoothstep(1.67, 1.61, y),
    reliefMax: 0.009,
  }).add(
    place(ellipsoid([0, 0, 0], [0.16, 0.05, 0.135]), add(good, [0.075, 0.155, 0]), [0, 0, -0.42]),
    'armL',
    0.02,
  );

  // ---- Belt with the crossed hammers, and the keys of every gate
  s.layer(M.leather, { bone: 'hips', stiff: true }).add(
    shape(
      (x, y, z) => max(abs((hypot(x / 0.325, (z - 0.035) / 0.315) - 1) * 0.31) - 0.016, abs(y - 1.03) - 0.05),
      [0, 1.03, 0.03],
      0.4,
    ),
    'hips',
    0,
  );
  const buckle = s.layer(M.gold, { bone: 'hips', stiff: true });
  buckle.add(box([0, 1.03, 0.357], [0.088, 0.066, 0.012], 0.014), 'hips', 0);
  for (const k of [1, -1]) {
    buckle.add(capsule([-0.052 * k, 0.99, 0.373], [0.045 * k, 1.065, 0.373], 0.0075), 'hips', 0);
    buckle.add(
      place(box([0, 0, 0], [0.024, 0.012, 0.011], 0.004), [0.047 * k, 1.066, 0.373], [0, 0, k * -0.8]),
      'hips',
      0,
    );
  }
  const iron = s.layer(M.iron, { bone: 'hips', stiff: true });
  iron.add(place(torus([0, 0, 0], 0.062, 0.0085), [-0.3, 0.92, 0.2], [0.3, 0.7, 1.4]), 'hips', 0);
  for (let i = 0; i < 4; i++) {
    const x = -0.335 + i * 0.028;
    iron.add(
      capsule(
        [x, 0.87, 0.215 + i * 0.008],
        [x - 0.012 + i * 0.006, 0.765 + i * 0.012, 0.225 + i * 0.008],
        0.009,
      ),
      'hips',
      0,
    );
    iron.add(
      box([x - 0.004 + i * 0.006, 0.785 + i * 0.012, 0.228 + i * 0.008], [0.02, 0.012, 0.006], 0.003),
      'hips',
      0,
    );
  }

  // ---- Head: a skull with a proud moustache
  const [, hy, hz] = [0, 1.76, 0.2];
  s.layer(M.deadSkin, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 22, y * 22, z * 22, 3) * 0.007,
    reliefMax: 0.007,
  })
    .add(ellipsoid([0, hy, hz - 0.02], [0.122, 0.145, 0.142]), 'head', 0.02)
    .add(ellipsoid([0, hy - 0.115, hz + 0.045], [0.088, 0.066, 0.08]), 'head', 0.04)
    .add(capsule([-0.075, hy + 0.045, hz + 0.1], [0.075, hy + 0.045, hz + 0.1], 0.03), 'head', 0.025)
    .add(ellipsoid([0.09, hy - 0.035, hz + 0.075], [0.036, 0.024, 0.045]), 'head', 0.02)
    .add(ellipsoid([-0.09, hy - 0.035, hz + 0.075], [0.036, 0.024, 0.045]), 'head', 0.02)
    .add(capsule([0, hy + 0.03, hz + 0.125], [0, hy - 0.028, hz + 0.158], 0.017, 0.025), 'head', 0.02)
    .cut(ellipsoid([0.052, hy + 0.008, hz + 0.13], [0.032, 0.024, 0.034]))
    .cut(ellipsoid([-0.052, hy + 0.008, hz + 0.13], [0.032, 0.024, 0.034]));
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.052, hy + 0.008, hz + 0.108], 0.022), 'head', 0)
    .add(sphere([-0.052, hy + 0.008, hz + 0.108], 0.022), 'head', 0);
  const hair = material('#8d877c', {
    rough: 0.9,
    detail: 'wood',
    edge: hex('#d6cfc0'),
    wear: 0.5,
    crease: 0.9,
    vary: 0.3,
  });
  const beard = s.layer(hair, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => abs(sin(x * 110 + y * 30 + noise3(x * 18, y * 9, z * 18) * 4)) * 0.011,
    reliefMax: 0.011,
  });
  beard
    .add(ellipsoid([0, hy - 0.17, hz + 0.075], [0.1, 0.07, 0.07]), 'head', 0.02)
    .add(capsule([0, hy - 0.18, hz + 0.095], [0.02, hy - 0.42, hz + 0.12], 0.08, 0.014), 'head', 0.03)
    .add(capsule([-0.05, hy - 0.18, hz + 0.08], [-0.085, hy - 0.35, hz + 0.095], 0.055, 0.012), 'head', 0.03)
    .add(capsule([0.055, hy - 0.18, hz + 0.08], [0.1, hy - 0.33, hz + 0.09], 0.052, 0.012), 'head', 0.03);
  for (const k of [1, -1]) {
    beard
      .add(
        capsule([0.012 * k, hy - 0.066, hz + 0.165], [0.1 * k, hy - 0.088, hz + 0.13], 0.03, 0.026),
        'head',
        0.015,
      )
      .add(
        capsule([0.1 * k, hy - 0.088, hz + 0.13], [0.185 * k, hy - 0.045, hz + 0.085], 0.026, 0.006),
        'head',
        0.015,
      )
      // Eyebrows, always angry
      .add(
        capsule([0.02 * k, hy + 0.038, hz + 0.132], [0.098 * k, hy + 0.066, hz + 0.09], 0.017, 0.01),
        'head',
        0.01,
      )
      .add(
        capsule([0.118 * k, hy + 0.04, hz - 0.01], [0.112 * k, hy - 0.13, hz + 0.045], 0.03, 0.04),
        'head',
        0.02,
      );
  }

  // ---- The tall hat of the mine, with crossed hammers. The plume has turned to crystal.
  const lean = (y: number): number => (y - hy - 0.08) * -0.07;
  const hat = shape(
    (x, y, z) => {
      const t = y - (hy + 0.075);
      const r = 0.152 + t * 0.1 + exp(-(t ** 2) / 0.0009) * 0.01;
      const dent = exp(-((x - 0.11) ** 2 + (t - 0.17) ** 2 + (z - hz - 0.06) ** 2) / 0.0035) * 0.045;
      return max(hypot(x - lean(y), (z - hz + 0.02 + t * 0.12) / 1.06) - r + dent, t - 0.275, -t) * 0.9;
    },
    [0, hy + 0.21, hz],
    0.27,
  );
  s.layer(vary(COAT, { rough: 0.8 }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 10, y * 10, z * 10, 3) * 0.007,
    reliefMax: 0.007,
  }).add(hat, 'head', 0);
  const band = (y: number, h: number, r: number): Shape =>
    shape(
      (x, yy, z) => {
        const t = yy - (hy + 0.075);
        return max(
          abs(hypot(x - lean(yy), (z - hz + 0.02 + t * 0.12) / 1.06) - (0.152 + t * 0.1) - r) - 0.012,
          abs(yy - y) - h,
        );
      },
      [0, y, hz],
      0.24,
    );
  s.layer(TRIM, { bone: 'head', stiff: true }).add(band(hy + 0.115, 0.032, 0.004), 'head', 0);
  const gold = s.layer(M.gold, { bone: 'head', stiff: true });
  gold.add(band(hy + 0.078, 0.013, 0.012), 'head', 0).add(band(hy + 0.335, 0.014, 0.007), 'head', 0);
  // Peak above the eyes
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    place(
      intersect(cylinder([0, 0, 0], 0.2, 0.0085, 0.006), halfSpace([0, 0, -1], -0.06)),
      [0, hy + 0.06, hz + 0.005],
      [0.3, 0, 0],
    ),
    'head',
    0,
  );
  const badge: V3 = [0, hy + 0.215, hz + 0.152];
  for (const k of [1, -1]) {
    gold.add(
      capsule(add(badge, [-0.058 * k, -0.055, 0.004]), add(badge, [0.052 * k, 0.052, -0.006]), 0.0085),
      'head',
      0,
    );
    gold.add(
      place(box([0, 0, 0], [0.032, 0.0155, 0.014], 0.005), add(badge, [0.054 * k, 0.053, -0.006]), [
        0,
        0,
        k * -0.8,
      ]),
      'head',
      0,
    );
  }
  const plume = s.layer(M.crystal, { bone: 'head', stiff: true });
  for (const [x, z, rx, rz, r, h] of [
    [0.0, 0.05, 0.12, 0.05, 0.042, 0.33],
    [0.05, 0.03, 0.05, -0.4, 0.034, 0.24],
    [-0.055, 0.03, 0.05, 0.42, 0.036, 0.26],
    [0.01, -0.04, -0.4, -0.1, 0.034, 0.22],
    [-0.045, -0.05, -0.55, 0.5, 0.026, 0.17],
  ])
    plume.add(place(gem(r, h), [lean(hy + 0.35) + x, hy + 0.33, hz - 0.05 + z], [rx, 0, rz]), 'head', 0);

  // ---- The curse has broken through his chest and his back
  const heart = s.layer(M.crystal, { bone: 'chest', stiff: true });
  for (const [x, y, z, rx, rz, r, h] of [
    [-0.16, 1.5, -0.16, -0.75, 0.35, 0.075, 0.4],
    [0.04, 1.53, -0.2, -0.85, -0.05, 0.068, 0.36],
    [0.2, 1.46, -0.17, -1.0, -0.5, 0.052, 0.27],
    [-0.27, 1.4, -0.14, -0.95, 0.85, 0.05, 0.25],
    [-0.03, 1.38, -0.24, -1.3, 0.12, 0.052, 0.25],
    [0.14, 1.3, -0.23, -1.45, -0.3, 0.04, 0.18],
    [-0.16, 1.27, -0.23, -1.45, 0.4, 0.038, 0.17],
  ])
    heart.add(place(gem(r, h), [x, y, z], [rx, 0, rz]), 'chest', 0);

  // ---- A chain from the shoulder to the belt
  const chain = s.layer(M.iron, { bone: 'chest', stiff: true });
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = 0.27 - t * 0.5;
    const y = 1.47 - t * 0.33;
    chain.add(
      place(
        stretch(torus([0, 0, 0], 0.024, 0.0085), [1.35, 1, 1]),
        [x, y, front(x, y) + 0.028],
        [i % 2 ? PI / 2 : 0.25, x * -1.4, 0.58],
      ),
      i > 8 ? 'spine' : 'chest',
      0,
    );
  }

  return {
    name: 'foreman',
    layers: s.layers,
    min: [-1.05, -0.02, -0.72],
    max: [1.05, 2.52, 0.5],
    cell: 0.0115,
    vertices: 15500,
    rig: RIGS.foreman,
  };
}

/** Rings at the beginning and at the end of every shift. The origin is where the hand holds it. */
function handBell(): Sculpt {
  const s = new Sculptor();
  s.layer(M.darkLeather)
    .add(capsule([0, 0.07, 0], [0, -0.05, 0], 0.022, 0.026))
    .add(sphere([0, 0.085, 0], 0.03));
  s.layer(vary(M.brass, { edge: hex('#ffd98a') }), {
    relief: (x, y, z) => fbm(x * 14, y * 14, z * 14, 3) * 0.004,
    reliefMax: 0.004,
  })
    .add(
      shape(
        (x, y, z) => {
          const h = y + 0.17;
          const r = 0.05 + smoothstep(0.08, -0.1, h) * 0.055 + max(0, -h - 0.07) * 0.7;
          return max(abs(hypot(x, z) - r + 0.006) - 0.0085, h - 0.085, -0.105 - h) * 0.8;
        },
        [0, -0.17, 0],
        0.18,
      ),
    )
    .add(sphere([0, -0.085, 0], 0.052), undefined, 0.02)
    .add(torus([0, -0.225, 0], 0.092, 0.009));
  s.layer(M.iron).add(capsule([0, -0.14, 0], [0, -0.275, 0], 0.012, 0.025));
  return {
    name: 'handBell',
    layers: s.layers,
    min: [-0.15, -0.33, -0.15],
    max: [0.15, 0.13, 0.15],
    cell: 0.007,
    vertices: 1800,
  };
}

/** What everybody dug for: one of the four seals that kept the old king asleep. Lies on the ground, face up. */
function graveSeal(): Sculpt {
  const s = new Sculptor();
  const at = (x: number, z: number): number => hypot(x, z);
  s.layer(vary(M.gold, { vary: 0.35 }), {
    relief: (x, _y, z) => {
      const r = at(x, z);
      const a = atan2(x, z);
      const rays = smoothstep(0.35, 0.8, sin(a * 12)) * smoothstep(0.13, 0.16, r) * smoothstep(0.23, 0.21, r);
      const ring = smoothstep(0.008, 0.003, abs(r - 0.115)) + smoothstep(0.008, 0.003, abs(r - 0.245));
      return -rays * 0.008 + ring * 0.008;
    },
    reliefMax: 0.012,
  })
    .add(cylinder([0, 0, 0], 0.27, 0.026, 0.014))
    .add(torus([0, 0.012, 0], 0.262, 0.02))
    // Broken off on one side: it was torn out of the wall
    .cut(place(box([0, 0, 0], [0.08, 0.2, 0.2], 0.01), [0.29, 0, 0.12], [0, 0.5, 0.1]));
  const dark = s.layer(M.darkSteel);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.2;
    dark.add(
      place(box([0, 0, 0], [0.015, 0.012, 0.026], 0.004), [sin(a) * 0.19, 0.026, cos(a) * 0.19], [0, a, 0]),
    );
  }
  // A sleeping face in the middle
  s.layer(M.bone, { relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 3) * 0.004, reliefMax: 0.004 })
    .add(ellipsoid([0, 0.03, -0.012], [0.07, 0.042, 0.078]))
    .add(ellipsoid([0, 0.03, 0.06], [0.046, 0.032, 0.036]), undefined, 0.02)
    .add(capsule([0, 0.07, 0.0], [0, 0.068, 0.032], 0.008, 0.012), undefined, 0.012)
    .cut(capsule([0.016, 0.071, -0.004], [0.046, 0.06, -0.001], 0.0075))
    .cut(capsule([-0.016, 0.071, -0.004], [-0.046, 0.06, -0.001], 0.0075))
    .cut(capsule([-0.02, 0.062, 0.06], [0.02, 0.062, 0.06], 0.006));
  s.layer(vary(M.curseEye, { glow: 2.2 }))
    .add(capsule([0.02, 0.061, -0.003], [0.042, 0.053, -0.001], 0.006))
    .add(capsule([-0.02, 0.061, -0.003], [-0.042, 0.053, -0.001], 0.006));
  return {
    name: 'graveSeal',
    layers: s.layers,
    min: [-0.32, -0.05, -0.32],
    max: [0.32, 0.11, 0.32],
    cell: 0.0058,
    vertices: 3900,
  };
}

/** A pillar that carries the ceiling of the hall: four beams, iron bands and wedges. */
function pillar(): Sculpt {
  const s = new Sculptor();
  const grain = (x: number, y: number, z: number): number =>
    noise3(x * 26, y * 2.4, z * 26) * 0.009 + noise3(x * 60, y * 4, z * 60) * 0.004;
  const wood = s.layer(M.oldWood, { relief: grain, reliefMax: 0.013 });
  for (const x of [-1, 1])
    for (const z of [-1, 1]) wood.add(box([0.135 * x, 1.75, 0.135 * z], [0.122, 1.75, 0.122], 0.022));
  wood.add(box([0, 0.12, 0], [0.42, 0.12, 0.42], 0.03));
  wood.add(box([0, 3.28, 0], [0.52, 0.13, 0.17], 0.025)).add(box([0, 3.45, 0], [0.17, 0.12, 0.62], 0.025));
  for (const k of [1, -1]) {
    wood.add(place(box([0, 0, 0], [0.065, 0.4, 0.07], 0.014), [0.38 * k, 2.92, 0], [0, 0, k * -0.75]));
    wood.add(place(box([0, 0, 0], [0.07, 0.4, 0.065], 0.014), [0, 2.98, 0.4 * k], [k * 0.75, 0, 0]));
  }
  const bands = s.layer(M.rust, {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.006,
    reliefMax: 0.006,
  });
  const studs = s.layer(M.iron);
  for (const y of [0.52, 1.5, 2.42]) {
    bands.add(
      shape(
        (x, yy, z) => max(abs(max(abs(x), abs(z)) - 0.268) - 0.012, abs(yy - y) - 0.055),
        [0, y, 0],
        0.42,
      ),
    );
    for (const [x, z] of [
      [0.14, 0.283],
      [-0.14, 0.283],
      [0.283, 0.14],
      [-0.283, 0.14],
      [0.14, -0.283],
      [-0.14, -0.283],
    ])
      studs.add(sphere([x, y, z], 0.021));
  }
  // Chalk marks of the shift: he counts them
  s.layer(vary(M.bone, { detail: 'none', rough: 1 })).add(
    shape(
      (x, y, z) => {
        let line = 1;
        for (let i = 0; i < 4; i++) line = min(line, abs(x + 0.13 - i * 0.055) - 0.0065);
        line = min(line, (abs(x + 0.045 + (y - 1.98) * 0.8) - 0.0075) * 0.75);
        return max(line, abs(y - 1.98) - 0.09, abs(z - 0.259) - 0.0045);
      },
      [0, 1.98, 0.26],
      0.24,
    ),
  );
  return {
    name: 'pillar',
    layers: s.layers,
    min: [-0.66, -0.02, -0.75],
    max: [0.66, 3.6, 0.75],
    cell: 0.017,
    vertices: 6500,
  };
}

/** What is left of it. */
function stump(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(M.oldWood, {
    relief: (x, y, z) => noise3(x * 26, y * 2.4, z * 26) * 0.009,
    reliefMax: 0.01,
  });
  const tops = [0.62, 0.44, 0.5, 0.8];
  let i = 0;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const top = tops[i++];
      wood.add(
        shape(
          (px, y, pz) => {
            const d = max(abs(px - 0.135 * x) - 0.112, abs(pz - 0.135 * z) - 0.112);
            const splinter = noise3(px * 34, 3, pz * 34) * 0.16 + noise3(px * 80, 5, pz * 80) * 0.05;
            return max(d, -y, (y - top - splinter) * 0.45) - 0.008;
          },
          [0.135 * x, 0.5, 0.135 * z],
          0.75,
        ),
      );
    }
  wood.add(box([0, 0.12, 0], [0.42, 0.12, 0.42], 0.03));
  // Fresh wood where it broke
  s.layer(vary(M.wood, { edge: hex('#d9b98a') })).add(
    shape(
      (x, y, z) => max(abs(x) - 0.2, abs(z) - 0.2, y - 0.52 - noise3(x * 30, 9, z * 30) * 0.2, 0.3 - y) * 0.5,
      [0, 0.5, 0],
      0.5,
    ),
  );
  s.layer(M.rust).add(
    shape(
      (x, y, z) => max(abs(max(abs(x), abs(z)) - 0.27) - 0.012, abs(y - 0.4 - x * 0.12) - 0.05),
      [0, 0.4, 0],
      0.42,
    ),
  );
  return {
    name: 'pillarStump',
    layers: s.layers,
    min: [-0.46, -0.02, -0.46],
    max: [0.46, 1.08, 0.46],
    cell: 0.013,
    vertices: 3200,
  };
}

/** One of the pieces that fly when a pillar breaks. */
function splinter(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, { relief: (x, y, z) => noise3(x * 26, y * 2.4, z * 26) * 0.01, reliefMax: 0.01 }).add(
    shape(
      (x, y, z) => {
        const jag = noise3(x * 30, 1, z * 30) * 0.22;
        return max(abs(x) - 0.11, abs(z) - 0.085, abs(y) - 0.55 - jag) * 0.55;
      },
      [0, 0, 0],
      0.85,
    ),
  );
  s.layer(M.rust).add(
    shape(
      (x, y, z) => max(max(abs(abs(x) - 0.118) - 0.01, abs(z) - 0.1), abs(y - 0.12) - 0.045),
      [0, 0.12, 0],
      0.2,
    ),
  );
  return {
    name: 'splinter',
    layers: s.layers,
    min: [-0.15, -0.8, -0.13],
    max: [0.15, 0.8, 0.13],
    cell: 0.012,
    vertices: 900,
  };
}

export const MODELS = { foreman, handBell, graveSeal, pillar, pillarStump: stump, splinter };
