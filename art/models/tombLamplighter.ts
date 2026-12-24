import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { DELVER, RIGS, SPIRIT, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, arms, legs, mix, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets } from '../parts/frost.ts';
import { flame } from '../parts/lava.ts';
import {
  deathMask,
  GLOOM,
  GRAVE_SKIN,
  PALE,
  SHROUD,
  STARE,
  TARNISH,
  thornCross,
  VIOLET,
  VOID_BLACK,
  worn,
  wraps,
} from '../parts/tomb.ts';

const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
const P = DELVER;

const COAT = material('#2c3040', {
  rough: 0.9,
  detail: 'cloth',
  edge: hex('#7c849c'),
  wear: 0.55,
  crease: 0.85,
  vary: 0.4,
});
const LINING = vary(COAT, { color: hex('#191522'), edge: hex('#5b4a7c') });
/** Lene knitted it. It is the only warm thing down here. */
const SCARF = material('#8c2f24', {
  rough: 0.98,
  detail: 'cloth',
  edge: hex('#d8745a'),
  wear: 0.4,
  crease: 0.9,
  vary: 0.35,
});

/** The man who lit the lamps of the mine every evening. He is still in there, somewhere. */
function tombLamplighter(): Sculpt {
  const s = new Sculptor();
  const folds = (x: number, y: number, z: number): number =>
    sin(y * 28 + z * 18 + x * 9) * 0.005 + noise3(x * 9, y * 9, z * 9) * 0.008;
  arms(s, P, GRAVE_SKIN, 1.0, 1.28, (x, y, z) => fbm(x * 15, y * 9, z * 15, 3) * 0.006);
  legs(s, P, vary(M.darkCloth, { color: hex('#2b2a35') }), M.darkLeather, M.black, 1.04, 1.18, folds);

  const torso = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.12, 1.28, y);
    const down = smoothstep(1.1, 0.96, y);
    const out = smoothstep(0.17, 0.28, abs(x)) * up * 0.5;
    return [
      ['chest', up - out],
      [x > 0 ? 'armL' : 'armR', out],
      ['spine', max(0, 1 - up - down)],
      ['hips', down],
    ];
  };
  // ---- A long coat that stands open below the belt, with a collar turned up
  s.layer(COAT, { weights: torso, relief: folds, reliefMax: 0.013 })
    .add(ellipsoid([0, 1.33, 0.003], [0.222, 0.195, 0.158]), 'chest', 0.05)
    .add(ellipsoid([0, 1.09, 0.003], [0.178, 0.17, 0.14]), 'spine', 0.08)
    .add(capsule([-0.18, 1.46, -0.01], [0.18, 1.46, -0.01], 0.08), 'chest', 0.06);
  const tails = {
    weights: (x: number, y: number, z: number): [string, number][] => {
      const low = smoothstep(1.0, 0.45, y);
      const w = smoothstep(0, 0.12, abs(x)) * (z > 0 ? 0.85 : 0.55);
      const knee = smoothstep(0.6, 0.35, y) * 0.35;
      return [
        ['hips', 1 - low * w],
        [x > 0 ? 'legL' : 'legR', low * w * (1 - knee)],
        [x > 0 ? 'kneeL' : 'kneeR', low * w * knee],
      ];
    },
  };
  const skirt = (thick: number, grow: number, over: number) =>
    shape(
      (x, y, z) => {
        const t = max(0, 1.02 - y);
        const a = atan2(x, z);
        const d =
          (hypot(x / (0.186 + t * 0.2 + grow), (z + t * t * 0.1) / (0.152 + t * 0.2 + grow)) - 1) *
          (0.155 + t * 0.16);
        const wave = sin(a * 9 + 1) * 0.016 * smoothstep(1.0, 0.55, y);
        const open = z > 0 ? 0.03 + t * 0.2 - abs(x) : -1;
        const hem = 0.3 + over + noise3(x * 9, 3, z * 9) * 0.09 + abs(sin(a * 5)) * 0.05 - y;
        return max(abs(d + wave) - thick, y - 1.04, hem, open) * 0.66;
      },
      [0, 0.66, -0.02],
      0.58,
    );
  s.layer(COAT, { ...tails, relief: (x, y, z) => folds(x, y, z) * 0.5, reliefMax: 0.007 }).add(
    skirt(0.0125, 0, 0),
    'hips',
    0,
  );
  s.layer(LINING, tails).add(skirt(0.008, -0.022, 0.02), 'hips', 0);
  const sleeve = s.layer(COAT, { relief: folds, reliefMax: 0.013 });
  const cuffs = s.layer(vary(COAT, { color: hex('#3c4258') }), { stiff: true });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    sleeve
      .add(capsule(a, e, 0.1, 0.082), `arm${tag}`, 0.03)
      .add(capsule(e, mix(e, h, 0.78), 0.08, 0.077), `elbow${tag}`, 0.03);
    cuffs.add(capsule(mix(e, h, 0.66), mix(e, h, 0.86), 0.088, 0.086), `elbow${tag}`, 0);
    sleeve.cut(sphere(add(h, [0, 0.0, 0]), 0.05));
  }
  s.layer(COAT, { bone: 'chest', stiff: true }).add(
    shape(
      (x, y, z) => {
        const t = y - 1.46;
        const a = atan2(x, z);
        const d = hypot(x / 1.12, z + 0.0 - t * 0.12) - 0.112 - t * 0.42;
        return (
          max(
            abs(d) - 0.011,
            1.45 - y,
            y - 1.625 + abs(sin(a * 0.5 + PI / 2)) * 0.05,
            z > 0 ? 0.075 - abs(x) + t * 0.1 : -1,
          ) * 0.75
        );
      },
      [0, 1.54, 0],
      0.26,
    ),
    'chest',
    0,
  );
  const brass = s.layer(vary(M.brass, { edge: hex('#f0d49a') }), { stiff: true });
  for (let i = 0; i < 4; i++)
    for (const k of [-1, 1])
      brass.add(
        sphere([0.066 * k, 1.4 - i * 0.085, 0.151 - abs(i - 1) * 0.006], 0.0125),
        i < 2 ? 'chest' : 'spine',
        0,
      );
  // Belt with an oil can, wicks and a ring of keys
  s.layer(M.leather, { bone: 'hips', stiff: true })
    .add(
      shape(
        (x, y, z) => max(abs((hypot(x / 0.202, z / 0.17) - 1) * 0.17) - 0.013, abs(y - 1.0) - 0.028),
        [0, 1.0, 0],
        0.24,
      ),
      'hips',
      0,
    )
    .add(box([-0.17, 0.915, 0.09], [0.046, 0.055, 0.034], 0.014), 'hips', 0);
  brass
    .add(box([0, 1.0, 0.178], [0.034, 0.03, 0.01], 0.006), 'hips', 0)
    .add(cylinder([0.2, 0.9, 0.045], 0.046, 0.055, 0.012), 'hips', 0.01)
    .add(capsule([0.2, 0.95, 0.045], [0.2, 1.0, 0.05], 0.018, 0.014), 'hips', 0.012)
    .add(capsule([0.215, 0.965, 0.06], [0.262, 1.02, 0.125], 0.009, 0.005), 'hips', 0.008);

  // ---- The scarf, twice around the neck, one end long in front
  const knit = s.layer(SCARF, {
    relief: (x, y, z) => sin(atan2(x, z) * 46) * 0.0028 + sin(y * 210) * 0.0016,
    reliefMax: 0.005,
    bone: 'chest',
    stiff: true,
  });
  knit
    .add(place(torus([0, 0, 0], 0.103, 0.034), [0, 1.535, 0.012], [0.2, 0, 0.06]), 'chest', 0.01)
    .add(place(torus([0, 0, 0], 0.096, 0.031), [0, 1.578, 0.016], [0.1, 0, -0.09]), 'chest', 0.01);
  s.layer(SCARF, {
    relief: (x, y) => sin(x * 170) * 0.002 + sin(y * 200) * 0.0016,
    reliefMax: 0.004,
    weights: (_x, y) => [
      ['chest', smoothstep(1.02, 1.2, y)],
      ['hips', 1 - smoothstep(1.02, 1.2, y)],
    ],
  }).add(
    shape(
      (x, y, z) => {
        const t = 1.52 - y;
        const front = 0.118 + min(t, 0.2) * 0.26 + max(0, t - 0.5) * 0.12 + sin(y * 14) * 0.008;
        const middle = 0.075 + sin(y * 9) * 0.014;
        const fringe = 0.86 + (abs(((x * 46 + 9) % 1) - 0.5) < 0.22 ? 0.035 : 0);
        return max(abs(z - front) - 0.0155, abs(x - middle) - 0.044 - t * 0.012, y - 1.53, fringe - y) * 0.72;
      },
      [0.075, 1.2, 0.17],
      0.4,
    ),
    'chest',
    0,
  );

  // ---- His own face on the left, the mask on the right, and light in between
  const H = P.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  const skin = s.layer(GRAVE_SKIN, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 3) * 0.004,
    reliefMax: 0.004,
  });
  skin
    .add(capsule([0, 1.45, 0.0], at(0, 0.03, 0.01), 0.058, 0.054), 'chest', 0.03)
    .add(ellipsoid(at(0, 0.115, 0.012), [0.092, 0.112, 0.106]), 'head', 0.02)
    .add(ellipsoid(at(0, 0.03, 0.058), [0.056, 0.05, 0.054]), 'head', 0.035)
    .add(capsule(at(0.052, 0.135, 0.09), at(0, 0.135, 0.104), 0.0175), 'head', 0.02)
    .add(capsule(at(0, 0.125, 0.11), at(0, 0.086, 0.132), 0.011, 0.016), 'head', 0.014)
    .add(ellipsoid(at(0.05, 0.078, 0.082), [0.025, 0.018, 0.024]), 'head', 0.02)
    // The eye is closed.
    .add(ellipsoid(at(0.038, 0.107, 0.098), [0.0175, 0.0125, 0.012]), 'head', 0.004);
  s.layer(vary(M.darkCloth, { color: hex('#4b433f'), detail: 'wood', edge: hex('#9d9088') }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => abs(sin(x * 140 + noise3(x * 20, y * 9, z * 20) * 4)) * 0.007,
    reliefMax: 0.007,
  })
    .add(ellipsoid(at(0.012, -0.002, 0.07), [0.064, 0.06, 0.05]), 'head', 0.02)
    .add(capsule(at(0.02, -0.03, 0.08), at(0.022, -0.085, 0.092), 0.036, 0.012), 'head', 0.02)
    .add(capsule(at(0.004, 0.058, 0.125), at(0.052, 0.048, 0.104), 0.014, 0.008), 'head', 0.01)
    .add(ellipsoid(at(0, 0.135, -0.03), [0.1, 0.1, 0.096]), 'head', 0.02);
  const mask = deathMask(1.42, 0);
  const m = at(0, 0.098, 0.105);
  // Broken along a crooked line from the brow to the chin
  const half = shape(
    (x, y) => max((x - 0.006 - sin((y - m[1]) * 58) * 0.009 - (y - m[1]) * 0.16) * 0.8, y - m[1] - 0.076),
    m,
    0.4,
  );
  const face = s.layer(vary(PALE, { detail: 'skin', rough: 0.42 }), { bone: 'head', stiff: true });
  face.add(intersect(place(mask.face, m), half), 'head', 0);
  for (const h of mask.holes) face.cut(place(h, m));
  s.layer(VOID_BLACK, { bone: 'head', stiff: true }).add(
    intersect(ellipsoid(add(m, [0, -0.02, -0.02]), [0.078, 0.1, 0.034]), half),
    'head',
    0,
  );
  s.layer(vary(STARE, { glow: 6.5 }), { bone: 'head', stiff: true }).add(
    place(mask.eyes[0], add(m, [0, 0, 0.003])),
    'head',
    0,
  );
  s.layer(vary(VIOLET, { glow: 1.8 }), { bone: 'head', stiff: true }).add(
    intersect(
      intersect(
        place(mask.face, add(m, [0, 0, -0.006])),
        shape((x, y, z) => half.d(x - 0.009, y, z), m, 0.4),
      ),
      halfSpace([0, 0, -1], -(m[2] - 0.05)),
    ),
    'head',
    0,
  );
  // A flat cap of the lamplighters' guild
  s.layer(vary(M.leather, { color: hex('#3a2a22') }), { bone: 'head', stiff: true })
    .add(ellipsoid(at(0, 0.2, 0.0), [0.118, 0.056, 0.128]), 'head', 0.02)
    .add(
      place(ellipsoid([0, 0, 0], [0.088, 0.011, 0.062]), at(0, 0.185, 0.122), [0.28, 0, 0]),
      'head',
      0.012,
    );
  brass.add(sphere(at(0, 0.212, 0.12), 0.017), 'head', 0);

  // ---- What holds him up: it broke out of his back and out of the arm that strikes
  const grown = s.layer(vary(VIOLET, { glow: 0.95 }), { stiff: true });
  for (const [x, y, z, rx, rz, r, h] of [
    [0.05, 1.42, -0.13, -0.85, -0.2, 0.044, 0.34],
    [-0.08, 1.4, -0.13, -0.95, 0.35, 0.04, 0.29],
    [0.12, 1.33, -0.12, -1.1, -0.6, 0.032, 0.2],
    [-0.01, 1.28, -0.14, -1.3, 0.1, 0.036, 0.22],
    [-0.15, 1.33, -0.1, -1.0, 0.8, 0.03, 0.17],
    [0.02, 1.48, -0.1, -0.5, 0.05, 0.032, 0.25],
  ])
    grown.add(place(facets(r, h, 6, x * 90), [x, y, z], [rx, 0.3, rz]), 'chest', 0);
  const [ra, re, rh] = [side(-1, P.arm), side(-1, P.elbow), side(-1, P.hand)];
  for (const [x, y, z, rx, rz, r, h] of [
    [-0.04, 0.07, 0, -0.1, 0.5, 0.04, 0.24],
    [-0.075, 0.02, -0.04, -0.7, 0.95, 0.032, 0.18],
    [0.03, 0.06, -0.05, -0.6, 0.1, 0.028, 0.16],
  ])
    grown.add(place(facets(r, h, 6, x * 90 + 4), add(ra, [x, y, z]), [rx, 0.3, rz]), 'armR', 0);
  grown.add(place(facets(0.026, 0.14, 5, 3), add(re, [-0.02, 0.01, -0.06]), [-1.5, 0, 0.4]), 'elbowR', 0);
  const veins = s.layer(vary(VIOLET, { glow: 1.7 }), { stiff: true });
  veins.add(
    capsule(add(mix(re, rh, 0.9), [-0.03, 0, 0.02]), add(rh, [-0.045, -0.06, 0.03]), 0.008, 0.005),
    'handR',
    0.004,
  );
  wraps(
    s.layer(SHROUD, { bone: 'elbowL', stiff: true }),
    'elbowL',
    mix(P.elbow, P.hand, 0.88),
    add(P.hand, [0.02, -0.045, 0.01]),
    0.052,
    0.05,
    3,
    1,
  );
  // The four seals hang from his neck. He took one of them himself.
  const seals = s.layer(TARNISH, { bone: 'chest', stiff: true });
  for (let i = 0; i < 4; i++) {
    const x = -0.125 + i * 0.052 - (i > 1 ? 0.004 : 0);
    const y = 1.31 - sin(((i + 0.5) / 4) * PI) * 0.05;
    const z = 0.168 + (0.13 - abs(x)) * 0.05;
    seals.add(place(cylinder([0, 0, 0], 0.026, 0.0065, 0.003), [x, y, z], [PI / 2 - 0.1, 0, 0]), 'chest', 0);
    seals.add(place(thornCross(0.0145, 0.0032), [x, y, z + 0.01], [-0.1, 0, 0]), 'chest', 0);
  }
  return {
    name: 'tombLamplighter',
    layers: s.layers,
    min: [-0.7, -0.02, -0.52],
    max: [0.7, 1.98, 0.42],
    cell: 0.0078,
    vertices: 14500,
    crowd: 0.45,
    rig: RIGS.tombLamplighter,
  };
}

/** A lamplighter's pole. The hook for the lamps has been sharpened by something. Grip at the origin, lamp up. */
function tombPole(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, { relief: (x, y, z) => fbm(x * 30, y * 5, z * 30, 2) * 0.003, reliefMax: 0.004 }).add(
    capsule([0, -0.62, 0], [0, 0.82, 0], 0.0195, 0.0175),
    undefined,
    0,
  );
  const brass = s.layer(vary(M.brass, { edge: hex('#f3dcaa') }));
  for (const y of [-0.6, -0.1, 0.12, 0.5, 0.78]) brass.add(torus([0, y, 0], 0.024, 0.009), undefined, 0);
  brass
    .add(capsule([0, -0.62, 0], [0, -0.74, 0], 0.022, 0.004), undefined, 0.006)
    .add(capsule([0, 0.8, 0], [0, 0.9, 0], 0.026, 0.02), undefined, 0.01)
    .add(cylinder([0, 0.915, 0], 0.056, 0.009, 0.004), undefined, 0.004)
    .add(cylinder([0, 1.075, 0], 0.058, 0.009, 0.004), undefined, 0.004)
    .add(capsule([0, 1.08, 0], [0, 1.14, 0], 0.036, 0.014), undefined, 0.01)
    .add(capsule([0, 1.13, 0], [0, 1.245, 0.045], 0.0135, 0.016), undefined, 0.01);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    brass.add(
      capsule([sin(a) * 0.05, 0.91, cos(a) * 0.05], [sin(a) * 0.05, 1.08, cos(a) * 0.05], 0.0065),
      undefined,
      0,
    );
  }
  s.layer(vary(STARE, { glow: 3.4 })).add(place(flame(0.026, 0.125, 4), [0, 0.95, 0]), undefined, 0);
  // The hook: a crescent with its edge in front
  s.layer(vary(TARNISH, { color: hex('#8b8698'), rough: 0.28, wear: 1 }), worn(24, 0.0025)).add(
    shape(
      (x, y, z) => {
        const outer = hypot(y - 0.98, z - 0.03) - 0.3;
        const inner = hypot(y - 0.9, z + 0.02) - 0.262;
        const edge = smoothstep(-0.05, 0.0, outer);
        return max(outer, -inner, 0.02 - z, abs(x) - 0.0165 * (1 - edge * 0.9), 0.78 - y) * 0.75;
      },
      [0, 1.05, 0.18],
      0.36,
    ),
    undefined,
    0,
  );
  s.layer(vary(VIOLET, { glow: 0.9 }))
    .add(place(facets(0.022, 0.15, 5, 2), [0.004, 0.8, -0.015], [-0.75, 0, 0]), undefined, 0)
    .add(place(facets(0.017, 0.1, 5, 4), [0.014, 0.76, -0.01], [-1.1, 0, -0.5]), undefined, 0);
  return {
    name: 'tombPole',
    layers: s.layers,
    min: [-0.09, -0.78, -0.16],
    max: [0.09, 1.3, 0.36],
    cell: 0.0068,
    vertices: 3600,
    crowd: 0.45,
  };
}

/** Older than the tomb. It does not know what it looks like, so it looks like everybody who was ever afraid of it. */
function tombSpirit(): Sculpt {
  const s = new Sculptor();
  const smoke = (x: number, y: number, z: number): number =>
    fbm(x * 5, y * 2.6, z * 5, 4) * 0.045 +
    sin(y * 11 + x * 5 + noise3(x * 2.4, y * 2.4, z * 2.4) * 5) * 0.012;
  const G = SPIRIT;
  // ---- A mantle that ends in smoke
  s.layer(GLOOM, {
    relief: (x, y, z) => smoke(x, y, z) * 0.5,
    reliefMax: 0.03,
    weights: (_x, y) => {
      const up = smoothstep(1.8, 2.5, y);
      const low = smoothstep(1.35, 0.6, y);
      return [
        ['chest', up],
        ['root', max(0, 1 - up - low)],
        ['tail', low],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 2.75 - y);
        const zz = z + t * t * 0.12;
        const wide = 0.52 + sin(min(t, 1.6) * 1.5) * 0.12 - max(0, t - 1.4) * 0.2;
        const deep = 0.34 + sin(min(t, 1.6) * 1.6) * 0.1 - max(0, t - 1.4) * 0.12;
        const a = atan2(x, zz);
        const d =
          (hypot(x / max(0.1, wide), zz / max(0.1, deep)) - 1) * max(0.1, deep) +
          (sin(a * 8 + y * 2) * 0.035 + sin(a * 3 + y) * 0.035) * smoothstep(0.2, 1.4, t) +
          max(0, y - 2.55) ** 2 * 3.4;
        const strips = 0.32 + abs(sin(a * 4 + 0.4)) ** 0.7 * 1.05 + noise3(x * 4, 2, z * 4) * 0.2;
        const open = z > 0 ? 0.11 + t * 0.12 - abs(x) : -1;
        return max(abs(d) - 0.026, y - 2.86, strips - y, open) * 0.58;
      },
      [0, 1.6, -0.1],
      1.5,
    ),
    'root',
    0,
  );
  // Ribs, one below the other, with nothing behind them but light
  const bone = s.layer(vary(PALE, { detail: 'skin' }), {
    relief: (x, y, z) => fbm(x * 12, y * 12, z * 12, 2) * 0.008,
    reliefMax: 0.01,
  });
  bone.add(capsule([0, 1.45, -0.1], [0, 2.85, -0.12], 0.045, 0.055), 'chest', 0.02);
  for (let i = 0; i < 6; i++) {
    const w = 0.36 - abs(i - 1.6) * 0.036;
    bone.add(
      place(torus([0, 0, 0], w, 0.026), [0, 2.62 - i * 0.15, 0.03], [0.28, 0, (i % 2) * 0.05]),
      'chest',
      0.012,
    );
  }
  bone.add(capsule([-0.6, 2.84, 0], [0.6, 2.84, 0], 0.055), 'chest', 0.04);
  const core = s.layer(vary(VIOLET, { glow: 1.5 }), { stiff: true });
  core
    .add(place(facets(0.13, 0.42, 6, 3), [0, 2.32, 0.02], [0, 0.3, 0.05]), 'chest', 0)
    .add(place(facets(0.12, 0.3, 6, 5), [0, 2.32, 0.02], [PI, 0.3, 0.05]), 'chest', 0);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.4;
    core.add(
      place(
        facets(0.05, 0.2, 5, i),
        [sin(a) * 0.12, 2.24 + (i % 2) * 0.14, cos(a) * 0.1 + 0.02],
        [cos(a) * 1.1, 0, -sin(a) * 1.1],
      ),
      'chest',
      0,
    );
  }
  // ---- Shoulders and arms, wrapped like the dead
  const flesh = s.layer(GLOOM, { relief: smoke, reliefMax: 0.06 });
  const cloth = s.layer(SHROUD, {
    relief: (x, y, z) => noise3(x * 14, y * 14, z * 14) * 0.008,
    reliefMax: 0.01,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [G[`arm${tag}`], G[`fore${tag}`], G[`hand${tag}`]];
    flesh
      .add(capsule(mix(a, [0, 2.8, 0], 0.4), a, 0.15, 0.14), `arm${tag}`, 0.08)
      .add(capsule(a, e, 0.115, 0.075), `arm${tag}`, 0.05)
      .add(capsule(e, h, 0.078, 0.06), `fore${tag}`, 0.04);
    wraps(cloth, `fore${tag}`, mix(e, h, 0.1), mix(e, h, 0.95), 0.1, 0.076, 7, k);
    wraps(cloth, `arm${tag}`, mix(a, e, 0.45), mix(a, e, 0.9), 0.128, 0.108, 3, k * 2);
    bone.add(ellipsoid(add(h, [0, -0.07, 0.04]), [0.055, 0.1, 0.085]), `hand${tag}`, 0.03);
    // The hands of somebody who plays with a puppet
    for (let i = 0; i < 4; i++) {
      const from = add(h, [0.01 * k, -0.13, -0.03 + i * 0.052]);
      const mid = add(from, [0.075 * k, -0.17, 0.05 + i * 0.018]);
      const tip = add(mid, [-0.045 * k, -0.24 + (i % 2) * 0.03, 0.045]);
      bone
        .add(capsule(from, mid, 0.027, 0.0215), `hand${tag}`, 0.012)
        .add(capsule(mid, tip, 0.0215, 0.005), `hand${tag}`, 0.012);
    }
    bone.add(
      capsule(add(h, [-0.02 * k, -0.06, 0.1]), add(h, [-0.09 * k, -0.24, 0.24]), 0.026, 0.006),
      `hand${tag}`,
      0.02,
    );
    // Long rags from the arms
    flesh.add(
      shape(
        (x, y, z) => {
          const u = max(0, min(1, (x * k - 0.62) / 0.62));
          const top = 2.85 - u * 0.95;
          const hang = (0.55 - u * 0.2) * (0.35 + abs(sin(x * 10 + k)) * 0.65);
          return (
            max(
              abs(z - 0.03 - u * 0.14 - sin(x * 7) * 0.03) - 0.02,
              y - top,
              top - hang - y,
              0.6 - x * k,
              x * k - 1.2,
            ) * 0.5
          );
        },
        [0.9 * k, 2.2, 0.08],
        0.85,
      ),
      `arm${tag}`,
      0.05,
    );
  }
  // ---- One great mask below a hood, and the crown that the first king was buried with
  const H = G.head;
  const m = add(H, [0, 0.02, 0.24]);
  const mask = deathMask(3.7, 1);
  const face = s.layer(vary(PALE, { rough: 0.45 }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      fbm(x * 9, y * 9, z * 9, 3) * 0.008 + max(0, 1 - abs(noise3(x * 3.4, y * 3.4, z * 3.4)) * 30) * 0.012,
    reliefMax: 0.02,
  });
  face.add(intersect(place(mask.face, m, [0.12, 0, 0]), halfSpace([0, 1, 0], H[1] + 0.27)), 'head', 0);
  for (const h of mask.holes) face.cut(place(h, m, [0.12, 0, 0]));
  s.layer(VOID_BLACK, { bone: 'head', stiff: true }).add(
    ellipsoid(add(m, [0, -0.05, -0.13]), [0.24, 0.32, 0.09]),
    'head',
    0,
  );
  const eyes = s.layer(vary(STARE, { glow: 6 }), { bone: 'head', stiff: true });
  for (const h of mask.eyes) eyes.add(place(h, m, [0.12, 0, 0]), 'head', 0);
  s.layer(vary(VIOLET, { glow: 2 }), { bone: 'head', stiff: true }).add(
    place(mask.sign, m, [0.12, 0, 0]),
    'head',
    0,
  );
  s.layer(GLOOM, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => smoke(x, y, z) * 0.4,
    reliefMax: 0.03,
  }).add(
    shape(
      (x, y, z) => {
        const q = y - H[1] - 0.02;
        const t = max(0, -q);
        const zz = z - H[2] + 0.02 + t * 0.18;
        const d = hypot(x / (0.375 + t * 0.22), max(q, 0) / 0.44, zz / (0.4 + t * 0.1)) - 1;
        const opening = zz > 0.02 ? 0.29 + t * 0.12 - abs(x) - max(0, q - 0.2) * 0.8 : -1;
        return max(abs(d * 0.33) - 0.024, H[1] - 0.62 + abs(sin(atan2(x, zz) * 4)) * 0.18 - y, opening) * 0.7;
      },
      [0, H[1] - 0.05, H[2] - 0.05],
      0.75,
    ),
    'head',
    0,
  );
  const crown = s.layer(TARNISH, { bone: 'head', stiff: true });
  crown.add(place(torus([0, 0, 0], 0.35, 0.032), add(H, [0, 0.27, 0]), [0.14, 0, 0]), 'head', 0);
  for (let i = 0; i < 15; i++) {
    const w = (i / 15) * PI * 2;
    const long = i % 3 === 0 ? 0.56 : i % 3 === 1 ? 0.28 : 0.38;
    const from = add(H, [sin(w) * 0.35, 0.27 - cos(w) * 0.05, cos(w) * 0.35]);
    crown.add(
      capsule(from, add(from, [sin(w) * long * 0.5, long, cos(w) * long * 0.42]), 0.034, 0.004),
      'head',
      0.012,
    );
    if (i % 3 === 0)
      crown.add(
        capsule(
          add(from, [sin(w) * long * 0.22, long * 0.45, cos(w) * long * 0.2]),
          add(from, [sin(w + 0.7) * 0.2 + sin(w) * 0.1, long * 0.62, cos(w + 0.7) * 0.2 + cos(w) * 0.1]),
          0.016,
          0.003,
        ),
        'head',
        0.008,
      );
  }
  return {
    name: 'tombSpirit',
    layers: s.layers,
    min: [-1.62, 0.2, -1.05],
    max: [1.62, 4.05, 1.12],
    cell: 0.0205,
    vertices: 13000,
    crowd: 0.5,
    rig: RIGS.tombSpirit,
  };
}

export const MODELS = { tombLamplighter, tombPole, tombSpirit };
