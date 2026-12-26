import { clamp } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import type { V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, shape, sphere } from '../../src/shared/sdf.ts';
import { add } from '../lib/body.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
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
  PETAL,
  ROOT,
  THORN,
  VENOM,
  VINE,
} from '../parts/jungle.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
type V = [number, number, number];
const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});

/** Wood that shoots out of the ground: dark where it comes from, and pale as bone at its sharp end. */
const SHAFT = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 8, y * 4, z * 8, 3) * 1.5 + 0.42, 0, 1);
    return blend(
      blend(hex('#4a392a'), hex('#8d7151'), t),
      blend(hex('#c4a878'), hex('#f2e2b8'), t),
      clamp((y - 0.35) / 0.9, 0, 1),
    );
  },
  { rough: 0.8, detail: 'wood', edge: hex('#f4e6c4'), wear: 0.6, crease: 0.9, vary: 0.3 },
);

/** Vines that lie in wait. Their buds are red, so nobody can take them for grass. */
function jungleVineBed(): Sculpt {
  const s = new Sculptor();
  const vine = s.layer(VINE, knots(0.012));
  const thorn = s.layer(THORN);
  const bud = s.layer(vary(EYE, { glow: 1.1 }));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    const r = 0.62 + (i % 3) * 0.17;
    const way = curve(
      Array.from({ length: 5 }, (_, j): V3 => {
        const w = a + j * 0.42;
        const q = r + sin(j * 1.8 + i) * 0.12;
        return [sin(w) * q, 0.045 + abs(sin(j * 1.4 + i)) * 0.07, cos(w) * q];
      }),
      3,
    );
    cord(vine, way, 0.042, 0.026, 0.015);
    way.forEach((p, j) => {
      if (j % 2 === 0) return;
      const w = j * 2.1 + i;
      thorn.add(capsule(p, add(p, [sin(w) * 0.06, 0.09, cos(w) * 0.06]), 0.017, 0.002), undefined, 0.004);
    });
    const tip = way[way.length - 1];
    vine.add(capsule(tip, add(tip, [0, 0.1, 0]), 0.026, 0.02), undefined, 0.01);
    bud.add(ellipsoid(add(tip, [0, 0.14, 0]), [0.038, 0.06, 0.038]), undefined, 0);
  }
  const leaf = s.layer(DEEP_LEAF);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const q = 0.35 + (i % 4) * 0.2;
    leaf.add(
      place(
        blade(0.3, 0.08, { rise: 0.35, bend: 0.6, fold: 0.3, thick: 0.012 }),
        [sin(a) * q, 0.02, cos(a) * q],
        [0, a + 0.6, 0],
      ),
      undefined,
      0.004,
    );
  }
  return done('jungleVineBed', s, [-1.24, -0.04, -1.24], [1.24, 0.42, 1.24], 0.0145, 2300);
}

/** The same vines when they have caught somebody. Also the roots that come out of the ground for the legs of the hero. */
function jungleGrab(): Sculpt {
  const s = new Sculptor();
  const vine = s.layer(ROOT, knots(0.012));
  const green = s.layer(VINE, knots(0.01));
  const thorn = s.layer(THORN);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const tall = 0.72 + (i % 3) * 0.17;
    const way = curve(
      [
        [sin(a) * 0.66, -0.06, cos(a) * 0.66],
        [sin(a + 0.25) * 0.6, 0.2, cos(a + 0.25) * 0.6],
        [sin(a + 0.8) * 0.44, 0.44, cos(a + 0.8) * 0.44],
        [sin(a + 1.55) * 0.35, tall * 0.8, cos(a + 1.55) * 0.35],
        [sin(a + 2.3) * 0.33, tall, cos(a + 2.3) * 0.33],
      ],
      4,
    );
    cord(i % 2 ? vine : green, way, 0.078, 0.02, 0.02);
    for (let j = 3; j < way.length - 1; j += 2) {
      const [x, , z] = way[j];
      const l = hypot(x, z) || 1;
      thorn.add(
        capsule(way[j], add(way[j], [(x / l) * 0.11, 0.05, (z / l) * 0.11]), 0.021, 0.002),
        undefined,
        0.004,
      );
    }
  }
  return done('jungleGrab', s, [-0.84, -0.1, -0.84], [0.84, 1.16, 0.84], 0.0135, 1900);
}

const GUM = material(
  (x, y, z): Rgb =>
    blend(hex('#8f1246'), hex('#ff5a4a'), clamp(fbm(x * 5, y * 5, z * 5, 3) * 1.5 + 0.35, 0, 1) * 0.8),
  { rough: 0.35, glow: 0.24, edge: hex('#ffb199'), wear: 0.4, crease: 0.6, vary: 0.3 },
);

/** Half the width of a lobe, half its depth, how far its middle is from the hinge, and how deep it is. */
const LOBE = { w: 1.06, d: 0.8, z: 0.62, deep: 0.3 } as const;
const TEETH = { count: 13, step: 0.3, long: [0.42, 0.52] } as const;
/**
 * One lobe of the plant with teeth, laid flat. The hinge is the x axis, and the lobe lies along +z. Its rim lies in
 * the plane of the hinge and its belly below, so two of them can stand upright like the halves of a shell and
 * only their rims touch.
 */
function jungleSnapperJaw(): Sculpt {
  const s = new Sculptor();
  const dish = (x: number, z: number): { q: number; h: number } => {
    const q = hypot(x / LOBE.w, (z - LOBE.z) / LOBE.d);
    return { q, h: LOBE.deep * (q * q - 1) };
  };
  const shell = (up: number, thick: number, edge: number) =>
    shape(
      (x, y, z) => {
        const { q, h } = dish(x, z);
        return max(abs(y - h - up) - thick, (q - edge) * 0.68, -z) * 0.72;
      },
      [0, -0.15, LOBE.z],
      1.4,
    );
  s.layer(vary(LEAF, { rough: 0.5 }), {
    relief: (x, _y, z) => abs(sin(atan2(x, z + 0.3) * 13)) * 0.012,
    reliefMax: 0.012,
  }).add(shell(-0.028, 0.026, 1));
  s.layer(GUM, { relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.02, reliefMax: 0.02 }).add(
    shell(0.012, 0.018, 0.92),
  );
  const teeth = s.layer(THORN);
  for (let i = 0; i < TEETH.count; i++) {
    // A quarter of a step to one side. The other lobe is the same one turned around, so its teeth fit in between.
    const a = (i - (TEETH.count - 1) / 2 + 0.25) * TEETH.step;
    const long = TEETH.long[i % 2];
    const from: V3 = [sin(a) * LOBE.w, -0.02, LOBE.z + cos(a) * LOBE.d];
    // Outwards as well, past the rim of the other lobe.
    const middle = add(from, [sin(a) * 0.15, long * 0.55, cos(a) * 0.15]);
    teeth
      .add(capsule(from, middle, 0.042, 0.027), undefined, 0.01)
      .add(
        capsule(middle, add(middle, [sin(a) * 0.05, long * 0.55, cos(a) * 0.05]), 0.027, 0.003),
        undefined,
        0.01,
      );
  }
  // Hairs that feel every step
  const hair = s.layer(vary(EYE, { glow: 1.2 }));
  for (const [x, z] of [
    [-0.36, 0.56],
    [0.34, 0.68],
    [0.02, 0.96],
  ])
    hair.add(
      capsule([x, dish(x, z).h, z], [x * 1.05, dish(x, z).h + 0.19, z], 0.017, 0.006),
      undefined,
      0.004,
    );
  return done('jungleSnapperJaw', s, [-1.32, -0.4, -0.04], [1.32, 0.66, 1.68], 0.0165, 1900);
}

/** What the lobes grow from. It stays flat, because the open lobes hang down almost to the ground. */
function jungleSnapperRoot(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, knots(0.018));
  wood.add(capsule([-0.62, 0.06, 0], [0.62, 0.06, 0], 0.09), undefined, 0.05);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.4;
    cord(
      wood,
      curve(
        [
          [sin(a) * 0.3, 0.02, 0],
          [sin(a) * 0.95, 0, cos(a) * 0.7],
          [sin(a + 0.2) * 1.55, -0.05, cos(a + 0.2) * 1.4],
        ],
        4,
      ),
      0.08,
      0.03,
      0.04,
    );
  }
  const leaf = s.layer(DEEP_LEAF);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.1;
    leaf.add(
      place(
        blade(0.8, 0.17, { rise: 0.12, bend: 0.25, fold: 0.25, teeth: 7, belly: 0.45, thick: 0.013 }),
        [sin(a) * 0.72, 0.03, cos(a) * 0.72],
        [0, a, 0],
      ),
      undefined,
      0.004,
    );
  }
  return done('jungleSnapperRoot', s, [-1.7, -0.06, -1.7], [1.7, 0.34, 1.7], 0.018, 1700);
}

/** Skin over spores. It is so thin that one can see them move. */
function junglePuffball(): Sculpt {
  const s = new Sculptor();
  s.layer(
    vary(VENOM, {
      color: (x: number, y: number, z: number): Rgb => {
        const cell = abs(noise3(x * 7, y * 7, z * 7));
        return blend(hex('#d6df6a'), hex('#5a6a14'), clamp(cell * 2.4, 0, 1));
      },
      glow: 0.42,
      rough: 0.55,
    }),
    { relief: (x, y, z) => abs(noise3(x * 6, y * 6, z * 6)) * -0.045, reliefMax: 0.05 },
  )
    .add(ellipsoid([0, 0.42, 0], [0.46, 0.4, 0.46]), undefined, 0.05)
    .add(ellipsoid([0.5, 0.16, 0.24], [0.2, 0.18, 0.2]), undefined, 0.02)
    .add(ellipsoid([-0.42, 0.14, 0.36], [0.16, 0.15, 0.16]), undefined, 0.02);
  s.layer(vary(EYE, { glow: 0.5 })).add(ellipsoid([0, 0.8, 0], [0.12, 0.05, 0.12]), undefined, 0);
  const root = s.layer(ROOT, knots(0.012));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    cord(
      root,
      curve(
        [
          [sin(a) * 0.2, 0.1, cos(a) * 0.2],
          [sin(a) * 0.5, 0.05, cos(a) * 0.5],
          [sin(a + 0.3) * 0.78, -0.03, cos(a + 0.3) * 0.78],
        ],
        3,
      ),
      0.055,
      0.02,
      0.03,
    );
  }
  return done('junglePuffball', s, [-0.86, -0.05, -0.86], [0.86, 0.92, 0.86], 0.0145, 1500);
}

/** A blossom that keeps the water of the night. */
function jungleDewcup(): Sculpt {
  const s = new Sculptor();
  const stem = s.layer(VINE, knots(0.01));
  cord(
    stem,
    curve(
      [
        [0, -0.03, 0],
        [0.04, 0.2, 0.03],
        [0, 0.42, 0],
      ],
      4,
    ),
    0.07,
    0.055,
    0.02,
  );
  const cup = s.layer(
    vary(PETAL, {
      color: (x: number, y: number, z: number): Rgb =>
        blend(hex('#f3fbff'), hex('#58b9e8'), clamp((hypot(x, z) - 0.12) * 2.2 + (y - 0.6) * 0.6, 0, 1)),
      edge: hex('#ffffff'),
      glow: 0.1,
    }),
    { soften: 0.02 },
  );
  cup.add(
    shape(
      (x, y, z) => {
        const q = hypot(x, z);
        const t = clamp((y - 0.38) / 0.3, 0, 1);
        const r = 0.07 + Math.sqrt(t) * 0.24;
        return max(abs(q - r) - 0.018, 0.36 - y, y - 0.7) * 0.7;
      },
      [0, 0.52, 0],
      0.4,
    ),
    undefined,
    0.02,
  );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    cup.add(
      place(
        blade(0.36, 0.115, { rise: 0.75, bend: 0.8, fold: 0.3, belly: 0.5, thick: 0.013 }),
        [sin(a) * 0.27, 0.64, cos(a) * 0.27],
        [0, a, 0],
      ),
      undefined,
      0.01,
    );
  }
  const leaf = s.layer(LEAF);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.4;
    leaf.add(
      place(blade(0.5, 0.11, { rise: 0.55, bend: 0.75, fold: 0.3, thick: 0.013 }), [0, 0.02, 0], [0, a, 0]),
      undefined,
      0.004,
    );
  }
  return done('jungleDewcup', s, [-0.72, -0.05, -0.72], [0.72, 1.06, 0.72], 0.0125, 1700);
}

/** The water in it. */
function jungleDew(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(LUMEN, { color: hex('#7fe9ff'), glow: 1.1, rough: 0.05 })).add(
    ellipsoid([0, 0, 0], [0.27, 0.12, 0.27]),
  );
  return done('jungleDew', s, [-0.3, -0.15, -0.3], [0.3, 0.15, 0.3], 0.02, 160);
}

/** A root that comes out of the ground faster than anybody can look. */
function jungleSpear(): Sculpt {
  const s = new Sculptor();
  const way = curve(
    [
      [0, -0.2, 0],
      [0.05, 0.45, 0.02],
      [0.0, 1.05, 0.05],
      [-0.05, 1.7, 0],
    ],
    4,
  );
  cord(
    s.layer(SHAFT, { relief: (x, y, z) => abs(noise3(x * 14, y * 3, z * 14)) * 0.03, reliefMax: 0.03 }),
    way,
    0.19,
    0.008,
    0.02,
  );
  const thorn = s.layer(THORN);
  for (let i = 2; i < way.length - 3; i++) {
    const a = i * 2.3;
    const r = 0.13 - i * 0.009;
    thorn.add(
      capsule(
        add(way[i], [sin(a) * r * 0.6, 0, cos(a) * r * 0.6]),
        add(way[i], [sin(a) * (r + 0.13), 0.1, cos(a) * (r + 0.13)]),
        0.03,
        0.003,
      ),
      undefined,
      0.005,
    );
  }
  return done('jungleSpear', s, [-0.34, -0.22, -0.34], [0.34, 1.76, 0.34], 0.019, 340);
}

/** Two metres of a wall of thorns, along x. It is pale like its master, and a red glow runs through its thorns. */
function jungleFence(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(SHAFT, {
    relief: (x, y, z) => abs(noise3(x * 8, y * 5, z * 8)) * 0.045,
    reliefMax: 0.04,
  });
  const green = s.layer(VINE, knots(0.012));
  const thorn = s.layer(vary(EYE, { glow: 0.7 }));
  for (let i = 0; i < 6; i++) {
    const x = -0.85 + i * 0.34;
    const lean = sin(i * 2.4) * 0.34;
    const way = curve(
      [
        [x, -0.1, sin(i * 1.7) * 0.14],
        [x + lean * 0.4, 0.62, sin(i * 2.9 + 1) * 0.2],
        [x - lean * 0.5, 1.25, sin(i * 2.1 + 2) * 0.2],
        [x + lean, 1.72 + sin(i * 3.1) * 0.26, sin(i * 1.3) * 0.12],
      ],
      4,
    );
    cord(wood, way, 0.15, 0.035, 0.04);
    for (let j = 2; j < way.length; j += 2) {
      const a = j * 2.2 + i * 1.9;
      thorn.add(
        capsule(way[j], add(way[j], [sin(a) * 0.26, 0.08, cos(a) * 0.26]), 0.036, 0.003),
        undefined,
        0.006,
      );
    }
  }
  for (let i = 0; i < 3; i++)
    cord(
      i === 1 ? green : wood,
      curve(
        Array.from(
          { length: 5 },
          (_, j): V3 => [-1.05 + j * 0.525, 0.4 + i * 0.42 + sin(j * 1.9 + i) * 0.14, sin(j * PI + i) * 0.17],
        ),
        3,
      ),
      0.075,
      0.06,
      0.03,
    );
  return done('jungleFence', s, [-1.2, -0.14, -0.42], [1.2, 2.06, 0.42], 0.0225, 1500);
}

function jungleGlob(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(VENOM, { glow: 1.3 }), {
    relief: (x, y, z) => noise3(x * 14, y * 14, z * 14) * 0.02,
    reliefMax: 0.02,
  })
    .add(sphere([0, 0, 0], 0.17), undefined, 0.05)
    .add(sphere([0.12, 0.07, 0.05], 0.09), undefined, 0.05)
    .add(sphere([-0.09, -0.09, 0.09], 0.08), undefined, 0.05);
  return done('jungleGlob', s, [-0.28, -0.28, -0.28], [0.28, 0.28, 0.28], 0.02, 260);
}

/** A pod with a thornling in it. */
function jungleSeed(): Sculpt {
  const s = new Sculptor();
  s.layer(ROOT, {
    relief: (x, y, z) => abs(sin(atan2(x, z) * 4)) * 0.03 + fbm(x * 9, y * 9, z * 9, 2) * 0.01,
    reliefMax: 0.035,
  }).add(ellipsoid([0, 0.17, 0], [0.19, 0.22, 0.19]), undefined, 0.02);
  s.layer(vary(EYE, { glow: 1.5 })).add(ellipsoid([0, 0.17, 0], [0.172, 0.2, 0.172]));
  const thorn = s.layer(THORN);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    const y = 0.08 + (i / 8) * 0.24;
    const r = 0.16 - abs(y - 0.17) * 0.4;
    thorn.add(
      capsule([sin(a) * r, y, cos(a) * r], [sin(a) * (r + 0.1), y + 0.05, cos(a) * (r + 0.1)], 0.026, 0.002),
      undefined,
      0.005,
    );
  }
  s.layer(VINE).add(capsule([0, 0.36, 0], [0.03, 0.48, 0.02], 0.022, 0.012), undefined, 0.01);
  return done('jungleSeed', s, [-0.3, -0.07, -0.3], [0.3, 0.52, 0.3], 0.0145, 460);
}

/** Grows where somebody has fallen, if the hero carries the Heart of Spores. It heals. */
function jungleHealer(): Sculpt {
  const s = new Sculptor();
  cord(
    s.layer(VINE),
    curve(
      [
        [0, -0.03, 0],
        [0.03, 0.2, 0],
        [0, 0.36, 0],
      ],
      4,
    ),
    0.032,
    0.024,
    0.01,
  );
  const petal = s.layer(vary(PETAL, { color: hex('#b8f2a6'), edge: hex('#ffffff'), glow: 0.5 }));
  for (let i = 0; i < 8; i++)
    petal.add(
      place(
        blade(0.24, 0.07, { rise: 0.5 + (i % 2) * 0.35, bend: 0.6, fold: 0.3, thick: 0.011 }),
        [0, 0.36, 0],
        [0, (i / 8) * PI * 2, 0],
      ),
      undefined,
      0.006,
    );
  s.layer(vary(LUMEN, { color: hex('#e8ffb0'), glow: 2 })).add(sphere([0, 0.42, 0], 0.055));
  const leaf = s.layer(LEAF);
  for (let i = 0; i < 4; i++)
    leaf.add(
      place(
        blade(0.24, 0.06, { rise: 0.5, bend: 0.7, fold: 0.3, thick: 0.011 }),
        [0, 0.02, 0],
        [0, i * 1.6 + 0.4, 0],
      ),
      undefined,
      0.004,
    );
  return done('jungleHealer', s, [-0.34, -0.05, -0.34], [0.34, 0.7, 0.34], 0.0125, 620);
}

export const MODELS = {
  jungleVineBed,
  jungleGrab,
  jungleSnapperJaw,
  jungleSnapperRoot,
  junglePuffball,
  jungleDewcup,
  jungleDew,
  jungleSpear,
  jungleFence,
  jungleGlob,
  jungleSeed,
  jungleHealer,
};
