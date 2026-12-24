import { fbm, noise3 } from '../../src/shared/noise.ts';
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
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { boulder } from '../parts/frost.ts';
import {
  bark,
  blade,
  CAP,
  cord,
  curve,
  DEEP_LEAF,
  dome,
  gills,
  knots,
  LEAF,
  LUMEN,
  MOSS,
  NECTAR,
  PETAL,
  ROOT,
  STALK,
  VINE,
  WET_STONE,
} from '../parts/jungle.ts';

const { abs, atan2, cos, hypot, max, PI, sin, sqrt } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});
const rough = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 3) * k,
  reliefMax: k,
});

/** Leaves around a middle. Each one is a little different. */
function rosette(
  layer: { add: (s: Shape, bone?: string, soft?: number) => unknown },
  n: number,
  seed: number,
  make: (r: Rng, i: number) => Shape,
  at: V = [0, 0, 0],
  from = 0,
  arc = PI * 2,
): void {
  const r = new Rng(seed, 5);
  for (let i = 0; i < n; i++) {
    const a = from + ((i + r.range(-0.22, 0.22)) / n) * arc;
    layer.add(place(make(r, i), at, [0, a, 0]), undefined, 0.006);
  }
}

function fern(name: string, seed: number, n: number, len: number, wide: number, deep: boolean): Sculpt {
  const s = new Sculptor();
  const leaf = s.layer(deep ? DEEP_LEAF : LEAF);
  rosette(leaf, n, seed, (r, i) =>
    blade(len * r.range(0.8, 1.05), wide * r.range(0.85, 1.1), {
      rise: i % 2 ? r.range(1.05, 1.4) : r.range(0.65, 0.95),
      bend: r.range(0.85, 1.15),
      teeth: 11,
      belly: 0.34,
      fold: 0.22,
      thick: 0.013,
    }),
  );
  // A young one in the middle, still rolled up.
  cord(
    s.layer(VINE),
    curve(
      [
        [0, 0, 0],
        [0.02, 0.2, 0.02],
        [0.03, 0.34, 0.06],
        [0.03, 0.36, 0.13],
        [0.03, 0.3, 0.14],
        [0.03, 0.29, 0.1],
      ],
      3,
    ),
    0.018,
    0.012,
    0.004,
  );
  const e = len * 1.08;
  return done(name, s, [-e, -0.05, -e], [e, len * 0.62, e], 0.0145, 1500);
}

function jungleLeaf(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 5);
  const leaf = s.layer(LEAF);
  const stem = s.layer(VINE);
  for (let i = 0; i < 6; i++) {
    const a = ((i + r.range(-0.2, 0.2)) / 6) * PI * 2;
    const h = r.range(0.3, 0.72);
    const out = r.range(0.14, 0.26);
    const tip: V = [sin(a) * out, h, cos(a) * out];
    cord(
      stem,
      [[sin(a) * 0.02, -0.02, cos(a) * 0.02], [sin(a) * out * 0.4, h * 0.6, cos(a) * out * 0.4], tip],
      0.018,
      0.012,
      0.01,
    );
    leaf.add(
      place(
        blade(r.range(0.46, 0.6), r.range(0.17, 0.22), {
          rise: 0.25,
          bend: 0.75,
          fold: 0.3,
          belly: 0.36,
          thick: 0.013,
        }),
        tip,
        [0, a, 0],
      ),
      undefined,
      0.006,
    );
  }
  return done('jungleLeaf', s, [-0.92, -0.05, -0.92], [0.92, 0.95, 0.92], 0.0145, 1500);
}

function jungleGrass(): Sculpt {
  const s = new Sculptor();
  const layer = s.layer(vary(LEAF, { edge: hex('#a9c763') }));
  const r = new Rng(12, 3);
  for (let i = 0; i < 26; i++) {
    const a = r.range(0, PI * 2);
    const q = sqrt(r.next()) * 0.24;
    layer.add(
      place(
        blade(r.range(0.2, 0.44), r.range(0.014, 0.024), {
          rise: r.range(1.1, 2),
          bend: r.range(0.7, 1.4),
          fold: 0.2,
          thick: 0.008,
          belly: 0.3,
        }),
        [sin(a) * q, -0.01, cos(a) * q],
        [0, a + r.range(-0.6, 0.6), 0],
      ),
      undefined,
      0.004,
    );
  }
  return done('jungleGrass', s, [-0.6, -0.04, -0.6], [0.6, 0.44, 0.6], 0.0115, 900);
}

/** A cushion of moss on the ground, with a few stars of blossoms. */
function jungleMoss(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(5, 5);
  const m = s.layer(MOSS, { relief: (x, y, z) => fbm(x * 21, y * 21, z * 21, 3) * 0.035, reliefMax: 0.035 });
  for (let i = 0; i < 9; i++) {
    const a = r.range(0, PI * 2);
    const q = sqrt(r.next()) * 0.5;
    const e = r.range(0.17, 0.32);
    m.add(ellipsoid([sin(a) * q, -0.02, cos(a) * q], [e, 0.09 * (1.1 - q), e]), undefined, 0.09);
  }
  const star = s.layer(vary(NECTAR, { color: hex('#d9fff2'), glow: 0.5 }));
  for (let i = 0; i < 7; i++) {
    const a = r.range(0, PI * 2);
    const q = r.range(0.05, 0.5);
    star.add(sphere([sin(a) * q, 0.075 - q * 0.05, cos(a) * q], 0.014));
  }
  return done('jungleMoss', s, [-0.85, -0.05, -0.85], [0.85, 0.15, 0.85], 0.0135, 700);
}

/** Round leaves that swim, and one blossom. */
function junglePads(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(8, 5);
  const leaf = s.layer(vary(DEEP_LEAF, { rough: 0.4 }), {
    relief: (x, y, z) => abs(noise3(x * 8, y * 8, z * 8)) * 0.012,
    reliefMax: 0.01,
  });
  const pads: [number, number, number][] = [
    [0, 0, 0.34],
    [0.52, 0.2, 0.22],
    [-0.2, 0.52, 0.25],
    [-0.5, -0.16, 0.19],
    [0.24, -0.46, 0.2],
  ];
  for (const [x, z, q] of pads) {
    const a = r.range(0, PI * 2);
    const rim = shape(
      (px, py, pz) => {
        const d = hypot(px, pz);
        const lip = max(0, d - q * 0.8) * 0.5;
        const slit = abs(atan2(px, pz)) < 0.24 ? 0.05 : -1;
        return max(d - q, abs(py - lip) - 0.012, slit) * 0.75;
      },
      [0, 0, 0],
      q * 1.1,
    );
    leaf.add(place(rim, [x, 0, z], [0, a, 0]), undefined, 0.003);
  }
  const bud = s.layer(vary(PETAL, { glow: 0.2 }));
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < 7; i++)
      bud.add(
        place(
          blade(0.17 - ring * 0.045, 0.036, { rise: 0.5 + ring * 0.7, bend: -0.25, fold: 0.5, thick: 0.009 }),
          [0.08, 0.015, 0.06],
          [0, ((i + ring * 0.5) / 7) * PI * 2, 0],
        ),
        undefined,
        0.003,
      );
  s.layer(vary(NECTAR, { color: hex('#ffd28a'), glow: 0.9 })).add(sphere([0.08, 0.06, 0.06], 0.026));
  return done('junglePads', s, [-0.78, -0.04, -0.75], [0.8, 0.2, 0.85], 0.0125, 1100);
}

/** A curtain of lianas in front of a wall, z points into the open. */
function jungleVines(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(41, 5);
  const wood = s.layer(ROOT, bark(0.012));
  const leaf = s.layer(LEAF);
  const deep = s.layer(DEEP_LEAF);
  const buds = s.layer(vary(PETAL, { glow: 0.3 }));
  for (let i = 0; i < 9; i++) {
    const x = (i / 8 - 0.5) * 2.2 + r.range(-0.08, 0.08);
    const top = r.range(2.55, 3.1);
    const low = r.range(0.25, 1.5);
    const z0 = r.range(-0.12, 0.02);
    const z1 = r.range(0.16, 0.34);
    const way = curve(
      [
        [x, top, z0 - 0.25],
        [x + r.range(-0.1, 0.1), top - 0.45, z0 + 0.1],
        [x + r.range(-0.12, 0.12), (top + low) / 2, z1],
        [x + r.range(-0.12, 0.12), low, z1 - 0.03],
      ],
      4,
    );
    cord(wood, way, r.range(0.026, 0.046), 0.01, 0.02);
    way.forEach((p, k) => {
      if (k < 2) return;
      for (const side of [-1, 1]) {
        if (r.chance(0.25)) continue;
        (r.chance(0.65) ? leaf : deep).add(
          place(
            blade(r.range(0.13, 0.22), r.range(0.045, 0.07), {
              rise: -0.1,
              bend: 0.8,
              fold: 0.35,
              thick: 0.01,
              belly: 0.35,
            }),
            p,
            [r.range(-0.1, 0.5), side * r.range(0.5, 1.3), 0],
          ),
          undefined,
          0.004,
        );
      }
    });
    const end = way[way.length - 1];
    if (i % 3 === 1)
      buds.add(ellipsoid([end[0], end[1] - 0.05, end[2]], [0.045, 0.075, 0.045]), undefined, 0.01);
  }
  return done('jungleVines', s, [-1.5, 0.05, -0.4], [1.5, 3.15, 0.62], 0.018, 3000);
}

/** One mushroom: leaning stalk, head with light below it. */
function shroom(s: Sculptor, foot: V, head: V, r: number, h: number, seed: number, stalk: number): void {
  const mid: V = [
    (foot[0] + head[0]) / 2 + sin(seed) * r * 0.16,
    (foot[1] + head[1]) * 0.5,
    (foot[2] + head[2]) / 2,
  ];
  const st = s.layer(STALK, {
    relief: (x, y, z) => abs(noise3(x * 26, y * 4, z * 26)) * 0.014,
    reliefMax: 0.012,
  });
  cord(st, curve([foot, mid, head], 4), stalk * 1.25, stalk * 0.72, 0.03);
  st.add(ellipsoid(foot, [stalk * 1.7, stalk * 0.9, stalk * 1.7]), undefined, 0.05);
  // A torn skirt
  st.add(
    shape(
      (x, y, z) => {
        const q = hypot(x - head[0], z - head[2]);
        const a = atan2(x - head[0], z - head[2]);
        const drop = head[1] - r * 0.26 - q * 0.65 - sin(a * 7 + seed) * 0.02;
        return max(abs(y - drop) - 0.014, q - stalk * 2.1) * 0.7;
      },
      [head[0], head[1] - r * 0.35, head[2]],
      stalk * 2.6,
    ),
    undefined,
    0.02,
  );
  const lean = (head[0] - foot[0]) * 0.35;
  const cap = s.layer(CAP, {
    relief: (x, y, z) =>
      fbm(x * 9, y * 9, z * 9, 3) * 0.02 - max(0, fbm(x * 3 + seed, y * 3, z * 3, 2) - 0.12) * 0.09,
    reliefMax: 0.05,
  });
  const wave = (x: number, z: number): number =>
    sin(atan2(x - head[0], z - head[2]) * 5 + seed) * 0.035 * r * 2;
  cap.add(
    shape(
      (x, y, z) => {
        const q = hypot(x - head[0], z - head[2]) / r;
        // Round on top, the rim hangs down.
        const roof =
          head[1] + (x - head[0]) * -lean + h * sqrt(max(0, 1 - q * q * 0.72)) - h * 0.5 + wave(x, z) * q * q;
        const under = head[1] + (x - head[0]) * -lean - h * 0.02 - q ** 3 * h * 0.3 + wave(x, z) * q * q;
        return max(q * r - r, (y - roof) * 0.75, (under - y) * 0.75) * 0.8;
      },
      [head[0], head[1] + h * 0.1, head[2]],
      hypot(r, h),
    ),
    undefined,
    0.01,
  );
  const below = s.layer(LUMEN, {
    relief: (x, _y, z) => (0.5 - 0.5 * cos(atan2(x - head[0], z - head[2]) * 34)) * 0.03,
    reliefMax: 0.03,
  });
  below.add(
    shape(
      (x, y, z) => {
        const q = hypot(x - head[0], z - head[2]) / r;
        const base = head[1] + (x - head[0]) * -lean - h * 0.03 - q ** 3 * h * 0.3 + wave(x, z) * q * q;
        return max(q * r - r * 0.93, abs(y - base + 0.018) - 0.02 - (1 - q) * 0.05) * 0.75;
      },
      [head[0], head[1] - h * 0.1, head[2]],
      hypot(r, h * 0.4),
    ),
    undefined,
    0,
  );
  // Freckles that glow
  const dots = s.layer(vary(LUMEN, { glow: 1.1 }));
  const rng = new Rng(Math.round(seed * 100) + 3, 5);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.399 + seed;
    const q = sqrt((i + 0.6) / 15) * 0.9;
    const [x, z] = [head[0] + sin(a) * q * r, head[2] + cos(a) * q * r];
    const y =
      head[1] + (x - head[0]) * -lean + h * sqrt(max(0, 1 - q * q * 0.72)) - h * 0.5 + wave(x, z) * q * q;
    const e = r * rng.range(0.035, 0.085);
    dots.add(ellipsoid([x, y + 0.002, z], [e, e * 0.42, e]));
  }
}

function jungleCapA(): Sculpt {
  const s = new Sculptor();
  shroom(s, [0, 0, 0], [0.08, 1.24, 0.05], 0.62, 0.4, 1, 0.115);
  shroom(s, [-0.3, 0, 0.22], [-0.52, 0.62, 0.34], 0.3, 0.22, 2.4, 0.06);
  shroom(s, [0.26, 0, 0.3], [0.4, 0.38, 0.46], 0.2, 0.16, 4.1, 0.045);
  return done('jungleCapA', s, [-0.9, -0.05, -0.66], [0.82, 1.56, 0.78], 0.0165, 3000);
}

/** Brackets that grow out of a wall. */
function jungleCapB(): Sculpt {
  const s = new Sculptor();
  const flesh = s.layer(
    vary(CAP, {
      color: (x: number, y: number, z: number): [number, number, number] => {
        const q = 0.5 + 0.5 * sin(hypot(x * 1.2, z + 0.1) * 46 + noise3(x * 3, y * 3, z * 3) * 3);
        return [0.13 + q * 0.19, 0.045 + q * 0.075, 0.035 + q * 0.055];
      },
      edge: hex('#ffcfae'),
      rough: 0.6,
    }),
    rough(12, 0.02),
  );
  const light = s.layer(LUMEN, gills(1, 0));
  const all: [number, number, number, number][] = [
    [0, 0.42, 0.52, 1],
    [0.34, 0.78, 0.38, 2],
    [-0.3, 0.95, 0.44, 3],
    [0.12, 1.3, 0.35, 4],
    [-0.4, 1.52, 0.27, 5],
    [0.42, 1.62, 0.23, 6],
    [-0.62, 0.55, 0.26, 7],
  ];
  for (const [x, y, r, seed] of all) {
    const shelf = (grow: number, drop: number, thick: number): Shape =>
      shape(
        (px, py, pz) => {
          const dx = px - x;
          const a = atan2(dx, pz + 0.12);
          const q = hypot(dx, pz + 0.12);
          const reach = (r + grow) * (1 + sin(a * 6 + seed) * 0.05);
          const mid = y - drop + q * 0.1 - (q / r) ** 3 * r * 0.16;
          return max(q - reach, abs(py - mid) - thick * (1.15 - q / r), -pz - 0.14) * 0.72;
        },
        [x, y, r * 0.4],
        r * 1.25,
      );
    flesh.add(shelf(0, 0, r * 0.2), undefined, 0.02);
    light.add(shelf(-0.03, r * 0.13, r * 0.13));
  }
  return done('jungleCapB', s, [-0.95, 0.15, -0.16], [0.95, 1.78, 0.58], 0.0155, 2300);
}

function jungleCapSmall(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(66, 5);
  const stalk = s.layer(STALK);
  const head = s.layer(vary(LUMEN, { glow: 0.55 }));
  const top = s.layer(vary(CAP, { glow: 0.03 }));
  for (let i = 0; i < 8; i++) {
    const a = i * 2.399;
    const q = 0.05 + sqrt(i / 8) * 0.24;
    const h = r.range(0.1, 0.27) * (1.15 - q);
    const e = r.range(0.045, 0.085);
    const [x, z] = [sin(a) * q, cos(a) * q];
    const tip: V = [x + r.range(-0.03, 0.03), h, z + r.range(-0.03, 0.03)];
    stalk.add(capsule([x, -0.02, z], tip, 0.016, 0.011), undefined, 0.01);
    head.add(ellipsoid([tip[0], h, tip[2]], [e, e * 0.5, e]));
    top.add(dome([tip[0], h + e * 0.12, tip[2]], e * 1.06, e * 0.72), undefined, 0.004);
  }
  return done('jungleCapSmall', s, [-0.42, -0.04, -0.42], [0.42, 0.42, 0.42], 0.0105, 1000);
}

/** The great blossom. It opens wide and shines from its middle. */
function jungleBloom(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(VINE, bark(0.012));
  cord(
    wood,
    curve(
      [
        [0, -0.05, -0.05],
        [0.04, 0.2, -0.04],
        [0, 0.42, 0.02],
      ],
      4,
    ),
    0.1,
    0.065,
    0.03,
  );
  const leaf = s.layer(LEAF);
  rosette(leaf, 7, 4, (r) =>
    blade(r.range(0.5, 0.66), r.range(0.12, 0.16), {
      rise: 0.45,
      bend: 0.62,
      fold: 0.3,
      belly: 0.4,
      thick: 0.013,
    }),
  );
  const tilt: V = [0.34, 0, 0];
  const middle: V = [0, 0.46, 0.05];
  const petals = s.layer(PETAL);
  const petal = (n: number, len: number, wide: number, rise: number, bend: number, turn: number): void => {
    for (let i = 0; i < n; i++) {
      const a = ((i + turn) / n) * PI * 2;
      petals.add(
        place(
          place(blade(len, wide, { rise, bend, fold: 0.3, belly: 0.58, thick: 0.017 }), [0, 0, 0], [0, a, 0]),
          middle,
          tilt,
        ),
        undefined,
        0.006,
      );
    }
  };
  petal(7, 0.5, 0.15, 0.55, 0.75, 0);
  petal(6, 0.38, 0.12, 1.05, 0.7, 0.5);
  petal(5, 0.24, 0.075, 1.7, 0.7, 0.2);
  const core = s.layer(NECTAR);
  core.add(place(ellipsoid([0, 0.07, 0], [0.08, 0.1, 0.08]), middle, tilt), undefined, 0.02);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    core
      .add(
        place(capsule([0, 0.08, 0], [sin(a) * 0.1, 0.27, cos(a) * 0.1], 0.01, 0.008), middle, tilt),
        undefined,
        0.01,
      )
      .add(place(sphere([sin(a) * 0.1, 0.28, cos(a) * 0.1], 0.021), middle, tilt), undefined, 0.01);
  }
  return done('jungleBloom', s, [-0.74, -0.06, -0.74], [0.74, 1.0, 0.86], 0.0145, 3200);
}

/** A plant that holds its light over the way. */
function jungleLantern(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, bark(0.014));
  const way = curve(
    [
      [0, -0.05, -0.14],
      [0.05, 0.7, -0.2],
      [-0.04, 1.6, -0.16],
      [0, 2.2, 0.1],
      [0.02, 2.24, 0.4],
      [0.01, 2.08, 0.55],
    ],
    4,
  );
  cord(wood, way, 0.1, 0.028, 0.03);
  // A second one winds around the first.
  const twist = way.map((p, i): V => [p[0] + sin(i * 0.9) * 0.1, p[1], p[2] + cos(i * 0.9) * 0.1]);
  cord(s.layer(VINE), twist.slice(0, 17), 0.034, 0.02, 0.015);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    cord(
      wood,
      [
        [0, 0.12, -0.14],
        [sin(a) * 0.16, 0.05, -0.14 + cos(a) * 0.16],
        [sin(a) * 0.36, -0.05, -0.14 + cos(a) * 0.36],
      ],
      0.06,
      0.025,
      0.04,
    );
  }
  const leaf = s.layer(LEAF);
  const spots: [number, number, number][] = [
    [6, 0.9, 0.3],
    [9, -1.1, 0.34],
    [12, 1.4, 0.36],
    [15, -0.7, 0.3],
    [16, 2.4, 0.3],
    [18, 0.4, 0.24],
  ];
  for (const [i, a, len] of spots)
    leaf.add(
      place(blade(len, len * 0.3, { rise: 0.35, bend: 0.9, fold: 0.35, thick: 0.013 }), way[i], [0, a, 0]),
      undefined,
      0.005,
    );
  const [px, py, pz]: V = [0.01, 1.72, 0.55];
  // Light in a cage of leaves
  s.layer(vary(LUMEN, { glow: 1.5 }), rough(9, 0.02)).add(ellipsoid([px, py, pz], [0.13, 0.2, 0.13]));
  const husk = s.layer(vary(DEEP_LEAF, { glow: 0.02 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.4;
    const rib = curve(
      [
        [px, py + 0.34, pz],
        [px + sin(a) * 0.12, py + 0.2, pz + cos(a) * 0.12],
        [px + sin(a) * 0.17, py, pz + cos(a) * 0.17],
        [px + sin(a) * 0.1, py - 0.19, pz + cos(a) * 0.1],
        [px + sin(a) * 0.17, py - 0.3, pz + cos(a) * 0.17],
      ],
      3,
    );
    cord(husk, rib, 0.028, 0.012, 0.01);
  }
  husk.add(dome([px, py + 0.19, pz], 0.14, 0.13), undefined, 0.02);
  const drops = s.layer(vary(LUMEN, { glow: 1.2 }));
  for (const k of [-1, 1])
    drops.add(ellipsoid([px + k * 0.05, py - 0.3, pz + k * 0.02], [0.018, 0.045, 0.018]));
  return done('jungleLantern', s, [-0.52, -0.08, -0.56], [0.52, 2.36, 0.92], 0.0165, 3000);
}

/** Leaves the wall high up and dives into the ground. */
function jungleRootA(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, knots(0.026));
  const big = (points: V[], a: number, b: number): void => cord(wood, curve(points, 5), a, b, 0.07);
  big(
    [
      [-0.62, 1.85, -1.2],
      [-0.3, 1.5, -0.2],
      [0.02, 0.85, 0.18],
      [0.1, 0.3, 0.3],
      [0.3, -0.12, 0.52],
    ],
    0.25,
    0.16,
  );
  big(
    [
      [0.78, 1.25, -1.2],
      [0.5, 1.0, -0.2],
      [0.42, 0.5, 0.06],
      [0.1, 0.26, 0.2],
      [-0.35, 0.05, 0.42],
      [-0.72, -0.1, 0.5],
    ],
    0.16,
    0.075,
  );
  big(
    [
      [-0.1, 0.5, 0.2],
      [-0.4, 0.24, 0.1],
      [-0.66, -0.08, 0.02],
    ],
    0.1,
    0.05,
  );
  big(
    [
      [0.1, 0.4, 0.3],
      [0.05, 0.16, 0.6],
      [-0.1, -0.08, 0.8],
    ],
    0.1,
    0.05,
  );
  const small = s.layer(VINE);
  cord(
    small,
    curve(
      [
        [-0.42, 1.8, -0.5],
        [-0.02, 1.3, 0.12],
        [-0.12, 0.8, 0.34],
        [0.22, 0.5, 0.36],
        [0.1, 0.05, 0.5],
      ],
      5,
    ),
    0.03,
    0.02,
    0.02,
  );
  s.layer(LEAF)
    .add(place(blade(0.24, 0.07, {}), [-0.02, 1.26, 0.14], [0, 0.6, 0]), undefined, 0.005)
    .add(place(blade(0.2, 0.06, {}), [0.14, 0.62, 0.36], [0, -0.7, 0]), undefined, 0.005);
  return done('jungleRootA', s, [-0.98, -0.12, -1.1], [1.05, 2.15, 0.95], 0.02, 2300);
}

/** Knees of roots: they come up for air and go down again. */
function jungleRootB(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, knots(0.022));
  const arcs: [V, V, number, number][] = [
    [[-0.62, -0.1, 0.1], [0.5, -0.1, 0.24], 0.72, 0.13],
    [[-0.2, -0.1, -0.5], [0.16, -0.1, 0.62], 0.5, 0.11],
    [[0.62, -0.1, -0.3], [-0.42, -0.1, -0.28], 0.96, 0.15],
    [[-0.5, -0.1, 0.5], [-0.05, -0.1, -0.1], 0.3, 0.07],
    [[0.55, -0.1, 0.45], [0.1, -0.1, 0.05], 0.36, 0.075],
  ];
  arcs.forEach(([a, b, h, r], i) => {
    const mid: V = [(a[0] + b[0]) / 2 + sin(i * 2.1) * 0.12, h, (a[2] + b[2]) / 2 + cos(i * 1.7) * 0.1];
    const up: V = [a[0] * 0.8 + mid[0] * 0.2, h * 0.62, a[2] * 0.8 + mid[2] * 0.2];
    const down: V = [b[0] * 0.8 + mid[0] * 0.2, h * 0.55, b[2] * 0.8 + mid[2] * 0.2];
    cord(wood, curve([a, up, mid, down, b], 5), r, r * 0.72, 0.05);
  });
  s.layer(MOSS, rough(20, 0.03)).add(ellipsoid([0, -0.02, 0], [0.55, 0.11, 0.5]), undefined, 0.08);
  return done('jungleRootB', s, [-0.85, -0.1, -0.75], [0.85, 1.2, 0.8], 0.0185, 2100);
}

function jungleRock(name: string, seed: number, size: V): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 7);
  const stone = s.layer(WET_STONE, rough(5, 0.055));
  stone.add(place(boulder(size, seed, 0.84, 18), [0, size[1] * 0.62, 0]), undefined, 0.05);
  stone.add(
    place(boulder([size[0] * 0.55, size[1] * 0.45, size[2] * 0.6], seed + 3), [
      size[0] * 0.66,
      size[1] * 0.2,
      size[2] * 0.3,
    ]),
    undefined,
    0.05,
  );
  // A root holds it.
  const root = s.layer(ROOT, knots(0.014));
  for (let k = 0; k < 2; k++) {
    const a = r.range(0, PI) + k * 1.1;
    const way: V[] = [];
    for (let i = -4; i <= 4; i++) {
      const t = (i / 4) * 1.75;
      const out = sin(t);
      way.push([
        sin(a) * out * size[0] * 1.04 + sin(i * 1.3 + k) * 0.05,
        size[1] * 0.6 + cos(t) * size[1] * 0.98,
        cos(a) * out * size[2] * 1.04,
      ]);
    }
    cord(root, curve(way, 3), 0.065 - k * 0.02, 0.045 - k * 0.012, 0.03);
  }
  const e = max(size[0], size[2]) * 1.5;
  return done(name, s, [-e, -0.08, -e], [e, size[1] * 1.85, e], 0.0185, 1900);
}

/** What is left of a tree that was here before the mine. */
function jungleStump(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, bark(0.035));
  wood.add(
    shape(
      (x, y, z) => {
        const a = atan2(x, z);
        const foot = max(0, 0.42 - y);
        const r = 0.37 + foot ** 2 * 1.5 * (0.6 + 0.6 * sin(a * 5 + 1)) + sin(a * 5 + 1) * 0.03;
        const top = 0.62 + sin(a * 2 + 0.6) * 0.09 + noise3(x * 12, 1, z * 12) * 0.1;
        return max((hypot(x, z) - r) * 0.7, (y - top) * 0.8, -y - 0.1);
      },
      [0, 0.3, 0],
      0.95,
    ),
    undefined,
    0,
  );
  wood.cut(ellipsoid([0.02, 0.74, 0.02], [0.27, 0.36, 0.26]));
  s.layer(vary(M.black, { rough: 0.4 })).add(cylinder([0, 0.36, 0], 0.27, 0.04, 0.01));
  const cap = s.layer(vary(LUMEN, { glow: 0.6 }));
  const top = s.layer(CAP);
  for (const [x, y, z, r] of [
    [0.38, 0.4, 0.12, 0.13],
    [0.34, 0.25, 0.26, 0.1],
    [-0.36, 0.33, 0.2, 0.11],
  ] as const) {
    cap.add(ellipsoid([x, y - 0.012, z], [r * 0.95, 0.02, r * 0.95]));
    top.add(dome([x, y, z], r, r * 0.42), undefined, 0.004);
  }
  s.layer(LEAF)
    .add(place(blade(0.3, 0.09, { rise: 0.9 }), [0.05, 0.36, 0.05], [0, 0.5, 0]), undefined, 0.004)
    .add(place(blade(0.26, 0.08, { rise: 1.1 }), [0.02, 0.36, 0.02], [0, 2.7, 0]), undefined, 0.004)
    .add(place(blade(0.24, 0.08, { rise: 1.3 }), [0, 0.36, 0], [0, -1.6, 0]), undefined, 0.004);
  return done('jungleStump', s, [-0.8, -0.08, -0.8], [0.8, 0.95, 0.8], 0.0165, 2200);
}

/** A fallen tree along x. */
function jungleTrunk(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(vary(ROOT, { grain: 'x' }), bark(0.034, 'x'));
  wood.add(
    shape(
      (x, y, z) => {
        const t = (x + 1.7) / 3.4;
        const r = 0.44 - t * 0.1 + fbm(x * 1.7, 2, 3, 2) * 0.06;
        const end = 1.62 + noise3(y * 14, z * 14, 4) * 0.16;
        return max((hypot(y - 0.36 - sin(x * 1.1) * 0.03, z - sin(x * 0.8) * 0.06) - r) * 0.85, abs(x) - end);
      },
      [0, 0.36, 0],
      1.95,
    ),
    undefined,
    0,
  );
  wood
    .cut(capsule([-1.95, 0.37, -0.05], [-1.15, 0.36, -0.05], 0.31, 0.2))
    .add(capsule([0.5, 0.6, 0.05], [0.72, 1.02, 0.16], 0.12, 0.085), undefined, 0.08)
    .add(capsule([0.72, 1.02, 0.16], [0.78, 1.12, 0.2], 0.085, 0.05), undefined, 0.02)
    .add(capsule([-0.5, 0.5, 0.3], [-0.62, 0.62, 0.55], 0.09, 0.06), undefined, 0.06);
  const top = s.layer(CAP);
  const glow = s.layer(vary(LUMEN, { glow: 0.6 }));
  const r = new Rng(9, 7);
  for (let i = 0; i < 9; i++) {
    const x = -1.3 + i * 0.31 + r.range(-0.08, 0.08);
    const e = r.range(0.06, 0.13);
    const y = r.range(0.3, 0.6);
    const z = 0.4 - (y - 0.36) ** 2 * 1.4 - (x + 1.7) * 0.028;
    top.add(dome([x, y, z], e, e * 0.45), undefined, 0.004);
    glow.add(ellipsoid([x, y - 0.012, z], [e * 0.94, 0.018, e * 0.94]));
  }
  s.layer(MOSS, rough(16, 0.035))
    .add(ellipsoid([-0.6, 0.7, -0.02], [0.62, 0.13, 0.26]), undefined, 0.06)
    .add(ellipsoid([1.02, 0.64, 0], [0.4, 0.11, 0.22]), undefined, 0.06);
  const leaf = s.layer(LEAF);
  rosette(
    leaf,
    5,
    14,
    (q) => blade(q.range(0.3, 0.42), 0.08, { rise: 1, bend: 1, teeth: 9, belly: 0.34, thick: 0.013 }),
    [-0.2, 0.78, -0.05],
  );
  return done('jungleTrunk', s, [-1.9, -0.08, -0.6], [1.9, 1.2, 0.74], 0.022, 3000);
}

/** The guardians of an older people: a face of stone, taller than a man, and the wood takes it back. */
function jungleStatue(): Sculpt {
  const s = new Sculptor();
  const carve = (x: number, y: number, z: number): number => {
    // Bands with steps cut into them
    const band = abs(y - 0.34) < 0.13 || abs(y - 2.12) < 0.1 ? 1 : 0;
    const u = abs(((((atan2(x, z) * 2.2) % 1) + 1) % 1) - 0.5);
    return band * (u < 0.2 ? 0.035 : 0);
  };
  // Paler than the rock behind it: one of these may move, so nobody should overlook them.
  const stone = s.layer(vary(WET_STONE, { color: hex('#9aa38c'), glow: 0.08 }), {
    relief: (x, y, z) => fbm(x * 5, y * 5, z * 5, 3) * 0.035 + carve(x, y, z),
    reliefMax: 0.07,
  });
  stone
    .add(box([0, 0.12, 0], [0.62, 0.16, 0.56], 0.05), undefined, 0)
    .add(box([0, 1.2, -0.04], [0.45, 1.02, 0.36], 0.14), undefined, 0.05)
    .add(box([0, 2.12, -0.03], [0.5, 0.13, 0.41], 0.05), undefined, 0.02)
    .add(box([0, 2.32, -0.04], [0.36, 0.13, 0.3], 0.06), undefined, 0.02)
    // Brow, nose and lips
    .add(box([0, 1.62, 0.33], [0.36, 0.07, 0.07], 0.03), undefined, 0.03)
    .add(place(box([0, 0, 0], [0.075, 0.24, 0.08], 0.03), [0, 1.36, 0.37], [-0.16, 0, 0]), undefined, 0.03)
    .add(ellipsoid([0, 1.2, 0.41], [0.12, 0.07, 0.09]), undefined, 0.03)
    .add(ellipsoid([0, 0.99, 0.33], [0.23, 0.05, 0.08]), undefined, 0.02)
    .add(ellipsoid([0, 0.88, 0.32], [0.2, 0.05, 0.08]), undefined, 0.02)
    // Ears
    .add(box([0.48, 1.4, 0], [0.06, 0.28, 0.13], 0.04), undefined, 0.03)
    .add(box([-0.48, 1.4, 0], [0.06, 0.28, 0.13], 0.04), undefined, 0.03)
    .cut(ellipsoid([0.2, 1.48, 0.35], [0.12, 0.075, 0.1]))
    .cut(ellipsoid([-0.2, 1.48, 0.35], [0.12, 0.075, 0.1]))
    .cut(place(box([0, 0, 0], [0.3, 0.3, 0.3], 0.02), [0.52, 2.4, 0.2], [0.4, 0.3, 0.6]));
  s.layer(vary(LUMEN, { glow: 0.9 }))
    .add(ellipsoid([0.2, 1.47, 0.29], [0.055, 0.034, 0.05]))
    .add(ellipsoid([-0.2, 1.47, 0.29], [0.055, 0.034, 0.05]));
  const root = s.layer(ROOT, knots(0.016));
  cord(
    root,
    curve(
      [
        [-0.6, -0.08, 0.5],
        [-0.55, 0.5, 0.42],
        [-0.3, 1.0, 0.46],
        [-0.56, 1.7, 0.2],
        [-0.2, 2.3, 0.3],
        [0.3, 2.5, 0.02],
        [0.55, 2.0, -0.2],
      ],
      6,
    ),
    0.095,
    0.05,
    0.03,
  );
  cord(
    root,
    curve(
      [
        [0.62, -0.08, 0.46],
        [0.5, 0.42, 0.46],
        [0.15, 0.62, 0.42],
        [0.52, 1.05, 0.34],
        [0.55, 1.6, 0.05],
      ],
      6,
    ),
    0.075,
    0.035,
    0.03,
  );
  const leaf = s.layer(LEAF);
  const more: [V, number, number][] = [
    [[-0.1, 2.44, 0.1], 0.4, 0.34],
    [[-0.05, 2.44, 0], -1.2, 0.36],
    [[0.1, 2.46, -0.05], 2, 0.34],
    [[-0.38, 1.12, 0.5], -0.5, 0.24],
    [[0.44, 0.94, 0.4], 0.5, 0.24],
    [[-0.5, 1.62, 0.28], -0.9, 0.22],
  ];
  for (const [p, a, len] of more)
    leaf.add(
      place(blade(len, len * 0.28, { rise: 0.7, bend: 1.1, thick: 0.012 }), p, [0, a, 0]),
      undefined,
      0.004,
    );
  return done('jungleStatue', s, [-0.86, -0.08, -0.6], [0.86, 2.78, 0.82], 0.0195, 4600);
}

/** Somebody sat down for a moment. The roots did the rest. Sits with the back to the wall and looks along +z. */
function jungleHeld(): Sculpt {
  const s = new Sculptor();
  const coat = s.layer(M.rags, {
    // Folds across the body, where somebody sits bent for years
    relief: (x, y, z) => fbm(x * 5, y * 17, z * 9, 3) * 0.034 + fbm(x * 30, y * 30, z * 30, 2) * 0.008,
    reliefMax: 0.03,
  });
  coat
    .add(ellipsoid([0, 0.2, -0.05], [0.24, 0.19, 0.22]), undefined, 0.05)
    .add(capsule([0, 0.24, -0.08], [0.02, 0.62, -0.13], 0.17, 0.19), undefined, 0.06)
    .add(ellipsoid([0.02, 0.7, -0.12], [0.26, 0.12, 0.16]), undefined, 0.05)
    // One leg stretched out, one bent
    .add(capsule([0.11, 0.18, 0.02], [0.2, 0.17, 0.42], 0.105, 0.085), undefined, 0.05)
    .add(capsule([-0.11, 0.2, 0.02], [-0.19, 0.48, 0.3], 0.105, 0.085), undefined, 0.05)
    .add(capsule([0.27, 0.68, -0.1], [0.36, 0.38, 0.02], 0.08, 0.065), undefined, 0.04)
    .add(capsule([0.36, 0.38, 0.02], [0.3, 0.12, 0.2], 0.062, 0.052), undefined, 0.03)
    .add(capsule([-0.25, 0.68, -0.1], [-0.35, 0.46, 0.08], 0.08, 0.065), undefined, 0.04)
    .add(capsule([-0.35, 0.46, 0.08], [-0.2, 0.52, 0.27], 0.062, 0.05), undefined, 0.03);
  // Open collar, belt and the strap of a bag
  s.layer(M.sackcloth).add(
    place(torus([0, 0, 0], 0.115, 0.035), [0.04, 0.79, -0.09], [0.3, 0, 0.05]),
    undefined,
    0.01,
  );
  s.layer(M.leather)
    .add(
      place(
        subtract(cylinder([0, 0, 0], 0.222, 0.034, 0.01), cylinder([0, 0, 0], 0.17, 0.1)),
        [0.005, 0.32, -0.08],
        [-0.1, 0, 0],
      ),
      undefined,
      0.01,
    )
    .add(box([-0.3, 0.12, 0.3], [0.13, 0.11, 0.07], 0.03), undefined, 0.01)
    .add(box([-0.3, 0.2, 0.33], [0.135, 0.05, 0.07], 0.02), undefined, 0.01);
  s.layer(M.brass).add(box([0.01, 0.32, 0.145], [0.03, 0.03, 0.012], 0.006));
  s.layer(M.darkLeather)
    .add(capsule([0.2, 0.16, 0.42], [0.24, 0.11, 0.78], 0.08, 0.066), undefined, 0.04)
    .add(ellipsoid([0.25, 0.14, 0.84], [0.066, 0.12, 0.07]), undefined, 0.03)
    .add(capsule([-0.19, 0.47, 0.31], [-0.17, 0.1, 0.4], 0.08, 0.064), undefined, 0.04)
    .add(ellipsoid([-0.17, 0.06, 0.47], [0.066, 0.06, 0.125]), undefined, 0.03);
  const skin = s.layer(vary(M.deadSkin, { color: hex('#7f8b6f') }));
  skin
    .add(ellipsoid([0.29, 0.08, 0.24], [0.05, 0.035, 0.07]), undefined, 0.02)
    .add(ellipsoid([-0.17, 0.54, 0.3], [0.05, 0.035, 0.06]), undefined, 0.02)
    .add(ellipsoid([0.07, 0.94, -0.05], [0.095, 0.125, 0.11]), undefined, 0.03)
    .add(ellipsoid([0.09, 0.865, -0.01], [0.06, 0.05, 0.06]), undefined, 0.03)
    .cut(ellipsoid([0.115, 0.945, 0.055], [0.025, 0.014, 0.03]))
    .cut(ellipsoid([0.045, 0.95, 0.06], [0.025, 0.014, 0.03]));
  // The helmet has slipped over the brow.
  s.layer(M.iron)
    .add(
      intersect(
        place(ellipsoid([0, 0, 0], [0.135, 0.12, 0.145]), [0.07, 0.98, -0.07]),
        halfSpace([0, -1, 0.25], -0.985),
      ),
      undefined,
      0.01,
    )
    .add(
      place(cylinder([0, 0, 0], 0.16, 0.011, 0.008), [0.07, 0.99, -0.05], [0.24, 0, 0.05]),
      undefined,
      0.01,
    );
  const root = s.layer(ROOT, knots(0.01));
  const ways: [V[], number, number][] = [
    [
      [
        [-0.75, 0.95, -0.6],
        [-0.4, 0.8, -0.12],
        [-0.05, 0.58, 0.1],
        [0.3, 0.34, 0.12],
        [0.6, -0.08, 0.24],
      ],
      0.055,
      0.03,
    ],
    [
      [
        [0.8, 0.8, -0.6],
        [0.42, 0.62, -0.02],
        [0.05, 0.4, 0.13],
        [-0.28, 0.22, 0.16],
        [-0.62, -0.08, 0.3],
      ],
      0.05,
      0.028,
    ],
    [
      [
        [0.46, -0.08, 0.5],
        [0.3, 0.24, 0.52],
        [0.12, 0.2, 0.55],
        [0.02, -0.08, 0.58],
      ],
      0.035,
      0.02,
    ],
    [
      [
        [-0.5, -0.08, 0.2],
        [-0.34, 0.36, 0.26],
        [-0.18, 0.55, 0.32],
        [-0.06, 0.3, 0.42],
        [0.04, -0.08, 0.44],
      ],
      0.034,
      0.018,
    ],
    [
      [
        [0.34, 1.35, -0.6],
        [0.24, 1.06, -0.16],
        [0.24, 0.8, 0.0],
        [0.12, 0.72, 0.05],
      ],
      0.03,
      0.012,
    ],
    [
      [
        [-0.2, 1.4, -0.6],
        [-0.16, 1.1, -0.2],
        [-0.1, 0.86, 0.0],
        [-0.22, 0.6, 0.06],
        [-0.3, 0.3, 0.02],
      ],
      0.028,
      0.012,
    ],
  ];
  for (const [points, a, b] of ways) cord(root, curve(points, 5), a, b, 0.03);
  const moss = s.layer(MOSS, rough(22, 0.02));
  moss
    .add(ellipsoid([-0.16, 0.8, -0.13], [0.13, 0.05, 0.12]), undefined, 0.04)
    .add(ellipsoid([-0.17, 0.57, 0.26], [0.09, 0.045, 0.08]), undefined, 0.03)
    .add(ellipsoid([0, -0.02, 0.1], [0.62, 0.075, 0.5]), undefined, 0.07);
  // Something blooms where the heart is.
  const petal = s.layer(vary(PETAL, { glow: 0.35 }));
  for (let i = 0; i < 6; i++)
    petal.add(
      place(
        place(
          blade(0.12, 0.036, { rise: 0.6, bend: 0.5, fold: 0.4, thick: 0.009 }),
          [0, 0, 0],
          [0, (i / 6) * PI * 2, 0],
        ),
        [-0.07, 0.63, 0.12],
        [1.05, 0, 0],
      ),
      undefined,
      0.003,
    );
  s.layer(NECTAR).add(sphere([-0.07, 0.645, 0.15], 0.022));
  return done('jungleHeld', s, [-0.72, -0.08, -0.48], [0.72, 1.34, 1.0], 0.0135, 4200);
}

/** A tree so old that a house would fit into it. It is hollow, and somebody left a light inside. */
function jungleHollow(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, {
    relief: (x, y, z) => {
      const a = atan2(x, z);
      const groove = abs(noise3(sin(a) * 9, y * 0.9, cos(a) * 9)) * 0.2;
      return (
        groove + abs(noise3(sin(a) * 24, y * 2, cos(a) * 24)) * 0.07 + fbm(x * 4, y * 2, z * 4, 3) * 0.06
      );
    },
    reliefMax: 0.26,
  });
  const outer = (y: number, a: number): number => {
    const foot = max(0, 1.5 - y);
    const lobe = sin(a * 6 + sin(a * 2) * 0.8);
    return 1.95 + foot * foot * 0.26 * (0.62 + 0.5 * lobe) + lobe * 0.12;
  };
  const top = (a: number): number =>
    3.3 + sin(a * 2 + 2.2) * 0.75 + sin(a * 5 + 1) * 0.3 + noise3(sin(a) * 5, 3, cos(a) * 5) * 0.55;
  wood.add(
    shape(
      (x, y, z) => {
        const a = atan2(x, z);
        const q = hypot(x, z);
        return max((q - outer(y, a)) * 0.62, (y - top(a)) * 0.6, -y - 0.2);
      },
      [0, 1.9, 0],
      3.6,
    ),
    undefined,
    0,
  );
  wood.cut(shape((x, _y, z) => (hypot(x, z) - 1.42 - sin(atan2(x, z) * 5) * 0.09) * 0.8, [0, 2, 0], 3.6));
  // A crack in front, wide enough to look through
  wood.cut(
    shape(
      (x, y, z) => {
        const w = 0.62 * max(0, 1 - (y / 2.7) ** 2) + noise3(1, y * 2, 3) * 0.12;
        return max(abs(x - sin(y * 1.3) * 0.2) - w, -z, y - 2.7) * 0.7;
      },
      [0, 1.2, 1.8],
      2.4,
    ),
  );
  const r = new Rng(3, 7);
  const root = s.layer(ROOT, knots(0.075));
  for (let i = 0; i < 11; i++) {
    const a = ((i + 0.5 + r.range(-0.2, 0.2)) / 11) * PI * 2;
    const at = (q: number, y: number, k = 0): V => [sin(a + k) * q, y, cos(a + k) * q];
    const bend = r.range(-0.24, 0.24);
    cord(
      root,
      curve(
        [at(1.5, 1.7), at(2.05, 0.95, bend * 0.2), at(2.55, 0.32, bend * 0.7), at(3.15, -0.2, bend * 1.6)],
        5,
      ),
      r.range(0.24, 0.34),
      0.1,
      0.16,
    );
  }
  // The floor inside, soft and full of light
  s.layer(MOSS, rough(9, 0.06)).add(cylinder([0, 0.18, 0], 1.5, 0.2, 0.05), undefined, 0.05);
  const glow = s.layer(vary(LUMEN, { glow: 1.1 }));
  const cap = s.layer(CAP);
  for (let i = 0; i < 16; i++) {
    const a = r.range(0, PI * 2);
    const inside = i < 9;
    const q = inside ? r.range(0.2, 1.2) : 0;
    const y = inside ? r.range(0.45, 0.9) : r.range(1.0, 2.4);
    const e = r.range(0.12, 0.26);
    const b = r.range(-2.6, 2.6);
    const out = outer(y, b) - 0.02;
    const [x, z] = inside ? [sin(a) * q, cos(a) * q] : [sin(b) * out, cos(b) * out];
    glow.add(ellipsoid([x, y - 0.02, z], [e * 0.94, 0.04, e * 0.94]));
    cap.add(dome([x, y, z], e, e * 0.5), undefined, 0.01);
    if (inside) glow.add(capsule([x, 0.3, z], [x, y, z], 0.03, 0.025), undefined, 0.02);
  }
  const vine = s.layer(VINE);
  const leaf = s.layer(LEAF);
  for (let i = 0; i < 7; i++) {
    const a = r.range(-1.7, 1.7) + (i % 2 ? 0.3 : -0.3);
    const y0 = top(a) - 0.1;
    const y1 = y0 - r.range(0.9, 1.8);
    const way: V[] = [];
    for (let k = 0; k <= 4; k++) {
      const y = y0 + ((y1 - y0) * k) / 4;
      const b = a + sin(k * 1.4 + i) * 0.08;
      const q = outer(y, b) + (k === 0 ? -0.35 : 0.05);
      way.push([sin(b) * q, k === 0 ? y0 + 0.12 : y, cos(b) * q]);
    }
    const line = curve(way, 3);
    cord(vine, line, 0.05, 0.025, 0.02);
    line.forEach((p, k) => {
      if (k % 2)
        leaf.add(
          place(blade(0.3, 0.09, { rise: 0.2, bend: 0.8, thick: 0.02 }), p, [
            0.2,
            a + (k % 4 ? 0.8 : -0.8),
            0,
          ]),
          undefined,
          0.006,
        );
    });
  }
  return done('jungleHollow', s, [-3.4, -0.12, -3.4], [3.4, 4.7, 3.4], 0.044, 9000);
}

export const MODELS: Record<string, () => Sculpt> = {
  jungleFernA: () => fern('jungleFernA', 1, 10, 0.86, 0.17, false),
  jungleFernB: () => fern('jungleFernB', 7, 8, 0.6, 0.13, true),
  jungleLeaf,
  jungleGrass,
  jungleMoss,
  junglePads,
  jungleVines,
  jungleCapA,
  jungleCapB,
  jungleCapSmall,
  jungleBloom,
  jungleLantern,
  jungleRootA,
  jungleRootB,
  jungleRockA: () => jungleRock('jungleRockA', 5, [0.5, 0.46, 0.46]),
  jungleRockB: () => jungleRock('jungleRockB', 11, [0.42, 0.62, 0.4]),
  jungleStump,
  jungleTrunk,
  jungleStatue,
  jungleHeld,
  jungleHollow,
};
