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
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, cos, hypot, max, min, sin, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});

const woodX = vary(M.wood, { grain: 'x' });
const oldX = vary(M.oldWood, { grain: 'x' });
const oldZ = vary(M.oldWood, { grain: 'z' });
const tin = vary(M.steel, { color: hex('#8b8f8e'), wear: 0.8, crease: 0.9 });
const wax = material('#cdbd97', { rough: 0.55, glow: 0.12, wear: 0.2, crease: 0.4, vary: 0.2 });
const grain =
  (axis: 'x' | 'y' | 'z', k: number) =>
  (x: number, y: number, z: number): number => {
    const [u, v, w] = axis === 'x' ? [y, z, x] : axis === 'z' ? [x, y, z] : [x, z, y];
    return fbm(u * 24, v * 24, w * 2.2, 3) * k;
  };
const rough =
  (f: number, k: number) =>
  (x: number, y: number, z: number): number =>
    fbm(x * f, y * f, z * f, 4) * k;

/** A crooked post with two boards. Which way leads where is told by the map, not by the paint. */
function signpost(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, { relief: grain('y', 0.022), reliefMax: 0.024 }).add(
    place(box([0, 0.95, 0], [0.065, 1, 0.06], 0.02), [0, 0, 0], [0.03, 0.2, 0.05]),
  );
  const arrow = (dir: number, w: number, h: number): Shape =>
    extrude(
      (
        [
          [-w * 0.55, -h],
          [w * 0.75, -h * 0.92],
          [w, 0],
          [w * 0.72, h],
          [-w * 0.6, h * 0.9],
          [-w * 0.52, 0.1 * h],
        ] as const
      ).map(([x, y]) => [x * dir, y] as const),
      0.024,
    );
  const boards = s.layer(woodX, { relief: grain('x', 0.012), reliefMax: 0.014 });
  boards
    .add(place(arrow(1, 0.52, 0.12), [0.02, 1.62, 0.09], [-0.12, 0.16, 0.07]), undefined, 0)
    .add(place(arrow(-1, 0.46, 0.105), [-0.06, 1.28, 0.09], [-0.1, -0.22, 0.05]), undefined, 0);
  const paint = s.layer(material('#cbbd9c', { rough: 0.95, detail: 'wood', wear: 0.4, crease: 0.6 }));
  const mark = (at: V, rot: V, parts: readonly (readonly [number, number, number, number])[]): void => {
    for (const [x0, y0, x1, y1] of parts)
      paint.add(place(capsule([x0, y0, 0.026], [x1, y1, 0.026], 0.011), at, rot), undefined, 0);
  };
  mark(
    [0.02, 1.62, 0.09],
    [-0.12, 0.16, 0.07],
    [
      [-0.16, -0.05, 0.02, 0.05],
      [-0.16, 0.05, 0.02, -0.05],
      [0.14, 0.05, 0.14, -0.05],
      [0.24, 0.05, 0.24, -0.05],
    ],
  );
  mark(
    [-0.06, 1.28, 0.09],
    [-0.1, -0.22, 0.05],
    [
      [0.1, -0.05, 0.1, 0.05],
      [0.1, 0.05, 0, -0.02],
      [0, -0.02, -0.1, 0.05],
      [-0.1, 0.05, -0.1, -0.05],
    ],
  );
  s.layer(M.rust)
    .add(sphere([0.02, 1.64, 0.13], 0.022), undefined, 0)
    .add(sphere([-0.03, 1.3, 0.13], 0.022), undefined, 0)
    .add(sphere([0.0, 1.27, 0.13], 0.016), undefined, 0);
  s.layer(vary(M.sackcloth, { color: hex('#9a7f52') }))
    .add(place(torus([0, 0, 0], 0.092, 0.017), [0, 1.46, 0], [0.05, 0, 0.1]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.092, 0.017), [0, 1.43, 0], [-0.03, 0, 0.02]), undefined, 0);
  const stones = s.layer(M.stone, { relief: rough(9, 0.04), reliefMax: 0.03 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    stones.add(ellipsoid([sin(a) * 0.17, 0.05, cos(a) * 0.16], [0.11, 0.085, 0.1]), undefined, 0.02);
  }
  return done('signpost', s, [-0.62, -0.05, -0.32], [0.64, 1.98, 0.34], 0.0135, 2600);
}

/** Loose stones that block a passage from wall to wall. */
function rubble(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(61, 2);
  const stone = s.layer(M.stone, {
    relief: (x, y, z) => fbm(x * 5, y * 5, z * 5, 4) * 0.08 + abs(noise3(x * 3, y * 3, z * 3)) * 0.05,
    reliefMax: 0.09,
  });
  for (let i = 0; i < 34; i++) {
    const row = i < 11 ? 0 : i < 20 ? 1 : i < 28 ? 2 : 3;
    const size = r.range(0.24, 0.42) * (1 - row * 0.09);
    const x = r.range(-1.75, 1.75);
    const y = 0.2 + row * 0.5 + r.range(-0.08, 0.12);
    const z = r.range(-0.36, 0.42) * (1 - row * 0.2);
    let body: Shape = ellipsoid([0, 0, 0], [size, size * r.range(0.68, 0.95), size * r.range(0.75, 1)]);
    for (let k = 0; k < 6; k++)
      body = intersect(
        body,
        halfSpace([r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)], size * r.range(0.56, 0.82)),
      );
    stone.add(place(body, [x, y, z], [r.range(-1, 1), r.range(0, 3), r.range(-1, 1)]), undefined, 0.01);
  }
  // Large blocks behind, so nobody can look through the pile.
  for (const [x, y, w, h] of [
    [-1.15, 0.55, 0.72, 0.68],
    [0.05, 0.75, 0.78, 0.88],
    [1.15, 0.6, 0.74, 0.72],
    [-0.5, 1.4, 0.66, 0.46],
    [0.6, 1.45, 0.62, 0.42],
  ])
    stone.add(
      place(
        intersect(ellipsoid([0, 0, 0], [w, h, 0.44]), box([0, 0, 0], [w * 0.86, h * 0.84, 0.34], 0.1)),
        [x, y, -0.08],
        [0, r.range(-0.2, 0.2), r.range(-0.4, 0.4)],
      ),
      undefined,
      0.01,
    );
  // Splintered timber, and a little of the curse seeping through.
  s.layer(oldX, { relief: grain('x', 0.03), reliefMax: 0.03 })
    .add(place(box([0, 0, 0], [1.1, 0.1, 0.1], 0.03), [-0.4, 1.15, 0.36], [0.1, 0.12, 0.42]), undefined, 0)
    .add(place(box([0, 0, 0], [0.8, 0.09, 0.09], 0.03), [0.85, 0.75, 0.4], [0, -0.2, -0.6]), undefined, 0);
  const glow = s.layer(vary(M.crystal, { glow: 1.6 }));
  for (const [x, y, z] of [
    [-0.72, 0.62, 0.42],
    [0.22, 0.98, 0.36],
    [0.62, 1.42, 0.24],
    [-0.2, 1.62, 0.18],
  ])
    glow.add(ellipsoid([x, y, z], [0.09, 0.06, 0.05]), undefined, 0);
  return done('rubble', s, [-2.15, -0.12, -0.85], [2.15, 2.3, 0.95], 0.031, 5600);
}

/** What fell off the ceiling long ago: a flat heap that everybody simply walks over. */
function stones(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(83, 2);
  const stone = s.layer(M.stone, {
    relief: (x, y, z) => fbm(x * 6, y * 6, z * 6, 4) * 0.04,
    reliefMax: 0.045,
  });
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const d = 0.17 * i ** 0.62;
    const size = r.range(0.1, 0.17) * (1 - i * 0.045);
    let body: Shape = ellipsoid([0, 0, 0], [size, size * r.range(0.6, 0.8), size * r.range(0.75, 1)]);
    for (let k = 0; k < 5; k++)
      body = intersect(
        body,
        halfSpace([r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)], size * r.range(0.6, 0.85)),
      );
    const at: [number, number, number] = [Math.sin(a) * d, size * (i < 2 ? 0.7 : 0.35), Math.cos(a) * d];
    stone.add(place(body, at, [r.range(-0.6, 0.6), a, r.range(-0.6, 0.6)]), undefined, 0.01);
  }
  return done('stones', s, [-0.95, -0.08, -0.95], [0.95, 0.4, 0.95], 0.017, 1100);
}

function cot(): Sculpt {
  const s = new Sculptor();
  const frame = s.layer(vary(oldX, { wear: 0.7 }), { relief: grain('x', 0.014), reliefMax: 0.016 });
  frame
    .add(box([0, 0.3, 0.4], [0.94, 0.06, 0.035], 0.012), undefined, 0)
    .add(box([0, 0.3, -0.4], [0.94, 0.06, 0.035], 0.012), undefined, 0);
  const ends = s.layer(vary(oldZ, { wear: 0.7 }), { relief: grain('z', 0.014), reliefMax: 0.016 });
  ends
    .add(box([-0.92, 0.52, 0], [0.035, 0.09, 0.4], 0.012), undefined, 0)
    .add(box([-0.92, 0.33, 0], [0.03, 0.05, 0.4], 0.012), undefined, 0)
    .add(box([0.92, 0.33, 0], [0.03, 0.06, 0.4], 0.012), undefined, 0);
  const legs = s.layer(M.oldWood, { relief: grain('y', 0.012), reliefMax: 0.014 });
  for (const z of [-0.4, 0.4]) {
    legs.add(box([-0.92, 0.32, z], [0.048, 0.34, 0.048], 0.012), undefined, 0);
    legs.add(box([0.92, 0.24, z], [0.048, 0.26, 0.048], 0.012), undefined, 0);
  }
  s.layer(M.sackcloth, {
    relief: (x, y, z) => fbm(x * 5, y * 5, z * 5, 3) * 0.035 + sin(x * 21 + z * 4) * 0.004,
    reliefMax: 0.04,
  })
    .add(box([0, 0.38, 0], [0.88, 0.085, 0.36], 0.07))
    .add(ellipsoid([-0.68, 0.5, 0.02], [0.17, 0.08, 0.27]), undefined, 0.02);
  // The blanket lies as if somebody has just got up.
  s.layer(vary(M.ragsBlue, { color: hex('#4a2a26'), edge: hex('#7d5348') }), {
    relief: (x, y, z) => fbm(x * 6 + z * 3, y * 6, z * 7, 3) * 0.045 + sin(z * 24 + x * 7) * 0.007,
    reliefMax: 0.05,
  })
    .add(box([0.42, 0.45, 0.06], [0.46, 0.055, 0.4], 0.05))
    .add(capsule([-0.04, 0.5, -0.32], [0.05, 0.49, 0.4], 0.07, 0.05), undefined, 0.05)
    .add(box([0.5, 0.3, 0.44], [0.33, 0.17, 0.035], 0.03), undefined, 0.05);
  return done('cot', s, [-1.02, -0.03, -0.5], [1.02, 0.7, 0.54], 0.016, 3400);
}

function table(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 7);
  const top = s.layer(woodX, { relief: grain('x', 0.012), reliefMax: 0.014 });
  for (let i = 0; i < 5; i++)
    top.add(
      place(
        box([0, 0, 0], [0.82 + r.range(-0.03, 0.03), 0.028, 0.088], 0.01),
        [r.range(-0.02, 0.02), 0.76, -0.37 + i * 0.185],
        [0, r.range(-0.012, 0.012), r.range(-0.01, 0.01)],
      ),
      undefined,
      0,
    );
  const legs = s.layer(M.oldWood, { relief: grain('y', 0.014), reliefMax: 0.016 });
  for (const x of [-0.66, 0.66])
    for (const z of [-0.33, 0.33])
      legs.add(
        place(box([0, 0, 0], [0.045, 0.38, 0.045], 0.01), [x, 0.37, z], [z * 0.12, 0, -x * 0.1]),
        undefined,
        0,
      );
  s.layer(oldZ)
    .add(box([-0.62, 0.7, 0], [0.04, 0.04, 0.38], 0.01), undefined, 0)
    .add(box([0.62, 0.7, 0], [0.04, 0.04, 0.38], 0.01), undefined, 0);
  // What is left of the last meal
  s.layer(tin, { relief: rough(14, 0.004), reliefMax: 0.005 })
    .add(
      subtract(
        cylinder([0.32, 0.86, 0.08], 0.062, 0.075, 0.008),
        cylinder([0.32, 0.92, 0.08], 0.05, 0.075, 0.004),
      ),
    )
    .add(
      place(shell(torus([0, 0, 0], 0.045, 0.004), 0.004), [0.4, 0.86, 0.08], [PI / 2, 0, 0]),
      undefined,
      0.004,
    )
    .add(cylinder([-0.3, 0.798, 0.12], 0.15, 0.01, 0.006))
    .add(torus([-0.3, 0.81, 0.12], 0.145, 0.009), undefined, 0.01);
  s.layer(M.bone)
    .add(capsule([-0.36, 0.83, 0.1], [-0.22, 0.832, 0.16], 0.014, 0.011), undefined, 0.01)
    .add(sphere([-0.375, 0.835, 0.095], 0.022), undefined, 0.01);
  s.layer(wax)
    .add(capsule([0.02, 0.79, -0.16], [0.02, 0.9, -0.16], 0.036, 0.03))
    .add(ellipsoid([0.02, 0.795, -0.15], [0.075, 0.015, 0.065]), undefined, 0.02);
  s.layer(M.black).add(capsule([0.02, 0.91, -0.16], [0.028, 0.95, -0.155], 0.006));
  return done('table', s, [-0.92, -0.03, -0.52], [0.92, 0.98, 0.52], 0.0145, 3600);
}

function stool(): Sculpt {
  const s = new Sculptor();
  s.layer(woodX, { relief: grain('x', 0.012), reliefMax: 0.014 }).add(
    cylinder([0, 0.43, 0], 0.2, 0.032, 0.014),
  );
  const legs = s.layer(M.oldWood, { relief: grain('y', 0.01), reliefMax: 0.012 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4;
    legs.add(
      capsule([sin(a) * 0.11, 0.42, cos(a) * 0.11], [sin(a) * 0.2, 0, cos(a) * 0.2], 0.026, 0.022),
      undefined,
      0,
    );
  }
  return done('stool', s, [-0.25, -0.03, -0.25], [0.25, 0.49, 0.25], 0.0095, 1100);
}

/** Half a tree trunk to sit on. */
function bench(): Sculpt {
  const s = new Sculptor();
  s.layer(oldX, {
    relief: (x, y, z) => fbm(x * 2, y * 12, z * 12, 4) * 0.05 + sin(atan2(y - 0.2, z) * 13) * 0.007,
    reliefMax: 0.05,
  })
    .add(capsule([-0.62, 0.2, 0], [0.62, 0.22, 0], 0.19, 0.18))
    .cut(box([0, 0.5, 0], [1, 0.16, 0.4], 0.01))
    .cut(box([-0.85, 0.2, 0], [0.16, 0.4, 0.4], 0.01))
    .cut(box([0.86, 0.2, 0], [0.16, 0.4, 0.4], 0.01));
  s.layer(M.rags, { relief: rough(9, 0.02), reliefMax: 0.02 }).add(
    box([0.3, 0.335, 0.02], [0.2, 0.02, 0.21], 0.018),
  );
  return done('bench', s, [-0.74, -0.04, -0.24], [0.74, 0.42, 0.26], 0.0145, 1500);
}

/** A ring of stones with an iron fire basket. The fire itself is an effect. */
function campfire(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(77, 3);
  const stones = s.layer(M.stone, { relief: rough(6, 0.06), reliefMax: 0.05 });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * PI * 2 + r.range(-0.06, 0.06);
    const d = 0.74 + r.range(-0.03, 0.04);
    stones.add(
      place(
        box([0, 0, 0], [r.range(0.13, 0.18), r.range(0.09, 0.15), r.range(0.1, 0.14)], 0.06),
        [sin(a) * d, 0.09, cos(a) * d],
        [r.range(-0.2, 0.2), a + r.range(-0.2, 0.2), r.range(-0.2, 0.2)],
      ),
      undefined,
      0.015,
    );
  }
  s.layer(vary(M.stone, { color: hex('#201c1b'), vary: 0.5 }), {
    relief: rough(16, 0.04),
    reliefMax: 0.03,
  }).add(ellipsoid([0, 0.0, 0], [0.64, 0.1, 0.64]));
  const iron = s.layer(vary(M.iron, { wear: 0.8 }), { relief: rough(12, 0.007), reliefMax: 0.007 });
  const ring = (y: number, rad: number, t: number): void => {
    iron.add(torus([0, y, 0], rad, t), undefined, 0);
  };
  ring(0.6, 0.47, 0.026);
  ring(0.4, 0.4, 0.018);
  ring(0.24, 0.31, 0.02);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.2;
    const at = (d: number, y: number): V => [sin(a) * d, y, cos(a) * d];
    iron
      .add(capsule(at(0.2, 0.2), at(0.34, 0.28), 0.016), undefined, 0.01)
      .add(capsule(at(0.34, 0.28), at(0.47, 0.6), 0.017), undefined, 0.01)
      .add(capsule(at(0.47, 0.6), at(0.545, 0.74), 0.018, 0.007), undefined, 0.01);
    if (i % 2 === 0) iron.add(capsule(at(0.3, 0.26), at(0.44, 0.01), 0.026, 0.03), undefined, 0.02);
  }
  const logs = s.layer(vary(M.oldWood, { color: hex('#1d1512'), edge: hex('#5b4032') }), {
    relief: (x, y, z) => fbm(x * 15, y * 15, z * 15, 3) * 0.03,
    reliefMax: 0.03,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    logs.add(
      capsule(
        [sin(a) * 0.36, 0.38, cos(a) * 0.36],
        [sin(a + 2.4) * 0.14, 0.62, cos(a + 2.4) * 0.14],
        0.062,
        0.05,
      ),
      undefined,
      0.01,
    );
  }
  return done('campfire', s, [-0.96, -0.08, -0.96], [0.96, 0.8, 0.96], 0.0175, 5200);
}

/** Glowing coals in the basket. Only visible while the fire burns. */
function embers(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(8, 8);
  const coal = s.layer(vary(M.flame, { color: hex('#ff5a1c'), glow: 1.7 }), {
    relief: rough(14, 0.03),
    reliefMax: 0.03,
  });
  for (let i = 0; i < 16; i++) {
    const a = r.range(0, PI * 2);
    const d = Math.sqrt(r.range(0, 1)) * 0.3;
    coal.add(
      ellipsoid([sin(a) * d, 0.4 + r.range(-0.03, 0.05), cos(a) * d], [0.1, 0.07, 0.09]),
      undefined,
      0.02,
    );
  }
  return done('embers', s, [-0.46, 0.26, -0.46], [0.46, 0.58, 0.46], 0.016, 900);
}

/** The lid is a model of its own, so it can open. Hinges are at z -0.31, y 0.44. */
const chestParts = (rich: boolean): { body: () => Sculpt; lid: () => Sculpt } => {
  const w = rich ? 0.6 : 0.52;
  const d = rich ? 0.36 : 0.32;
  const h = 0.44;
  const trim = rich ? vary(M.brass, { color: hex('#a87a34') }) : M.rust;
  const wood = rich
    ? vary(woodX, { color: hex('#43201a'), edge: hex('#8a5342'), vary: 0.45 })
    : vary(woodX, { wear: 0.6 });
  const name = rich ? 'strongbox' : 'chest';
  return {
    body: () => {
      const s = new Sculptor();
      s.layer(wood, {
        relief: (x, y, z) =>
          grain('x', 0.012)(x, y, z) - max(0, 1 - abs(((y + 0.02) % 0.14) - 0.07) / 0.008) * 0.01,
        reliefMax: 0.014,
      })
        .add(box([0, h / 2 + 0.03, 0], [w, h / 2 - 0.03, d], 0.02))
        .cut(box([0, h, 0], [w - 0.05, h - 0.12, d - 0.05], 0.01));
      s.layer(M.black).add(box([0, 0.12, 0], [w - 0.05, 0.02, d - 0.05], 0.004));
      const iron = s.layer(trim, { relief: rough(11, 0.008), reliefMax: 0.008 });
      const skin = subtract(
        box([0, h / 2 + 0.02, 0], [w + 0.022, h / 2, d + 0.022], 0.02),
        box([0, h / 2 + 0.02, 0], [w - 0.03, h, d - 0.03], 0.01),
      );
      for (const x of [-w, w])
        iron.add(intersect(skin, box([x, 0.2, 0], [0.075, 1, 1], 0.004)), undefined, 0);
      iron
        .add(intersect(skin, box([0, 0.02, 0], [1, 0.055, 1], 0.004)), undefined, 0)
        .add(intersect(skin, box([0, h, 0], [1, 0.05, 1], 0.004)), undefined, 0);
      for (const x of [-0.2, 0.2])
        iron.add(intersect(skin, box([x, 0.2, 0], [0.04, 1, 1], 0.004)), undefined, 0);
      const studs = s.layer(vary(trim, { wear: 1 }));
      for (const x of [-w + 0.02, -0.2, 0.2, w - 0.02])
        for (const y of [0.06, h - 0.02]) studs.add(sphere([x, y, d + 0.026], 0.018), undefined, 0);
      // Lock
      s.layer(rich ? M.gold : M.iron)
        .add(box([0, h - 0.07, d + 0.03], [0.075, 0.075, 0.018], 0.012), undefined, 0)
        .cut(capsule([0, h - 0.055, d + 0.05], [0, h - 0.095, d + 0.05], 0.013));
      for (const k of [-1, 1])
        iron.add(
          place(torus([0, 0, 0], 0.075, 0.013), [k * (w + 0.035), 0.25, 0], [0.15, 0, PI / 2]),
          undefined,
          0,
        );
      return done(name, s, [-w - 0.1, -0.03, -d - 0.06], [w + 0.1, h + 0.06, d + 0.08], 0.0125, 3000);
    },
    lid: () => {
      const s = new Sculptor();
      const arch = (g: number): Shape =>
        shape(
          (x, y, z) => max(hypot(z - d, (y + 0.06) * 1.15) - d - g - 0.02, -y, abs(x) - w - g),
          [0, 0.1, d],
          w + 0.3,
        );
      s.layer(wood, {
        relief: (x, y, z) =>
          grain('x', 0.012)(x, y, z) -
          max(0, 1 - abs(((atan2(y + 0.06, z - d) * 3.2 + 10) % 1) - 0.5) / 0.05) * 0.012,
        reliefMax: 0.014,
      })
        .add(arch(0))
        .cut(place(arch(-0.05), [0, -0.03, 0]));
      const iron = s.layer(trim, { relief: rough(11, 0.008), reliefMax: 0.008 });
      const skin = subtract(arch(0.022), arch(-0.03));
      for (const x of [-w, -0.2, 0.2, w])
        iron.add(intersect(skin, box([x, 0.1, d], [abs(x) > 0.3 ? 0.075 : 0.04, 1, 1], 0.004)), undefined, 0);
      iron.add(intersect(skin, box([0, 0.02, d], [1, 0.045, 1], 0.004)), undefined, 0);
      s.layer(rich ? M.gold : M.iron).add(
        box([0, -0.01, 2 * d + 0.045], [0.045, 0.085, 0.016], 0.01),
        undefined,
        0,
      );
      if (rich)
        s.layer(vary(M.crystal, { color: hex('#7d0f14'), edge: hex('#ff8a70'), glow: 0.6 })).add(
          ellipsoid([0, 0.33 * (d / 0.36), d + 0.04], [0.06, 0.035, 0.045]),
        );
      return done(`${name}Lid`, s, [-w - 0.06, -0.12, -0.06], [w + 0.06, 0.42, 2 * d + 0.1], 0.0125, 2400);
    },
  };
};
const plain = chestParts(false);
const rich = chestParts(true);

/** Gold in an open chest. */
function treasure(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(14, 6);
  const gold = s.layer(vary(M.gold, { glow: 0.12 }));
  gold.add(ellipsoid([0, 0.22, 0], [0.4, 0.1, 0.22]), undefined, 0.02);
  for (let i = 0; i < 46; i++) {
    const x = r.range(-0.4, 0.4);
    const z = r.range(-0.22, 0.22);
    const y = 0.31 - x * x * 0.42 - z * z * 1.3 + r.range(-0.01, 0.02);
    gold.add(
      place(cylinder([0, 0, 0], 0.038, 0.007, 0.004), [x, y, z], [r.range(-0.7, 0.7), 0, r.range(-0.7, 0.7)]),
      undefined,
      0,
    );
  }
  return done('treasure', s, [-0.48, 0.1, -0.3], [0.48, 0.4, 0.3], 0.0095, 1900);
}

/** A few coins on the ground: two small stacks and what has rolled away from them. */
function coins(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(3, 5);
  // Deep yellow of its own: gold has to look like gold in blue light too.
  const gold = s.layer(
    vary(M.gold, {
      color: hex('#c47a04'),
      edge: hex('#ffb820'),
      metal: 0.2,
      rough: 0.5,
      glow: 0.8,
      wear: 0.4,
    }),
  );
  const coin = (x: number, y: number, z: number, tilt: number): void => {
    // The raised rim makes it a coin from every side
    gold.add(
      place(cylinder([0, 0, 0], 0.052, 0.009, 0.004), [x, y, z], [tilt, r.range(0, 6), tilt * 0.6]),
      undefined,
      0,
    );
    gold.cut(place(cylinder([0, 0.0125, 0], 0.037, 0.006, 0.002), [x, y, z], [tilt, 0, tilt * 0.6]));
  };
  for (let i = 0; i < 4; i++)
    coin(-0.035 + r.range(-0.012, 0.012), 0.014 + i * 0.021, -0.02 + r.range(-0.012, 0.012), 0);
  for (let i = 0; i < 2; i++) coin(0.075 + r.range(-0.014, 0.014), 0.014 + i * 0.021, 0.02, 0);
  coin(-0.06, 0.026, 0.085, 0.42);
  coin(0.14, 0.014, -0.09, 0);
  coin(-0.165, 0.014, 0.05, 0);
  coin(0.06, 0.014, 0.15, 0);
  return done('coins', s, [-0.24, -0.02, -0.24], [0.24, 0.14, 0.24], 0.007, 1100);
}

/** What a beaten enemy leaves behind: rivets, a buckle and a bent plate. Good iron, somebody can use it. */
function scrap(): Sculpt {
  const s = new Sculptor();
  // Bright and cold, or nobody sees it on the ground.
  const steel = s.layer(
    vary(M.steel, { color: hex('#8fa3b8'), edge: hex('#eef6ff'), metal: 0.3, rough: 0.42, glow: 0.35 }),
  );
  steel
    .add(
      place(box([0, 0, 0], [0.085, 0.009, 0.06], 0.006), [-0.03, 0.045, 0.01], [0.32, 0.5, 0.2]),
      undefined,
      0,
    )
    .add(
      place(box([0, 0, 0], [0.05, 0.009, 0.045], 0.006), [0.06, 0.055, -0.035], [-0.5, -0.4, -0.35]),
      undefined,
      0,
    );
  steel.cut(place(cylinder([0, 0, 0], 0.012, 0.03, 0.002), [-0.075, 0.05, 0.03], [0.32, 0.5, 0.2]));
  // A nut, a bolt, and a ring of mail
  const nut = shape(
    (x, y, z) => {
      const a = atan2(z, x);
      const six = hypot(x, z) * Math.cos(((((a / (PI / 3)) % 1) + 1.5) % 1) * (PI / 3) - PI / 6);
      return max(six - 0.034, 0.017 - hypot(x, z), Math.abs(y) - 0.014) * 0.9;
    },
    [0, 0, 0],
    0.045,
  );
  s.layer(vary(M.brass, { color: hex('#b8823a'), edge: hex('#ffd98a'), metal: 0.3, glow: 0.35 }))
    .add(place(nut, [0.09, 0.02, 0.075], [0.25, 0.3, 0]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.036, 0.008), [-0.1, 0.022, -0.075], [0.3, 0, 0.2]), undefined, 0);
  const bolt = s.layer(vary(M.steel, { glow: 0.3, metal: 0.35 }));
  bolt
    .add(capsule([-0.02, 0.018, 0.115], [0.05, 0.026, 0.1], 0.0095), undefined, 0)
    .add(
      place(cylinder([0, 0, 0], 0.021, 0.0085, 0.003), [-0.028, 0.018, 0.117], [0, 0.2, PI / 2]),
      undefined,
      0,
    )
    .add(capsule([0.13, 0.016, -0.02], [0.14, 0.017, -0.09], 0.008), undefined, 0);
  return done('scrap', s, [-0.17, -0.02, -0.15], [0.17, 0.13, 0.16], 0.0062, 900);
}

/** The heart of a strong enemy: a stone of light held by three claws of steel. */
function core(): Sculpt {
  const s = new Sculptor();
  const facets = shape(
    (x, y, z) => {
      const a = atan2(z, x);
      const eight = hypot(x, z) * Math.cos(((((a / (PI / 4)) % 1) + 1.5) % 1) * (PI / 4) - PI / 8);
      const v = y - 0.13;
      return max(eight + Math.abs(v) * 0.62 - 0.062, Math.abs(v) - 0.075) * 0.8;
    },
    [0, 0.13, 0],
    0.1,
  );
  s.layer(vary(M.crystal, { color: hex('#1fb8a2'), edge: hex('#a8fff0'), glow: 1.5, vary: 0.3 })).add(facets);
  const claw = s.layer(vary(M.darkSteel, { edge: hex('#dfe8f0'), glow: 0.1 }));
  claw
    .add(torus([0, 0.045, 0], 0.048, 0.0105), undefined, 0)
    .add(torus([0, 0.13, 0], 0.079, 0.0065), undefined, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4;
    const at = (r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];
    claw
      .add(capsule(at(0.052, 0.02), at(0.086, 0.09), 0.0095, 0.0085), undefined, 0.006)
      .add(capsule(at(0.086, 0.09), at(0.08, 0.17), 0.0085, 0.0065), undefined, 0.006)
      .add(capsule(at(0.08, 0.17), at(0.04, 0.215), 0.0065, 0.003), undefined, 0.006);
  }
  return done('core', s, [-0.11, -0.01, -0.11], [0.11, 0.24, 0.11], 0.006, 900);
}

/** The lever turns around the x axis at y 0.42. */
function leverBase(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, { relief: grain('y', 0.016), reliefMax: 0.018 })
    .add(box([-0.15, 0.3, 0], [0.055, 0.32, 0.17], 0.015), undefined, 0)
    .add(box([0.15, 0.3, 0], [0.055, 0.32, 0.17], 0.015), undefined, 0);
  s.layer(oldZ, { relief: grain('z', 0.016), reliefMax: 0.018 }).add(
    box([0, 0.05, 0], [0.24, 0.055, 0.4], 0.015),
  );
  const iron = s.layer(M.rust, { relief: rough(10, 0.008), reliefMax: 0.008 });
  iron
    .add(capsule([-0.26, 0.42, 0], [0.26, 0.42, 0], 0.036), undefined, 0)
    .add(place(cylinder([0, 0, 0], 0.09, 0.02, 0.006), [-0.215, 0.42, 0], [0, 0, PI / 2]), undefined, 0)
    .add(place(cylinder([0, 0, 0], 0.09, 0.02, 0.006), [0.215, 0.42, 0], [0, 0, PI / 2]), undefined, 0);
  const cog = shape(
    (x, y, z) => {
      const a = atan2(y - 0.42, z);
      return max((hypot(y - 0.42, z) - 0.15 - (sin(a * 10) > 0 ? 0.02 : -0.012)) * 0.8, abs(x) - 0.03);
    },
    [0, 0.42, 0],
    0.18,
  );
  iron.add(cog, undefined, 0);
  // Chain that disappears in the ground
  for (let i = 0; i < 6; i++)
    iron.add(
      place(
        torus([0, 0, 0], 0.034, 0.011),
        [0.06, 0.4 - i * 0.052, 0.17 + i * 0.012],
        [i % 2 ? PI / 2 : 0, 0, PI / 2],
      ),
      undefined,
      0,
    );
  return done('leverBase', s, [-0.31, -0.04, -0.45], [0.31, 0.66, 0.45], 0.0115, 2600);
}

function leverArm(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.iron, { wear: 0.9 }))
    .add(capsule([0, 0, 0], [0, 0.62, 0], 0.03, 0.025))
    .add(sphere([0, 0, 0], 0.062), undefined, 0.02);
  s.layer(vary(M.redCloth, { edge: hex('#d0564a') }), {
    relief: (_x, y) => sin(y * 170) * 0.004,
    reliefMax: 0.004,
  }).add(capsule([0, 0.63, 0], [0, 0.85, 0], 0.042, 0.04));
  s.layer(M.brass)
    .add(sphere([0, 0.91, 0], 0.056))
    .add(torus([0, 0.61, 0], 0.042, 0.012), undefined, 0);
  return done('leverArm', s, [-0.1, -0.09, -0.1], [0.1, 1.0, 0.1], 0.009, 1300);
}

const gem = (): Shape =>
  extrude(
    [
      [0, -0.3],
      [0.12, -0.05],
      [0.1, 0.12],
      [0, 0.26],
      [-0.1, 0.12],
      [-0.12, -0.05],
    ],
    0.085,
    0.14,
  );

/** Hangs in front of a door, one for each strong enemy: a bound crystal on a chain. The origin is its middle. */
function sealGem(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.crystal, { glow: 2.4 }), { relief: rough(9, 0.012), reliefMax: 0.012 }).add(gem());
  const iron = s.layer(vary(M.iron, { wear: 0.8 }));
  iron
    .add(place(torus([0, 0, 0], 0.135, 0.018), [0, 0.02, 0], [0.1, 0, 0.12]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.115, 0.016), [0, -0.13, 0], [-0.1, 0, -0.1]), undefined, 0)
    .add(capsule([-0.13, 0.02, 0.03], [0, 0.3, 0], 0.016), undefined, 0.01)
    .add(capsule([0.13, 0.02, 0.03], [0, 0.3, 0], 0.016), undefined, 0.01);
  for (let i = 0; i < 6; i++)
    iron.add(
      place(torus([0, 0, 0], 0.036, 0.011), [0, 0.34 + i * 0.055, 0], [PI / 2, (i % 2) * (PI / 2), 0]),
      undefined,
      0,
    );
  return done('sealGem', s, [-0.2, -0.34, -0.2], [0.2, 0.7, 0.2], 0.0105, 1900);
}

/** The same crystal, larger and free. It floats above its stone until somebody breaks it. */
function sealHeart(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.crystal, { glow: 2.2 }), { relief: rough(9, 0.014), reliefMax: 0.014 })
    .add(gem())
    .add(place(gem(), [0, 0, 0], [0, PI / 2, 0]), undefined, 0.02);
  return done('sealHeart', s, [-0.2, -0.34, -0.2], [0.2, 0.32, 0.2], 0.0105, 1500);
}

/** An old grindstone turned altar, chained to the ground. */
function sealStone(): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(M.stone, { relief: rough(6, 0.045), reliefMax: 0.04 });
  stone
    .add(cylinder([0, 0.1, 0], 0.56, 0.12, 0.04), undefined, 0)
    .add(cylinder([0, 0.32, 0], 0.42, 0.14, 0.05), undefined, 0)
    .add(cylinder([0, 0.52, 0], 0.47, 0.08, 0.03), undefined, 0)
    .cut(cylinder([0, 0.62, 0], 0.27, 0.06, 0.02));
  s.layer(vary(M.crystal, { glow: 1.8 }))
    .add(torus([0, 0.565, 0], 0.27, 0.02), undefined, 0)
    .add(ellipsoid([0, 0.55, 0], [0.2, 0.02, 0.2]), undefined, 0);
  const iron = s.layer(M.rust, { relief: rough(11, 0.007), reliefMax: 0.007 });
  iron.add(shell(cylinder([0, 0.32, 0], 0.435, 0.045, 0.01), 0.016), undefined, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    const [dx, dz] = [sin(a), cos(a)];
    iron.add(
      capsule([dx * 0.95, -0.04, dz * 0.95], [dx * 0.93, 0.13, dz * 0.93], 0.036, 0.045),
      undefined,
      0,
    );
    iron.add(sphere([dx * 0.45, 0.32, dz * 0.45], 0.05), undefined, 0);
    for (let k = 0; k < 9; k++) {
      const t = (k + 0.5) / 9;
      const d = 0.47 + t * 0.45;
      iron.add(
        place(
          torus([0, 0, 0], 0.036, 0.012),
          [dx * d, 0.32 - t * 0.2 - sin(t * PI) * 0.07, dz * d],
          [k % 2 ? PI / 2 : 0.4, a, 0],
        ),
        undefined,
        0,
      );
    }
  }
  return done('sealStone', s, [-0.8, -0.06, -0.8], [0.8, 0.66, 0.8], 0.0155, 4200);
}

/** Flat stones with candle stumps: somebody has remembered. A keepsake lies on top, at y 0.34. */
function cairn(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(19, 9);
  const stone = s.layer(M.stone, { relief: rough(6, 0.05), reliefMax: 0.04 });
  stone
    .add(place(box([0, 0, 0], [0.42, 0.075, 0.3], 0.05), [0, 0.07, 0], [0.02, 0.2, 0.02]), undefined, 0)
    .add(
      place(box([0, 0, 0], [0.34, 0.06, 0.25], 0.045), [0.02, 0.19, -0.01], [-0.02, -0.15, 0.03]),
      undefined,
      0,
    )
    .add(place(box([0, 0, 0], [0.29, 0.045, 0.22], 0.035), [0, 0.29, 0], [0, 0.08, 0]), undefined, 0);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.5;
    stone.add(ellipsoid([sin(a) * 0.47, 0.03, cos(a) * 0.37], [0.1, 0.07, 0.09]), undefined, 0.01);
  }
  const candle = s.layer(wax);
  const flame = s.layer(vary(M.flame, { glow: 8 }));
  for (const [x, z, h] of [
    [-0.43, 0.2, 0.17],
    [-0.36, 0.31, 0.11],
    [0.44, 0.16, 0.2],
  ]) {
    candle
      .add(capsule([x, 0.03, z], [x, h, z], 0.036, 0.03), undefined, 0)
      .add(ellipsoid([x + r.range(-0.02, 0.02), 0.03, z + 0.01], [0.075, 0.025, 0.07]), undefined, 0.03);
    flame.add(capsule([x, h + 0.045, z], [x, h + 0.095, z], 0.018, 0.005), undefined, 0);
  }
  return done('cairn', s, [-0.6, -0.04, -0.5], [0.6, 0.37, 0.52], 0.0125, 2800);
}

/** Small things are shown larger than life, or nobody would recognise them from above. */
const keep = (
  name: string,
  size: number,
  build: (s: Sculptor) => void,
  half: V = [0.3, 0.3, 0.3],
): (() => Sculpt) => {
  return () => {
    const s = new Sculptor();
    build(s);
    return done(name, s, [-half[0], -0.04, -half[2]], [half[0], half[1] * 2, half[2]], size, 1500);
  };
};

const keepLamp = keep(
  'keepLamp',
  0.0085,
  (s) => {
    s.layer(vary(M.brass, { wear: 0.9 }))
      .add(cylinder([0, 0.05, 0], 0.13, 0.045, 0.015))
      .add(cylinder([0, 0.35, 0], 0.1, 0.02, 0.008))
      .add(cylinder([0, 0.4, 0], 0.055, 0.035, 0.012), undefined, 0.02)
      .add(place(torus([0, 0, 0], 0.085, 0.01), [0, 0.47, 0], [PI / 2, 0.4, 0]), undefined, 0);
    const cage = s.layer(M.iron);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2;
      cage.add(
        capsule([sin(a) * 0.105, 0.08, cos(a) * 0.105], [sin(a) * 0.09, 0.34, cos(a) * 0.09], 0.009),
        undefined,
        0,
      );
    }
    s.layer(material('#20262b', { rough: 0.15, wear: 0.4, edge: hex('#7e8c97'), crease: 0.2 })).add(
      cylinder([0, 0.21, 0], 0.075, 0.13, 0.03),
    );
  },
  [0.16, 0.3, 0.16],
);

const keepWhistle = keep(
  'keepWhistle',
  0.0075,
  (s) => {
    s.layer(tin)
      .add(place(cylinder([0, 0, 0], 0.09, 0.055, 0.012), [0.1, 0.1, 0], [PI / 2, 0, 0]))
      .add(box([-0.1, 0.155, 0], [0.13, 0.03, 0.05], 0.014), undefined, 0.02)
      .cut(box([0.0, 0.19, 0], [0.025, 0.05, 0.04], 0.004));
    s.layer(M.black).add(sphere([0.1, 0.12, 0.03], 0.05));
    const cord = s.layer(vary(M.redCloth, { wear: 0.2 }));
    const p: V[] = [
      [0.18, 0.15, 0],
      [0.23, 0.03, 0.08],
      [0.1, 0.015, 0.18],
      [-0.1, 0.015, 0.17],
      [-0.2, 0.015, 0.08],
      [-0.14, 0.015, -0.08],
    ];
    for (let i = 0; i < p.length - 1; i++) cord.add(capsule(p[i], p[i + 1], 0.013), undefined, 0.012);
  },
  [0.27, 0.13, 0.22],
);

/** A watch that is always six minutes fast. */
const keepWatch = keep(
  'keepWatch',
  0.0068,
  (s) => {
    const at = (p: Shape): Shape => place(p, [-0.03, 0.07, 0], [0.3, 0.2, 0]);
    s.layer(vary(M.gold, { wear: 0.8 }))
      .add(
        at(subtract(cylinder([0, 0, 0], 0.135, 0.032, 0.02), cylinder([0, 0.03, 0], 0.112, 0.02, 0.004))),
        undefined,
        0,
      )
      .add(at(place(torus([0, 0, 0], 0.03, 0.009), [0, 0, -0.17], [0, 0, 0])), undefined, 0)
      .add(
        at(place(cylinder([0, 0, 0], 0.018, 0.018, 0.006), [0, 0, -0.14], [PI / 2, 0, 0])),
        undefined,
        0.004,
      );
    s.layer(
      material('#e6dcc0', { rough: 0.4, glow: 0.12, edge: hex('#fffbe8'), crease: 0.3, vary: 0.1 }),
    ).add(at(cylinder([0, 0.008, 0], 0.113, 0.006, 0.002)), undefined, 0);
    const ink = s.layer(M.black);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      const r = i % 3 ? 0.094 : 0.088;
      ink.add(
        at(
          capsule(
            [sin(a) * r, 0.016, cos(a) * r],
            [sin(a) * 0.1, 0.016, cos(a) * 0.1],
            i % 3 ? 0.004 : 0.0062,
          ),
        ),
        undefined,
        0,
      );
    }
    ink
      .add(at(capsule([0, 0.018, 0], [0.05, 0.018, -0.03], 0.0065)), undefined, 0)
      .add(at(capsule([0, 0.018, 0], [0.02, 0.018, 0.08], 0.005)), undefined, 0);
    const chain = s.layer(M.brass);
    for (let i = 0; i < 9; i++) {
      const a = -1.9 + i * 0.32;
      chain.add(
        place(
          torus([0, 0, 0], 0.016, 0.0055),
          [cos(a) * 0.21, 0.017, sin(a) * 0.19],
          [i % 2 ? 0.2 : PI / 2.4, -a, 0],
        ),
        undefined,
        0,
      );
    }
  },
  [0.26, 0.1, 0.25],
);

/** Ten names in the morning, ten in the evening. */
const keepBook = keep(
  'keepBook',
  0.0072,
  (s) => {
    const paper = material('#cdbf9b', { rough: 0.95, edge: hex('#f0e6ca'), crease: 0.7, vary: 0.25 });
    s.layer(M.darkLeather, { relief: rough(16, 0.006), reliefMax: 0.006 }).add(
      place(box([0, 0, 0], [0.25, 0.014, 0.18], 0.012), [0, 0.022, 0], [0, 0.15, 0]),
      undefined,
      0,
    );
    const page = (k: number): Shape =>
      place(
        shape(
          (x, y, z) => {
            const h = 0.035 + 0.016 * Math.sin(min(1, max(0, x / 0.23)) * PI * 0.8 + 0.5);
            return max(abs(y - h / 2) - h / 2, abs(x - 0.115) - 0.115, abs(z) - 0.16) * 0.85;
          },
          [0.115, 0.02, 0],
          0.22,
        ),
        [0, 0.03, 0],
        [0, 0.15 + (k < 0 ? PI : 0), 0],
      );
    s.layer(paper).add(page(1), undefined, 0).add(page(-1), undefined, 0);
    const ink = s.layer(M.black);
    for (const k of [-1, 1])
      for (let i = 0; i < 8; i++) {
        // On the last page there is only one word, again and again.
        const long = k < 0 ? 0.07 + ((i * 37) % 5) * 0.012 : 0.03;
        const z = -0.12 + i * 0.034;
        const x = k * 0.12;
        for (let w = 0; w < (k < 0 ? 1 : 2); w++) {
          const at = x + (k < 0 ? 0 : (w - 0.5) * 0.09);
          ink.add(
            place(capsule([at - long, 0.0805, z], [at + long, 0.0805, z], 0.0052), [0, 0, 0], [0, 0.15, 0]),
            undefined,
            0,
          );
        }
      }
    s.layer(M.redCloth).add(
      place(box([0.012, 0.086, 0.09], [0.012, 0.004, 0.13], 0.003), [0, 0, 0], [0, 0.15, 0]),
      undefined,
      0,
    );
  },
  [0.3, 0.07, 0.25],
);

/** Maren had it made, so that he would not forget what he goes home for. */
function keepPortrait(): Sculpt {
  const s = new Sculptor();
  const at = [0, 0.14, 0] as const;
  const turn = [-0.55, 0.15, 0.06] as const;
  const oval = (rx: number, ry: number, d: number): Shape => ellipsoid([0, 0, 0], [rx, ry, d]);
  s.layer(M.gold)
    .add(
      place(
        subtract(
          intersect(oval(0.13, 0.165, 0.2), box([0, 0, 0], [0.2, 0.2, 0.016], 0.006)),
          oval(0.103, 0.138, 0.3),
        ),
        at,
        turn,
      ),
      undefined,
      0,
    )
    .add(place(torus([0, 0, 0], 0.02, 0.007), [0.01, 0.29, -0.09], [PI / 2 - 0.5, 0, 0]), undefined, 0);
  s.layer(material('#28303c', { rough: 0.5 })).add(
    place(intersect(oval(0.11, 0.145, 0.2), box([0, 0, -0.006], [0.2, 0.2, 0.006], 0.002)), at, turn),
    undefined,
    0,
  );
  const pale = material('#a9bccb', { rough: 0.5, edge: hex('#e8f2f8') });
  s.layer(pale)
    .add(
      place(intersect(ellipsoid([0, 0.03, 0], [0.036, 0.05, 0.012]), halfSpace([0, 0, -1], 0)), at, turn),
      undefined,
      0.01,
    )
    .add(place(ellipsoid([0, -0.075, 0], [0.075, 0.05, 0.01]), at, turn), undefined, 0.02);
  s.layer(material('#d7e3ea', { rough: 0.8 }))
    .add(place(capsule([-0.04, 0.05, 0.002], [-0.05, -0.05, 0.002], 0.014, 0.012), at, turn), undefined, 0.01)
    .add(place(capsule([0.04, 0.05, 0.002], [0.05, -0.05, 0.002], 0.014, 0.012), at, turn), undefined, 0.01)
    .add(place(capsule([-0.03, 0.078, 0.002], [0.03, 0.078, 0.002], 0.016), at, turn), undefined, 0.01);
  s.layer(M.darkSteel).add(box([0, 0.02, -0.08], [0.07, 0.02, 0.05], 0.01), undefined, 0.01);
  return done('keepPortrait', s, [-0.2, -0.03, -0.2], [0.2, 0.34, 0.2], 0.0065, 1500);
}

const keepRing = keep(
  'keepRing',
  0.007,
  (s) => {
    s.layer(vary(M.gold, { glow: 0.25, wear: 0.9 })).add(
      place(torus([0, 0, 0], 0.095, 0.021), [0.0, 0.1, 0], [PI / 2 - 0.5, 0.35, 0]),
    );
    s.layer(vary(M.darkCloth, { color: hex('#3b3e55') }), { relief: rough(9, 0.03), reliefMax: 0.03 }).add(
      ellipsoid([0, 0.0, 0.0], [0.2, 0.05, 0.16]),
    );
  },
  [0.24, 0.13, 0.2],
);

const keepLetter = keep(
  'keepLetter',
  0.0075,
  (s) => {
    const paper = material('#c9b88f', {
      rough: 0.95,
      detail: 'cloth',
      edge: hex('#e9dcbc'),
      crease: 0.7,
      vary: 0.3,
    });
    s.layer(paper, { relief: (x, _y, z) => fbm(x * 9, 1, z * 9, 3) * 0.014, reliefMax: 0.014 })
      .add(place(box([0, 0, 0], [0.2, 0.012, 0.14], 0.008), [0, 0.03, 0], [0.03, 0.2, 0.02]))
      .add(
        place(box([0, 0, 0], [0.19, 0.01, 0.065], 0.006), [-0.02, 0.07, -0.07], [-0.5, 0.2, 0.02]),
        undefined,
        0,
      );
    const ink = s.layer(M.black);
    for (let i = 0; i < 4; i++)
      ink.add(
        place(
          capsule([-0.13, 0, 0], [0.12 - i * 0.03, 0, 0], 0.0065),
          [0, 0.046, 0.0 + i * 0.032],
          [0.03, 0.2, 0.02],
        ),
        undefined,
        0,
      );
    s.layer(vary(M.redCloth, { detail: 'none', rough: 0.4 })).add(
      ellipsoid([0.1, 0.05, 0.1], [0.032, 0.014, 0.032]),
    );
  },
  [0.25, 0.08, 0.2],
);

const keepPick = keep(
  'keepPick',
  0.0095,
  (s) => {
    s.layer(M.oldWood, { relief: grain('y', 0.01), reliefMax: 0.012 })
      .add(place(capsule([0, -0.02, 0], [0, 0.34, 0], 0.028, 0.032), [-0.18, 0.06, 0.1], [0, 0.5, -1.3]))
      .cut(place(box([0, 0, 0], [0.05, 0.03, 0.05], 0.004), [0.19, 0.15, -0.02], [0.3, 0.5, -0.8]));
    const iron = s.layer(M.rust, { relief: rough(12, 0.01), reliefMax: 0.01 });
    iron
      .add(
        place(box([0, 0, 0], [0.05, 0.055, 0.045], 0.012), [0.02, 0.1, -0.08], [0, 0.4, 0]),
        undefined,
        0.02,
      )
      .add(capsule([0.02, 0.1, -0.08], [0.23, 0.05, -0.18], 0.035, 0.009), undefined, 0.02)
      .add(capsule([0.02, 0.1, -0.08], [-0.16, 0.06, -0.04], 0.035, 0.022), undefined, 0.02);
  },
  [0.3, 0.14, 0.26],
);

const keepHammer = keep(
  'keepHammer',
  0.0105,
  (s) => {
    s.layer(M.darkLeather, { relief: (x) => sin(x * 120) * 0.004, reliefMax: 0.005 }).add(
      capsule([-0.36, 0.05, 0.12], [0.1, 0.1, 0.0], 0.028, 0.026),
    );
    s.layer(vary(M.darkSteel, { wear: 0.9 }), { relief: rough(10, 0.01), reliefMax: 0.01 })
      .add(place(box([0, 0, 0], [0.085, 0.085, 0.17], 0.025), [0.17, 0.1, -0.02], [0, 0.26, 0]))
      .add(place(box([0, 0, 0], [0.1, 0.1, 0.045], 0.02), [0.205, 0.1, 0.11], [0, 0.26, 0]), undefined, 0);
    s.layer(vary(M.curseEye, { glow: 1.6 }))
      .add(place(torus([0, 0, 0], 0.045, 0.008), [0.17, 0.188, -0.02], [0, 0, 0]), undefined, 0)
      .add(capsule([0.14, 0.188, -0.05], [0.2, 0.188, 0.01], 0.007), undefined, 0);
  },
  [0.42, 0.13, 0.26],
);

/** The shaft to the next layer: a square of timber around a hole, with a wheel that has stopped turning. */
function deepShaft(): Sculpt {
  const s = new Sculptor();
  const e = 1.62;
  const x = s.layer(oldX, { relief: grain('x', 0.03), reliefMax: 0.035 });
  const z = s.layer(oldZ, { relief: grain('z', 0.03), reliefMax: 0.035 });
  for (const k of [-1, 1])
    for (const [y, h] of [
      [0.12, 0.16],
      [0.42, 0.13],
    ]) {
      x.add(box([0, y, k * e], [e + 0.24, h, 0.15], 0.03), undefined, 0);
      z.add(box([k * e, y + 0.03, 0], [0.15, h, e + 0.2], 0.03), undefined, 0);
    }
  // A dark throat: walls that lead down are hinted at, the rest is night.
  s.layer(M.black).add(box([0, 0.03, 0], [e - 0.1, 0.02, e - 0.1], 0.005));
  const uprights = s.layer(M.oldWood, { relief: grain('y', 0.03), reliefMax: 0.035 });
  for (const k of [-1, 1])
    uprights.add(
      place(box([0, 0, 0], [0.13, 1.55, 0.13], 0.03), [k * 1.3, 1.5, -e], [0, 0, k * 0.11]),
      undefined,
      0,
    );
  x.add(box([0, 2.86, -e], [1.42, 0.13, 0.13], 0.03), undefined, 0);
  const iron = s.layer(M.rust, { relief: rough(9, 0.01), reliefMax: 0.01 });
  // The wheel hangs from the beam above the hole.
  const c: V = [0, 2.3, -e + 0.28];
  iron.add(place(torus([0, 0, 0], 0.5, 0.05), c, [PI / 2, 0, 0]), undefined, 0);
  iron.add(place(cylinder([0, 0, 0], 0.1, 0.11, 0.02), c, [PI / 2, 0, 0]), undefined, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI + 0.3;
    iron.add(
      capsule(
        [c[0] - cos(a) * 0.48, c[1] - sin(a) * 0.48, c[2]],
        [c[0] + cos(a) * 0.48, c[1] + sin(a) * 0.48, c[2]],
        0.028,
      ),
      undefined,
      0,
    );
  }
  for (let i = 0; i < 24; i++)
    iron.add(
      place(torus([0, 0, 0], 0.052, 0.016), [0.5, 2.25 - i * 0.092, c[2]], [PI / 2, (i % 2) * (PI / 2), 0]),
      undefined,
      0,
    );
  for (const kx of [-1, 1])
    for (const kz of [-1, 1]) iron.add(box([kx * e, 0.32, kz * e], [0.2, 0.26, 0.2], 0.02), undefined, 0);
  // The curse climbs up the edge.
  const glow = s.layer(vary(M.crystal, { glow: 1.5 }));
  const r = new Rng(44, 2);
  for (let i = 0; i < 26; i++) {
    const a = r.range(0, PI * 2);
    const rim = min(1 / max(abs(cos(a)), 1e-3), 1 / max(abs(sin(a)), 1e-3)) * (e - 0.17);
    glow.add(
      place(
        ellipsoid([0, 0, 0], [0.05, r.range(0.09, 0.22), 0.05]),
        [cos(a) * rim, 0.12, sin(a) * rim],
        [r.range(-0.5, 0.5), 0, r.range(-0.5, 0.5)],
      ),
      undefined,
      0,
    );
  }
  return done('deepShaft', s, [-2.0, -0.08, -2.0], [2.0, 3.15, 2.0], 0.029, 8500);
}

export const MODELS = {
  signpost,
  rubble,
  stones,
  cot,
  table,
  stool,
  bench,
  campfire,
  embers,
  chest: plain.body,
  chestLid: plain.lid,
  strongbox: rich.body,
  strongboxLid: rich.lid,
  treasure,
  coins,
  scrap,
  core,
  leverBase,
  leverArm,
  sealGem,
  sealHeart,
  sealStone,
  cairn,
  keepLamp,
  keepWhistle,
  keepWatch,
  keepPortrait,
  keepBook,
  keepRing,
  keepLetter,
  keepPick,
  keepHammer,
  deepShaft,
};
