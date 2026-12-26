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
  shell,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { blend, hex } from '../lib/color.ts';
import { M, type Material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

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

const alongX = vary(M.wood, { grain: 'x', color: grainColor('x', '#5b3c22', '#8c6540') });
const alongY = M.wood;
const alongZ = vary(M.wood, { grain: 'z', color: grainColor('z', '#5b3c22', '#8c6540') });
const oldX = vary(M.oldWood, { grain: 'x', color: grainColor('x', '#3a2a1c', '#6a5136') });

function grainColor(axis: 'x' | 'y' | 'z', dark: string, light: string): Material['color'] {
  const a = hex(dark);
  const b = hex(light);
  return (x, y, z) => {
    const g =
      axis === 'x'
        ? fbm(x * 2, y * 24, z * 24, 3)
        : axis === 'z'
          ? fbm(x * 24, y * 24, z * 2, 3)
          : fbm(x * 24, y * 2, z * 24, 3);
    return blend(a, b, max(0, min(1, g * 1.5 + 0.4)));
  };
}

const splinter = (axis: 'x' | 'y' | 'z', amount: number) => (x: number, y: number, z: number) => {
  const [u, v, w] = axis === 'x' ? [y, z, x] : axis === 'z' ? [x, y, z] : [x, z, y];
  return fbm(u * 26, v * 26, w * 2.4, 3) * amount;
};

/** A plank with its own small tilt, warp and worn corners. */
const plank = (c: V, h: V, r: Rng): Shape =>
  place(
    box([0, 0, 0], h, 0.012),
    [c[0] + r.range(-0.006, 0.006), c[1] + r.range(-0.006, 0.006), c[2] + r.range(-0.006, 0.006)],
    [r.range(-0.018, 0.018), r.range(-0.018, 0.018), r.range(-0.018, 0.018)],
  );

function crate(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(11, 1);
  const h = 0.5;
  const front = s.layer(alongX, { relief: splinter('x', 0.012), reliefMax: 0.012 });
  const sides = s.layer(alongZ, { relief: splinter('z', 0.012), reliefMax: 0.012 });
  for (let i = 0; i < 5; i++) {
    const y = 0.1 + i * 0.2;
    const half = 0.091 + r.range(-0.004, 0.003);
    front.add(plank([0, y, h - 0.045], [h - 0.04, half, 0.022], r), undefined, 0);
    front.add(plank([0, y, -h + 0.045], [h - 0.04, half, 0.022], r), undefined, 0);
    sides.add(plank([h - 0.045, y, 0], [0.022, half, h - 0.04], r), undefined, 0);
    sides.add(plank([-h + 0.045, y, 0], [0.022, half, h - 0.04], r), undefined, 0);
    front.add(plank([0, 0.95, -0.4 + i * 0.2], [h - 0.03, 0.022, half], r), undefined, 0);
  }
  const posts = s.layer(vary(M.oldWood, { wear: 0.7 }), { relief: splinter('y', 0.012), reliefMax: 0.012 });
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      posts.add(box([x * (h - 0.035), 0.5, z * (h - 0.035)], [0.052, 0.5, 0.052], 0.012), undefined, 0);
  const rails = s.layer(vary(alongX, { color: grainColor('x', '#4a301b', '#77532f'), wear: 0.7 }), {
    relief: splinter('x', 0.01),
    reliefMax: 0.01,
  });
  for (const z of [-1, 1])
    for (const y of [0.05, 0.945])
      rails.add(box([0, y, z * (h - 0.018)], [h, 0.055, 0.03], 0.012), undefined, 0);
  for (const z of [-1, 1])
    rails.add(
      place(box([0, 0, 0], [0.56, 0.05, 0.02], 0.01), [0, 0.5, z * (h - 0.014)], [0, 0, 0.77 * z]),
      undefined,
      0,
    );
  const cross = s.layer(vary(alongZ, { color: grainColor('z', '#4a301b', '#77532f'), wear: 0.7 }), {
    relief: splinter('z', 0.01),
    reliefMax: 0.01,
  });
  for (const x of [-1, 1])
    for (const y of [0.05, 0.945])
      cross.add(box([x * (h - 0.018), y, 0], [0.03, 0.055, h - 0.05], 0.012), undefined, 0);
  const iron = s.layer(M.rust);
  for (const x of [-1, 1])
    for (const y of [0.06, 0.94])
      for (const z of [-1, 1]) {
        iron.add(box([x * (h - 0.05), y, z * (h - 0.01)], [0.075, 0.065, 0.028], 0.008), undefined, 0);
        iron.add(sphere([x * (h - 0.08), y, z * (h + 0.018)], 0.013), undefined, 0);
        iron.add(sphere([x * (h - 0.02), y, z * (h + 0.018)], 0.013), undefined, 0);
      }
  s.layer(M.black).add(box([0, 0.49, 0], [0.43, 0.43, 0.43], 0.01));
  return done('crate', s, [-0.56, -0.02, -0.56], [0.56, 1.04, 0.56], 0.0125, 3200);
}

function barrel(): Sculpt {
  const s = new Sculptor();
  const radius = (y: number): number => 0.33 + 0.085 * (1 - ((y - 0.55) / 0.55) ** 2);
  const n = 14;
  const staves = shape(
    (x, y, z) => {
      const a = atan2(x, z);
      const u = ((a / (2 * PI)) * n + n) % 1;
      const id = floor((a / (2 * PI)) * n + n);
      const gap = max(0, 1 - min(u, 1 - u) / 0.07) * 0.016;
      const own = noise3(id * 3.3, 0, 1.7) * 0.012;
      return max((hypot(x, z) - radius(y) + gap - own) * 0.9, abs(y - 0.55) - 0.55);
    },
    [0, 0.55, 0],
    0.72,
  );
  s.layer(alongY, { relief: splinter('y', 0.009), reliefMax: 0.009 }).add(
    subtract(staves, cylinder([0, 1.1, 0], 0.315, 0.055, 0.005)),
  );
  s.layer(vary(alongX, { color: grainColor('x', '#4a301b', '#77532f') }), {
    relief: (x, y, z) =>
      -max(0, 1 - abs(((z + 1) % 0.15) - 0.075) / 0.008) * 0.012 + splinter('x', 0.008)(x, y, z),
    reliefMax: 0.012,
  }).add(cylinder([0, 1.03, 0], 0.32, 0.018, 0.004));
  const hoop = (y: number): Shape =>
    shape(
      (x, py, z) => max(abs(hypot(x, z) - radius(py) - 0.009) - 0.0095, abs(py - y) - 0.03),
      [0, y, 0],
      0.47,
    );
  const iron = s.layer(M.rust);
  for (const y of [0.09, 0.32, 0.78, 1.01]) iron.add(hoop(y), undefined, 0);
  for (const y of [0.09, 0.32, 0.78, 1.01])
    iron.add(sphere([0.03, y, radius(y) + 0.02], 0.013), undefined, 0);
  s.layer(M.brass).add(place(cylinder([0, 0, 0], 0.03, 0.03, 0.006), [0, 0.55, 0.43], [PI / 2, 0, 0]));
  return done('barrel', s, [-0.48, -0.02, -0.48], [0.48, 1.13, 0.49], 0.0115, 3000);
}

/** The bowl of a mine cart, a little bigger or smaller. */
const tub = (grow: number): Shape =>
  shape(
    (x, y, z) => {
      const t = (y - 0.36) / 0.62;
      const w = 0.6 + t * 0.2 + grow;
      const d = 0.4 + t * 0.12 + grow;
      const qx = abs(x) - w + 0.07;
      const qz = abs(z) - d + 0.07;
      return max(
        (hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - 0.07) * 0.93,
        abs(y - 0.67) - 0.31 - min(grow, 0),
      );
    },
    [0, 0.67, 0],
    1.05,
  );

/** `loaded`: with ore. Without it there is room for somebody who wants to ride. */
function cart(name: string, loaded: boolean): Sculpt {
  const s = new Sculptor();
  const dents = (x: number, y: number, z: number): number => fbm(x * 4, y * 4, z * 4, 3) * 0.028;
  s.layer(vary(M.rust, { wear: 0.6 }), { relief: dents, reliefMax: 0.028 }).add(
    subtract(tub(0), place(tub(-0.035), [0, 0.06, 0])),
  );
  const iron = s.layer(vary(M.iron, { wear: 0.8 }));
  const band = (y: number, h: number): Shape => {
    const outer = tub(0.022);
    return intersect(subtract(outer, tub(0.0)), box([0, y, 0], [1, h, 1], 0.004));
  };
  iron
    .add(band(0.95, 0.035), undefined, 0)
    .add(band(0.42, 0.03), undefined, 0)
    .add(band(0.68, 0.02), undefined, 0);
  for (const x of [-0.42, 0, 0.42])
    iron.add(
      intersect(subtract(tub(0.018), tub(0.0)), box([x, 0.67, 0], [0.035, 0.33, 1], 0.004)),
      undefined,
      0,
    );
  const rivets = s.layer(vary(M.iron, { wear: 1 }));
  for (const z of [-1, 1])
    for (const y of [0.42, 0.68, 0.95])
      for (let i = -3; i <= 3; i++) {
        const t = (y - 0.36) / 0.62;
        rivets.add(sphere([i * 0.21, y, z * (0.4 + t * 0.12 + 0.02)], 0.016), undefined, 0);
      }
  const frame = s.layer(vary(alongX, { color: grainColor('x', '#3a2a1c', '#5d452c') }), {
    relief: splinter('x', 0.012),
    reliefMax: 0.012,
  });
  frame
    .add(box([0, 0.305, 0.27], [0.8, 0.055, 0.055], 0.01), undefined, 0)
    .add(box([0, 0.305, -0.27], [0.8, 0.055, 0.055], 0.01), undefined, 0);
  iron
    .add(box([0.8, 0.31, 0], [0.03, 0.07, 0.34], 0.01), undefined, 0)
    .add(box([-0.8, 0.31, 0], [0.03, 0.07, 0.34], 0.01), undefined, 0);
  iron.add(place(torus([0, 0, 0], 0.055, 0.014), [0.87, 0.31, 0], [PI / 2, 0, 0]), undefined, 0);
  for (const x of [-0.42, 0.42]) {
    iron.add(capsule([x, 0.17, -0.42], [x, 0.17, 0.42], 0.026), undefined, 0);
    for (const z of [-0.375, 0.375]) {
      const wheel = subtract(
        cylinder([0, 0, 0], 0.17, 0.036, 0.008),
        subtract(cylinder([0, 0, 0], 0.125, 0.1, 0.004), box([0, 0, 0], [0.018, 0.1, 0.2], 0.004)),
      );
      iron.add(place(wheel, [x, 0.17, z], [PI / 2, 0, 0]), undefined, 0);
      iron.add(
        place(cylinder([0, 0, 0], 0.19, 0.01, 0.004), [x, 0.17, z - Math.sign(z) * 0.035], [PI / 2, 0, 0]),
        undefined,
        0,
      );
      iron.add(place(cylinder([0, 0, 0], 0.05, 0.055, 0.01), [x, 0.17, z], [PI / 2, 0, 0]), undefined, 0);
    }
  }
  if (!loaded) {
    s.layer(woodInside, { relief: splinter('x', 0.012), reliefMax: 0.012 }).add(
      box([0, 0.42, 0], [0.66, 0.02, 0.36], 0.01),
      undefined,
      0,
    );
    // A lantern in front, so whoever rides sees what comes.
    iron
      .add(capsule([0.76, 0.6, 0], [0.98, 0.74, 0], 0.022), undefined, 0.01)
      .add(cylinder([0.99, 0.54, 0], 0.085, 0.022, 0.006), undefined, 0)
      .add(cylinder([0.99, 0.76, 0], 0.09, 0.024, 0.008), undefined, 0);
    s.layer(vary(M.flame, { color: hex('#ffb35a'), glow: 4 })).add(
      capsule([0.99, 0.6, 0], [0.99, 0.7, 0], 0.062),
    );
    return done(name, s, [-0.95, -0.03, -0.6], [1.12, 1.2, 0.6], 0.0155, 5200);
  }
  // The load: rock with veins of ore that should have stayed in the ground
  const r = new Rng(5, 2);
  const ore = s.layer(vary(M.stone, { color: hex('#4a4340') }), {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.03,
    reliefMax: 0.03,
  });
  ore.add(box([0, 0.78, 0], [0.7, 0.1, 0.43], 0.05), undefined, 0.02);
  const gems = s.layer(M.crystal);
  for (let i = 0; i < 24; i++) {
    const x = r.range(-0.58, 0.58);
    const z = r.range(-0.33, 0.33);
    const top = 0.93 - (abs(x) * 0.12 + abs(z) * 0.12) + r.range(-0.02, 0.05);
    const size = r.range(0.07, 0.135);
    const cut = intersect(
      place(
        box([0, 0, 0], [size, size * 0.82, size * 0.9], 0.01),
        [x, top, z],
        [r.range(0, 3), r.range(0, 3), r.range(0, 3)],
      ),
      sphere([x, top, z], size * 1.18),
    );
    if (i % 5 === 0)
      gems.add(
        place(
          shard(0.028, 0.15),
          [x, top + 0.05, z],
          [r.range(-0.6, 0.6), r.range(0, 3), r.range(-0.6, 0.6)],
        ),
        undefined,
        0,
      );
    ore.add(cut, undefined, 0.008);
  }
  return done(name, s, [-0.95, -0.03, -0.6], [0.97, 1.2, 0.6], 0.0145, 6500);
}
const mineCart = (): Sculpt => cart('mineCart', true);
const rideCart = (): Sculpt => cart('rideCart', false);
const woodInside = vary(alongX, { color: grainColor('x', '#4a3520', '#77593a') });

/** A cart that has met something harder: half of its bowl, two axles, and the ore that was in it. */
function wreckCart(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(12, 3);
  const dents = (x: number, y: number, z: number): number => fbm(x * 4, y * 4, z * 4, 3) * 0.035;
  const bowl = subtract(tub(0), place(tub(-0.04), [0, 0.06, 0]));
  const jag = shape((x, y, z) => (z - 0.02 - noise3(x * 6, y * 6, 3) * 0.12) * 0.8, [0, 0.67, -0.3], 1.1);
  // One long side lies flat, its torn edge up in the air. The other one lies upside down behind it.
  const rust = s.layer(vary(M.rust, { wear: 0.7 }), { relief: dents, reliefMax: 0.035 });
  rust.add(place(intersect(bowl, jag), [0.1, 0.36, 0.62], [-1.42, 0.3, 0.05]));
  rust.add(place(subtract(bowl, jag), [-0.28, 0.42, -0.72], [1.5, -0.5, 0.06]));
  const iron = s.layer(vary(M.iron, { wear: 0.8 }));
  for (const [x, z, turn, lean] of [
    [0.74, -0.34, 0.5, 0.05],
    [-0.72, 0.36, -0.9, -0.06],
  ] as const) {
    iron.add(place(capsule([0, 0, -0.42], [0, 0, 0.42], 0.026), [x, 0.05, z], [lean, turn, 0]), undefined, 0);
    for (const side of [-0.36, 0.36]) {
      const wheel = subtract(
        cylinder([0, 0, 0], 0.17, 0.036, 0.008),
        subtract(cylinder([0, 0, 0], 0.125, 0.1, 0.004), box([0, 0, 0], [0.018, 0.1, 0.2], 0.004)),
      );
      // One wheel stands, the other three have fallen over.
      const flat = side < 0 || x < 0;
      const [wx, wz] = [x + Math.sin(turn) * side, z + Math.cos(turn) * side];
      iron.add(
        place(wheel, [wx, flat ? 0.05 : 0.17, wz], flat ? [0.08, turn, 0.06] : [PI / 2, 0, -turn]),
        undefined,
        0,
      );
    }
  }
  const beam = s.layer(vary(alongX, { color: grainColor('x', '#3a2a1c', '#5d452c') }), {
    relief: splinter('x', 0.012),
    reliefMax: 0.012,
  });
  beam
    .add(place(box([0, 0, 0], [0.42, 0.045, 0.05], 0.01), [0.34, 0.06, 0.56], [0, -0.7, 0.05]), undefined, 0)
    .add(place(box([0, 0, 0], [0.3, 0.045, 0.05], 0.01), [-0.5, 0.06, -0.12], [0, 1.1, -0.06]), undefined, 0);
  const ore = s.layer(vary(M.stone, { color: hex('#4a4340') }), {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.03,
    reliefMax: 0.03,
  });
  const gems = s.layer(M.crystal);
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4;
    const d = 0.1 + 0.62 * (i / 17) ** 0.7;
    const size = r.range(0.06, 0.125);
    const [x, z] = [Math.sin(a) * d * 1.1, Math.cos(a) * d * 0.8];
    const y = size * 0.6 + max(0, 0.16 - d * 0.4);
    ore.add(
      intersect(
        place(
          box([0, 0, 0], [size, size * 0.82, size * 0.9], 0.01),
          [x, y, z],
          [r.range(0, 3), r.range(0, 3), r.range(0, 3)],
        ),
        sphere([x, y, z], size * 1.18),
      ),
      undefined,
      0.008,
    );
    if (i % 6 === 2)
      gems.add(
        place(shard(0.026, 0.13), [x, y + 0.04, z], [r.range(-0.6, 0.6), r.range(0, 3), r.range(-0.6, 0.6)]),
        undefined,
        0,
      );
  }
  return done('wreckCart', s, [-1.15, -0.03, -1.1], [1.15, 0.62, 1.1], 0.0165, 3000);
}

/** A six-sided crystal with a pointed tip. */
function shard(r: number, h: number): Shape {
  return shape(
    (x, y, z) => {
      const ax = abs(x);
      const az = abs(z);
      const hex6 = max(ax * 0.866 + az * 0.5, az) - r * (1 - max(0, y / h) * 0.22);
      const tip = (hypot(ax * 0.9, az) * 0.9 + (y - h) * 0.52) * 0.88;
      return max(hex6, tip, -y - h * 0.35) * 0.95;
    },
    [0, h * 0.35, 0],
    h * 0.8 + r,
  );
}

function rock(name: string, seed: number, size: V, chips: number): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 9);
  let body: Shape = ellipsoid([0, size[1] * 0.42, 0], size);
  for (let i = 0; i < chips; i++) {
    const n: V = [r.range(-1, 1), r.range(-0.15, 1), r.range(-1, 1)];
    const l = hypot(...n) || 1;
    const reach =
      hypot((n[0] / l) * size[0], (n[1] / l) * size[1], (n[2] / l) * size[2]) * r.range(0.62, 0.84);
    body = intersect(body, halfSpace(n, reach + (n[1] / l) * size[1] * 0.42));
  }
  const small = [0, 1, 2].map((i) => {
    const a = seed + i * 2.2;
    const d = max(size[0], size[2]) * 0.92;
    const k = r.range(0.1, 0.2);
    return intersect(
      place(
        box([0, 0, 0], [k, k * 0.7, k * 0.85], 0.02),
        [cos(a) * d, k * 0.4, sin(a) * d],
        [r.range(-0.5, 0.5), a, r.range(-0.5, 0.5)],
      ),
      sphere([cos(a) * d, k * 0.4, sin(a) * d], k * 1.1),
    );
  });
  const l = s.layer(M.stone, {
    relief: (x, y, z) => {
      const crack = abs(noise3(x * 4 + seed, y * 4, z * 4));
      return fbm(x * 5 + seed, y * 5, z * 5, 5) * 0.075 + max(0, 1 - crack / 0.05) * 0.018;
    },
    reliefMax: 0.05,
  });
  l.add(body, undefined, 0);
  for (const q of small) l.add(q, undefined, 0.02);
  const e = max(size[0], size[2]) + 0.24;
  return done(name, s, [-e, -0.12, -e], [e, size[1] * 1.42 + 0.06, e], 0.021, 2200);
}

function crystals(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(9, 3);
  const c = s.layer(M.crystal, {
    relief: (x, y, z) => noise3(x * 12, y * 5, z * 12) * 0.006,
    reliefMax: 0.006,
  });
  c.add(place(shard(0.13, 1.05), [0.02, 0.05, 0], [0.12, 0.3, -0.1]), undefined, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + r.range(-0.3, 0.3);
    const lean = r.range(0.35, 0.95);
    const d = r.range(0.13, 0.27);
    c.add(
      place(
        shard(r.range(0.045, 0.098), r.range(0.32, 0.8)),
        [sin(a) * d, 0.04, cos(a) * d],
        [cos(a) * lean, r.range(0, 1), -sin(a) * lean],
      ),
      undefined,
      0,
    );
  }
  const base = s.layer(vary(M.stone, { color: hex('#3d3640') }), {
    relief: (x, y, z) => fbm(x * 7, y * 7, z * 7, 4) * 0.06,
    reliefMax: 0.045,
  });
  base.add(ellipsoid([0, -0.02, 0], [0.56, 0.17, 0.5]), undefined, 0.05);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    base.add(sphere([sin(a) * 0.4, 0.05, cos(a) * 0.36], r.range(0.09, 0.16)), undefined, 0.05);
  }
  return done('crystals', s, [-0.85, -0.12, -0.85], [0.85, 1.22, 0.85], 0.015, 3400);
}

function bucket(): Sculpt {
  const s = new Sculptor();
  const wall = (g: number): Shape =>
    shape(
      (x, y, z) => max((hypot(x, z) - 0.135 - y * 0.16 - g) * 0.95, abs(y - 0.17) - 0.17),
      [0, 0.17, 0],
      0.28,
    );
  s.layer(alongY, {
    relief: (x, y, z) =>
      -max(0, 1 - abs((((atan2(x, z) / (2 * PI)) * 11 + 11) % 1) - 0.5) / 0.05) * -0.007 +
      splinter('y', 0.006)(x, y, z),
    reliefMax: 0.008,
  }).add(subtract(wall(0), place(wall(-0.02), [0, 0.03, 0])));
  const iron = s.layer(M.rust);
  for (const y of [0.05, 0.29])
    iron.add(
      intersect(subtract(wall(0.009), wall(-0.004)), box([0, y, 0], [0.4, 0.016, 0.4], 0.003)),
      undefined,
      0,
    );
  iron.add(
    intersect(place(torus([0, 0, 0], 0.188, 0.007), [0, 0.32, 0], [1.05, 0, 0]), halfSpace([0, -1, 0], -0.3)),
    undefined,
    0,
  );
  s.layer(vary(M.stone, { color: hex('#2f2b2b') }), {
    relief: (x, y, z) => fbm(x * 20, y * 20, z * 20, 3) * 0.03,
    reliefMax: 0.03,
  }).add(cylinder([0, 0.2, 0], 0.145, 0.04, 0.02));
  return done('bucket', s, [-0.24, -0.01, -0.24], [0.24, 0.52, 0.24], 0.0085, 2200);
}

function sack(): Sculpt {
  const s = new Sculptor();
  s.layer(M.sackcloth, {
    relief: (x, y, z) =>
      sin(atan2(x, z) * 8 + y * 13) * 0.012 * min(1, y * 3) +
      noise3(x * 6, y * 6, z * 6) * 0.03 +
      sin(y * 60 + x * 8) * 0.0025,
    reliefMax: 0.035,
  })
    .add(ellipsoid([0, 0.2, 0], [0.31, 0.24, 0.25]), undefined, 0.05)
    .add(ellipsoid([0.05, 0.42, 0.01], [0.19, 0.18, 0.16]), undefined, 0.12)
    .add(capsule([0.06, 0.55, 0.01], [0.075, 0.6, 0.02], 0.055, 0.05), undefined, 0.06)
    .add(ellipsoid([0.085, 0.68, 0.025], [0.115, 0.06, 0.095]), undefined, 0.03);
  const rope = s.layer(vary(M.sackcloth, { color: hex('#9a7f52') }), {
    relief: (x, y, z) => sin(atan2(x - 0.07, z) * 22 + y * 200) * 0.003,
    reliefMax: 0.003,
  });
  rope
    .add(torus([0.07, 0.6, 0.015], 0.06, 0.014), undefined, 0)
    .add(torus([0.072, 0.622, 0.017], 0.059, 0.013), undefined, 0);
  return done('sack', s, [-0.38, -0.04, -0.33], [0.38, 0.8, 0.33], 0.012, 2600);
}

function shovel(): Sculpt {
  const s = new Sculptor();
  s.layer(alongY, { relief: splinter('y', 0.005), reliefMax: 0.005 }).add(
    capsule([0, 0.36, 0], [0, 1.3, 0.02], 0.02, 0.018),
  );
  s.layer(alongX).add(capsule([-0.075, 1.32, 0.02], [0.075, 1.32, 0.02], 0.019));
  const blade = shape(
    (x, y, z) => {
      const w = 0.125 * (y < 0.12 ? Math.sqrt(max(0.02, y / 0.12)) : 1);
      const curve = x * x * 1.7 + (y - 0.2) ** 2 * 0.35;
      return max(abs(z + 0.012 - curve) - 0.007, abs(x) - w, abs(y - 0.18) - 0.18) * 0.85;
    },
    [0, 0.18, 0],
    0.27,
  );
  s.layer(vary(M.iron, { wear: 1 }))
    .add(blade)
    .add(capsule([0, 0.33, 0], [0, 0.5, 0.003], 0.027, 0.024), undefined, 0.03);
  return done('shovel', s, [-0.15, -0.02, -0.06], [0.15, 1.36, 0.08], 0.0085, 1600);
}

function ropeCoil(): Sculpt {
  const s = new Sculptor();
  const l = s.layer(vary(M.sackcloth, { color: hex('#8d7347') }), {
    relief: (x, y, z) => sin(atan2(x, z) * 58 + y * 160 + hypot(x, z) * 90) * 0.0055,
    reliefMax: 0.006,
  });
  for (let i = 0; i < 4; i++) {
    l.add(
      place(
        torus([0, 0, 0], 0.215 - (i % 2) * 0.012, 0.03),
        [0.006 * i, 0.03 + i * 0.05, -0.005 * i],
        [0.03 * (i % 2 ? 1 : -1), 0, 0.03],
      ),
      undefined,
      0.004,
    );
    if (i < 3) l.add(torus([0, 0.035 + i * 0.05, 0], 0.155, 0.029), undefined, 0.004);
  }
  l.add(capsule([0.2, 0.03, 0.05], [0.36, 0.026, 0.17], 0.028), undefined, 0.01).add(
    capsule([0.36, 0.026, 0.17], [0.4, 0.026, 0.3], 0.028, 0.024),
    undefined,
    0.02,
  );
  return done('ropeCoil', s, [-0.29, -0.02, -0.29], [0.46, 0.26, 0.36], 0.0095, 2000);
}

function bones(): Sculpt {
  const s = new Sculptor();
  const l = s.layer(M.bone, {
    relief: (x, y, z) => fbm(x * 22, y * 22, z * 22, 3) * 0.006,
    reliefMax: 0.006,
  });
  // Skull on its side
  l.add(ellipsoid([0, 0.085, 0], [0.085, 0.083, 0.102]), undefined, 0.02)
    .add(ellipsoid([0.006, 0.05, 0.082], [0.05, 0.04, 0.045]), undefined, 0.03)
    .cut(ellipsoid([0.035, 0.078, 0.092], [0.021, 0.02, 0.03]))
    .cut(ellipsoid([-0.032, 0.078, 0.094], [0.021, 0.02, 0.03]))
    .cut(ellipsoid([0.002, 0.052, 0.128], [0.011, 0.014, 0.02]));
  const long = (a: V, b: V, r: number): void => {
    l.add(capsule(a, b, r, r * 0.92), undefined, 0.012);
    for (const p of [a, b])
      for (const k of [-1, 1])
        l.add(sphere([p[0] + k * r * 0.9, p[1] + 0.004, p[2]], r * 1.35), undefined, 0.012);
  };
  long([0.16, 0.024, -0.15], [0.44, 0.026, 0.03], 0.018);
  long([0.2, 0.022, 0.12], [0.36, 0.03, -0.16], 0.015);
  long([-0.2, 0.02, 0.14], [-0.05, 0.022, 0.27], 0.013);
  for (let i = 0; i < 4; i++)
    l.add(
      intersect(
        place(
          torus([0, 0, 0], 0.12 - i * 0.008, 0.0095),
          [-0.27 + i * 0.012, 0.01, -0.12 + i * 0.055],
          [PI / 2 - 0.15, 0, 0.1],
        ),
        halfSpace([0, -1, 0], 0.01),
      ),
      undefined,
      0,
    );
  return done('bones', s, [-0.44, -0.02, -0.26], [0.5, 0.2, 0.33], 0.0075, 1900);
}

function post(): Sculpt {
  const s = new Sculptor();
  const w = 0.165;
  s.layer(M.oldWood, {
    relief: (x, y, z) => {
      const crack = max(0, 1 - abs(noise3(x * 7, y * 0.55, z * 7)) / 0.05) * 0.022;
      return fbm(x * 13, y * 1.6, z * 13, 4) * 0.045 + crack;
    },
    reliefMax: 0.05,
  }).add(box([0, 1.6, 0], [w, 1.62, w], 0.03));
  const iron = s.layer(M.rust, {
    relief: (x, y, z) => fbm(x * 8, y * 8, z * 8, 2) * 0.008,
    reliefMax: 0.008,
  });
  for (const y of [0.26, 2.72]) {
    iron.add(shell(box([0, y, 0], [w + 0.012, 0.06, w + 0.012], 0.02), 0.012), undefined, 0);
    for (const k of [-1, 1]) {
      iron.add(sphere([k * 0.09, y, w + 0.026], 0.021), undefined, 0);
      iron.add(sphere([w + 0.026, y, k * 0.09], 0.021), undefined, 0);
      iron.add(sphere([-w - 0.026, y, k * 0.09], 0.021), undefined, 0);
    }
  }
  s.layer(M.stone, { relief: (x, y, z) => fbm(x * 8, y * 8, z * 8, 4) * 0.05, reliefMax: 0.04 })
    .add(box([0.0, 0.03, 0.0], [0.27, 0.09, 0.26], 0.05), undefined, 0)
    .add(sphere([0.24, 0.05, 0.17], 0.1), undefined, 0.03)
    .add(sphere([-0.22, 0.04, 0.2], 0.09), undefined, 0.03);
  return done('post', s, [-0.36, -0.08, -0.34], [0.36, 3.26, 0.34], 0.0185, 2800);
}

function beam(): Sculpt {
  const s = new Sculptor();
  s.layer(oldX, {
    relief: (x, y, z) => {
      const crack = max(0, 1 - abs(noise3(x * 0.6, y * 8, z * 8)) / 0.05) * 0.02;
      return fbm(x * 1.6, y * 13, z * 13, 4) * 0.045 + crack;
    },
    reliefMax: 0.05,
  }).add(box([0, 0, 0], [1.9, 0.16, 0.165], 0.03));
  const iron = s.layer(M.rust);
  for (const x of [-1.48, 1.48]) {
    iron.add(shell(box([x, 0, 0], [0.06, 0.17, 0.175], 0.02), 0.012), undefined, 0);
    iron.add(sphere([x, 0.07, 0.195], 0.02), undefined, 0).add(sphere([x, -0.07, 0.195], 0.02), undefined, 0);
  }
  return done('beam', s, [-1.97, -0.23, -0.24], [1.97, 0.23, 0.25], 0.0185, 2500);
}

function brace(): Sculpt {
  const s = new Sculptor();
  s.layer(oldX, { relief: (x, y, z) => fbm(x * 2, y * 14, z * 14, 3) * 0.03, reliefMax: 0.03 }).add(
    place(box([0, 0, 0], [0.72, 0.085, 0.085], 0.02), [0, 0, 0], [0, 0, -0.76]),
  );
  const iron = s.layer(M.rust);
  for (const k of [-1, 1]) {
    iron.add(
      place(shell(box([0, 0, 0], [0.04, 0.09, 0.09], 0.014), 0.01), [k * 0.4, -k * 0.38, 0], [0, 0, -0.76]),
      undefined,
      0,
    );
  }
  return done('brace', s, [-0.68, -0.66, -0.14], [0.68, 0.66, 0.14], 0.0175, 1500);
}

/** Hangs from a hook. The origin is the hook. */
function lantern(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(vary(M.iron, { wear: 0.9 }));
  iron
    .add(place(torus([0, 0, 0], 0.034, 0.0075), [0, -0.034, 0], [PI / 2, 0, 0]), undefined, 0)
    .add(
      shape(
        (x, y, z) => max((hypot(x, z) - max(0.02, 0.105 + (-0.11 - y) * 1.1)) * 0.7, y + 0.075, -0.125 - y),
        [0, -0.1, 0],
        0.14,
      ),
      undefined,
      0,
    )
    .add(cylinder([0, -0.132, 0], 0.105, 0.011, 0.004), undefined, 0)
    .add(cylinder([0, -0.372, 0], 0.108, 0.017, 0.006), undefined, 0)
    .add(cylinder([0, -0.396, 0], 0.075, 0.012, 0.004), undefined, 0)
    .add(torus([0, -0.255, 0], 0.099, 0.0065), undefined, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    iron.add(
      capsule([sin(a) * 0.092, -0.135, cos(a) * 0.092], [sin(a) * 0.096, -0.365, cos(a) * 0.096], 0.008),
      undefined,
      0,
    );
  }
  s.layer(vary(M.flame, { glow: 6 })).add(capsule([0, -0.31, 0], [0, -0.215, 0], 0.038, 0.012));
  s.layer(M.brass).add(cylinder([0, -0.345, 0], 0.045, 0.02, 0.006));
  return done('lantern', s, [-0.125, -0.42, -0.125], [0.125, 0.02, 0.125], 0.0065, 1900);
}

/** Heavy double door with iron bands and a seal. */
function gate(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(21, 4);
  const wood = s.layer(vary(M.oldWood, { wear: 0.6 }), {
    relief: (x, y, z) =>
      fbm(x * 14, y * 1.7, z * 14, 4) * 0.03 + max(0, 1 - abs(noise3(x * 8, y * 0.7, z * 8)) / 0.05) * 0.014,
    reliefMax: 0.035,
  });
  for (let i = 0; i < 10; i++) {
    const x = -1.62 + i * 0.36;
    wood.add(plank([x, 1.45, 0], [0.172, 1.45 + r.range(-0.03, 0.02), 0.075], r), undefined, 0);
  }
  const iron = s.layer(M.rust, {
    relief: (x, y, z) => fbm(x * 7, y * 7, z * 7, 3) * 0.012,
    reliefMax: 0.012,
  });
  for (const y of [0.42, 1.45, 2.48]) {
    iron
      .add(box([-0.92, y, 0.085], [0.86, 0.085, 0.026], 0.012), undefined, 0)
      .add(box([0.92, y, 0.085], [0.86, 0.085, 0.026], 0.012), undefined, 0);
    for (let i = 0; i < 10; i++) iron.add(sphere([-1.62 + i * 0.36, y, 0.118], 0.03), undefined, 0);
  }
  for (const x of [-0.055, 0.055]) iron.add(box([x, 1.45, 0.09], [0.042, 1.42, 0.022], 0.01), undefined, 0);
  for (const k of [-1, 1]) {
    iron.add(
      place(torus([0, 0, 0], 0.13, 0.021), [k * 0.32, 1.12, 0.15], [PI / 2 - 0.12, 0, 0]),
      undefined,
      0,
    );
    iron.add(sphere([k * 0.32, 1.255, 0.125], 0.045), undefined, 0);
  }
  // The seal that keeps the way closed until the room is won
  s.layer(M.brass, { relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.008, reliefMax: 0.008 })
    .add(place(cylinder([0, 0, 0], 0.27, 0.03, 0.01), [0, 1.86, 0.13], [PI / 2, 0, 0]), undefined, 0)
    .cut(place(torus([0, 0.03, 0], 0.215, 0.018), [0, 1.86, 0.13], [PI / 2, 0, 0]));
  s.layer(vary(M.curseEye, { glow: 1.4 }))
    .add(
      place(
        extrude(
          [
            [0, -0.15],
            [0.055, 0],
            [0, 0.15],
            [-0.055, 0],
          ],
          0.012,
        ),
        [0, 1.86, 0.162],
      ),
      undefined,
      0,
    )
    .add(place(torus([0, 0, 0], 0.215, 0.011), [0, 1.86, 0.158], [PI / 2, 0, 0]), undefined, 0);
  return done('gate', s, [-1.9, -0.08, -0.14], [1.9, 3.0, 0.22], 0.02, 6500);
}

function bars(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(vary(M.rust, { wear: 0.7 }), {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.014,
    reliefMax: 0.014,
  });
  for (let i = 0; i < 9; i++) {
    const x = -1.6 + i * 0.4;
    iron.add(box([x, 1.45, 0], [0.036, 1.5, 0.036], 0.01), undefined, 0);
    iron.add(
      shape(
        (px, y, z) => max(abs(px - x), abs(z)) * 0.8 - max(0, (y + 0.02) * 0.28) + (y > 0.2 ? 1 : 0),
        [x, 0.08, 0],
        0.12,
      ),
      undefined,
      0,
    );
  }
  for (const y of [0.4, 1.25, 2.1, 2.85]) {
    iron.add(box([0, y, 0], [1.76, 0.048, 0.022], 0.008), undefined, 0);
    for (let i = 0; i < 9; i++) iron.add(sphere([-1.6 + i * 0.4, y, 0.04], 0.027), undefined, 0);
  }
  return done('bars', s, [-1.85, -0.06, -0.09], [1.85, 3.0, 0.1], 0.016, 3000);
}

function oreVein(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(33, 5);
  const rockLayer = s.layer(vary(M.stone, { color: hex('#3f393c') }), {
    relief: (x, y, z) => fbm(x * 6, y * 6, z * 6, 4) * 0.08,
    reliefMax: 0.06,
  });
  rockLayer
    .add(ellipsoid([0, 0, -0.08], [0.95, 0.62, 0.24]), undefined, 0.05)
    .add(ellipsoid([0.5, -0.4, -0.05], [0.4, 0.34, 0.2]), undefined, 0.1);
  const c = s.layer(M.crystal);
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const x = -0.75 + t * 1.45 + r.range(-0.07, 0.07);
    const y = 0.25 - t * 0.55 + sin(t * 9) * 0.12 + r.range(-0.07, 0.07);
    c.add(
      place(
        shard(r.range(0.03, 0.062), r.range(0.14, 0.34)),
        [x, y, 0.06],
        [PI / 2 + r.range(-0.6, 0.6), 0, r.range(-0.7, 0.7)],
      ),
      undefined,
      0,
    );
  }
  return done('oreVein', s, [-1.05, -0.8, -0.34], [1.05, 0.7, 0.5], 0.0165, 2600);
}

/** Wooden tie under the rails, half sunk into the gravel. Runs along x. */
function sleeper(): Sculpt {
  const s = new Sculptor();
  s.layer(oldX, {
    relief: (x, y, z) =>
      fbm(x * 2.4, y * 16, z * 16, 4) * 0.035 + max(0, 1 - abs(noise3(x * 1.2, y * 9, z * 9)) / 0.06) * 0.014,
    reliefMax: 0.04,
  }).add(box([0, 0, 0], [0.72, 0.06, 0.105], 0.022));
  const iron = s.layer(M.rust);
  for (const k of [-1, 1]) {
    iron.add(box([k * 0.42, 0.062, 0], [0.085, 0.012, 0.075], 0.006), undefined, 0);
    for (const j of [-1, 1]) iron.add(sphere([k * 0.42 + j * 0.06, 0.078, j * 0.045], 0.015), undefined, 0);
  }
  return done('sleeper', s, [-0.78, -0.1, -0.15], [0.78, 0.11, 0.15], 0.0125, 440);
}

const pebble = (name: string, seed: number): Sculpt => {
  const s = new Sculptor();
  const r = new Rng(seed, 4);
  let body: Shape = ellipsoid([0, 0.02, 0], [0.1, 0.075, 0.085]);
  for (let i = 0; i < 9; i++) {
    const n: V = [r.range(-1, 1), r.range(-0.4, 1), r.range(-1, 1)];
    body = intersect(body, halfSpace(n, r.range(0.052, 0.078)));
  }
  s.layer(M.stone, { relief: (x, y, z) => fbm(x * 22, y * 22, z * 22, 3) * 0.012, reliefMax: 0.01 }).add(
    body,
    undefined,
    0,
  );
  return done(name, s, [-0.12, -0.08, -0.12], [0.12, 0.12, 0.12], 0.014, 90);
};

/** A splinter of the floor that jumps up where the ground breaks. Seen by the hundred, so it has to be light. */
function fang(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 4);
  let body: Shape = ellipsoid([0, -0.1, 0], [0.42, 0.75, 0.38]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r.range(-0.3, 0.3);
    body = intersect(body, halfSpace([Math.sin(a), r.range(0.3, 0.5), Math.cos(a)], r.range(0.2, 0.27)));
  }
  s.layer(M.stone, { relief: (x, y, z) => fbm(x * 9, y * 5, z * 9, 3) * 0.05, reliefMax: 0.05 }).add(
    body,
    undefined,
    0,
  );
  return done('fang', s, [-0.5, -0.95, -0.5], [0.5, 0.8, 0.5], 0.05, 130);
}

export const MODELS = {
  sleeper,
  fang,
  pebbleA: () => pebble('pebbleA', 5),
  pebbleB: () => pebble('pebbleB', 12),
  pebbleC: () => pebble('pebbleC', 23),
  crate,
  barrel,
  mineCart,
  rideCart,
  wreckCart,
  crystals,
  bucket,
  sack,
  shovel,
  ropeCoil,
  bones,
  post,
  beam,
  brace,
  lantern,
  gate,
  bars,
  oreVein,
  rockA: () => rock('rockA', 3, [0.52, 0.42, 0.46], 9),
  rockB: () => rock('rockB', 17, [0.44, 0.52, 0.42], 11),
  rockC: () => rock('rockC', 29, [0.42, 0.28, 0.36], 8),
};
