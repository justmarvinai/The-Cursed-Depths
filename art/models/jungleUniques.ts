import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { box, capsule, ellipsoid, place, type Shape, shape, sphere, torus } from '../../src/shared/sdf.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  bark,
  blade,
  cord,
  curve,
  knots,
  LEAF,
  LUMEN,
  MOSS,
  ROOT,
  STALK,
  VENOM,
  VINE,
} from '../parts/jungle.ts';

/** Weapons and trinkets of the Enchanted Jungle. */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
type P = [number, number, number];

const wound = (x: number, y: number, z: number): number => sin(y * 200 + atan2(z, x)) * 0.0016;

/** The arm of a blade mantis, as thin as a leaf. Light shines through its edge. */
function whisper(): Sculpt {
  const s = new Sculptor();
  const [from, tip] = [0.085, 0.86];
  const bend = (t: number): number => sin(t * PI * 0.92) * -0.03 + t * t * 0.052;
  const half = (t: number): number =>
    (0.031 + sin(min(1, t * 1.15) * PI) * 0.021) * (1 - smoothstep(0.6, 1, t) * 0.97);
  const veins = (x: number, y: number): number => {
    const t = clamp((y - from) / (tip - from), 0, 1);
    const px = x - bend(t);
    const u = (y - abs(px) * 1.5) * 26;
    return max(0, 1 - abs(u - Math.round(u)) * 7) * smoothstep(0.95, 0.5, t);
  };
  const glass = material(
    (x: number, y: number, z: number): Rgb => {
      const t = clamp((y - from) / (tip - from), 0, 1);
      const u = abs(x - bend(t)) / max(0.004, half(t));
      return blend(
        blend(hex('#0b3a34'), hex('#2f9d7c'), clamp(u * 0.8 + fbm(x * 30, y * 8, z * 30, 2) * 0.4, 0, 1)),
        hex('#b8ffd9'),
        smoothstep(0.72, 1, u) * 0.8,
      );
    },
    { rough: 0.16, metal: 0.45, glow: 0.05, edge: hex('#d6fff0'), wear: 0.7, crease: 0.4, vary: 0.15 },
  );
  s.layer(glass, { relief: (x, y) => veins(x, y) * -0.0014, reliefMax: 0.002 }).add(
    shape(
      (x, y, z) => {
        const t = clamp((y - from) / (tip - from), 0, 1);
        const w = max(0.0016, half(t));
        const px = x - bend(t);
        const u = min(1, abs(px) / w);
        return max((abs(z) - 0.0098 * (1 - u * 0.8)) * 0.85, (abs(px) - w) * 0.85, y - tip, from - 0.03 - y);
      },
      [0, (from + tip) / 2, 0],
      0.48,
    ),
  );
  // Two leaves instead of a guard, and a thorn on each side of the blade
  const green = s.layer(LEAF);
  for (const k of [1, -1])
    green
      .add(
        place(
          blade(0.15, 0.036, { rise: 0.3, bend: 0.9, thick: 0.007 }),
          [0.012 * k, 0.075, 0],
          [-0.3, (PI / 2) * k, 0],
        ),
        undefined,
        0,
      )
      .add(
        place(
          blade(0.09, 0.026, { rise: 0.2, bend: 0.4, thick: 0.006 }),
          [0.01 * k, 0.085, 0.008],
          [-1.05, (PI / 2) * k, 0],
        ),
        undefined,
        0,
      );
  const wood = s.layer(ROOT, { ...bark(0.0035) });
  wood
    .add(capsule([0, -0.125, 0], [0, 0.085, 0], 0.0135, 0.0185))
    .add(ellipsoid([0, 0.078, 0], [0.034, 0.024, 0.026]), undefined, 0.02)
    .add(ellipsoid([0, -0.142, 0], [0.023, 0.028, 0.023]), undefined, 0.012);
  for (let q = 0; q < 2; q++)
    cord(
      s.layer(VINE),
      Array.from({ length: 22 }, (_, i): P => {
        const a = i * 0.72 + q * PI;
        const r = 0.0215 - (i / 21) * 0.003;
        return [cos(a) * r, 0.062 - i * 0.0085, sin(a) * r];
      }),
      0.0058,
      0.0048,
      0.002,
    );
  s.layer(vary(LUMEN, { glow: 0.5 }))
    .add(sphere([0, 0.08, 0.025], 0.0095))
    .add(sphere([0, 0.08, -0.025], 0.0095))
    .add(sphere([0, -0.163, 0], 0.0125));
  return {
    name: 'whisper',
    layers: s.layers,
    min: [-0.19, -0.19, -0.05],
    max: [0.19, 0.89, 0.05],
    cell: 0.0042,
    vertices: 4400,
  };
}

/** Half of the horn of a great beetle on a haft of root wood. Something still jumps between its ends. */
function thunderhorn(): Sculpt {
  const s = new Sculptor();
  const head = 0.62;
  const shell = vary(M.black, {
    color: hex('#1b2632'),
    edge: hex('#8fb6d4'),
    rough: 0.24,
    metal: 0.35,
    wear: 0.6,
    crease: 0.7,
  });
  s.layer(ROOT, { ...bark(0.0035) }).add(capsule([0, -0.165, 0], [0, head, 0], 0.0205, 0.0215));
  const rings = (x: number, y: number, z: number): number =>
    sin(hypot(x, y - head) * 130) * 0.0016 * smoothstep(0.05, 0.1, abs(x)) +
    fbm(x * 30, y * 30, z * 30, 2) * 0.002;
  const horn = s.layer(shell, { relief: rings, reliefMax: 0.004 });
  // A heavy knob in front, and two ends that bend towards each other
  horn
    .add(ellipsoid([0.01, head, 0], [0.082, 0.062, 0.058]))
    .add(ellipsoid([0.1, head, 0], [0.044, 0.074, 0.07]), undefined, 0.03);
  const upper = curve(
    [
      [-0.03, head + 0.02, 0],
      [-0.075, head + 0.095, 0],
      [-0.045, head + 0.18, 0],
      [0.025, head + 0.225, 0],
    ],
    4,
  ) as P[];
  const lower = curve(
    [
      [-0.04, head - 0.005, 0],
      [-0.125, head + 0.012, 0],
      [-0.17, head + 0.075, 0],
      [-0.155, head + 0.14, 0],
    ],
    4,
  ) as P[];
  cord(horn, upper, 0.04, 0.007, 0.022);
  cord(horn, lower, 0.036, 0.007, 0.022);
  // Cracks in which the storm can be seen
  const spark = material('#5cc4ff', {
    rough: 0.3,
    glow: 0.7,
    edge: hex('#ffffff'),
    wear: 0.3,
    crease: 0,
    vary: 0.1,
  });
  const storm = s.layer(spark);
  for (const k of [1, -1]) {
    cord(
      storm,
      [
        [0.132, head + 0.03, 0.045 * k],
        [0.1, head + 0.012, 0.066 * k],
        [0.075, head + 0.028, 0.056 * k],
        [0.03, head, 0.057 * k],
        [-0.012, head + 0.018, 0.054 * k],
      ],
      0.0062,
      0.0045,
      0.002,
    );
    cord(
      storm,
      [
        [0.075, head + 0.028, 0.056 * k],
        [0.062, head + 0.048, 0.043 * k],
      ],
      0.0045,
      0.003,
      0.002,
    );
    cord(
      storm,
      [
        [0.03, head, 0.057 * k],
        [0.012, head - 0.03, 0.05 * k],
      ],
      0.0045,
      0.003,
      0.002,
    );
  }
  // It jumps from one end to the other.
  const [a, b] = [upper[upper.length - 1], lower[lower.length - 1]];
  cord(
    storm,
    Array.from({ length: 7 }, (_, i): P => {
      const t = i / 6;
      const off = i % 6 ? (i % 2 ? 0.02 : -0.016) : 0;
      return [a[0] + (b[0] - a[0]) * t + off * 0.5, a[1] + (b[1] - a[1]) * t + off, (i % 3) * 0.006 - 0.006];
    }),
    0.0052,
    0.0052,
    0.001,
  );
  storm.add(ellipsoid([0.143, head, 0], [0.0095, 0.03, 0.028]));
  s.layer(M.brass)
    .add(torus([0, head - 0.068, 0], 0.0255, 0.009))
    .add(torus([0, 0.095, 0], 0.0235, 0.007))
    .add(ellipsoid([0, -0.18, 0], [0.03, 0.026, 0.03]));
  s.layer(vary(M.darkLeather, { color: hex('#26313a'), edge: hex('#7f99aa') }), {
    relief: wound,
    reliefMax: 0.002,
  }).add(capsule([0, -0.14, 0], [0, 0.085, 0], 0.025, 0.024));
  return {
    name: 'thunderhorn',
    layers: s.layers,
    min: [-0.23, -0.23, -0.1],
    max: [0.18, 0.89, 0.1],
    cell: 0.0048,
    vertices: 4400,
  };
}

/** Cut out of the oldest wood. Roots still hold it, and it still beats. */
function heartAndRoot(): Sculpt {
  const s = new Sculptor();
  const chain = s.layer(ROOT, { ...bark(0.0022) });
  for (let q = 0; q < 2; q++)
    cord(
      chain,
      Array.from({ length: 41 }, (_, i): P => {
        const a = 0.36 + (i / 40) * (PI * 2 - 0.72) + PI;
        const w = i * 0.95 + q * PI;
        const r = 0.0075 * cos(w);
        return [sin(a) * (0.128 + r), 0.315 + cos(a) * (0.148 + r), 0.0075 * sin(w)];
      }),
      0.0062,
      0.0062,
      0.002,
    );
  const heart = shape(
    (x, y, z) => {
      const [px, py, pz] = [abs(x), y - 0.09, z];
      // Two round shoulders that meet in one point below
      const low = capsule([0.034, 0.028, 0], [0.004, -0.062, 0], 0.05, 0.008).d(px, py, pz * 1.25);
      return low * 0.8;
    },
    [0, 0.09, 0],
    0.13,
  );
  const wood = material(
    (x: number, y: number, z: number): Rgb =>
      blend(hex('#5a1230'), hex('#c93f74'), clamp(fbm(x * 26, y * 14, z * 26, 3) * 1.4 + 0.45, 0, 1)),
    { rough: 0.4, detail: 'wood', glow: 0.3, edge: hex('#ffc0d8'), wear: 0.5, crease: 0.5, vary: 0.2 },
  );
  s.layer(wood, { relief: (x, y, z) => abs(noise3(x * 40, y * 12, z * 40)) * 0.004, reliefMax: 0.005 }).add(
    heart,
  );
  const roots = s.layer(ROOT, { ...bark(0.003) });
  for (const k of [1, -1]) {
    cord(
      roots,
      curve(
        [
          [0.012 * k, 0.185, 0],
          [0.05 * k, 0.165, 0.03],
          [0.074 * k, 0.108, 0.038],
          [0.03 * k, 0.062, 0.044],
          [-0.012 * k, 0.03, 0.026],
          [-0.03 * k, -0.002, 0.012],
        ],
        3,
      ),
      0.0125,
      0.0045,
      0.006,
    );
    cord(
      roots,
      curve(
        [
          [0.01 * k, 0.185, -0.004],
          [0.07 * k, 0.15, -0.02],
          [0.086 * k, 0.095, 0.0],
          [0.05 * k, 0.045, 0.014],
          [0.022 * k, 0.005, 0.004],
        ],
        3,
      ),
      0.0115,
      0.0045,
      0.006,
    );
    cord(
      roots,
      curve(
        [
          [0.0, 0.18, -0.01],
          [0.04 * k, 0.13, -0.042],
          [0.03 * k, 0.07, -0.042],
          [-0.01 * k, 0.02, -0.02],
        ],
        3,
      ),
      0.0105,
      0.0045,
      0.006,
    );
  }
  roots.add(ellipsoid([0, 0.183, 0], [0.026, 0.02, 0.022]), undefined, 0.012);
  s.layer(LEAF)
    .add(
      place(
        blade(0.075, 0.024, { rise: 0.4, bend: 0.8, thick: 0.006 }),
        [0.012, 0.192, 0.006],
        [-0.5, 1.2, 0],
      ),
      undefined,
      0,
    )
    .add(
      place(
        blade(0.065, 0.022, { rise: 0.4, bend: 0.8, thick: 0.006 }),
        [-0.012, 0.192, 0.006],
        [-0.6, -1.3, 0],
      ),
      undefined,
      0,
    );
  return {
    name: 'heart-and-root',
    layers: s.layers,
    min: [-0.17, -0.02, -0.07],
    max: [0.17, 0.5, 0.07],
    cell: 0.0045,
    vertices: 4200,
  };
}

/** A young twig, bent around a finger. It blossoms the whole year. */
function gardenersRing(): Sculpt {
  const s = new Sculptor();
  for (let q = 0; q < 2; q++)
    cord(
      s.layer(q ? VINE : ROOT, { ...bark(0.0025) }),
      Array.from({ length: 43 }, (_, i): P => {
        const a = (i / 42) * PI * 2;
        const w = a * 7 + q * PI;
        const r = 0.114 + cos(w) * 0.012;
        return [sin(a) * r, 0.14 + cos(a) * r, sin(w) * 0.012];
      }),
      0.0135 - q * 0.002,
      0.0135 - q * 0.002,
      0.003,
    );
  const petals = material(
    (_x: number, y: number, _z: number): Rgb =>
      blend(hex('#f1f6e4'), hex('#b7dcc4'), clamp((0.305 - y) * 14, 0, 1)),
    { rough: 0.55, detail: 'skin', glow: 0.05, edge: hex('#ffffff'), wear: 0.4, crease: 0.6, vary: 0.12 },
  );
  const flower = s.layer(petals);
  const centre: P = [0, 0.272, 0.022];
  /** It turns its face to whoever looks at it. */
  const facing = (s: Shape): Shape => place(s, centre, [0.95, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const inner = i % 2;
    flower.add(
      facing(
        place(
          blade(0.082 - inner * 0.014, 0.026, {
            rise: 0.35 + inner * 0.5,
            bend: 0.45,
            thick: 0.006,
            fold: 0.25,
            belly: 0.6,
          }),
          [0, 0, 0],
          [0, a, 0],
        ),
      ),
      undefined,
      0,
    );
  }
  s.layer(vary(M.gold, { color: hex('#ffcf4a'), glow: 0.35, rough: 0.6, metal: 0.1 }), {
    relief: (x, y, z) => noise3(x * 160, y * 160, z * 160) * 0.003,
    reliefMax: 0.004,
  }).add(facing(ellipsoid([0, 0.012, 0], [0.021, 0.018, 0.021])));
  const green = s.layer(LEAF);
  for (const [a, up, len] of [
    [0.9, 0.1, 0.1],
    [-1.2, 0.25, 0.092],
    [2.6, 0, 0.086],
  ])
    green.add(
      place(
        blade(len, 0.03, { rise: 0.35, bend: 0.8, thick: 0.0065 }),
        [sin(a) * 0.018, 0.256, cos(a) * 0.016],
        [-up, a, 0],
      ),
      undefined,
      0,
    );
  green
    .add(
      place(blade(0.062, 0.02, { rise: 0.35, bend: 0.8, thick: 0.006 }), [0.118, 0.16, 0], [-0.7, 1.5, 0]),
      undefined,
      0,
    )
    .add(
      place(
        blade(0.055, 0.019, { rise: 0.35, bend: 0.8, thick: 0.006 }),
        [-0.116, 0.1, 0.004],
        [-0.2, -1.4, 0],
      ),
      undefined,
      0,
    );
  return {
    name: 'gardeners-ring',
    layers: s.layers,
    min: [-0.2, -0.02, -0.13],
    max: [0.2, 0.42, 0.14],
    cell: 0.0048,
    vertices: 4000,
  };
}

/** A ripe puffball on a string. It breathes. */
function sporeHeart(): Sculpt {
  const s = new Sculptor();
  const skin = material(
    (x: number, y: number, z: number): Rgb =>
      blend(
        hex('#4a4b2a'),
        hex('#a7a764'),
        clamp(fbm(x * 16, y * 16, z * 16, 3) * 1.3 + 0.4 + (y - 0.12) * 1.5, 0, 1),
      ),
    { rough: 0.7, detail: 'skin', edge: hex('#e4e2a4'), wear: 0.4, crease: 0.9, vary: 0.3 },
  );
  const ball = ellipsoid([0, 0.125, 0], [0.098, 0.105, 0.088]);
  // Holes with light in them
  const holes: [P, number][] = [
    [[0.02, 0.125, 0.086], 0.0265],
    [[-0.052, 0.165, 0.062], 0.019],
    [[0.066, 0.175, 0.046], 0.0165],
    [[-0.048, 0.078, 0.066], 0.0155],
    [[0.075, 0.09, 0.04], 0.014],
    [[-0.092, 0.115, 0.012], 0.0165],
    [[0.03, 0.15, -0.082], 0.021],
    [[-0.05, 0.1, -0.07], 0.016],
  ];
  const outside = s.layer(skin, {
    relief: (x, y, z) =>
      sin(atan2(x, z) * 9) * 0.0035 * smoothstep(0.02, 0.08, hypot(x, z)) +
      noise3(x * 60, y * 60, z * 60) * 0.003,
    reliefMax: 0.007,
  });
  outside.add(ball);
  for (const [at, r] of holes) {
    outside.add(
      place(torus([0, 0, 0], r, 0.0062), at, [
        atan2(hypot(at[0], at[2]), at[1] - 0.125),
        atan2(at[0], at[2]),
        0,
      ]),
      undefined,
      0.006,
    );
    outside.cut(sphere(at, r * 0.86));
  }
  s.layer(vary(VENOM, { glow: 0.55 })).add(ellipsoid([0, 0.125, 0], [0.086, 0.093, 0.077]));
  s.layer(STALK)
    .add(capsule([0, 0.225, 0], [0.004, 0.275, 0], 0.024, 0.0155), undefined, 0.02)
    .add(ellipsoid([0, 0.022, 0], [0.03, 0.014, 0.028]), undefined, 0.02);
  s.layer(MOSS, { ...knots(0.008) }).add(ellipsoid([0, 0.222, 0], [0.046, 0.014, 0.042]));
  cord(
    s.layer(VINE, { ...bark(0.002) }),
    Array.from({ length: 27 }, (_, i): P => {
      const a = (i / 26) * PI * 2;
      return [sin(a) * 0.064, 0.36 + cos(a) * 0.086, sin(a * 3) * 0.007];
    }),
    0.0085,
    0.0085,
    0.003,
  );
  s.layer(M.bone)
    .add(sphere([0.004, 0.282, 0], 0.0185))
    .add(box([0.004, 0.303, 0], [0.013, 0.006, 0.013], 0.003));
  return {
    name: 'spore-heart',
    layers: s.layers,
    min: [-0.13, 0, -0.12],
    max: [0.13, 0.47, 0.12],
    cell: 0.0046,
    vertices: 3600,
  };
}

export const MODELS = {
  whisper,
  thunderhorn,
  'heart-and-root': heartAndRoot,
  'gardeners-ring': gardenersRing,
  'spore-heart': sporeHeart,
};
