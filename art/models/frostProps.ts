import { fbm } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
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
  sphere,
  subtract,
  torus,
  type Vec3,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  boulder,
  DARK_ICE,
  EXPEDITION,
  FROZEN_IRON,
  FROZEN_LEATHER,
  FROZEN_SKIN,
  facets,
  GREY_FUR,
  ICE,
  icicle,
  LIT_ICE,
  OLD_COAT,
  SNOW,
  strands,
} from '../parts/frost.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
type V = [number, number, number];

/** Snow on the ground. Duller than snow on a body, or every heap would shine like a lamp. */
const BANK = vary(SNOW, { color: hex('#8fa4b8') });

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});
const drift = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 3) * k,
  reliefMax: k,
});
const woodX = vary(M.oldWood, { grain: 'x' });
const woodZ = vary(M.oldWood, { grain: 'z' });
const RED = material('#7a1f1c', {
  rough: 0.94,
  detail: 'cloth',
  edge: hex('#c98f86'),
  crease: 0.7,
  vary: 0.4,
});
const CANVAS = material('#8d8672', {
  rough: 0.96,
  detail: 'cloth',
  edge: hex('#d3d9da'),
  wear: 0.5,
  crease: 0.8,
  vary: 0.45,
});
const SILK = material('#b9c6cf', {
  rough: 0.6,
  glow: 0.012,
  edge: hex('#ffffff'),
  wear: 0.5,
  crease: 0.7,
  vary: 0.25,
});
const ROPE = vary(M.sackcloth, { color: hex('#8b7a5c') });
/** Straight up, leaning to `a` by `lean`. */
const lean = (s: Shape, x: number, z: number, a: number, k: number, y = 0): Shape =>
  place(s, [x, y, z], [cos(a) * k, 0, -sin(a) * k]);

/** Ice with light in it. It shines where in the mine the curse would. */
function frostCrystals(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 3);
  const c = s.layer(LIT_ICE);
  c.add(lean(facets(0.15, 1.2, 6, 3), 0.02, 0, 0.7, 0.12), undefined, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + r.range(-0.3, 0.3);
    const d = r.range(0.14, 0.3);
    c.add(
      lean(
        facets(r.range(0.055, 0.11), r.range(0.35, 0.86), 6, i + 5),
        sin(a) * d,
        cos(a) * d,
        a,
        r.range(0.3, 0.8),
      ),
      undefined,
      0,
    );
  }
  s.layer(BANK, drift(5, 0.05)).add(ellipsoid([0, -0.03, 0], [0.58, 0.16, 0.52]), undefined, 0.05);
  return done('frostCrystals', s, [-0.9, -0.12, -0.9], [0.9, 1.3, 0.9], 0.015, 3000);
}

/** Water that dripped for a thousand years. */
function frostSpires(name: string, seed: number, tall: number): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 3);
  const ice = s.layer(ICE);
  ice.add(lean(icicle(0.27, tall, seed), 0, 0, r.range(0, 6), 0.05, -0.05), undefined, 0.06);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + r.range(-0.4, 0.4);
    const d = r.range(0.2, 0.36);
    ice.add(
      lean(
        icicle(r.range(0.1, 0.18), tall * r.range(0.22, 0.6), i + seed),
        sin(a) * d,
        cos(a) * d,
        a,
        r.range(0, 0.16),
        -0.04,
      ),
      undefined,
      0.08,
    );
  }
  s.layer(BANK, drift(6, 0.05)).add(ellipsoid([0, -0.05, 0], [0.56, 0.17, 0.54]), undefined, 0.05);
  return done(name, s, [-0.75, -0.12, -0.75], [0.75, tall + 0.05, 0.75], 0.016, 2400);
}

/** Icicles below a ledge. Its back lies against the wall, y is the ledge. */
function frostFringe(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(77, 2);
  const ice = s.layer(LIT_ICE);
  for (let i = 0; i < 19; i++) {
    const x = (i / 18 - 0.5) * 2.5 + r.range(-0.05, 0.05);
    const edge = 1 - abs(x / 1.25) ** 3 * 0.7;
    ice.add(
      place(
        icicle(r.range(0.035, 0.075), r.range(0.25, 1.15) * edge, i),
        [x, 0.03, r.range(0.05, 0.22)],
        [PI, 0, 0],
      ),
      undefined,
      0.05,
    );
  }
  ice.add(capsule([-1.2, 0.03, 0], [1.2, 0.05, 0.02], 0.05, 0.07), undefined, 0.09);
  return done('frostFringe', s, [-1.45, -1.2, -0.2], [1.45, 0.36, 0.42], 0.0145, 2600);
}

interface Pose {
  hands: readonly [Vec3, Vec3];
  elbows: readonly [Vec3, Vec3];
  head: Vec3;
  chest: Vec3;
  hips: Vec3;
  knees: readonly [Vec3, Vec3];
  feet: readonly [Vec3, Vec3];
}

/** Somebody the ice took in the middle of a movement. */
function figure(s: Sculptor, p: Pose): void {
  const cloth = s.layer(OLD_COAT, drift(18, 0.014));
  cloth.add(capsule(p.hips, p.chest, 0.17, 0.2), undefined, 0.05);
  const skin = s.layer(FROZEN_SKIN);
  const dark = s.layer(FROZEN_LEATHER);
  const shoulder = (k: number): Vec3 => [p.chest[0] + k * 0.2, p.chest[1] + 0.06, p.chest[2]];
  for (const i of [0, 1] as const) {
    const k = i === 0 ? 1 : -1;
    cloth.add(capsule(shoulder(k), p.elbows[i], 0.088, 0.07), undefined, 0.04);
    cloth.add(capsule(p.elbows[i], p.hands[i], 0.068, 0.056), undefined, 0.03);
    skin.add(ellipsoid(p.hands[i], [0.052, 0.07, 0.05]), undefined, 0.02);
    for (let f = -1; f <= 1; f++)
      skin.add(
        capsule(
          p.hands[i],
          [p.hands[i][0] + f * 0.032, p.hands[i][1] + 0.1, p.hands[i][2] + 0.02],
          0.02,
          0.012,
        ),
        undefined,
        0.01,
      );
    const hip: Vec3 = [p.hips[0] + k * 0.09, p.hips[1], p.hips[2]];
    cloth.add(capsule(hip, p.knees[i], 0.105, 0.082), undefined, 0.05);
    dark.add(capsule(p.knees[i], p.feet[i], 0.08, 0.07), undefined, 0.03);
    dark.add(
      ellipsoid([p.feet[i][0], p.feet[i][1] + 0.01, p.feet[i][2] + 0.06], [0.07, 0.06, 0.13]),
      undefined,
      0.03,
    );
  }
  const [hx, hy, hz] = p.head;
  skin
    .add(ellipsoid(p.head, [0.095, 0.125, 0.11]), undefined, 0.02)
    .add(ellipsoid([hx, hy - 0.08, hz + 0.05], [0.06, 0.05, 0.06]), undefined, 0.03)
    .cut(ellipsoid([hx + 0.04, hy + 0.005, hz + 0.105], [0.026, 0.022, 0.03]))
    .cut(ellipsoid([hx - 0.04, hy + 0.005, hz + 0.105], [0.026, 0.022, 0.03]))
    .cut(ellipsoid([hx, hy - 0.082, hz + 0.115], [0.034, 0.036, 0.035]));
  s.layer(FROZEN_IRON)
    .add(
      intersect(
        ellipsoid([hx, hy + 0.05, hz - 0.01], [0.135, 0.115, 0.145]),
        halfSpace([0, -1, 0], -(hy + 0.045)),
      ),
      undefined,
      0.02,
    )
    .add(cylinder([hx, hy + 0.055, hz + 0.02], 0.165, 0.012, 0.008), undefined, 0.02);
}

const PUSHING: Pose = {
  hips: [0.02, 0.92, -0.02],
  chest: [0, 1.36, 0.03],
  head: [-0.02, 1.68, 0.1],
  elbows: [
    [0.36, 1.33, 0.12],
    [-0.38, 1.22, 0.1],
  ],
  hands: [
    [0.29, 1.62, 0.27],
    [-0.31, 1.49, 0.29],
  ],
  knees: [
    [0.13, 0.5, 0.06],
    [-0.14, 0.52, -0.03],
  ],
  feet: [
    [0.15, 0.1, 0.02],
    [-0.17, 0.1, -0.06],
  ],
};
const KNEELING: Pose = {
  hips: [0.03, 0.56, -0.06],
  chest: [-0.02, 0.98, 0.06],
  head: [-0.06, 1.27, 0.17],
  elbows: [
    [0.3, 0.82, 0.16],
    [-0.34, 0.84, 0.14],
  ],
  hands: [
    [0.1, 0.98, 0.3],
    [-0.14, 1.0, 0.31],
  ],
  knees: [
    [0.15, 0.5, 0.26],
    [-0.15, 0.12, 0.2],
  ],
  feet: [
    [0.17, 0.1, 0.2],
    [-0.15, 0.09, -0.12],
  ],
};

/** A block of ice with somebody inside. The clear front is a model of its own. */
function frostTomb(name: string, pose: Pose, seed: number, height: number): Sculpt {
  const s = new Sculptor();
  const block = subtract(
    place(boulder([0.66, height * 0.56, 0.48], seed, 0.82, 22), [0, height * 0.46, -0.08]),
    ellipsoid([0, height * 0.48, 0.34], [0.5, height * 0.52, 0.56]),
  );
  s.layer(DARK_ICE, drift(4, 0.03)).add(block, undefined, 0);
  const rim = s.layer(ICE);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + 0.3;
    const x = sin(a) * 0.5;
    const z = cos(a) * 0.4 - 0.08;
    if (z > 0.18) continue;
    rim.add(
      lean(facets(0.13, 0.35 + ((i * 37) % 10) * 0.05, 5, i + seed), x, z, a, 0.28, 0.02),
      undefined,
      0,
    );
  }
  figure(s, pose);
  s.layer(BANK, drift(6, 0.05)).add(ellipsoid([0, -0.04, 0], [0.72, 0.15, 0.6]), undefined, 0.05);
  return done(name, s, [-0.95, -0.1, -0.8], [0.95, height + 0.2, 0.62], 0.0145, 5200);
}

/** The clear front of such a block. */
function frostPane(): Sculpt {
  const s = new Sculptor();
  const h = 2.05;
  s.layer(ICE, drift(3, 0.03)).add(
    intersect(
      place(boulder([0.62, h * 0.55, 0.5], 4, 0.84, 20), [0, h * 0.46, 0]),
      halfSpace([0, 0, -1], -0.06),
    ),
    undefined,
    0,
  );
  return done('frostPane', s, [-0.8, -0.1, 0], [0.8, h + 0.2, 0.62], 0.02, 900);
}

/** Carries the ceiling of the great halls. Nobody built it. */
function frostPillar(): Sculpt {
  const s = new Sculptor();
  const ice = s.layer(ICE, drift(3, 0.05));
  ice
    .add(facets(0.52, 5.4, 7, 2), undefined, 0)
    .add(lean(facets(0.32, 2.3, 6, 7), 0.42, 0.16, 1.2, 0.05), undefined, 0)
    .add(lean(facets(0.36, 1.5, 6, 4), -0.36, 0.3, 5.4, 0.08), undefined, 0)
    .add(lean(facets(0.3, 1.9, 6, 9), -0.26, -0.4, 3.7, 0.06), undefined, 0)
    .cut(box([0, 4.2, 0], [2, 0.62, 2]));
  s.layer(LIT_ICE)
    .add(lean(facets(0.13, 0.75, 6, 12), 0.34, 0.56, 0.5, 0.3), undefined, 0)
    .add(lean(facets(0.1, 0.55, 6, 15), -0.66, 0.02, 4.7, 0.35), undefined, 0);
  s.layer(BANK, drift(5, 0.06))
    .add(ellipsoid([0, -0.05, 0], [0.92, 0.2, 0.86]), undefined, 0.05)
    .add(ellipsoid([0, 3.57, 0], [0.42, 0.09, 0.4]), undefined, 0.05)
    .add(ellipsoid([0.43, 2.2, 0.16], [0.16, 0.08, 0.15]), undefined, 0.05)
    .add(ellipsoid([-0.3, 1.45, 0.32], [0.18, 0.07, 0.16]), undefined, 0.05);
  return done('frostPillar', s, [-1.05, -0.12, -1.0], [1.05, 3.72, 1.05], 0.024, 3600);
}

/** What is left when it breaks. */
function frostStump(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(12, 5);
  const ice = s.layer(ICE, drift(3, 0.05));
  ice
    .add(facets(0.5, 1.9, 7, 2), undefined, 0)
    .cut(place(box([0, 1.1, 0], [2, 0.74, 2]), [0, 0, 0], [0.24, 0, -0.18]));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + r.range(-0.3, 0.3);
    const d = r.range(0.62, 0.92);
    ice.add(
      place(
        boulder([r.range(0.1, 0.24), r.range(0.09, 0.18), r.range(0.1, 0.22)], i + 3, 0.8, 12),
        [sin(a) * d, 0.07, cos(a) * d],
        [r.range(-0.5, 0.5), a, 0],
      ),
      undefined,
      0,
    );
  }
  s.layer(BANK, drift(5, 0.05)).add(ellipsoid([0, -0.07, 0], [0.95, 0.17, 0.9]), undefined, 0.05);
  return done('frostStump', s, [-1.2, -0.12, -1.2], [1.2, 0.72, 1.2], 0.021, 2600);
}

/** Nine spears, each from a hole of its own. The square is 1.8 m wide, like the plate in the mine. */
const GRID = [-0.56, 0, 0.56] as const;
function frostSpears(): Sculpt {
  const s = new Sculptor();
  const ice = s.layer(LIT_ICE);
  let i = 0;
  for (const x of GRID)
    for (const z of GRID) {
      const at = [x + sin(i * 2.7) * 0.07, z + cos(i * 3.9) * 0.07] as const;
      ice.add(
        lean(facets(0.075, 0.95 + sin(i * 1.7) * 0.16, 5, i + 2), at[0], at[1], i * 1.3, 0.1, -0.05),
        undefined,
        0,
      );
      for (const k of [-1, 1])
        ice.add(
          lean(facets(0.032, 0.34, 4, i + k), at[0] + k * 0.08, at[1] + 0.03, k > 0 ? 1.57 : 4.71, 0.35),
          undefined,
          0,
        );
      i++;
    }
  return done('frostSpears', s, [-0.85, -0.35, -0.85], [0.85, 1.2, 0.85], 0.013, 2800);
}

/** Blue ice over the holes where they wait. */
function frostSpearBed(): Sculpt {
  const s = new Sculptor();
  const bed = s
    .layer(DARK_ICE, drift(6, 0.02))
    .add(ellipsoid([0, -0.02, 0], [1.02, 0.07, 1.02]), undefined, 0.02);
  const rim = s.layer(LIT_ICE);
  let i = 0;
  for (const x of GRID)
    for (const z of GRID) {
      const [px, pz] = [x + sin(i * 2.7) * 0.07, z + cos(i * 3.9) * 0.07];
      bed.cut(cylinder([px, 0.02, pz], 0.1, 0.2, 0.01));
      for (let k = 0; k < 5; k++) {
        const a = k * 1.257 + i;
        rim.add(
          lean(facets(0.03, 0.1, 4, k + i), px + sin(a) * 0.12, pz + cos(a) * 0.12, a, 0.5, 0.02),
          undefined,
          0,
        );
      }
      i++;
    }
  return done('frostSpearBed', s, [-1.08, -0.1, -1.08], [1.08, 0.2, 1.08], 0.0165, 2600);
}

/** Long spears that come out of a wall along +z. */
function frostWallSpears(): Sculpt {
  const s = new Sculptor();
  const ice = s.layer(LIT_ICE);
  const at = [
    [-0.5, 0.62, 2.7],
    [-0.16, 1.22, 2.9],
    [0.2, 0.55, 3],
    [0.5, 1.02, 2.75],
    [0.02, 0.88, 2.55],
  ] as const;
  at.forEach(([x, y, l], i) => {
    ice.add(
      place(facets(0.085, l, 6, i + 3), [x, y, -0.1], [PI / 2 + sin(i * 3) * 0.05, 0, 0]),
      undefined,
      0,
    );
    for (const k of [0.35, 0.6])
      ice.add(
        place(
          facets(0.035, 0.34, 4, i),
          [x + (i % 2 ? 0.05 : -0.05), y, l * k],
          [PI / 2 - 0.45, 0, i % 2 ? -0.5 : 0.5],
        ),
        undefined,
        0,
      );
  });
  return done('frostWallSpears', s, [-0.75, 0.3, -0.3], [0.75, 1.5, 3.05], 0.0155, 2600);
}

/** The wall they come out of: old ice full of holes. */
function frostSpearWall(): Sculpt {
  const s = new Sculptor();
  const ice = s
    .layer(DARK_ICE, drift(3.4, 0.05))
    .add(place(boulder([0.95, 1.05, 0.42], 8, 0.84, 18), [0, 0.78, -0.12]), undefined, 0);
  const rim = s.layer(LIT_ICE);
  for (const [x, y] of [
    [-0.5, 0.62],
    [-0.16, 1.22],
    [0.2, 0.55],
    [0.5, 1.02],
    [0.02, 0.88],
  ]) {
    ice.cut(place(cylinder([0, 0, 0], 0.125, 0.6, 0.01), [x, y, 0.2], [PI / 2, 0, 0]));
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + x;
      const z = 0.27 - hypot(x * 0.18, (y - 0.8) * 0.16);
      rim.add(
        place(
          facets(0.034, 0.17, 4, k + 2),
          [x + sin(a) * 0.14, y + cos(a) * 0.14, z - 0.05],
          [PI / 2 - cos(a) * 0.5, 0, -sin(a) * 0.5],
        ),
        undefined,
        0,
      );
    }
  }
  s.layer(BANK, drift(5, 0.05)).add(ellipsoid([0, -0.03, 0.12], [1.05, 0.13, 0.36]), undefined, 0.05);
  return done('frostSpearWall', s, [-1.1, -0.1, -0.6], [1.1, 1.95, 0.55], 0.0165, 3000);
}

/** A crack in the ground that breathes. Its mouth looks along +z. */
function frostVent(): Sculpt {
  const s = new Sculptor();
  const dark = s
    .layer(DARK_ICE, drift(5, 0.04))
    .add(place(boulder([0.78, 0.46, 0.6], 3, 0.8, 16), [0, 0.2, -0.3]), undefined, 0)
    .cut(ellipsoid([0, 0.24, 0.12], [0.42, 0.24, 0.62]));
  const teeth = s.layer(ICE);
  const lit = s.layer(LIT_ICE);
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const a = PI * (t - 0.5) * 1.12;
    const [x, y] = [sin(a) * 0.46, 0.2 + cos(a) * 0.3];
    (i % 3 === 1 ? lit : teeth).add(
      place(
        facets(0.075, 0.42 + sin(i * 2.3) * 0.1, 5, i + 2),
        [x, max(0, y - 0.04), 0.02],
        [PI / 2 - cos(a) * 0.75, 0, -sin(a) * 0.62],
      ),
      undefined,
      0,
    );
  }
  lit.add(ellipsoid([0, 0.2, -0.36], [0.24, 0.13, 0.12]), undefined, 0.02);
  dark.cut(box([0, -0.6, 0], [2, 0.52, 2]));
  s.layer(BANK, drift(6, 0.05)).add(ellipsoid([0, 0.55, -0.42], [0.5, 0.1, 0.3]), undefined, 0.05);
  return done('frostVent', s, [-0.98, -0.08, -1.0], [0.98, 0.95, 0.52], 0.0155, 3000);
}

/** Pulled down here by people who wanted to know more. */
function frostSled(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(woodX, drift(14, 0.012));
  for (const k of [-1, 1]) {
    wood
      .add(capsule([-0.95, 0.07, k * 0.34], [0.86, 0.07, k * 0.34], 0.034), undefined, 0.02)
      .add(capsule([0.86, 0.07, k * 0.34], [1.12, 0.3, k * 0.34], 0.034, 0.028), undefined, 0.05);
    for (const x of [-0.72, 0, 0.7])
      wood.add(box([x, 0.18, k * 0.34], [0.03, 0.1, 0.028], 0.01), undefined, 0.01);
  }
  const planks = s.layer(woodZ, drift(14, 0.01));
  for (let i = 0; i < 7; i++)
    planks.add(box([-0.84 + i * 0.27, 0.3, 0], [0.115, 0.022, 0.42], 0.01), undefined, 0);
  planks.add(place(box([-0.42, 0.55, 0.02], [0.3, 0.22, 0.27], 0.02), [0, 0, 0], [0, 0.06, 0]), undefined, 0);
  s.layer(FROZEN_IRON)
    .add(box([-0.42, 0.55, 0.02], [0.312, 0.03, 0.285], 0.008), undefined, 0)
    .add(place(torus([0, 0, 0], 0.09, 0.012), [0.98, 0.32, 0], [0, 0, PI / 2]), undefined, 0);
  s.layer(EXPEDITION, drift(12, 0.03))
    .add(place(capsule([0, 0, -0.3], [0, 0, 0.3], 0.16), [0.16, 0.48, 0]), undefined, 0.03)
    .add(place(capsule([0, 0, -0.26], [0, 0, 0.28], 0.145), [0.47, 0.46, 0.02]), undefined, 0.03);
  s.layer(RED, drift(12, 0.02)).add(
    place(capsule([0, 0, -0.24], [0, 0, 0.24], 0.12), [0.31, 0.7, 0.01]),
    undefined,
    0.03,
  );
  const rope = s.layer(ROPE);
  for (const x of [0.12, 0.5])
    rope.add(place(torus([0, 0, 0], 0.19, 0.014), [x, 0.5, 0], [0, 0, PI / 2]), undefined, 0.01);
  rope
    .add(capsule([1.06, 0.3, 0.1], [1.5, 0.04, 0.28], 0.014), undefined, 0.02)
    .add(capsule([1.5, 0.04, 0.28], [1.72, 0.03, 0.02], 0.014), undefined, 0.02);
  s.layer(BANK, drift(6, 0.05))
    .add(ellipsoid([-0.42, 0.78, 0.0], [0.27, 0.06, 0.24]), undefined, 0.05)
    .add(ellipsoid([-0.7, 0.02, 0.4], [0.4, 0.1, 0.2]), undefined, 0.05);
  return done('frostSled', s, [-1.2, -0.06, -0.62], [1.82, 0.95, 0.7], 0.0145, 5200);
}

/** A tent for two. One side has given in to the snow. */
function frostTent(): Sculpt {
  const s = new Sculptor();
  const roof = shape(
    (x, y, z) => {
      const sag = sin((z * 0.5 + 0.5) * PI) * 0.08 + (x > 0 ? 0.13 * max(0, 1 - abs(z - 0.1) * 1.5) : 0);
      const slope = (abs(x) * 0.8 + y * 0.62 - 0.98 + sag + sin(z * 9 + x * 3) * 0.012) * 0.92;
      const side = abs(z) - 1.05;
      return max(abs(slope) - 0.02, side, -y - 0.02) * 0.9;
    },
    [0, 0.7, 0],
    1.9,
  );
  const back = shape(
    (x, y, z) => max(abs(z + 1.02 - y * 0.05) - 0.02, abs(x) * 0.8 + y * 0.62 - 0.96, -y) * 0.9,
    [0, 0.6, -1],
    1.6,
  );
  const flap = shape(
    (x, y, z) =>
      max(
        abs(z - 1.0 - abs(x) * 0.18 + sin(y * 7) * 0.02) - 0.02,
        abs(x) * 0.8 + y * 0.62 - 0.96,
        -y,
        0.14 + (1.2 - y) * 0.16 - abs(x),
      ) * 0.85,
    [0, 0.6, 1],
    1.6,
  );
  s.layer(CANVAS, drift(9, 0.02))
    .add(roof, undefined, 0)
    .add(back, undefined, 0.03)
    .add(flap, undefined, 0.02);
  const poles = s.layer(M.oldWood);
  for (const z of [-1.08, 1.06])
    for (const k of [-1, 1])
      poles.add(capsule([k * 0.95, -0.02, z], [-k * 0.12, 1.78, z], 0.034, 0.028), undefined, 0.01);
  poles.add(capsule([0, 1.56, -1.12], [0, 1.54, 1.12], 0.03), undefined, 0.01);
  s.layer(EXPEDITION, drift(10, 0.02)).add(box([0.1, 0.05, 0.1], [0.5, 0.05, 0.75], 0.04), undefined, 0.04);
  s.layer(BANK, drift(4, 0.07))
    .add(place(ellipsoid([0, 0, 0], [0.56, 0.12, 0.78]), [0.6, 0.86, 0.1], [0, 0, -0.86]), undefined, 0.08)
    .add(ellipsoid([1.15, 0.02, 0.1], [0.55, 0.36, 1.1]), undefined, 0.08)
    .add(ellipsoid([-1.2, -0.03, -0.3], [0.4, 0.2, 0.9]), undefined, 0.08);
  return done('frostTent', s, [-1.65, -0.08, -1.32], [1.75, 1.86, 1.3], 0.022, 5600);
}

/** They marked their way back. */
function frostFlag(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, drift(16, 0.008)).add(
    capsule([0, -0.05, 0], [0.05, 2.15, 0], 0.034, 0.024),
    undefined,
    0,
  );
  s.layer(RED).add(
    shape(
      (x, y, z) => {
        const t = (x - 0.05) / 0.78;
        const wave = sin(t * 7) * 0.05 * t;
        const half = 0.17 * (1 - t * 0.55) - (t > 0.75 ? max(0, 0.05 - abs(y - 1.9 + t * 0.12)) : 0);
        return max(abs(z - wave) - 0.011, abs(y - 1.9 + t * 0.12) - half, -t * 0.78, (t - 1) * 0.78) * 0.7;
      },
      [0.42, 1.86, 0],
      0.55,
    ),
    undefined,
    0,
  );
  s.layer(ROPE)
    .add(place(torus([0, 0, 0], 0.045, 0.014), [0.045, 2.04, 0]), undefined, 0.01)
    .add(place(torus([0, 0, 0], 0.045, 0.014), [0.04, 1.74, 0]), undefined, 0.01);
  s.layer(BANK, drift(6, 0.04)).add(ellipsoid([0, -0.02, 0], [0.32, 0.14, 0.3]), undefined, 0.05);
  s.layer(ICE)
    .add(place(icicle(0.02, 0.2, 3), [0.6, 1.72, 0.04], [PI, 0, 0]), undefined, 0.01)
    .add(place(icicle(0.017, 0.14, 5), [0.35, 1.7, 0.02], [PI, 0, 0]), undefined, 0.01);
  return done('frostFlag', s, [-0.4, -0.1, -0.36], [0.92, 2.22, 0.36], 0.0115, 1900);
}

/** Loose snow that the draught has piled up. */
function frostDrift(): Sculpt {
  const s = new Sculptor();
  s.layer(BANK, { ...drift(2.2, 0.09) })
    .add(ellipsoid([0, -0.2, 0], [1.5, 0.42, 0.86]), undefined, 0.1)
    .add(ellipsoid([0.55, -0.2, 0.12], [0.86, 0.33, 0.7]), undefined, 0.2)
    .add(ellipsoid([-0.6, -0.2, -0.05], [0.8, 0.36, 0.7]), undefined, 0.2);
  return done('frostDrift', s, [-1.5, -0.06, -0.9], [1.5, 0.42, 0.9], 0.026, 900);
}

function frostRock(name: string, seed: number): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.stone, { color: hex('#3c4653'), edge: hex('#aac3d2'), wear: 0.7 }), drift(4, 0.05)).add(
    place(boulder([0.56, 0.5, 0.48], seed, 0.78, 14), [0, 0.3, 0]),
    undefined,
    0,
  );
  const ice = s.layer(ICE);
  ice
    .add(
      place(boulder([0.3, 0.3, 0.26], seed + 3, 0.76, 12), [0.36, 0.16, 0.24], [0, seed, 0.2]),
      undefined,
      0,
    )
    .add(
      place(boulder([0.22, 0.2, 0.2], seed + 5, 0.76, 12), [-0.4, 0.1, 0.22], [0.2, seed, 0]),
      undefined,
      0,
    );
  s.layer(BANK, drift(5, 0.05))
    .add(ellipsoid([-0.03, 0.73, -0.02], [0.34, 0.09, 0.3]), undefined, 0.05)
    .add(ellipsoid([0, -0.05, 0], [0.68, 0.15, 0.6]), undefined, 0.05);
  return done(name, s, [-0.85, -0.12, -0.8], [0.85, 0.92, 0.8], 0.018, 1600);
}

/** Somebody the spiders keep for later. It leans against the wall behind it. */
function frostCocoon(): Sculpt {
  const s = new Sculptor();
  const wrap = (x: number, y: number, z: number): number =>
    -max(0, 1 - abs(sin(y * 24 + x * 7 + sin(atan2(x, z) * 2) * 2)) * 4) * 0.013 -
    max(0, 1 - abs(sin(y * 19 - x * 9 + 1)) * 4) * 0.011;
  s.layer(SILK, { relief: wrap, reliefMax: 0.026 })
    .add(capsule([0, 0.42, 0.02], [0, 1.24, -0.02], 0.2, 0.27), undefined, 0.05)
    .add(capsule([0, 1.24, -0.02], [0.03, 1.66, 0.04], 0.2, 0.15), undefined, 0.08)
    .add(capsule([0, 0.42, 0.02], [0, 0.12, 0.05], 0.18, 0.12), undefined, 0.05);
  s.layer(FROZEN_SKIN)
    .add(capsule([0.2, 1.02, 0.12], [0.34, 0.86, 0.22], 0.045, 0.036), undefined, 0.02)
    .add(ellipsoid([0.36, 0.82, 0.24], [0.045, 0.06, 0.04]), undefined, 0.02);
  s.layer(FROZEN_LEATHER).add(ellipsoid([0.04, 0.07, 0.14], [0.075, 0.06, 0.13]), undefined, 0.03);
  const silk = s.layer(SILK);
  for (const [x, y, tx, ty] of [
    [0.1, 1.7, 0.75, 2.2],
    [-0.05, 1.7, -0.7, 2.25],
    [0.22, 1.2, 0.85, 1.35],
    [-0.24, 1.15, -0.85, 1.4],
    [-0.2, 0.5, -0.8, 0.4],
    [0.18, 0.45, 0.78, 0.3],
    [0.02, 1.76, 0.1, 2.3],
  ])
    silk.add(capsule([x, y, 0], [tx, ty, -0.24], 0.022, 0.012), undefined, 0.04);
  return done('frostCocoon', s, [-0.9, -0.02, -0.4], [0.9, 2.32, 0.4], 0.0135, 3200);
}

/** A net across a corner. It is only to look at. */
function frostNet(): Sculpt {
  const s = new Sculptor();
  const silk = s.layer(SILK);
  const spokes: V[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + sin(i * 4.1) * 0.16;
    spokes.push([sin(a) * (1.05 + sin(i * 2.3) * 0.12), 1.05 + cos(a) * (0.92 + sin(i * 3.1) * 0.1), -0.05]);
  }
  const hub: V = [0.04, 1.02, 0.12];
  const on = (i: number, t: number): V => {
    const p = spokes[i % 9];
    return [
      hub[0] + (p[0] - hub[0]) * t,
      hub[1] + (p[1] - hub[1]) * t - sin(t * PI) * 0.03,
      hub[2] + (p[2] - hub[2]) * t,
    ];
  };
  for (let i = 0; i < 9; i++) silk.add(capsule(hub, spokes[i], 0.0105, 0.013), undefined, 0.01);
  for (let ring = 1; ring <= 6; ring++)
    for (let i = 0; i < 9; i++) {
      if ((i * 7 + ring * 5) % 11 === 0) continue;
      const t = ring / 6.6;
      const [a, b] = [on(i, t), on(i + 1, t)];
      const m: V = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const pull = 0.9;
      const c: V = [hub[0] + (m[0] - hub[0]) * pull, hub[1] + (m[1] - hub[1]) * pull, m[2]];
      silk.add(capsule(a, c, 0.0085), undefined, 0.008).add(capsule(c, b, 0.0085), undefined, 0.008);
    }
  silk.add(sphere(hub, 0.045), undefined, 0.03);
  return done('frostNet', s, [-1.25, 0, -0.12], [1.25, 2.12, 0.22], 0.0085, 3600);
}

/** A pelt over a frame, dried fish, and a small stove: life goes on, even here. */
function frostStove(): Sculpt {
  const s = new Sculptor();
  s.layer(FROZEN_IRON, drift(12, 0.008))
    .add(cylinder([0, 0.36, 0], 0.24, 0.25, 0.03), undefined, 0.02)
    .add(cylinder([0, 0.63, 0], 0.27, 0.02, 0.01), undefined, 0.01)
    .add(capsule([0.06, 0.62, -0.08], [0.06, 1.35, -0.1], 0.055), undefined, 0.02)
    .add(capsule([0.06, 1.35, -0.1], [0.3, 1.5, -0.1], 0.055), undefined, 0.02)
    .cut(box([0, 0.34, 0.24], [0.1, 0.07, 0.08], 0.02));
  const feet = s.layer(FROZEN_IRON);
  for (const [x, z] of [
    [0.16, 0.16],
    [-0.16, 0.16],
    [0.16, -0.16],
    [-0.16, -0.16],
  ])
    feet.add(capsule([x, 0, z], [x, 0.14, z], 0.022), undefined, 0.01);
  s.layer(M.flame).add(ellipsoid([0, 0.31, 0.16], [0.12, 0.06, 0.05]), undefined, 0.01);
  s.layer(GREY_FUR, { relief: strands(0.012), reliefMax: 0.02 }).add(
    ellipsoid([-0.02, 0.03, 0.52], [0.5, 0.05, 0.26]),
    undefined,
    0.02,
  );
  s.layer(M.brass, drift(9, 0.006)).add(
    subtract(ellipsoid([-0.06, 0.73, 0.05], [0.12, 0.1, 0.12]), box([-0.06, 0.9, 0.05], [0.3, 0.1, 0.3])),
    undefined,
    0.01,
  );
  return done('frostStove', s, [-0.62, -0.04, -0.34], [0.62, 1.62, 0.84], 0.0125, 2600);
}

/** A splinter of ice that jumps up where the ground breaks. Seen by the hundred, so it has to be light. */
function frostFang(): Sculpt {
  const s = new Sculptor();
  s.layer(LIT_ICE)
    .add(place(icicle(0.2, 0.92, 4), [0.02, -0.25, 0]), undefined, 0)
    .add(place(icicle(0.13, 0.6, 9), [-0.16, -0.25, 0.06], [0.1, 0, 0.34]), undefined, 0.02)
    .add(place(icicle(0.12, 0.5, 15), [0.17, -0.25, -0.04], [-0.12, 0, -0.38]), undefined, 0.02);
  return done('frostFang', s, [-0.5, -0.95, -0.5], [0.5, 0.8, 0.5], 0.045, 150);
}

export const MODELS = {
  frostFang,
  frostCrystals,
  frostSpiresA: () => frostSpires('frostSpiresA', 5, 2.3),
  frostSpiresB: () => frostSpires('frostSpiresB', 11, 1.35),
  frostFringe,
  frostTombA: () => frostTomb('frostTombA', PUSHING, 6, 2.05),
  frostTombB: () => frostTomb('frostTombB', KNEELING, 9, 1.75),
  frostPane,
  frostPillar,
  frostStump,
  frostSpears,
  frostSpearBed,
  frostWallSpears,
  frostSpearWall,
  frostVent,
  frostSled,
  frostTent,
  frostFlag,
  frostDrift,
  frostRockA: () => frostRock('frostRockA', 2),
  frostRockB: () => frostRock('frostRockB', 7),
  frostCocoon,
  frostNet,
  frostStove,
};
