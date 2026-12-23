import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, WARDEN } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, arms, legs, mix, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { FROZEN_IRON, facets, ICE, icicle, LIT_ICE, SNOW } from '../parts/frost.ts';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;
const P = WARDEN;

/** The blue of the old royal guard, stiff with frost. */
const GOWN = material('#1c2f55', {
  rough: 0.92,
  detail: 'cloth',
  edge: hex('#a9c6dc'),
  wear: 0.75,
  crease: 0.8,
  vary: 0.4,
});
/** Plate that has been cold for so long that it is hardly metal any more. */
const PLATE = vary(M.steel, {
  color: hex('#7f98ab'),
  edge: hex('#f2fbff'),
  rough: 0.34,
  wear: 0.9,
  crease: 0.9,
});
const SILVER = vary(M.gold, { color: hex('#b9cad6'), edge: hex('#ffffff'), rough: 0.3 });

/** She was told to guard the way down. Nobody ever came to relieve her. */
function frostWarden(): Sculpt {
  const s = new Sculptor();
  const folds = (x: number, y: number, z: number): number =>
    sin(y * 24 + z * 15 + x * 10) * 0.005 + noise3(x * 9, y * 9, z * 9) * 0.007;
  const still = (): number => 0;
  arms(s, P, GOWN, 0.94, 1.16, folds);
  legs(s, P, GOWN, vary(M.darkLeather, { color: hex('#232833') }), M.black, 1.0, 1.16, folds);

  const torso = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.14, 1.3, y);
    const down = smoothstep(1.12, 1.0, y);
    const out = smoothstep(0.2, 0.32, abs(x)) * up * 0.4;
    return [
      ['chest', up - out],
      [x > 0 ? 'armL' : 'armR', out],
      ['spine', max(0, 1 - up - down)],
      ['hips', down],
    ];
  };

  // ---- Breastplate with a ridge down the middle, narrow at the waist
  const girth = (y: number): readonly [number, number] => {
    const chest = smoothstep(1.12, 1.44, y) * smoothstep(1.68, 1.5, y);
    const hip = smoothstep(1.14, 1.0, y);
    return [0.158 + chest * 0.07 + hip * 0.035, 0.122 + chest * 0.062 + hip * 0.035];
  };
  const cuirass = shape(
    (x, y, z) => {
      const [rx, rz] = girth(y);
      const ridge = z > 0 ? exp(-((x / 0.035) ** 2)) * 0.024 * smoothstep(1.05, 1.3, y) : 0;
      const lames = y < 1.24 ? -max(0, 1 - abs(sin((y - 1.02) * 52)) * 4) * 0.006 : 0;
      const d = (hypot(x / rx, (z - 0.01) / rz) - 1) * rz - ridge - lames;
      return max(d, y - 1.6 + abs(x) * 0.12, 0.99 - y) * 0.8;
    },
    [0, 1.3, 0.01],
    0.42,
  );
  s.layer(PLATE, {
    weights: torso,
    relief: (x, y, z) => -max(0, 1 - abs(noise3(x * 9, y * 7, z * 9)) * 16) * 0.004,
    reliefMax: 0.005,
  }).add(cuirass, 'chest', 0);
  // The curse sits behind the clear ice in her breast.
  s.layer(M.crystal, { bone: 'chest', stiff: true }).add(
    place(facets(0.05, 0.13, 6, 2), [0, 1.375, 0.185], [-0.12, 0.3, 0]),
    'chest',
    0,
  );
  const frame = s.layer(ICE, { bone: 'chest', stiff: true });
  for (const [x, y, rz, r, h] of [
    [-0.045, 1.39, 0.62, 0.042, 0.21],
    [0.045, 1.39, -0.62, 0.042, 0.21],
    [-0.05, 1.37, 1.35, 0.036, 0.16],
    [0.05, 1.37, -1.35, 0.036, 0.16],
    [-0.03, 1.34, 2.5, 0.036, 0.15],
    [0.03, 1.34, -2.5, 0.036, 0.15],
  ])
    frame.add(place(facets(r, h, 5, x * 90 + 3), [x, y, 0.182 - abs(x) * 0.4], [0.12, 0, rz]), 'chest', 0);

  // ---- Gown: long, split at both sides, its hem frozen to one jagged edge
  const flare = (y: number): number => max(0, 1.04 - y) * 0.29;
  s.layer(GOWN, {
    relief: (x, y, z) => folds(x, y, z) * 0.6,
    reliefMax: 0.007,
    weights: (x, y, z) => {
      const low = smoothstep(1.0, 0.55, y);
      const w = smoothstep(0, 0.13, abs(x)) * (z > 0 ? 0.88 : 0.62);
      return [
        ['hips', 1 - low * w],
        [x > 0 ? 'legL' : 'legR', low * w],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const f = flare(y);
        const a = atan2(x, z);
        const wave = sin(a * 11) * 0.026 * smoothstep(1.0, 0.6, y);
        const d = (hypot(x / (0.178 + f), (z - 0.005) / (0.15 + f)) - 1) * (0.15 + f * 0.8);
        const hem = 0.2 + noise3(x * 6, 3, z * 6) * 0.1 + abs(sin(a * 7)) * 0.05;
        // Open in front: she has to run in it.
        const open = z > 0 ? 0.02 + (1.0 - y) * 0.26 - abs(x) : -1;
        return max(abs(d + wave) - 0.0165, y - 1.05, hem - y, open) * 0.66;
      },
      [0, 0.62, 0.01],
      0.62,
    ),
    'hips',
    0,
  );
  // Hip plates over it
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'legL' : 'legR';
    const tasset = s.layer(PLATE, {
      weights: (_x, y) => {
        const low = smoothstep(1.0, 0.82, y) * 0.75;
        return [
          ['hips', 1 - low],
          [tag, low],
        ];
      },
    });
    for (let i = 0; i < 3; i++) {
      const y = 0.96 - i * 0.082;
      const r = 0.196 + i * 0.024;
      tasset.add(
        intersect(
          shape(
            (x, yy, z) =>
              max(
                abs((hypot(x / r, (z - 0.01) / (r * 0.94)) - 1) * r * 0.9) - 0.0095,
                abs(yy - y) - 0.052,
                0.32 - abs(atan2(x * k, z) - 1.02) - 0.98 + 0.9 * 0,
                abs(atan2(x * k, z) - 1.0) - 0.62,
              ) * 0.8,
            [0, y, 0],
            r + 0.06,
          ),
          halfSpace([-k, 0, 0], -0.02),
        ),
        tag,
        0,
      );
    }
  }
  s.layer(vary(M.darkLeather, { color: hex('#2b2430') }), { bone: 'hips', stiff: true }).add(
    shape(
      (x, y, z) => max(abs((hypot(x / 0.2, (z - 0.005) / 0.168) - 1) * 0.17) - 0.013, abs(y - 1.035) - 0.03),
      [0, 1.035, 0],
      0.25,
    ),
    'hips',
    0,
  );
  s.layer(SILVER, { bone: 'hips', stiff: true })
    .add(place(torus([0, 0, 0], 0.036, 0.0095), [0, 1.035, 0.178], [PI / 2, 0, 0]), 'hips', 0)
    .add(sphere([0, 1.035, 0.178], 0.017), 'hips', 0);

  // ---- Arms and legs in plate
  const vambrace = s.layer(PLATE, { relief: still, reliefMax: 0.001 });
  const trim = s.layer(SILVER);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [e, h] = [side(k, P.elbow), side(k, P.hand)];
    vambrace
      .add(capsule(mix(e, h, 0.14), mix(e, h, 0.82), 0.07, 0.056), `elbow${tag}`, 0.01)
      .add(
        place(facets(0.062, 0.12, 6, 4), add(e, [0.015 * k, 0.0, -0.03]), [-1.9, 0, 0.3 * k]),
        `elbow${tag}`,
        0,
      );
    trim.add(place(torus([0, 0, 0], 0.062, 0.009), mix(e, h, 0.82), [-0.2, 0, 0.42 * k]), `elbow${tag}`, 0);
    const [n, f] = [side(k, P.knee), side(k, P.foot)];
    vambrace
      .add(
        capsule(add(mix(n, f, 0.1), [0, 0, 0.012]), add(mix(n, f, 0.86), [0, 0, 0.012]), 0.088, 0.07),
        `knee${tag}`,
        0.01,
      )
      .add(ellipsoid(add(n, [0, 0.005, 0.045]), [0.075, 0.09, 0.066]), `knee${tag}`, 0.012)
      .add(ellipsoid(add(f, [0.012 * k, -0.015, 0.105]), [0.07, 0.05, 0.115]), `foot${tag}`, 0.012);
  }

  // ---- Shoulders: steel below, then blocks of ice that have grown for a hundred years. The right one is higher.
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'armL' : 'armR';
    const a = side(k, P.arm);
    const steel = s.layer(PLATE, { bone: tag, stiff: true });
    for (let i = 0; i < 3; i++)
      steel.add(
        intersect(
          place(
            shell(ellipsoid([0, 0, 0], [0.128 - i * 0.006, 0.092, 0.122 - i * 0.004]), 0.011),
            add(a, [(0.02 + i * 0.024) * k, 0.028 - i * 0.046, 0]),
            [0, 0, -0.34 * k],
          ),
          halfSpace([0, -1, 0], -(a[1] - 0.03 - i * 0.05)),
        ),
        tag,
        0,
      );
    const ice = s.layer(k > 0 ? ICE : LIT_ICE, { bone: tag, stiff: true });
    const big = k > 0 ? 0.82 : 1.16;
    for (const [x, z, rx, rz, r, h] of [
      [0.03, 0.01, 0.05, -0.36, 0.062, 0.3],
      [0.075, 0.035, 0.42, -0.86, 0.048, 0.24],
      [0.07, -0.045, -0.5, -0.74, 0.05, 0.27],
      [-0.012, -0.05, -0.55, -0.02, 0.042, 0.2],
      [0.1, -0.005, 0.0, -1.24, 0.042, 0.2],
    ])
      ice.add(
        place(facets(r * big, h * big, 6, x * 70 + k), add(a, [x * k, 0.07, z]), [rx, 0.3, rz * k]),
        tag,
        0,
      );
    s.layer(SNOW, {
      bone: tag,
      stiff: true,
      relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 2) * 0.007,
      reliefMax: 0.008,
    }).add(
      place(ellipsoid([0, 0, 0], [0.088, 0.022, 0.085]), add(a, [0.012 * k, 0.115, 0.012]), [
        0,
        0,
        -0.26 * k,
      ]),
      tag,
      0.02,
    );
  }

  // ---- Neck, and a face like a mask: calm, closed, and white
  const FACE = material('#c3d6e0', {
    rough: 0.32,
    detail: 'skin',
    edge: hex('#ffffff'),
    wear: 0.35,
    crease: 0.7,
    vary: 0.14,
  });
  const [hy, hz] = [1.785, 0.085];
  s.layer(FACE, { bone: 'head', stiff: true })
    .add(capsule([0, 1.55, 0.02], [0, 1.7, 0.055], 0.06, 0.054), 'chest', 0.03)
    .add(ellipsoid([0, hy, hz], [0.092, 0.118, 0.108]), 'head', 0.02)
    .add(ellipsoid([0, hy - 0.088, hz + 0.045], [0.052, 0.042, 0.052]), 'head', 0.045)
    .add(capsule([0, hy + 0.03, hz + 0.098], [0, hy - 0.022, hz + 0.124], 0.011, 0.0145), 'head', 0.018)
    .add(capsule([-0.022, hy - 0.058, hz + 0.1], [0.022, hy - 0.058, hz + 0.1], 0.0095), 'head', 0.012)
    .cut(ellipsoid([0.037, hy + 0.008, hz + 0.103], [0.024, 0.0125, 0.022]))
    .cut(ellipsoid([-0.037, hy + 0.008, hz + 0.103], [0.024, 0.0125, 0.022]));
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(ellipsoid([0.037, hy + 0.008, hz + 0.09], [0.02, 0.011, 0.014]), 'head', 0)
    .add(ellipsoid([-0.037, hy + 0.008, hz + 0.09], [0.02, 0.011, 0.014]), 'head', 0);

  // ---- Helmet, open in front, with wings of ice, and the crown that the cold gave her
  s.layer(PLATE, { bone: 'head', stiff: true })
    .add(
      shape(
        (x, y, z) => {
          const d = hypot(x / 0.115, (y - hy - 0.012) / 0.14, (z - hz + 0.012) / 0.134) - 1;
          const cheek = z > hz + 0.02 ? 0.066 + max(0, hy - y) * -0.12 - abs(x) : -1;
          const brow = y - hy - 0.052 + abs(x) * -0.25;
          return max(abs(d * 0.115) - 0.0095, hy - 0.115 - y, min(-brow, 1) > 0 ? cheek : -1) * 0.8;
        },
        [0, hy, hz],
        0.2,
      ),
      'head',
      0,
    )
    .add(capsule([0, hy + 0.055, hz + 0.126], [0, hy + 0.158, hz - 0.01], 0.011, 0.014), 'head', 0.012);
  s.layer(SILVER, { bone: 'head', stiff: true }).add(
    shape(
      (x, y, z) =>
        max(
          abs(hypot(x / 0.12, (z - hz + 0.012) / 0.139) - 1) * 0.12 - 0.0085,
          abs(y - hy - 0.062 - (z > hz ? (z - hz) * 0.05 : 0)) - 0.0125,
        ),
      [0, hy + 0.06, hz],
      0.17,
    ),
    'head',
    0,
  );
  const crown = s.layer(LIT_ICE, { bone: 'head', stiff: true });
  for (let i = 0; i < 9; i++) {
    const a = ((i - 4) / 9) * PI * 1.62;
    const front = cos(a);
    const long = 0.13 + 0.15 * max(0, -front) + 0.075 * (i % 2) + (i === 4 ? 0.07 : 0);
    crown.add(
      place(
        facets(0.021 + (i % 2) * 0.006, long, 5, i + 2),
        [sin(a) * 0.112, hy + 0.066, hz - 0.012 + front * 0.13],
        [front * 0.26, 0, -sin(a) * 0.36],
      ),
      'head',
      0,
    );
  }
  for (const k of [1, -1])
    for (const [y, r, h, rz, rx] of [
      [0.012, 0.024, 0.25, -0.62, -0.5],
      [-0.02, 0.019, 0.2, -0.9, -0.7],
      [-0.048, 0.015, 0.14, -1.2, -0.85],
    ])
      crown.add(
        place(facets(r, h, 5, y * 200 + k), [0.112 * k, hy + y, hz - 0.03], [rx, 0, rz * k]),
        'head',
        0,
      );
  // White hair, frozen in the wind of some other day
  const hair = s.layer(
    material('#dfe9ee', {
      rough: 0.6,
      detail: 'wood',
      edge: hex('#ffffff'),
      wear: 0.4,
      crease: 0.9,
      vary: 0.2,
    }),
    {
      relief: (x, y, z) => abs(sin(x * 120 + y * 26 + noise3(x * 14, y * 8, z * 14) * 4)) * 0.007,
      reliefMax: 0.008,
      weights: (_x, y) => {
        const low = smoothstep(1.66, 1.45, y);
        return [
          ['head', 1 - low],
          ['chest', low],
        ];
      },
    },
  );
  for (const [x, w, bx, by] of [
    [0, 0.056, 0.02, 1.16],
    [0.055, 0.045, 0.11, 1.26],
    [-0.055, 0.047, -0.1, 1.22],
    [0.09, 0.03, 0.17, 1.38],
    [-0.09, 0.03, -0.17, 1.36],
  ])
    hair
      .add(capsule([x, hy - 0.05, hz - 0.12], [(x + bx) / 2, 1.5, -0.165], w * 0.8, w), 'head', 0.025)
      .add(capsule([(x + bx) / 2, 1.5, -0.165], [bx, by, -0.215], w, 0.008), 'chest', 0.025);

  // ---- Cloak from both shoulders, torn, with icicles along the hem
  const cloak = (y: number): number => -0.155 - (1.56 - y) * 0.17 - (1.56 - y) ** 2 * 0.05;
  s.layer(vary(GOWN, { color: hex('#24406e') }), {
    relief: (x, y, z) => folds(x, y, z) * 0.5,
    reliefMax: 0.006,
    weights: (x, y) => {
      const low = smoothstep(1.2, 0.75, y);
      const leg = low * smoothstep(0.02, 0.2, abs(x)) * 0.4;
      return [
        ['chest', smoothstep(1.0, 1.35, y)],
        ['hips', (1 - smoothstep(1.0, 1.35, y)) * (1 - leg)],
        [x > 0 ? 'legL' : 'legR', (1 - smoothstep(1.0, 1.35, y)) * leg],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.56 - y);
        const half = 0.2 + t * 0.2;
        const wave = sin(x * (30 - t * 7)) * 0.02 * smoothstep(0.02, 0.4, t) + ((x * x) / (half * 1.9)) * 0.6;
        const hem = 0.3 + noise3(x * 7, 9, 0) * 0.12 + abs(sin(x * 24)) * 0.05;
        return max(abs(z - cloak(y) - wave) - 0.0165, abs(x) - half, y - 1.58, hem - y) * 0.62;
      },
      [0, 0.94, -0.22],
      0.78,
    ),
    'chest',
    0,
  );
  const hem = s.layer(ICE, { bone: 'hips', stiff: true });
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.105;
    const y = 0.4 + noise3(x * 7, 9, 0) * 0.12;
    hem.add(
      place(
        icicle(0.02 + (i % 3) * 0.004, 0.13 + ((i * 7) % 4) * 0.028, i + 1),
        [x, y, cloak(y) + x * x * 0.75 + 0.004],
        [PI, 0, 0],
      ),
      'hips',
      0,
    );
  }
  // Clasp and chain
  s.layer(SILVER, { bone: 'chest', stiff: true })
    .add(sphere([0.15, 1.545, 0.09], 0.024), 'chest', 0)
    .add(sphere([-0.15, 1.545, 0.09], 0.024), 'chest', 0)
    .add(capsule([0.15, 1.545, 0.095], [0, 1.5, 0.158], 0.0075), 'chest', 0)
    .add(capsule([-0.15, 1.545, 0.095], [0, 1.5, 0.158], 0.0075), 'chest', 0);
  // What grows out of her back
  const back = s.layer(ICE, { bone: 'chest', stiff: true });
  for (const [x, y, rx, rz, r, h] of [
    [-0.09, 1.5, -0.95, 0.42, 0.05, 0.32],
    [0.08, 1.48, -1.05, -0.36, 0.046, 0.27],
    [0.0, 1.42, -1.3, 0.05, 0.044, 0.26],
    [-0.06, 1.32, -1.45, 0.5, 0.036, 0.2],
    [0.07, 1.33, -1.45, -0.55, 0.034, 0.18],
  ])
    back.add(place(facets(r, h, 6, x * 80 + y), [x, y, -0.13], [rx, 0, rz]), 'chest', 0);
  return {
    name: 'frostWarden',
    layers: s.layers,
    min: [-0.84, -0.02, -0.66],
    max: [0.84, 2.3, 0.42],
    cell: 0.0088,
    vertices: 17000,
    crowd: 0.5,
    rig: RIGS.frostWarden,
  };
}

/** As high as a door. The ice has grown over the crest of a king nobody remembers. +z is the outside. */
function frostShield(): Sculpt {
  const s = new Sculptor();
  // Outline: straight at the top, a long point at the bottom.
  const outline = (x: number, y: number): number => {
    const half =
      y > -0.12 ? 0.33 - max(0, y - 0.35) * 0.05 : 0.33 * sqrt(max(0, 1 - ((-0.12 - y) / 0.56) ** 2));
    return max(abs(x) - half, y - 0.56 + abs(x) * 0.16, -0.68 - y);
  };
  const bend = (x: number): number => -x * x * 0.62;
  const slab = (grow: number, from: number, to: number): Shape =>
    shape(
      (x, y, z) => {
        const q = z - bend(x);
        return max(outline(x, y) - grow, q - to, from - q) * 0.78;
      },
      [0, -0.06, -0.02],
      0.8,
    );
  s.layer(vary(PLATE, { grain: 'y' }), {
    relief: (x, y) => -max(0, 1 - abs(noise3(x * 6, y * 5, 2)) * 14) * 0.004,
    reliefMax: 0.005,
  }).add(slab(0, -0.02, 0.012));
  s.layer(SILVER).add(
    shape(
      (x, y, z) => {
        const q = z - bend(x) - 0.006;
        const o = outline(x, y) + 0.018;
        return (hypot(max(0, abs(o) - 0.012), max(0, abs(q) - 0.012)) - 0.012) * 0.72;
      },
      [0, -0.06, -0.02],
      0.8,
    ),
  );
  // Clear ice over the front, thick in the middle
  const ice = s.layer(ICE);
  for (const [x, y, z, rx, ry, rz, r, h] of [
    [0, -0.02, 0.0, 1.35, 0, 0.0, 0.17, 0.12],
    [-0.12, 0.2, -0.01, 1.2, 0, 0.5, 0.12, 0.11],
    [0.13, 0.16, -0.01, 1.28, 0, -0.5, 0.11, 0.1],
    [0.09, -0.26, -0.01, 1.5, 0, -0.3, 0.1, 0.11],
    [-0.1, -0.24, -0.01, 1.52, 0, 0.35, 0.095, 0.09],
    [0, -0.45, -0.02, 1.62, 0, 0, 0.075, 0.09],
    [0.02, 0.38, -0.01, 1.1, 0, 0.05, 0.1, 0.09],
  ])
    ice.add(place(facets(r, h, 7, x * 60 + y * 20), [x, y, z], [rx, ry, rz]));
  // Spikes along the edges
  const spikes = s.layer(LIT_ICE);
  for (const k of [1, -1])
    for (const [y, rz, r, h] of [
      [0.5, -0.45, 0.036, 0.22],
      [0.36, -0.95, 0.03, 0.17],
      [0.16, -1.25, 0.026, 0.14],
      [-0.08, -1.6, 0.03, 0.16],
      [-0.32, -2.05, 0.026, 0.14],
    ])
      spikes.add(place(facets(r, h, 5, y * 30 + k), [0.3 * k, y, bend(0.3)], [0.12, 0, rz * k]));
  spikes
    .add(place(facets(0.04, 0.2, 5, 4), [0, 0.53, 0], [0.1, 0, 0.06]))
    .add(place(facets(0.034, 0.2, 5, 6), [0, -0.64, 0], [0.05, 0, PI]));
  // The crest: a tower above water, half hidden
  s.layer(SILVER)
    .add(box([0, 0.09, 0.115], [0.032, 0.085, 0.012], 0.006))
    .add(box([-0.028, 0.185, 0.112], [0.011, 0.02, 0.012], 0.004))
    .add(box([0.028, 0.185, 0.112], [0.011, 0.02, 0.012], 0.004))
    .add(box([0, 0.185, 0.112], [0.009, 0.02, 0.012], 0.004))
    .add(capsule([-0.09, -0.03, 0.09], [0.09, -0.03, 0.09], 0.0095))
    .add(capsule([-0.065, -0.065, 0.095], [0.065, -0.065, 0.095], 0.008));
  s.layer(M.crystal).add(place(facets(0.022, 0.05, 5, 3), [0, 0.085, 0.122], [1.2, 0, 0]));
  s.layer(M.darkLeather)
    .add(place(torus([0, 0, 0], 0.075, 0.012), [0, 0.0, -0.055], [0, 0, PI / 2]))
    .add(box([0, 0.02, -0.03], [0.05, 0.2, 0.008], 0.006));
  s.layer(FROZEN_IRON)
    .add(box([0, 0.24, -0.02], [0.26, 0.018, 0.009], 0.004))
    .add(box([0, -0.2, -0.02], [0.24, 0.018, 0.009], 0.004));
  s.layer(SNOW, { relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 2) * 0.006, reliefMax: 0.007 }).add(
    ellipsoid([-0.02, 0.555, -0.008], [0.2, 0.022, 0.036]),
  );
  return {
    name: 'frostShield',
    layers: s.layers,
    min: [-0.52, -0.92, -0.16],
    max: [0.52, 0.82, 0.18],
    cell: 0.0082,
    vertices: 7500,
    crowd: 0.5,
  };
}

export const MODELS = { frostWarden, frostShield };
