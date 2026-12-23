import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  extrude,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** The village above the mine: houses, trees, graves, and the gate that was nailed shut. */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});

const woodX = vary(M.oldWood, { grain: 'x' });
const woodZ = vary(M.oldWood, { grain: 'z' });
const plaster = material(
  (x, y, z) =>
    blend(
      hex('#6f675a'),
      hex('#9b9080'),
      max(0, min(1, fbm(x * 2.2, y * 2.6, z * 2.2, 4) * 1.3 + 0.35 + y * 0.08)),
    ),
  { rough: 0.96, detail: 'stone', edge: hex('#b3a996'), wear: 0.2, crease: 0.8, vary: 0.3 },
);
const shingles = material(
  (x, y, z) =>
    blend(
      blend(hex('#2f3338'), hex('#50504f'), max(0, min(1, noise3(x * 4.6, y * 4.6, z * 4.6) + 0.5))),
      hex('#36452a'),
      smoothstep(0.02, 0.3, fbm(x * 0.9 + 3, y * 1.4, z * 0.9, 4)) * 0.75,
    ),
  { rough: 0.9, detail: 'wood', edge: hex('#7b7f80'), wear: 0.4, crease: 0.9, vary: 0.35 },
);
const windowLight = vary(M.flame, { color: hex('#ffab52'), glow: 1.5, vary: 0.25 });
const needles = material(
  (x, y, z) =>
    // Dark inside, fresh at the tips.
    blend(
      hex('#1a2c1c'),
      hex('#5a7443'),
      max(0, min(1, fbm(x * 3, y * 2, z * 3, 3) * 0.9 + hypot(x, z) * 0.5 + max(0, y - 2) * 0.05 - 0.05)),
    ),
  { rough: 0.95, detail: 'cloth', edge: hex('#92a273'), wear: 0.7, crease: 0.95, vary: 0.4 },
);
const blades = material((_x, y) => blend(hex('#1c2718'), hex('#6d7a47'), max(0, min(1, y * 3.4))), {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#8b9560'),
  wear: 0.3,
  crease: 0.6,
  vary: 0.4,
});
const wax = material('#cdbd97', { rough: 0.55, glow: 0.2, wear: 0.2, crease: 0.4, vary: 0.2 });
const fract = (v: number): number => v - floor(v);
const rough =
  (f: number, k: number) =>
  (x: number, y: number, z: number): number =>
    fbm(x * f, y * f, z * f, 4) * k;
const grain =
  (axis: 'x' | 'y' | 'z', k: number) =>
  (x: number, y: number, z: number): number => {
    const [u, v, w] = axis === 'x' ? [y, z, x] : axis === 'z' ? [x, y, z] : [x, z, y];
    return fbm(u * 18, v * 18, w * 1.8, 3) * k;
  };

/**
 * Two slopes of shingles that meet at a ridge along x. `run` is half of the covered depth,
 * `long` half of the length, `drop` the height of the roof.
 */
function roof(ridge: number, run: number, long: number, drop: number): Shape {
  const slope = hypot(run, drop);
  const [c, s] = [run / slope, drop / slope];
  return shape(
    (x, y, z) => {
      const u = abs(z);
      // Along the slope from the ridge, and away from it. The ridge sags in the middle.
      const h = ridge - y - cos((x / long) * PI * 0.5) * 0.07 - noise3(x * 0.8, 4, 1) * 0.03;
      const along = u * c + h * s;
      const out = u * s - h * c;
      const row = floor(along / 0.23);
      const within = fract(along / 0.23);
      const column = x / 0.26 + (row % 2) * 0.5 + noise3(row * 3.1, 2, floor(z)) * 0.3;
      const one = noise3(floor(column) * 5.3, row * 7.7, z > 0 ? 1 : 9);
      const gap = smoothstep(0.44, 0.5, abs(fract(column) - 0.5)) * 0.022;
      const thick = 0.05 + within * 0.045 + one * 0.016 - gap;
      return max(abs(out + 0.03) - thick, along - slope - one * 0.03, abs(x) - long - one * 0.02) * 0.8;
    },
    [0, ridge - drop / 2, 0],
    hypot(long, run, drop / 2) + 0.2,
  );
}

/** Timber, plaster and a roof that has seen a hundred winters. The door looks along +z. */
function house(): Sculpt {
  const s = new Sculptor();
  const [w, d, wall, ridge] = [2.35, 1.75, 2.1, 4.15];
  s.layer(M.stone, { relief: rough(4, 0.07), reliefMax: 0.06 }).add(
    box([0, 0.16, 0], [w + 0.13, 0.3, d + 0.13], 0.06),
  );
  const gable = (dx: number): Shape =>
    extrude(
      [
        [-d, 0.3],
        [d, 0.3],
        [d, wall],
        [0, ridge - 0.12],
        [-d, wall],
      ],
      dx,
    );
  s.layer(plaster, { relief: rough(3, 0.03), reliefMax: 0.03 }).add(
    place(gable(w), [0, 0, 0], [0, PI / 2, 0]),
    undefined,
    0,
  );
  // Timber frame
  const up = s.layer(M.oldWood, { relief: grain('y', 0.02), reliefMax: 0.02 });
  const along = s.layer(woodX, { relief: grain('x', 0.02), reliefMax: 0.02 });
  for (const x of [-w, -0.78, 0.42, w])
    for (const z of [d, -d]) up.add(box([x, 1.2, z], [0.095, 0.96, 0.095], 0.02), undefined, 0);
  for (const y of [0.42, 1.3, wall]) {
    along.add(box([0, y, d], [w + 0.06, 0.08, 0.085], 0.02), undefined, 0);
    along.add(box([0, y, -d], [w + 0.06, 0.08, 0.085], 0.02), undefined, 0);
  }
  for (const [x0, x1] of [
    [-w + 0.1, -0.85],
    [w - 0.1, 0.5],
  ])
    up.add(capsule([x0, 0.5, d + 0.02], [x1, 1.25, d + 0.02], 0.055), undefined, 0);
  const across = s.layer(woodZ, { relief: grain('z', 0.02), reliefMax: 0.02 });
  for (const x of [-w, w]) {
    for (const y of [0.42, 1.3, wall]) across.add(box([x, y, 0], [0.085, 0.075, d], 0.02), undefined, 0);
    up.add(box([x, 2.4, 0], [0.09, 1.5, 0.09], 0.02), undefined, 0);
  }
  // Door with iron bands, and two windows with a warm light behind them
  const door = s.layer(M.wood, { relief: grain('y', 0.014), reliefMax: 0.016 });
  for (let i = 0; i < 4; i++)
    door.add(box([-0.18 + 0.2 * i - 0.32, 0.98, d + 0.06], [0.095, 0.7, 0.04], 0.012), undefined, 0);
  s.layer(M.iron)
    .add(box([-0.2, 1.32, d + 0.11], [0.36, 0.028, 0.012], 0.006), undefined, 0)
    .add(box([-0.2, 0.66, d + 0.11], [0.36, 0.028, 0.012], 0.006), undefined, 0)
    .add(sphere([0.06, 0.98, d + 0.12], 0.035), undefined, 0);
  const light = s.layer(windowLight);
  const frame = s.layer(M.wood);
  for (const x of [-1.56, 1.42]) {
    light.add(box([x, 1.68, d + 0.03], [0.33, 0.27, 0.03], 0.01), undefined, 0);
    for (const [cx, cy, hw, hh] of [
      [0, 0.3, 0.42, 0.045],
      [0, -0.3, 0.45, 0.05],
      [-0.37, 0, 0.045, 0.32],
      [0.37, 0, 0.045, 0.32],
      [0, 0, 0.022, 0.3],
      [0, 0.02, 0.36, 0.022],
    ])
      frame.add(box([x + cx, 1.68 + cy, d + 0.09], [hw, hh, 0.04], 0.01), undefined, 0);
    // Shutters stand open
    for (const k of [-1, 1])
      frame.add(
        place(box([0, 0, 0], [0.17, 0.31, 0.022], 0.01), [x + k * 0.6, 1.68, d + 0.12], [0, k * -0.35, 0]),
        undefined,
        0,
      );
  }
  s.layer(shingles, { relief: rough(7, 0.012), reliefMax: 0.012 }).add(
    roof(ridge, d + 0.52, w + 0.42, 2.45),
    undefined,
    0,
  );
  // Boards along the gable
  const edge = s.layer(M.oldWood);
  const slope = atan2(2.45, d + 0.52);
  for (const x of [-w - 0.4, w + 0.4])
    for (const k of [-1, 1])
      edge.add(
        place(
          box([0, 0, 0], [0.04, 0.09, 1.66], 0.012),
          [x, ridge - 1.24, k * (d + 0.5) * 0.5],
          [k * slope, 0, 0],
        ),
        undefined,
        0,
      );
  // Chimney
  s.layer(M.stone, {
    relief: (x, y, z) =>
      fbm(x * 6, y * 6, z * 6, 3) * 0.05 + smoothstep(0.42, 0.5, abs(fract(y / 0.2) - 0.5)) * 0.02,
    reliefMax: 0.05,
  })
    .add(box([1.35, 3.7, -0.62], [0.3, 0.95, 0.3], 0.05), undefined, 0)
    .add(box([1.35, 4.62, -0.62], [0.37, 0.09, 0.37], 0.03), undefined, 0);
  s.layer(M.black).add(box([1.35, 4.7, -0.62], [0.18, 0.05, 0.18], 0.02), undefined, 0);
  return done('house', s, [-3.05, -0.12, -2.55], [3.05, 4.82, 2.55], 0.04, 9500);
}

/** Boards from top to bottom, a wide gate and a lamp that nobody has put out. The gate looks along +z. */
function barn(): Sculpt {
  const s = new Sculptor();
  const [w, d, wall, ridge] = [2.85, 1.6, 1.9, 3.75];
  s.layer(M.stone, { relief: rough(4, 0.07), reliefMax: 0.06 }).add(
    box([0, 0.1, 0], [w + 0.1, 0.2, d + 0.1], 0.06),
  );
  const hull = extrude(
    [
      [-d, 0.15],
      [d, 0.15],
      [d, wall],
      [0, ridge - 0.12],
      [-d, wall],
    ],
    w,
  );
  s.layer(M.oldWood, {
    relief: (x, y, z) => {
      const across = abs(z) > d - 0.14 && y < wall ? x : z;
      return (
        fbm(x * 14, y * 1.6, z * 14, 3) * 0.022 +
        smoothstep(0.42, 0.5, abs(fract(across / 0.3) - 0.5)) * 0.03 +
        noise3(floor(across / 0.3) * 3.7, 1, 2) * 0.02
      );
    },
    reliefMax: 0.05,
  }).add(place(hull, [0, 0, 0], [0, PI / 2, 0]), undefined, 0);
  const beams = s.layer(M.wood, { relief: grain('y', 0.014), reliefMax: 0.016 });
  for (const x of [-w, w])
    for (const z of [-d, d]) beams.add(box([x, 1, z], [0.11, 0.98, 0.11], 0.02), undefined, 0);
  const gate = s.layer(M.wood, { relief: grain('y', 0.016), reliefMax: 0.018 });
  for (let i = 0; i < 8; i++)
    gate.add(
      box([-0.94 + i * 0.27, 0.92, d + 0.07], [0.125, 0.78 + noise3(i, 2, 1) * 0.04, 0.04], 0.012),
      undefined,
      0,
    );
  const bands = s.layer(woodX);
  for (const x of [-0.53, 0.54]) {
    bands.add(box([x, 1.45, d + 0.13], [0.5, 0.06, 0.03], 0.01), undefined, 0);
    bands.add(box([x, 0.42, d + 0.13], [0.5, 0.06, 0.03], 0.01), undefined, 0);
    bands.add(capsule([x - 0.44, 0.48, d + 0.13], [x + 0.44, 1.4, d + 0.13], 0.045), undefined, 0);
  }
  s.layer(M.iron)
    .add(box([0, 0.98, d + 0.19], [0.28, 0.045, 0.02], 0.01), undefined, 0)
    .add(place(torus([0, 0, 0], 0.07, 0.014), [0.0, 0.86, d + 0.2], [PI / 2, 0, 0]), undefined, 0);
  s.layer(windowLight).add(box([1.95, 1.3, d + 0.03], [0.2, 0.16, 0.03], 0.01), undefined, 0);
  s.layer(M.wood)
    .add(box([1.95, 1.49, d + 0.07], [0.28, 0.035, 0.04], 0.01), undefined, 0)
    .add(box([1.95, 1.11, d + 0.07], [0.28, 0.035, 0.04], 0.01), undefined, 0)
    .add(box([1.71, 1.3, d + 0.07], [0.035, 0.2, 0.04], 0.01), undefined, 0)
    .add(box([2.19, 1.3, d + 0.07], [0.035, 0.2, 0.04], 0.01), undefined, 0)
    .add(box([1.95, 1.3, d + 0.07], [0.018, 0.18, 0.03], 0.008), undefined, 0);
  s.layer(shingles, { relief: rough(7, 0.012), reliefMax: 0.012 }).add(
    roof(ridge, d + 0.5, w + 0.38, 2.3),
    undefined,
    0,
  );
  return done('barn', s, [-3.45, -0.12, -2.35], [3.45, 4.0, 2.35], 0.042, 8200);
}

/** A fir with drooping branches in rings, each ring a little different. */
function fir(
  name: string,
  height: number,
  rings: number,
  wide: number,
  seed: number,
  vertices: number,
): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, { relief: grain('y', 0.03), reliefMax: 0.03 })
    .add(capsule([0, -0.1, 0], [0.03, height * 0.7, 0.02], wide * 0.13, 0.05), undefined, 0)
    .add(capsule([0, 0.08, 0], [0.25, -0.06, 0.1], 0.1, 0.05), undefined, 0.08)
    .add(capsule([0, 0.08, 0], [-0.2, -0.06, 0.17], 0.1, 0.05), undefined, 0.08);
  const crown = s.layer(needles, {
    relief: (x, y, z) => fbm(x * 15, y * 11, z * 15, 3) * 0.085,
    reliefMax: 0.08,
  });
  for (let i = 0; i < rings; i++) {
    const t = i / rings;
    const y0 = height * (0.2 + t * 0.74);
    const r = wide * (1 - t) ** 0.85 + 0.08;
    const step = (height / rings) * 1.05;
    const arms = 9 - floor(t * 4);
    const phase = noise3(i * 3.3, seed, 1) * 6 + i;
    crown.add(
      shape(
        (x, y, z) => {
          const q = hypot(x, z);
          const a = atan2(x, z);
          const arm = abs(cos((a * arms) / 2 + phase + noise3(a * 1.3, i, seed) * 1.2));
          const reach = r * (0.42 + 0.64 * arm ** 1.5);
          const k = q / r;
          // High at the trunk, bent down by its own weight at the tips.
          const top = y0 + step * 0.72 - q * 0.62 - k * k * 0.2 * r + arm * 0.13 * (0.3 + k);
          const thick = 0.17 * (1 - k * 0.8) + 0.022;
          return max(q - reach, abs(y - top) - thick) * 0.62;
        },
        [0, y0, 0],
        r + step,
      ),
      undefined,
      0.04,
    );
  }
  crown.add(capsule([0.02, height * 0.88, 0.01], [0.03, height, 0.02], 0.09, 0.015), undefined, 0.05);
  return done(
    name,
    s,
    [-wide * 1.2, -0.12, -wide * 1.2],
    [wide * 1.2, height + 0.1, wide * 1.2],
    wide * 0.042,
    vertices,
  );
}

function stump(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, { relief: (x, y, z) => fbm(x * 12, y * 3, z * 12, 3) * 0.035, reliefMax: 0.035 })
    .add(cylinder([0, 0.2, 0], 0.3, 0.26, 0.03))
    .add(capsule([0.2, 0.1, 0.1], [0.46, -0.03, 0.2], 0.1, 0.05), undefined, 0.08)
    .add(capsule([-0.2, 0.1, 0.06], [-0.44, -0.03, 0.16], 0.1, 0.05), undefined, 0.08)
    .add(capsule([0, 0.1, -0.2], [0.05, -0.03, -0.46], 0.1, 0.05), undefined, 0.08);
  s.layer(vary(M.wood, { color: hex('#9b7a52'), edge: hex('#c3a378') }), {
    relief: (x, _y, z) => sin(hypot(x * 1.1, z) * 130) * 0.004,
    reliefMax: 0.005,
  }).add(cylinder([0, 0.462, 0], 0.27, 0.012, 0.004), undefined, 0);
  return done('stump', s, [-0.55, -0.05, -0.55], [0.55, 0.52, 0.55], 0.017, 1100);
}

function grass(
  name: string,
  count: number,
  tall: number,
  wide: number,
  seed: number,
  vertices: number,
): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 3);
  const layer = s.layer(blades);
  for (let i = 0; i < count; i++) {
    const a = r.range(0, PI * 2);
    const q = Math.sqrt(r.next()) * wide * 0.5;
    const [x, z] = [sin(a) * q, cos(a) * q];
    const lean = r.range(0.25, 0.8) * tall;
    const h = tall * r.range(0.6, 1.05);
    const mid: V = [x + sin(a) * lean * 0.3, h * 0.62, z + cos(a) * lean * 0.3];
    layer
      .add(capsule([x, -0.02, z], mid, 0.017, 0.013), undefined, 0.004)
      .add(capsule(mid, [x + sin(a) * lean, h, z + cos(a) * lean], 0.013, 0.004), undefined, 0.004);
  }
  const e = wide * 0.5 + tall * 0.85;
  return done(name, s, [-e, -0.04, -e], [e, tall * 1.1, e], 0.012, vertices);
}

function well(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(77, 4);
  const ring = s.layer(M.stone, { relief: rough(7, 0.045), reliefMax: 0.04 });
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 11; i++) {
      const a = ((i + (row % 2) * 0.5) / 11) * PI * 2;
      ring.add(
        place(
          box([0, 0, 0], [0.2, 0.125, 0.13 + r.range(-0.01, 0.02)], 0.05),
          [sin(a) * 0.7, 0.13 + row * 0.245, cos(a) * 0.7],
          [0, a, r.range(-0.05, 0.05)],
        ),
        undefined,
        0.012,
      );
    }
  s.layer(vary(M.black, { rough: 0.25 })).add(cylinder([0, 0.22, 0], 0.6, 0.02, 0.005), undefined, 0);
  const posts = s.layer(M.oldWood, { relief: grain('y', 0.018), reliefMax: 0.02 });
  for (const x of [-0.78, 0.78]) posts.add(box([x, 1.0, 0], [0.065, 1.02, 0.065], 0.015), undefined, 0);
  s.layer(woodX, { relief: grain('x', 0.014), reliefMax: 0.016 })
    .add(capsule([-0.92, 1.22, 0], [0.98, 1.22, 0], 0.055), undefined, 0)
    .add(box([0, 1.98, 0], [0.98, 0.05, 0.05], 0.012), undefined, 0);
  s.layer(M.iron)
    .add(capsule([0.98, 1.22, 0], [0.98, 1.44, 0.04], 0.018), undefined, 0.01)
    .add(capsule([0.98, 1.44, 0.04], [1.14, 1.44, 0.04], 0.018), undefined, 0.01);
  s.layer(M.sackcloth, { relief: (x) => sin(x * 190) * 0.006, reliefMax: 0.008 })
    .add(capsule([-0.2, 1.22, 0], [0.2, 1.22, 0], 0.085), undefined, 0)
    .add(capsule([0.02, 1.2, 0.08], [0.02, 0.86, 0.08], 0.014), undefined, 0);
  const pail = subtract(
    cylinder([0.02, 0.72, 0.08], 0.15, 0.14, 0.01),
    cylinder([0.02, 0.78, 0.08], 0.125, 0.14, 0.01),
  );
  s.layer(M.wood, { relief: grain('y', 0.01), reliefMax: 0.012 }).add(pail, undefined, 0);
  s.layer(M.iron)
    .add(torus([0.02, 0.8, 0.08], 0.152, 0.01), undefined, 0)
    .add(torus([0.02, 0.65, 0.08], 0.152, 0.01), undefined, 0);
  s.layer(shingles).add(roof(2.36, 0.72, 1.12, 0.6), undefined, 0);
  return done('well', s, [-1.3, -0.05, -0.95], [1.3, 2.55, 0.95], 0.021, 5200);
}

function fence(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(12, 5);
  const posts = s.layer(M.oldWood, { relief: grain('y', 0.02), reliefMax: 0.022 });
  for (const x of [-0.95, 0.12, 1.02])
    posts.add(
      place(
        box([0, 0, 0], [0.065, 0.56, 0.055], 0.016),
        [x, 0.46, 0],
        [r.range(-0.06, 0.06), 0, r.range(-0.07, 0.07)],
      ),
      undefined,
      0,
    );
  const rails = s.layer(woodX, { relief: grain('x', 0.018), reliefMax: 0.02 });
  rails
    .add(place(box([0, 0, 0], [1.18, 0.05, 0.028], 0.012), [0.02, 0.76, 0.07], [0, 0, 0.03]), undefined, 0)
    .add(place(box([0, 0, 0], [1.16, 0.05, 0.028], 0.012), [0, 0.4, 0.07], [0, 0, -0.045]), undefined, 0);
  return done('fence', s, [-1.24, -0.06, -0.16], [1.24, 1.1, 0.18], 0.016, 1300);
}

function woodpile(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(43, 5);
  const bark = s.layer(vary(M.oldWood, { grain: 'z' }), { relief: rough(12, 0.03), reliefMax: 0.03 });
  const cut = s.layer(
    vary(M.wood, { color: hex('#96744c'), edge: hex('#c0a074'), detail: 'wood', grain: 'z' }),
  );
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 7 - (row === 3 ? 2 : row % 2); i++) {
      const q = r.range(0.105, 0.135);
      const x = -0.8 + i * 0.262 + (row % 2) * 0.13 + (row === 3 ? 0.13 : 0) + r.range(-0.015, 0.015);
      const y = 0.12 + row * 0.222 + r.range(-0.01, 0.01);
      const long = r.range(0.32, 0.39);
      bark.add(capsule([x, y, -long + q], [x, y, long - q], q), undefined, 0);
      cut.add(place(cylinder([0, 0, 0], q * 0.86, long, 0.01), [x, y, 0], [PI / 2, 0, 0]), undefined, 0);
    }
  return done('woodpile', s, [-1.02, -0.04, -0.46], [1.02, 1.04, 0.46], 0.02, 3600);
}

/** Two boards, a helmet nobody wears any more, and a candle. */
function graveMark(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, { relief: grain('y', 0.016), reliefMax: 0.018 }).add(
    place(box([0, 0, 0], [0.075, 0.56, 0.03], 0.012), [0, 0.45, 0], [-0.05, 0, 0.03]),
  );
  s.layer(woodX, { relief: grain('x', 0.016), reliefMax: 0.018 }).add(
    place(box([0, 0, 0], [0.31, 0.065, 0.026], 0.012), [0.01, 0.7, 0.045], [-0.05, 0, -0.05]),
    undefined,
    0,
  );
  s.layer(M.rust).add(sphere([0.01, 0.7, 0.078], 0.018), undefined, 0);
  // Helmet on the top
  s.layer(M.leather, { relief: rough(16, 0.008), reliefMax: 0.009 })
    .add(
      intersect(ellipsoid([0.02, 0.98, 0], [0.135, 0.125, 0.155]), halfSpace([0, -1, 0], -0.965)),
      undefined,
      0,
    )
    .add(cylinder([0.02, 0.97, 0.01], 0.185, 0.014, 0.008), undefined, 0.012);
  s.layer(M.brass).add(cylinder([0.02, 1.02, 0.145], 0.035, 0.03, 0.008), undefined, 0.004);
  // Earth and stones
  const stones = s.layer(M.stone, { relief: rough(9, 0.04), reliefMax: 0.03 });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72;
    stones.add(ellipsoid([sin(a) * 0.23, 0.035, 0.06 + cos(a) * 0.2], [0.09, 0.06, 0.08]), undefined, 0.02);
  }
  s.layer(wax)
    .add(capsule([0.14, 0.06, 0.29], [0.14, 0.17, 0.29], 0.034, 0.029), undefined, 0.01)
    .add(ellipsoid([0.14, 0.05, 0.29], [0.062, 0.02, 0.062]), undefined, 0.02);
  s.layer(vary(M.flame, { color: hex('#ffb763'), glow: 6 })).add(
    capsule([0.14, 0.215, 0.29], [0.14, 0.258, 0.29], 0.015, 0.004),
    undefined,
    0,
  );
  return done('graveMark', s, [-0.4, -0.05, -0.24], [0.4, 1.16, 0.4], 0.0125, 2300);
}

/** The way in. Once the pride of the village, now the reason for its silence. */
function minePortal(): Sculpt {
  const s = new Sculptor();
  const posts = s.layer(M.oldWood, { relief: grain('y', 0.045), reliefMax: 0.045 });
  const cross = s.layer(woodX, { relief: grain('x', 0.045), reliefMax: 0.045 });
  for (const k of [-1, 1]) {
    posts.add(
      place(box([0, 0, 0], [0.24, 1.72, 0.24], 0.05), [k * 2.1, 1.6, 0.1], [0, 0, k * 0.035]),
      undefined,
      0,
    );
    posts.add(
      place(box([0, 0, 0], [0.19, 1.62, 0.19], 0.05), [k * 2.02, 1.5, -1.15], [0, 0, k * 0.035]),
      undefined,
      0,
    );
    posts.add(capsule([k * 1.98, 2.2, 0.16], [k * 1.15, 3.12, 0.16], 0.13), undefined, 0);
    s.layer(M.stone, { relief: rough(5, 0.06), reliefMax: 0.05 }).add(
      box([k * 2.12, 0.14, 0.1], [0.4, 0.22, 0.4], 0.08),
      undefined,
      0,
    );
  }
  cross.add(place(box([0, 0, 0], [2.85, 0.25, 0.27], 0.05), [0, 3.32, 0.1], [0, 0, 0.012]), undefined, 0);
  cross.add(place(box([0, 0, 0], [2.65, 0.2, 0.2], 0.05), [0, 3.2, -1.15], [0, 0, -0.02]), undefined, 0);
  // Roof boards from front to back
  const boards = s.layer(woodZ, { relief: grain('z', 0.03), reliefMax: 0.03 });
  const r = new Rng(9, 2);
  for (let i = 0; i < 15; i++)
    boards.add(
      place(
        box([0, 0, 0], [0.165, 0.035, 0.98 + r.range(-0.1, 0.12)], 0.012),
        [-2.5 + i * 0.357, 3.6 + r.range(-0.015, 0.02), -0.48],
        [0.05, r.range(-0.03, 0.03), r.range(-0.03, 0.03)],
      ),
      undefined,
      0,
    );
  // Iron straps
  const iron = s.layer(M.rust, { relief: rough(14, 0.008), reliefMax: 0.009 });
  for (const k of [-1, 1]) {
    iron.add(box([k * 2.13, 3.3, 0.12], [0.29, 0.07, 0.3], 0.02), undefined, 0);
    iron.add(box([k * 2.13, 2.95, 0.12], [0.27, 0.06, 0.27], 0.02), undefined, 0);
    // Hooks for the lanterns
    iron.add(capsule([k * 2.12, 2.82, 0.3], [k * 2.35, 2.95, 0.68], 0.025), undefined, 0.01);
  }
  // The sign of the miners: hammer and pick, crossed, on a round shield
  s.layer(M.wood, { relief: grain('x', 0.02), reliefMax: 0.02 }).add(
    place(cylinder([0, 0, 0], 0.5, 0.05, 0.02), [0, 3.42, 0.42], [PI / 2 - 0.35, 0, 0]),
    undefined,
    0,
  );
  const at: V = [0, 3.44, 0.49];
  const lean: V = [-0.35, 0, 0];
  const tool = s.layer(M.brass);
  tool.add(place(torus([0, 0, 0], 0.48, 0.035), at, [PI / 2 - 0.35, 0, 0]), undefined, 0);
  for (const k of [-1, 1]) {
    tool.add(place(capsule([k * 0.24, -0.26, 0], [k * -0.2, 0.22, 0], 0.026), at, lean), undefined, 0);
    if (k > 0)
      tool.add(
        place(place(box([0, 0, 0], [0.14, 0.065, 0.05], 0.015), [-0.2, 0.22, 0], [0, 0, 0.75]), at, lean),
        undefined,
        0,
      );
    else {
      tool.add(place(capsule([0.2, 0.24, 0], [0.32, 0.08, 0], 0.034, 0.01), at, lean), undefined, 0.01);
      tool.add(place(capsule([0.2, 0.24, 0], [0.03, 0.31, 0], 0.034, 0.01), at, lean), undefined, 0.01);
    }
  }
  return done('minePortal', s, [-3.05, -0.12, -1.75], [3.05, 4.05, 0.95], 0.034, 8600);
}

/** One of the boards that shut the mine. `mark` is painted red, by a hand in a hurry. */
function plank(name: string, seed: number, mark: boolean): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 8);
  const ragged = (x: number, y: number): number => noise3(y * 26, seed, x > 0 ? 3 : 8) * 0.07;
  s.layer(woodX, { relief: grain('x', 0.016), reliefMax: 0.018 }).add(
    shape(
      (x, y, z) =>
        max(abs(x) - 1.93 - ragged(x, y), abs(y - noise3(x * 0.7, seed, 2) * 0.03) - 0.15, abs(z) - 0.034) *
        0.85,
      [0, 0, 0],
      2.1,
    ),
  );
  const nails = s.layer(M.iron);
  for (const k of [-1, 1])
    for (const y of [-0.07, 0.07])
      nails.add(
        ellipsoid([k * (1.72 + r.range(-0.05, 0.05)), y + r.range(-0.02, 0.02), 0.04], [0.026, 0.026, 0.02]),
        undefined,
        0,
      );
  if (mark)
    s.layer(material('#7d1512', { rough: 0.7, detail: 'wood', wear: 0.3, crease: 0.6 }), {
      relief: (x, y, z) => noise3(x * 30, y * 30, z * 9) * 0.012,
      reliefMax: 0.012,
    })
      .add(capsule([-0.34, -0.12, 0.024], [0.3, 0.13, 0.024], 0.026), undefined, 0)
      .add(capsule([-0.3, 0.13, 0.024], [0.34, -0.12, 0.024], 0.026), undefined, 0);
  return done(name, s, [-2.12, -0.22, -0.07], [2.12, 0.22, 0.08], 0.014, 1000);
}

export const MODELS: Record<string, () => Sculpt> = {
  house,
  barn,
  fir: () => fir('fir', 5.4, 9, 1.55, 3, 3400),
  firSmall: () => fir('firSmall', 3.1, 7, 1, 11, 2000),
  stump,
  grass: () => grass('grass', 15, 0.3, 0.42, 5, 330),
  grassTall: () => grass('grassTall', 17, 0.52, 0.46, 8, 380),
  well,
  fence,
  woodpile,
  graveMark,
  minePortal,
  plank: () => plank('plank', 3, false),
  plankMarked: () => plank('plankMarked', 6, true),
};
