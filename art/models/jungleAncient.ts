import { clamp, lerp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { ANCIENT_ARM, ANCIENT_TREE, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, type Shape, shape, sphere } from '../../src/shared/sdf.ts';
import { add, mix, mul } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  blade,
  cord,
  curve,
  DEEP_LEAF,
  EYE,
  knots,
  LEAF,
  LUMEN,
  MOSS,
  PETAL,
  THORN,
  VENOM,
  VINE,
} from '../parts/jungle.ts';

const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
const T = ANCIENT_TREE;

/** Wood that has never seen the sun: pale as old bone, dark in its folds. */
const PALE = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 2.6, y * 1.1, z * 2.6, 4) * 1.7 + 0.42, 0, 1);
    const lichen = smoothstep(0.12, 0.5, fbm(x * 1.3 + 4, y * 1.3, z * 1.3, 3)) * smoothstep(2.2, 0.4, y);
    return blend(blend(hex('#46382e'), hex('#a08c6d'), t), hex('#3f6a52'), lichen * 0.6);
  },
  { rough: 0.86, detail: 'wood', edge: hex('#e8dcbc'), wear: 0.6, crease: 1, vary: 0.35 },
);
/** The inside of its bark is alive. */
const FLESH = material(
  (x, y, z) => blend(hex('#3c1023'), hex('#96324f'), clamp(fbm(x * 7, y * 7, z * 7, 3) * 1.4 + 0.45, 0, 1)),
  { rough: 0.45, detail: 'skin', edge: hex('#e58a9c'), wear: 0.4, crease: 0.8, vary: 0.3 },
);
/** The heart. Veins of white light run through it. */
const HEART = material(
  (x, y, z) => {
    const vein = 1 - smoothstep(0.02, 0.16, abs(noise3(x * 5, y * 5, z * 5)));
    return blend(blend(hex('#c0104e'), hex('#ff4f8e'), clamp(0.5 + y - 2.9, 0, 1)), hex('#ffd6ea'), vein);
  },
  { rough: 0.35, glow: 1.5, wear: 0, crease: 0.2, vary: 0.1 },
);

/** Folds that run along the wood: up the trunk, and outwards along its roots. The face is smoother than the rest. */
const folds = (x: number, y: number, z: number): number => {
  const r = hypot(x, z);
  const turn = atan2(x, z) + y * 0.3;
  const [u, w] = [sin(turn), cos(turn)];
  const out = smoothstep(1.95, 2.6, r);
  const calm = 1 - 0.8 * smoothstep(0.75, 1.15, z) * smoothstep(1.05, 0.7, abs(x)) * smoothstep(1.2, 1.4, y);
  const deep = abs(noise3(u * 5.4, y * 0.5, w * 5.4)) * 0.2 + abs(noise3(u * 13, y * 1.1, w * 13)) * 0.07;
  const root = abs(noise3(u * 19, r * 0.7 + y * 3, w * 19)) * 0.13;
  return ((1 - out) * deep + out * root - 0.055) * calm + fbm(x * 9, y * 5, z * 9, 2) * 0.018;
};
/** The same for the plates of the crown: from the hinge to the point. */
const ribs = (x: number, y: number, z: number): number => {
  const a = atan2(x, z);
  return (
    abs(noise3(sin(a) * 6.5, y * 0.5, cos(a) * 6.5)) * 0.13 +
    abs(noise3(sin(a) * 16, y * 1.2, cos(a) * 16)) * 0.04 -
    0.04
  );
};
const BARK = { relief: folds, reliefMax: 0.16 };
const at = (angle: number, r: number, y: number): V3 => [sin(angle) * r, y, cos(angle) * r];

/** Radius of the trunk at this height. */
const girth = (y: number): number =>
  y < 0.9 ? lerp(2.22, 1.62, smoothstep(-0.1, 0.9, y)) : lerp(1.62, 1.24, clamp((y - 0.9) / 1.8, 0, 1));

/** A piece of the trunk between two heights. `lobes`: how much its roots stand out. */
const trunk = (from: number, to: number, r: (y: number) => number, lobes: number): Shape =>
  shape(
    (x, y, z) => {
      const d = hypot(x, z);
      const wave = cos(atan2(x, z) * 7 + y * 1.3 + sin(y * 2)) * lobes * smoothstep(1.3, 0, y);
      return max((d - r(y) - wave) * 0.72, from - y, y - to);
    },
    [0, (from + to) / 2, 0],
    hypot(2.7, (to - from) / 2),
  );

/** One plate of the crown. All of them together are a closed bud. */
const plate = (i: number, inner: number, outer: number): Shape => {
  const mid = (i / T.shutters) * PI * 2;
  const half = PI / T.shutters;
  return shape(
    (x, y, z) => {
      const h = clamp((y - T.shutterHigh) / 1.5, 0, 1);
      // Round at the bottom, pointed at the top.
      const r = 1.1 * (1 - h ** 2.1) + 0.12 * sin(h * PI);
      const d = hypot(x, z);
      const off = Math.atan2(Math.sin(atan2(x, z) - mid), Math.cos(atan2(x, z) - mid));
      const side = (abs(off) - half * 0.86) * max(0.12, d);
      return (
        max(d - r - outer, r - inner - d, side, T.shutterHigh - 0.06 - y, y - T.shutterHigh - 1.52) * 0.6
      );
    },
    [sin(mid) * 0.7, T.shutterHigh + 0.7, cos(mid) * 0.7],
    1.25,
  );
};

/** The lower half of the Ancient Root. It belongs to the clearing, and it stays when everything else is gone. */
function jungleAncientStump(): Sculpt {
  const s = new Sculptor();
  // ---- The stump, with roots like the feet of an elephant
  const base = s.layer(PALE, { ...BARK });
  base.add(trunk(-0.4, 1.3, girth, 0.2), undefined, 0.1).cut(ellipsoid([0, 1.75, 0], [1.42, 0.95, 1.42]));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + 0.2 + sin(i * 2.3) * 0.12;
    const w = sin(i * 1.7) * 0.2;
    const way = curve(
      [
        at(a, 1.45, 0.86),
        at(a + w * 0.3, 2.05, 0.4),
        at(a + w, 2.7, 0.13),
        at(a + w * 0.4, 3.4, 0.03),
        at(a - w * 0.6, 4.05, -0.12),
      ],
      4,
    );
    cord({ add: (sh, _b, soft) => base.add(sh, undefined, soft) }, way, 0.4, 0.09, 0.16);
    // Each one splits.
    const fork = curve([way[7], at(a + w + 0.2, 3.1, 0.05), at(a + w + 0.36, 3.7, -0.12)], 3);
    cord({ add: (sh, _b, soft) => base.add(sh, undefined, soft) }, fork, 0.2, 0.06, 0.1);
  }
  // Splinters where the trunk once broke. They hide where it turns.
  const shards = s.layer(PALE, { ...BARK });
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * PI * 2 + sin(i * 3.1) * 0.1;
    const high = 1.52 + sin(i * 2.7) * 0.16;
    shards.add(
      shape(
        (x, y, z) => {
          const d = hypot(x, z);
          const off = Math.atan2(Math.sin(atan2(x, z) - a), Math.cos(atan2(x, z) - a)) * d;
          const h = clamp((y - 0.85) / (high - 0.85), 0, 1.2);
          return (
            max(abs(d - 1.72 - h * 0.2) - 0.17 * (1.1 - h * 0.6), abs(off) - 0.42 * (1.05 - h), 0.8 - y) * 0.7
          );
        },
        at(a, 1.75, 1.2),
        0.75,
      ),
      undefined,
      0.05,
    );
  }

  const low = s.layer(MOSS, {
    relief: (x, y, z) => fbm(x * 8, y * 8, z * 8, 3) * 0.1,
    reliefMax: 0.08,
    stiff: true,
  });
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.5 + sin(i * 4) * 0.2;
    low.add(ellipsoid(at(a, 2.0 + sin(i * 2) * 0.12, 0.5), [0.42, 0.16, 0.36]), undefined, 0.1);
  }

  return {
    name: 'jungleAncientStump',
    layers: s.layers,
    min: [-4.4, -0.4, -4.4],
    max: [4.4, 1.95, 4.4],
    cell: 0.04,
    vertices: 11000,
  };
}

/** The Ancient Root above its stump. All of it turns with its face. */
function jungleAncient(): Sculpt {
  const s = new Sculptor();
  // ---- The upper half
  const bust = s.layer(PALE, { ...BARK, bone: 'trunk', stiff: true, piece: 1 });
  bust
    .add(
      trunk(0.95, 2.74, (y) => girth(y) - 0.14, 0),
      'trunk',
      0.1,
    )
    // Forehead and cheeks lean back, so the face can be seen from above.
    .add(ellipsoid([0, 1.9, 0.74], [1.12, 0.92, 0.9]), 'trunk', 0.2)
    .add(ellipsoid([0.68, 1.74, 1.16], [0.4, 0.34, 0.4]), 'trunk', 0.16)
    .add(ellipsoid([-0.68, 1.74, 1.16], [0.4, 0.34, 0.4]), 'trunk', 0.16)
    // Brows, one lower than the other
    .add(capsule([0.16, 2.36, 1.52], [1.02, 2.72, 1.08], 0.18, 0.1), 'trunk', 0.08)
    .add(capsule([-0.16, 2.34, 1.53], [-1.02, 2.64, 1.08], 0.19, 0.1), 'trunk', 0.08)
    // The nose is the stub of a branch.
    .add(capsule([0, 2.36, 1.5], [0.03, 1.84, 1.86], 0.14, 0.22), 'trunk', 0.09)
    .add(sphere([0.06, 1.8, 1.9], 0.2), 'trunk', 0.07)
    .cut(place(ellipsoid([0, 0, 0], [0.38, 0.21, 0.42]), [0.55, 2.16, 1.62], [0, 0, 0.3]))
    .cut(place(ellipsoid([0, 0, 0], [0.38, 0.21, 0.42]), [-0.55, 2.13, 1.62], [0, 0, -0.3]))
    // Its mouth, and the hollow where the heart sits
    .cut(ellipsoid([0, 1.5, 1.72], [0.78, 0.16, 0.7]))
    .cut(ellipsoid([0, 3.0, 0], [0.92, 0.72, 0.92]));
  s.layer(FLESH, { bone: 'trunk', stiff: true, piece: 1 }).add(
    shape(
      (x, y, z) =>
        max(hypot(x, (y - 2.98) * 1.25, z) - 0.98, 0.84 - hypot(x, (y - 2.98) * 1.25, z), y - 2.76) * 0.7,
      [0, 2.5, 0],
      1.05,
    ),
    'trunk',
    0,
  );
  s.layer(EYE, { bone: 'trunk', stiff: true, piece: 1 })
    .add(place(ellipsoid([0, 0, 0], [0.25, 0.12, 0.13]), [0.54, 2.14, 1.38], [0, 0, 0.3]), 'trunk', 0)
    .add(place(ellipsoid([0, 0, 0], [0.25, 0.12, 0.13]), [-0.54, 2.11, 1.38], [0, 0, -0.3]), 'trunk', 0);
  s.layer(vary(VENOM, { glow: 0.55 }), { bone: 'trunk', stiff: true, piece: 1 }).add(
    ellipsoid([0, 1.48, 1.24], [0.62, 0.13, 0.26]),
    'trunk',
    0,
  );
  // ---- The jaw, with a beard of thin roots
  const jaw = s.layer(PALE, {
    relief: (x, y, z) => folds(x * 1.6, y, z * 1.6) * 0.55,
    reliefMax: 0.08,
    bone: 'jaw',
    stiff: true,
    piece: 2,
  });
  jaw
    .add(capsule([0.76, 1.42, 1.14], [0.3, 1.32, 1.78], 0.18, 0.17), 'jaw', 0.08)
    .add(capsule([-0.76, 1.42, 1.14], [-0.3, 1.32, 1.78], 0.18, 0.17), 'jaw', 0.08)
    .add(ellipsoid([0, 1.25, 1.76], [0.44, 0.2, 0.28]), 'jaw', 0.1);
  for (let i = 0; i < 9; i++) {
    const k = (i - 4) / 4;
    const x = k * 0.66;
    const z = 1.88 - abs(k) * 0.5;
    const long = 0.62 - abs(k) * 0.22 + sin(i * 2.6) * 0.08;
    cord(
      { add: (sh, _b, soft) => jaw.add(sh, 'jaw', soft) },
      curve(
        [
          [x, 1.32, z],
          [x * 1.1 + sin(i * 3) * 0.05, 1.32 - long * 0.5, z + 0.26],
          [x * 1.25 + sin(i * 1.7) * 0.12, 1.32 - long, z + 0.44],
        ],
        3,
      ),
      0.075,
      0.02,
      0.03,
    );
  }
  const teeth = s.layer(THORN, { stiff: true, piece: 2 });
  for (const k of [-0.5, -0.24, 0.08, 0.38])
    teeth.add(
      capsule([k, 1.38, 1.9 - abs(k) * 0.5], [k * 0.96, 1.62, 1.84 - abs(k) * 0.5], 0.07, 0.008),
      'jaw',
      0.004,
    );
  const upper = s.layer(THORN, { stiff: true, piece: 1 });
  for (const k of [-0.62, -0.37, -0.08, 0.22, 0.52])
    upper.add(
      capsule([k, 1.66, 1.86 - abs(k) * 0.5], [k * 0.98, 1.4, 1.84 - abs(k) * 0.5], 0.075, 0.008),
      'trunk',
      0.004,
    );

  // ---- Antlers
  const wood = s.layer(PALE, { ...knots(0.03), stiff: true, piece: 3 });
  const leaf = s.layer(LEAF, { stiff: true, piece: 3 });
  const deep = s.layer(DEEP_LEAF, { stiff: true, piece: 3 });
  const buds = s.layer(vary(PETAL, { glow: 0.35 }), { stiff: true, piece: 3 });
  for (const k of [1, -1]) {
    const bone = `antler${k > 0 ? 'L' : 'R'}`;
    const limb = { add: (sh: Shape, _b?: string, soft?: number) => wood.add(sh, bone, soft) };
    const lift = k > 0 ? 0 : 0.14;
    const main: V3[] = curve(
      [
        [0.72 * k, 2.3, -0.1],
        [1.4 * k, 2.66 + lift, -0.24],
        [2.05 * k, 3.02 + lift, 0],
        [2.5 * k, 3.5 + lift, 0.42],
        [2.62 * k, 3.98 + lift, 0.98],
      ],
      4,
    );
    const back = curve(
      [main[4], [1.72 * k, 3.05, -0.9], [2.0 * k, 3.45 + lift, -1.5], [1.72 * k, 3.9, -2.0]],
      3,
    );
    const front = curve([main[8], [2.42 * k, 3.16, 0.62], [2.3 * k, 3.4, 1.24]], 3);
    const small = curve([main[11], [2.92 * k, 3.72, 0.1], [3.1 * k, 4.05, -0.16]], 3);
    cord(limb, main, 0.27, 0.05, 0.08);
    cord(limb, back, 0.17, 0.035, 0.06);
    cord(limb, front, 0.13, 0.03, 0.05);
    cord(limb, small, 0.11, 0.03, 0.05);
    for (const [j, way] of [main, back, front, small].entries()) {
      const tip = way[way.length - 1];
      buds.add(ellipsoid(add(tip, [0, 0.03, 0]), [0.1, 0.15, 0.1]), bone, 0.02);
      way.forEach((p, i) => {
        if (i < 3 || (i + j) % 2) return;
        // Dead moss and a few leaves hang down from it.
        for (const w of [0.6, 3.4])
          (j % 2 ? leaf : deep).add(
            place(blade(0.42, 0.11, { rise: 0.1, bend: 1.1, fold: 0.35, thick: 0.02 }), p, [
              0,
              w + i * 1.9 + j,
              0,
            ]),
            bone,
            0.006,
          );
      });
    }
  }

  // ---- Moss on its shoulders and brows
  const moss = s.layer(MOSS, {
    relief: (x, y, z) => fbm(x * 8, y * 8, z * 8, 3) * 0.1,
    reliefMax: 0.08,
    stiff: true,
    piece: 1,
  });
  for (const [x, y, z, r] of [
    [0.95, 2.42, 0.42, 0.34],
    [-0.98, 2.4, 0.3, 0.38],
    [0.5, 2.5, -0.95, 0.42],
    [-0.62, 2.46, -0.9, 0.34],
    [0.72, 2.76, 1.12, 0.2],
    [-0.76, 2.7, 1.12, 0.18],
  ] as const)
    moss.add(ellipsoid([x, y, z], [r, r * 0.42, r * 0.8]), 'trunk', 0.08);
  // ---- The heart, and what closes around it
  const heart = s.layer(HEART, {
    relief: (x, y, z) => fbm(x * 6, y * 6, z * 6, 2) * 0.05,
    reliefMax: 0.04,
    bone: 'heart',
    stiff: true,
    piece: 4,
  });
  heart
    .add(ellipsoid(T.heart, [0.52, 0.44, 0.5]), 'heart', 0.05)
    .add(ellipsoid(add(T.heart, [0.2, 0.2, 0.06]), [0.3, 0.3, 0.3]), 'heart', 0.1)
    .add(ellipsoid(add(T.heart, [-0.2, 0.17, -0.04]), [0.3, 0.27, 0.3]), 'heart', 0.1);
  for (let i = 0; i < T.shutters; i++) {
    const a = (i / T.shutters) * PI * 2;
    // Their points meet above the heart. In one piece they would grow together there.
    const [bone, piece] = [`shutter${i}`, 10 + i];
    s.layer(PALE, { relief: ribs, reliefMax: 0.1, stiff: true, bone, piece })
      .add(plate(i, 0.02, 0.1), bone, 0.02)
      .add(capsule(at(a, 1.06, 2.66), at(a, 0.98, 3.4), 0.13, 0.08), bone, 0.12)
      .add(capsule(at(a, 0.98, 3.4), at(a, 0.2, 4.2), 0.08, 0.02), bone, 0.1);
    s.layer(FLESH, { ...knots(0.03), stiff: true, bone, piece }).add(plate(i, 0.09, -0.015), bone, 0.02);
    const spine = s.layer(THORN, { stiff: true, bone, piece });
    for (let j = 0; j < 3; j++) {
      const from = at(a, 1.12 - j * 0.12, 2.86 + j * 0.34);
      spine.add(capsule(from, add(from, at(a, 0.3 - j * 0.05, 0.14)), 0.055, 0.006), bone, 0.01);
    }
  }
  for (let i = 0; i < T.petals; i++) {
    const a = (i / T.petals) * PI * 2;
    const bone = `petal${i}`;
    const long = i % 2 ? 1.95 : 1.7;
    s.layer(PETAL, { stiff: true, bone, piece: 7 + (i % 2) }).add(
      place(
        blade(long, 0.56, { rise: 0.62, bend: 0.62, fold: 0.22, thick: 0.034, belly: 0.56 }),
        at(a, T.petalOut, T.petalHigh),
        [0, a, 0],
      ),
      bone,
      0.01,
    );
  }
  return {
    name: 'jungleAncient',
    layers: s.layers,
    min: [-3.3, 0.55, -2.5],
    max: [3.3, 4.75, 2.7],
    cell: 0.037,
    vertices: 24000,
    rig: RIGS.jungleAncient,
  };
}

/** One of its petals, sharp as a knife. It lies flat and turns around its middle. */
function junglePetal(): Sculpt {
  const s = new Sculptor();
  s.layer(PETAL, { stiff: true }).add(
    place(blade(0.92, 0.36, { rise: 0.05, bend: 0.12, fold: 0.16, thick: 0.03, belly: 0.5 }), [0, 0, -0.46]),
  );
  s.layer(vary(PETAL, { glow: 1.6 }), { stiff: true, piece: 2 }).add(
    capsule([0, 0.035, -0.4], [0, 0.0, 0.42], 0.04, 0.012),
  );
  return {
    name: 'junglePetal',
    layers: s.layers,
    min: [-0.5, -0.25, -0.6],
    max: [0.5, 0.3, 0.6],
    cell: 0.022,
    vertices: 420,
  };
}

/** Metres from the body to the end of an arm, as it is modelled. */
const REACH = (ANCIENT_ARM.joints - 1) * ANCIENT_ARM.gap;

/** A root as thick as a barrel, with a knot at its end. It lies along the z axis. */
function jungleAncientArm(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(PALE, {
    relief: (x, y, z) => folds(x * 1.5, z, y * 1.5) * 0.6,
    reliefMax: 0.09,
    soften: 0.5,
  });
  const thick = (t: number): number => 0.52 - t * 0.16;
  const n = ANCIENT_ARM.joints - 1;
  for (let i = 0; i < n; i++)
    wood.add(
      capsule(
        [0, 0, i * ANCIENT_ARM.gap],
        [0, 0, (i + 1) * ANCIENT_ARM.gap],
        thick(i / n),
        thick((i + 1) / n),
      ),
      `j${i}`,
      0.1,
    );
  // The knot. Stubs stand out of it on all sides.
  const end = `j${n}`;
  const tip: V3 = [0, 0, REACH];
  wood
    .add(ellipsoid(add(tip, [0, 0, -0.3]), [0.68, 0.6, 0.82]), end, 0.2)
    .add(ellipsoid(add(tip, [0.3, 0.1, -0.1]), [0.42, 0.4, 0.44]), end, 0.12)
    .add(ellipsoid(add(tip, [-0.26, -0.06, 0.05]), [0.42, 0.42, 0.42]), end, 0.12);
  const claws = s.layer(THORN, { stiff: true });
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const z = REACH + 0.3 - i * 0.12;
    const out = 0.56;
    const from: V3 = [sin(a) * out * 0.8, cos(a) * out * 0.72, z];
    const to = add(mul(from, 1), [sin(a) * 0.34, cos(a) * 0.34, 0.16]);
    wood.add(capsule(from, mix(from, to, 0.45), 0.13, 0.09), end, 0.05);
    claws.add(capsule(mix(from, to, 0.35), to, 0.085, 0.008), end, 0.01);
  }
  for (let i = 1; i < n - 1; i++)
    for (let k = 0; k < 2; k++) {
      const a = i * 2.1 + k * 2.7;
      const r = thick(i / n);
      const from: V3 = [sin(a) * r * 0.85, cos(a) * r * 0.85, (i + 0.25 + k * 0.4) * ANCIENT_ARM.gap];
      claws.add(capsule(from, add(from, [sin(a) * 0.32, cos(a) * 0.32, 0.14]), 0.075, 0.006), `j${i}`, 0.01);
    }
  // A thinner root winds around it, and moss grows where nobody ever touches it.
  const thin = s.layer(vary(PALE, { color: hex('#4c3b30') }), { ...knots(0.02), soften: 0.4 });
  const way = Array.from({ length: 38 }, (_, i): V3 => {
    const t = i / 37;
    const w = i * 0.62;
    const r = thick(t) + 0.02;
    return [sin(w) * r, cos(w) * r, t * (REACH - 0.9)];
  });
  for (let i = 0; i < way.length - 1; i++)
    thin.add(
      capsule(way[i], way[i + 1], 0.09, 0.09),
      `j${min(n, Math.floor(way[i][2] / ANCIENT_ARM.gap))}`,
      0.03,
    );
  const moss = s.layer(MOSS, {
    relief: (x, y, z) => fbm(x * 8, y * 8, z * 8, 3) * 0.1,
    reliefMax: 0.08,
    soften: 0.4,
  });
  for (let i = 1; i < n; i += 2)
    moss.add(
      ellipsoid([sin(i) * 0.12, thick(i / n) * 0.8, i * ANCIENT_ARM.gap], [0.3, 0.2, 0.46]),
      `j${i}`,
      0.08,
    );
  return {
    name: 'jungleAncientArm',
    layers: s.layers,
    min: [-1.15, -1.1, -0.6],
    max: [1.15, 1.1, REACH + 0.95],
    cell: 0.036,
    vertices: 9500,
    rig: RIGS.jungleAncientArm,
  };
}

/** A knot in the ground that feeds the heart. Fingers of root hold what it has drunk. */
function jungleAncientNode(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(HEART, { glow: 1.1 }), {
    relief: (x, y, z) => fbm(x * 7, y * 7, z * 7, 2) * 0.05,
    reliefMax: 0.04,
  })
    .add(ellipsoid([0, 0.72, 0], [0.5, 0.58, 0.5]), undefined, 0.05)
    .add(ellipsoid([0.1, 1.06, 0.04], [0.28, 0.3, 0.28]), undefined, 0.1);
  const wood = s.layer(PALE, { ...knots(0.05) });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + sin(i * 2.1) * 0.12;
    const high = 1.3 + sin(i * 3.7) * 0.2;
    const way = curve(
      [
        at(a + 0.3, 1.5, -0.12),
        at(a + 0.12, 0.98, 0.12),
        at(a, 0.66, 0.5),
        at(a - 0.12, 0.62, 0.9),
        at(a - 0.35, 0.34, high),
      ],
      4,
    );
    cord(wood, way, 0.2, 0.035, 0.07);
    const thorn = s.layer(THORN);
    for (const j of [6, 9, 12])
      thorn.add(capsule(way[j], add(way[j], at(a, 0.24, 0.1)), 0.05, 0.005), undefined, 0.01);
  }
  wood.add(
    shape((x, y, z) => max((hypot(x, z) - 0.86 + y * 0.9) * 0.6, -0.2 - y), [0, 0.2, 0], 1.1),
    undefined,
    0.14,
  );
  return {
    name: 'jungleAncientNode',
    layers: s.layers,
    min: [-1.65, -0.2, -1.65],
    max: [1.65, 1.62, 1.65],
    cell: 0.027,
    vertices: 4200,
  };
}

/** What grows out of the stump when all is over. */
function jungleSprout(): Sculpt {
  const s = new Sculptor();
  const way = curve(
    [
      [0, 0.5, 0],
      [0.06, 0.95, 0.03],
      [-0.03, 1.4, 0.06],
      [0.04, 1.8, 0.1],
    ],
    5,
  );
  cord(s.layer(VINE, knots(0.01)), way, 0.075, 0.03, 0.03);
  const leaf = s.layer(vary(LEAF, { color: hex('#6fae3a'), edge: hex('#d8f08a') }));
  way.forEach((p, i) => {
    if (i < 5) return;
    leaf.add(
      place(blade(0.52 - i * 0.012, 0.15, { rise: 0.75, bend: 0.8, fold: 0.3, thick: 0.016 }), p, [
        0,
        i * 2.4,
        0,
      ]),
      undefined,
      0.004,
    );
  });
  s.layer(LUMEN).add(ellipsoid([0.04, 1.88, 0.11], [0.07, 0.11, 0.07]), undefined, 0.02);
  return {
    name: 'jungleSprout',
    layers: s.layers,
    min: [-0.7, 0.45, -0.7],
    max: [0.7, 2.2, 0.7],
    cell: 0.017,
    vertices: 1300,
  };
}

export const MODELS = {
  jungleAncientStump,
  jungleSprout,
  jungleAncient,
  jungleAncientArm,
  jungleAncientNode,
  junglePetal,
};
