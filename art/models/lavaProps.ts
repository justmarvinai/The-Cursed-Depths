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
  sphere,
  subtract,
  torus,
  type Vec3,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { boulder } from '../parts/frost.ts';
import {
  ASH,
  BASALT,
  CHARRED,
  COPPER,
  CRUST,
  column,
  cracks,
  FIREBRICK,
  flame,
  HOT,
  MELT,
  SCALED_IRON,
  under,
} from '../parts/lava.ts';

const { abs, cos, max, PI, sin } = Math;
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
const at = (s: Shape, x: number, z: number, y = 0): Shape => place(s, [x, y, z]);
/** Straight up, leaning to `a` by `lean`. */
const lean = (s: Shape, x: number, z: number, a: number, k: number, y = 0): Shape =>
  place(s, [x, y, z], [cos(a) * k, 0, -sin(a) * k]);

/** A group of basalt columns. The tall ones stand in the middle. */
function lavaColumns(name: string, seed: number, tall: number, rings: number, hot: boolean): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 9);
  const stone = s.layer(BASALT, rough(7, 0.022));
  const step = 0.31;
  for (let q = -rings; q <= rings; q++)
    for (let p = -rings; p <= rings; p++) {
      const x = (p + (q & 1) * 0.5) * step + r.range(-0.02, 0.02);
      const z = q * step * 0.87 + r.range(-0.02, 0.02);
      const d = Math.hypot(x, z);
      if (d > rings * step * 0.93) continue;
      const h = tall * max(0.14, 1 - (d / (rings * step + 0.12)) ** 1.6) * r.range(0.7, 1.12);
      stone.add(
        lean(column(step * 0.53, h, seed + p * 3.1 + q * 7.7), x, z, Math.atan2(x, z), d * 0.05),
        undefined,
        0,
      );
    }
  if (hot) s.layer(HOT).add(ellipsoid([0, -0.02, 0], [rings * step * 0.86, 0.16, rings * step * 0.82]));
  const w = rings * step + 0.24;
  return done(name, s, [-w, -0.1, -w], [w, tall * 1.2 + 0.1, w], 0.015, 2600);
}

function lavaRock(name: string, seed: number, size: V): Sculpt {
  const s = new Sculptor();
  const body = place(boulder(size, seed, 0.78, 20), [0, size[1] * 0.62, 0]);
  s.layer(BASALT, rough(6, 0.03))
    .add(body, undefined, 0)
    .add(place(boulder([0.2, 0.17, 0.19], seed + 3, 0.78, 14), [size[0] * 0.8, 0.1, 0.24]), undefined, 0)
    .add(place(boulder([0.15, 0.12, 0.16], seed + 8, 0.78, 14), [-size[0] * 0.7, 0.07, 0.32]), undefined, 0);
  s.layer(ASH, rough(9, 0.03)).add(
    ellipsoid([0, -0.05, 0.05], [size[0] * 1.15, 0.13, size[2] * 1.2]),
    undefined,
    0.04,
  );
  return done(
    name,
    s,
    [-size[0] - 0.36, -0.1, -size[2] - 0.32],
    [size[0] + 0.42, size[1] * 1.8, size[2] + 0.4],
    0.016,
    1900,
  );
}

/** Rock that has not cooled yet. The crust has burst, and one can look into it. */
function lavaEmber(): Sculpt {
  const s = new Sculptor();
  const parts = [
    place(boulder([0.46, 0.42, 0.42], 5, 0.86, 22), [0, 0.24, 0]),
    place(boulder([0.26, 0.3, 0.27], 9, 0.86, 18), [0.36, 0.14, 0.16]),
    place(boulder([0.24, 0.2, 0.23], 3, 0.86, 18), [-0.36, 0.1, 0.2]),
    place(boulder([0.2, 0.34, 0.2], 7, 0.84, 18), [-0.18, 0.4, -0.16]),
  ];
  const crust = s.layer(CRUST, cracks(0.22, 0.062, 0.2, 3));
  const melt = s.layer(HOT);
  for (const p of parts) {
    crust.add(p, undefined, 0.02);
    melt.add(under(p, 0.036), undefined, 0.02);
  }
  s.layer(ASH, rough(9, 0.03)).add(ellipsoid([0, -0.06, 0.02], [0.72, 0.12, 0.62]), undefined, 0.04);
  return done('lavaEmber', s, [-0.8, -0.1, -0.7], [0.82, 0.9, 0.72], 0.0135, 3000);
}

/** Ash that the wind has pushed against the foot of a wall. */
function lavaAsh(): Sculpt {
  const s = new Sculptor();
  s.layer(ASH, rough(3.5, 0.07))
    .add(ellipsoid([0, -0.04, 0], [1.05, 0.26, 0.5]), undefined, 0.1)
    .add(ellipsoid([0.42, -0.05, 0.22], [0.6, 0.17, 0.4]), undefined, 0.12)
    .add(ellipsoid([-0.5, -0.05, 0.16], [0.5, 0.14, 0.42]), undefined, 0.12);
  const r = new Rng(4, 2);
  const coal = s.layer(CHARRED);
  for (let i = 0; i < 7; i++)
    coal.add(
      at(
        boulder([r.range(0.03, 0.07), 0.04, r.range(0.03, 0.06)], i, 0.8, 10),
        r.range(-0.8, 0.8),
        r.range(0, 0.4),
        0.12,
      ),
      undefined,
      0,
    );
  return done('lavaAsh', s, [-1.2, -0.08, -0.65], [1.2, 0.34, 0.75], 0.024, 900);
}

/** A bowl of fire on three claws. */
function lavaBrazier(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(SCALED_IRON);
  const bowl = subtract(
    intersect(ellipsoid([0, 1.62, 0], [0.42, 0.36, 0.42]), halfSpace([0, 1, 0], 1.6)),
    ellipsoid([0, 1.66, 0], [0.37, 0.32, 0.37]),
  );
  iron
    .add(bowl, undefined, 0)
    .add(torus([0, 1.6, 0], 0.415, 0.03), undefined, 0.01)
    .add(cylinder([0, 1.22, 0], 0.09, 0.05, 0.02), undefined, 0.02)
    .add(cylinder([0, 0.74, 0], 0.045, 0.5, 0.02), undefined, 0.03)
    .add(torus([0, 0.76, 0], 0.075, 0.03), undefined, 0.02);
  const copper = s.layer(COPPER);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.5;
    const p = (d: number, y: number): Vec3 => [sin(a) * d, y, cos(a) * d];
    iron
      .add(capsule(p(0.03, 0.5), p(0.2, 0.34), 0.045, 0.038), undefined, 0.03)
      .add(capsule(p(0.2, 0.34), p(0.3, 0.05), 0.038, 0.045), undefined, 0.03)
      .add(capsule(p(0.3, 0.04), p(0.42, 0.02), 0.045, 0.014), undefined, 0.02);
    // Horns hold the bowl.
    copper
      .add(capsule(p(0.36, 1.36), p(0.52, 1.6), 0.03, 0.026), undefined, 0.02)
      .add(capsule(p(0.52, 1.6), p(0.44, 1.86), 0.026, 0.008), undefined, 0.02);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    copper.add(sphere([sin(a) * 0.43, 1.55, cos(a) * 0.43], 0.022), undefined, 0);
  }
  const r = new Rng(6, 2);
  const coal = s.layer(CHARRED);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const d = 0.07 * Math.sqrt(i);
    coal.add(
      place(
        boulder([0.075, 0.06, 0.07], i, 0.8, 12),
        [sin(a) * d, 1.6 + r.range(-0.02, 0.04), cos(a) * d],
        [i, i * 2, 0],
      ),
      undefined,
      0,
    );
  }
  s.layer(HOT).add(ellipsoid([0, 1.555, 0], [0.34, 0.075, 0.34]));
  s.layer(vary(M.flame, { glow: 3 }))
    .add(at(flame(0.1, 0.44, 1), 0.02, 0.02, 1.58), undefined, 0.03)
    .add(at(flame(0.075, 0.3, 4), -0.15, 0.06, 1.58), undefined, 0.03)
    .add(at(flame(0.07, 0.27, 7), 0.14, -0.1, 1.58), undefined, 0.03)
    .add(at(flame(0.05, 0.2, 9), 0.08, 0.17, 1.58), undefined, 0.03);
  return done('lavaBrazier', s, [-0.6, -0.04, -0.6], [0.6, 2.08, 0.6], 0.0125, 4200);
}

/** The ovens of the old smelters. Their mouth looks along +z. */
function lavaOven(): Sculpt {
  const s = new Sculptor();
  const mouth = cylinder([0, 0, 0], 0.42, 0.85, 0.01);
  const hole = place(mouth, [0, 0.86, 0.6], [PI / 2, 0, 0]);
  const low = box([0, 0.62, 0.5], [0.42, 0.26, 0.9], 0.02);
  const brick = s.layer(FIREBRICK, {
    relief: (x, y, z) => {
      // Courses of bricks: each one starts half a brick further.
      const row = Math.floor(y / 0.15);
      const along = Math.atan2(x, z + 0.4) * 1.05;
      const u = abs((((along / 0.34 + (row & 1) * 0.5) % 1) + 1) % 1) - 0.5;
      const joint = max(0, 1 - (0.5 - abs(u)) / 0.05, 1 - abs(((y / 0.15) % 1) - 0.5 - 0.0) / 0.06 - 0.4);
      return joint * 0.022 + fbm(x * 9, y * 9, z * 9, 3) * 0.012;
    },
    reliefMax: 0.04,
  });
  brick
    .add(cylinder([0, 0.95, -0.1], 0.98, 0.98, 0.09), undefined, 0.05)
    .add(ellipsoid([0, 1.9, -0.1], [0.96, 0.62, 0.94]), undefined, 0.09)
    .add(cylinder([0, 2.5, -0.12], 0.34, 0.42, 0.05), undefined, 0.06)
    .add(box([0, 0.16, 0.62], [0.72, 0.18, 0.44], 0.04), undefined, 0.02)
    .cut(hole)
    .cut(low)
    .cut(cylinder([0, 2.7, -0.12], 0.22, 0.5, 0.03));
  // The arch around the mouth
  const arch = s.layer(BASALT, rough(9, 0.012));
  for (let i = 0; i <= 8; i++) {
    const a = PI * (i / 8);
    arch.add(
      place(
        box([0, 0, 0], [0.105, 0.09, 0.13], 0.02),
        [cos(a) * 0.52, 0.88 + sin(a) * 0.52, 0.82],
        [0, 0, a - PI / 2],
      ),
      undefined,
      0,
    );
  }
  for (const x of [-0.52, 0.52])
    for (let i = 0; i < 3; i++)
      arch.add(box([x, 0.42 + i * 0.19, 0.82], [0.11, 0.085, 0.13], 0.02), undefined, 0);
  const band = s.layer(SCALED_IRON);
  for (const y of [1.55, 1.86])
    band.add(place(torus([0, 0, 0], y > 1.6 ? 0.965 : 0.985, 0.03), [0, y, -0.1]), undefined, 0);
  s.layer(COPPER)
    .add(place(torus([0, 0, 0], 0.35, 0.035), [0, 2.88, -0.12]), undefined, 0)
    .add(ellipsoid([0, 1.62, 0.86], [0.13, 0.16, 0.06]), undefined, 0.02)
    .cut(ellipsoid([0.05, 1.64, 0.93], [0.03, 0.026, 0.04]))
    .cut(ellipsoid([-0.05, 1.64, 0.93], [0.03, 0.026, 0.04]))
    .cut(ellipsoid([0, 1.545, 0.93], [0.06, 0.024, 0.04]));
  const r = new Rng(3, 8);
  const coal = s.layer(CHARRED);
  for (let i = 0; i < 16; i++)
    coal.add(
      place(
        boulder([0.09, 0.07, 0.08], i, 0.8, 12),
        [r.range(-0.36, 0.36), 0.42 + r.range(0, 0.07), r.range(-0.1, 0.72)],
        [i, i * 2, 0],
      ),
      undefined,
      0,
    );
  s.layer(vary(MELT, { glow: 0.8 }))
    .add(box([0, 0.4, 0.2], [0.42, 0.06, 0.5], 0.04))
    .add(ellipsoid([0, 0.84, -0.3], [0.44, 0.5, 0.1]), undefined, 0.05);
  s.layer(vary(M.flame, { glow: 2.2 }))
    .add(at(flame(0.12, 0.56, 2), -0.1, 0.1, 0.42), undefined, 0.04)
    .add(at(flame(0.1, 0.42, 5), 0.15, 0.2, 0.42), undefined, 0.04)
    .add(at(flame(0.07, 0.3, 8), -0.25, 0.36, 0.42), undefined, 0.04);
  s.layer(ASH, rough(8, 0.03)).add(ellipsoid([0.08, -0.03, 1.02], [0.66, 0.1, 0.36]), undefined, 0.05);
  return done('lavaOven', s, [-1.1, -0.06, -1.12], [1.1, 3.0, 1.4], 0.021, 5200);
}

/** Bars of the metal that the smelters poured here. The gold ones have been taken away long ago. */
function lavaIngots(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(SCALED_IRON, rough(14, 0.006));
  const copper = s.layer(COPPER, rough(14, 0.006));
  const bar = (x: number, y: number, z: number, turn: number): Shape =>
    place(
      intersect(
        box([0, 0, 0], [0.27, 0.06, 0.085], 0.014),
        intersect(halfSpace([0, 0.35, 1], 0.07), halfSpace([0, 0.35, -1], 0.07)),
      ),
      [x, y, z],
      [0, turn, 0],
    );
  for (let i = 0; i < 4; i++) iron.add(bar(-0.26 + (i & 1) * 0.55, 0.06, -0.18 + i * 0.115, 0), undefined, 0);
  for (let i = 0; i < 4; i++)
    (i === 1 ? copper : iron).add(bar(-0.24 + i * 0.17, 0.18, 0, PI / 2 + 0.05 * i), undefined, 0);
  copper.add(bar(-0.1, 0.3, -0.04, 0.2), undefined, 0).add(bar(0.05, 0.3, 0.13, -0.1), undefined, 0);
  iron.add(place(bar(0, 0, 0, 0), [0.5, 0.1, 0.24], [0.1, 0.9, 0.5]), undefined, 0);
  s.layer(M.gold).add(place(bar(0, 0, 0, 0), [0.12, 0.42, 0.02], [0, 0.6, 0]), undefined, 0);
  return done('lavaIngots', s, [-0.72, -0.04, -0.46], [0.86, 0.56, 0.52], 0.0115, 2400);
}

/** A stone table with four round hollows: the seals of the graves were poured here. */
function lavaMould(): Sculpt {
  const s = new Sculptor();
  const top = 0.62;
  const table = s.layer(BASALT, rough(8, 0.014));
  table
    .add(box([0, top - 0.09, 0], [0.8, 0.12, 0.48], 0.03), undefined, 0)
    .add(box([-0.52, 0.22, 0], [0.13, 0.26, 0.36], 0.04), undefined, 0.02)
    .add(box([0.52, 0.22, 0], [0.13, 0.26, 0.36], 0.04), undefined, 0.02);
  const gold = s.layer(vary(M.gold, { glow: 0.02 }));
  for (const [i, x] of [-0.56, -0.19, 0.18].entries()) {
    table.cut(cylinder([x, top + 0.02, -0.12], 0.135, 0.07, 0.01));
    if (i === 1) gold.add(cylinder([x, top - 0.035, -0.12], 0.13, 0.02, 0.006), undefined, 0);
  }
  table
    .cut(cylinder([0.55, top + 0.02, 0.02], 0.19, 0.075, 0.01))
    .cut(capsule([-0.7, top + 0.03, 0.2], [0.42, top + 0.03, 0.2], 0.035));
  for (const x of [-0.56, -0.19, 0.18]) table.cut(capsule([x, top + 0.03, 0], [x, top + 0.03, 0.2], 0.03));
  // A cross of thorns lies in each hollow, the sign of the seals.
  for (const x of [-0.56, 0.18])
    table
      .add(box([x, top - 0.03, -0.12], [0.012, 0.02, 0.1], 0.006), undefined, 0)
      .add(box([x, top - 0.03, -0.12], [0.1, 0.02, 0.012], 0.006), undefined, 0);
  s.layer(vary(M.gold, { glow: 0.03 })).add(
    capsule([-0.7, top - 0.0, 0.2], [0.1, top - 0.0, 0.2], 0.022),
    undefined,
    0,
  );
  s.layer(SCALED_IRON)
    .add(capsule([0.3, top + 0.06, 0.38], [0.86, top + 0.02, 0.24], 0.018), undefined, 0)
    .add(
      subtract(sphere([0.24, top + 0.06, 0.395], 0.085), sphere([0.24, top + 0.1, 0.395], 0.078)),
      undefined,
      0.01,
    );
  s.layer(ASH, rough(8, 0.03)).add(ellipsoid([0, -0.05, 0.1], [0.9, 0.11, 0.56]), undefined, 0.05);
  return done('lavaMould', s, [-0.98, -0.08, -0.62], [0.98, 0.84, 0.74], 0.0135, 3000);
}

function lavaAnvil(): Sculpt {
  const s = new Sculptor();
  s.layer(BASALT, rough(6, 0.03)).add(place(column(0.4, 0.5, 3), [0, 0, 0]), undefined, 0);
  const y = 0.72;
  s.layer(SCALED_IRON, rough(12, 0.006))
    .add(box([0, 0.54, 0], [0.26, 0.05, 0.17], 0.02), undefined, 0.02)
    .add(box([0, 0.64, 0], [0.13, 0.08, 0.09], 0.03), undefined, 0.05)
    .add(box([0.02, y + 0.06, 0], [0.32, 0.075, 0.125], 0.014), undefined, 0.03)
    .add(place(capsule([0, 0, 0], [-0.34, 0.05, 0], 0.085, 0.018), [-0.28, y + 0.06, 0]), undefined, 0.02);
  s.layer(M.oldWood).add(capsule([0.02, y + 0.19, 0.02], [0.5, y + 0.26, 0.2], 0.022), undefined, 0);
  s.layer(M.darkSteel).add(
    place(box([0, 0, 0], [0.07, 0.065, 0.13], 0.014), [0.02, y + 0.2, 0.02], [0, 0.36, 0.14]),
    undefined,
    0,
  );
  s.layer(HOT).add(
    place(box([0, 0, 0], [0.15, 0.016, 0.03], 0.01), [0.12, y + 0.15, -0.06], [0, 0.4, 0]),
    undefined,
    0,
  );
  return done('lavaAnvil', s, [-0.72, -0.06, -0.52], [0.62, 1.12, 0.52], 0.0125, 2600);
}

/** The great ladle. What is left in it has never gone cold. */
function lavaCrucible(): Sculpt {
  const s = new Sculptor();
  const wall = subtract(
    intersect(ellipsoid([0, 0.92, 0], [0.52, 0.72, 0.52]), halfSpace([0, 1, 0], 1.16)),
    ellipsoid([0, 1.0, 0], [0.44, 0.66, 0.44]),
  );
  s.layer(SCALED_IRON, rough(7, 0.014))
    .add(wall, undefined, 0)
    .add(torus([0, 1.14, 0], 0.485, 0.045), undefined, 0.02)
    .add(torus([0, 0.72, 0], 0.51, 0.03), undefined, 0.02)
    .add(place(capsule([0, 0, 0], [0, 0.02, 0.2], 0.07, 0.03), [0, 1.13, 0.46]), undefined, 0.05)
    .add(capsule([-0.5, 1.0, 0], [-0.74, 1.0, 0], 0.05), undefined, 0.02)
    .add(capsule([0.5, 1.0, 0], [0.74, 1.0, 0], 0.05), undefined, 0.02);
  const legs = s.layer(BASALT, rough(8, 0.02));
  for (const x of [-0.7, 0.7])
    legs
      .add(box([x, 0.48, 0], [0.1, 0.5, 0.16], 0.03), undefined, 0.02)
      .add(box([x, 0.07, 0], [0.15, 0.09, 0.3], 0.03), undefined, 0.03)
      .cut(cylinder([x, 1.04, 0], 0.001, 0.001, 0));
  const melt = s.layer(MELT, rough(9, 0.03));
  melt.add(cylinder([0, 1.04, 0], 0.46, 0.05, 0.02), undefined, 0.02);
  melt
    .add(capsule([0, 1.1, 0.56], [0.0, 0.66, 0.55], 0.032, 0.024), undefined, 0.05)
    .add(capsule([0, 0.66, 0.55], [0.01, 0.4, 0.55], 0.024, 0.036), undefined, 0.03);
  s.layer(CRUST, rough(10, 0.03))
    .add(place(boulder([0.18, 0.05, 0.15], 3, 0.85, 14), [-0.16, 1.08, -0.1]), undefined, 0)
    .add(place(boulder([0.12, 0.04, 0.16], 6, 0.85, 14), [0.2, 1.08, -0.02]), undefined, 0)
    .add(ellipsoid([0.02, 0.0, 0.56], [0.24, 0.05, 0.2]), undefined, 0.03);
  return done('lavaCrucible', s, [-0.96, -0.06, -0.66], [0.96, 1.36, 0.84], 0.0145, 3600);
}

/** Those who once ruled here had themselves carved: robes, a crown of horns, hands on a hammer. */
function lavaStatue(): Sculpt {
  const s = new Sculptor();
  // Paler than the rock behind it: one of these may move, so nobody should overlook them.
  const stone = s.layer(vary(BASALT, { color: hex('#8d7a70'), glow: 0.08 }), {
    relief: (x, y, z) =>
      fbm(x * 6, y * 6, z * 6, 3) * 0.022 +
      // Folds of the robe
      (y < 1.55 && y > 0.5 ? abs(sin(Math.atan2(x, z) * 11 + fbm(x * 2, y, z * 2, 2) * 3)) * 0.028 : 0),
    reliefMax: 0.05,
  });
  stone
    .add(box([0, 0.16, 0], [0.56, 0.18, 0.5], 0.03), undefined, 0)
    .add(box([0, 0.38, 0], [0.47, 0.07, 0.42], 0.03), undefined, 0)
    .add(capsule([0, 0.62, 0], [0, 1.5, 0], 0.36, 0.25), undefined, 0.06)
    .add(ellipsoid([0, 1.72, 0], [0.37, 0.3, 0.25]), undefined, 0.1)
    .add(ellipsoid([0.35, 1.86, 0], [0.18, 0.15, 0.19]), undefined, 0.05)
    .add(ellipsoid([-0.35, 1.86, 0], [0.18, 0.15, 0.19]), undefined, 0.05)
    .add(capsule([0.4, 1.78, 0.03], [0.34, 1.4, 0.24], 0.105, 0.09), undefined, 0.04)
    .add(capsule([-0.4, 1.78, 0.03], [-0.34, 1.4, 0.24], 0.105, 0.09), undefined, 0.04)
    .add(capsule([0.34, 1.4, 0.24], [0.05, 1.33, 0.42], 0.088, 0.075), undefined, 0.03)
    .add(capsule([-0.34, 1.4, 0.24], [-0.05, 1.25, 0.42], 0.088, 0.075), undefined, 0.03)
    // Hood with a face in the dark
    .add(ellipsoid([0, 2.14, 0], [0.2, 0.25, 0.22]), undefined, 0.05)
    .add(capsule([0, 2.0, -0.05], [0, 1.85, -0.03], 0.17, 0.24), undefined, 0.06)
    .cut(ellipsoid([0, 2.13, 0.17], [0.125, 0.17, 0.13]));
  for (const k of [-1, 1])
    stone
      .add(capsule([k * 0.14, 2.28, 0], [k * 0.3, 2.44, 0], 0.06, 0.045), undefined, 0.03)
      .add(capsule([k * 0.3, 2.44, 0], [k * 0.29, 2.68, 0.03], 0.045, 0.012), undefined, 0.02);
  s.layer(CHARRED)
    .add(ellipsoid([0, 2.13, 0.08], [0.105, 0.15, 0.09]), undefined, 0.01)
    .cut(ellipsoid([0.043, 2.155, 0.165], [0.03, 0.022, 0.05]))
    .cut(ellipsoid([-0.043, 2.155, 0.165], [0.03, 0.022, 0.05]));
  const iron = s.layer(SCALED_IRON);
  iron
    .add(capsule([0, 0.46, 0.46], [0, 1.52, 0.46], 0.034), undefined, 0)
    .add(box([0, 0.6, 0.46], [0.21, 0.13, 0.12], 0.025), undefined, 0.01)
    .add(sphere([0, 1.55, 0.46], 0.055), undefined, 0.01);
  s.layer(COPPER)
    .add(torus([0, 2.24, 0], 0.2, 0.022), undefined, 0)
    .add(cylinder([0, 1.72, 0.25], 0.085, 0.02, 0.01), undefined, 0)
    .add(box([0, 0.6, 0.585], [0.13, 0.05, 0.012], 0.01), undefined, 0);
  s.layer(vary(MELT, { glow: 1.6 }))
    .add(sphere([0.042, 2.152, 0.145], 0.021))
    .add(sphere([-0.042, 2.152, 0.145], 0.021));
  return done('lavaStatue', s, [-0.72, -0.04, -0.62], [0.72, 2.8, 0.72], 0.0175, 5200);
}

/** Somebody who turned to ash while praying. */
function lavaKneeler(): Sculpt {
  const s = new Sculptor();
  const ash = s.layer(CHARRED, {
    relief: (x, y, z) => fbm(x * 13, y * 9, z * 13, 4) * 0.035 + max(0, fbm(x * 5, y * 5, z * 5, 2)) * 0.03,
    reliefMax: 0.05,
  });
  ash
    .add(ellipsoid([0, 0.3, -0.12], [0.25, 0.22, 0.27]), undefined, 0.05)
    .add(capsule([0, 0.42, -0.1], [0, 0.82, 0.05], 0.19, 0.18), undefined, 0.07)
    .add(ellipsoid([0, 0.88, 0.05], [0.25, 0.13, 0.16]), undefined, 0.05)
    .add(ellipsoid([0, 1.08, 0.17], [0.125, 0.15, 0.14]), undefined, 0.04)
    .add(capsule([0.13, 0.24, 0.1], [0.14, 0.12, -0.3], 0.11, 0.08), undefined, 0.05)
    .add(capsule([-0.13, 0.24, 0.1], [-0.14, 0.12, -0.3], 0.11, 0.08), undefined, 0.05)
    .add(capsule([0.13, 0.3, -0.05], [0.14, 0.13, 0.26], 0.12, 0.09), undefined, 0.05)
    .add(capsule([-0.13, 0.3, -0.05], [-0.14, 0.13, 0.26], 0.12, 0.09), undefined, 0.05)
    .add(capsule([0.25, 0.86, 0.06], [0.24, 0.6, 0.26], 0.075, 0.06), undefined, 0.04)
    .add(capsule([-0.25, 0.86, 0.06], [-0.24, 0.6, 0.26], 0.075, 0.06), undefined, 0.04)
    .add(capsule([0.24, 0.6, 0.26], [0.03, 0.8, 0.4], 0.055, 0.045), undefined, 0.03)
    .add(capsule([-0.24, 0.6, 0.26], [-0.03, 0.8, 0.4], 0.055, 0.045), undefined, 0.03)
    .add(ellipsoid([0, 0.84, 0.41], [0.055, 0.075, 0.05]), undefined, 0.02)
    .cut(place(ellipsoid([0, 0, 0], [0.14, 0.1, 0.06]), [0.17, 1.0, -0.12], [0.2, 0.5, 0.7]));
  s.layer(HOT)
    .add(ellipsoid([0, 0.66, -0.02], [0.12, 0.17, 0.1]))
    .add(ellipsoid([0.1, 0.93, -0.03], [0.08, 0.05, 0.05]));
  ash
    .cut(place(box([0, 0, 0], [0.012, 0.14, 0.3], 0.004), [0.08, 0.66, 0.16], [0, 0.2, 0.3]))
    .cut(place(box([0, 0, 0], [0.01, 0.1, 0.3], 0.004), [-0.03, 0.6, 0.16], [0, -0.2, -0.5]));
  s.layer(ASH, rough(8, 0.04)).add(ellipsoid([0, -0.03, 0.02], [0.56, 0.13, 0.56]), undefined, 0.06);
  return done('lavaKneeler', s, [-0.62, -0.08, -0.62], [0.62, 1.32, 0.66], 0.0135, 3000);
}

/** The table of the chapel: a bowl that never goes out, and wax that has run down for a thousand years. */
function lavaAltar(): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(BASALT, rough(7, 0.016));
  stone
    .add(box([0, 0.08, 0], [1.12, 0.1, 0.62], 0.03), undefined, 0)
    .add(box([0, 0.5, 0], [0.86, 0.4, 0.38], 0.04), undefined, 0)
    .add(box([0, 0.96, 0], [1.02, 0.09, 0.5], 0.03), undefined, 0.01);
  for (const x of [-0.56, 0, 0.56])
    stone.cut(intersect(box([x, 0.5, 0.4], [0.2, 0.26, 0.07], 0.02), cylinder([x, 0.5, 0.4], 0.34, 1, 0)));
  // In each niche a flame of copper
  const copper = s.layer(COPPER);
  for (const x of [-0.56, 0, 0.56])
    copper.add(place(flame(0.095, 0.4, x * 3 + 2), [x, 0.3, 0.355]), undefined, 0);
  copper
    .add(
      subtract(
        intersect(ellipsoid([0, 1.26, 0.02], [0.34, 0.24, 0.34]), halfSpace([0, 1, 0], 1.28)),
        ellipsoid([0, 1.3, 0.02], [0.29, 0.2, 0.29]),
      ),
      undefined,
      0,
    )
    .add(torus([0, 1.28, 0.02], 0.33, 0.025), undefined, 0.01)
    .add(cylinder([0, 1.06, 0.02], 0.13, 0.04, 0.02), undefined, 0.02);
  s.layer(vary(MELT, { glow: 0.7 })).add(cylinder([0, 1.21, 0.02], 0.28, 0.03, 0.01));
  s.layer(vary(M.flame, { glow: 3 }))
    .add(at(flame(0.1, 0.5, 3), 0, 0.03, 1.22), undefined, 0.04)
    .add(at(flame(0.07, 0.32, 6), 0.13, 0.0, 1.22), undefined, 0.04)
    .add(at(flame(0.06, 0.26, 9), -0.12, 0.06, 1.22), undefined, 0.04);
  const wax = s.layer(vary(M.black, { color: hex('#211b1d'), rough: 0.4, edge: hex('#6e5a58'), wear: 0.7 }));
  const wick = s.layer(vary(M.flame, { glow: 4 }));
  const r = new Rng(12, 3);
  for (let i = 0; i < 8; i++) {
    const x = (i < 4 ? -1 : 1) * (0.5 + (i % 4) * 0.14 + r.range(-0.03, 0.03));
    const z = r.range(-0.24, 0.3);
    const h = r.range(0.1, 0.3);
    wax
      .add(capsule([x, 1.05, z], [x, 1.05 + h, z], 0.045, 0.038), undefined, 0.03)
      .add(ellipsoid([x, 1.05, z], [0.08, 0.025, 0.08]), undefined, 0.04);
    if (z > 0.12) wax.add(capsule([x, 1.05, 0.46], [x, 0.98 - h, 0.51], 0.035, 0.012), undefined, 0.04);
    wick.add(at(flame(0.018, 0.085, i), x, z, 1.06 + h), undefined, 0.01);
  }
  return done('lavaAltar', s, [-1.2, -0.04, -0.7], [1.2, 1.78, 0.72], 0.0155, 5000);
}

/** Something large has died here. */
function lavaRibs(): Sculpt {
  const s = new Sculptor();
  const bone = s.layer(
    vary(M.bone, { color: hex('#5c4a3f'), edge: hex('#a58f7c'), wear: 0.5 }),
    rough(14, 0.012),
  );
  for (let i = 0; i < 5; i++) {
    const z = -0.42 + i * 0.22;
    const h = 0.5 + sin(((i + 0.8) / 5) * PI) * 0.3;
    for (const k of [-1, 1]) {
      if (i === 3 && k === 1) continue;
      bone
        .add(capsule([k * 0.06, 0.05, z], [k * 0.36, h * 0.52, z + 0.03], 0.045, 0.036), undefined, 0.03)
        .add(capsule([k * 0.36, h * 0.52, z + 0.03], [k * 0.22, h, z + 0.08], 0.036, 0.012), undefined, 0.02);
    }
    bone.add(ellipsoid([0, 0.07, z], [0.08, 0.075, 0.085]), undefined, 0.02);
  }
  bone
    .add(ellipsoid([0.06, 0.14, 0.78], [0.15, 0.14, 0.18]), undefined, 0.03)
    .add(ellipsoid([0.07, 0.08, 0.95], [0.085, 0.07, 0.14]), undefined, 0.04)
    .cut(ellipsoid([0.13, 0.18, 0.86], [0.04, 0.035, 0.05]))
    .cut(ellipsoid([0, 0.18, 0.86], [0.04, 0.035, 0.05]));
  s.layer(ASH, rough(8, 0.03)).add(ellipsoid([0, -0.04, 0.1], [0.5, 0.1, 0.78]), undefined, 0.05);
  return done('lavaRibs', s, [-0.58, -0.06, -0.75], [0.58, 0.95, 1.16], 0.013, 2000);
}

export const MODELS: Record<string, () => Sculpt> = {
  lavaColumnsA: () => lavaColumns('lavaColumnsA', 1, 1.9, 2, false),
  lavaColumnsB: () => lavaColumns('lavaColumnsB', 5, 1.25, 2, true),
  lavaColumnsC: () => lavaColumns('lavaColumnsC', 8, 0.72, 2, false),
  lavaRockA: () => lavaRock('lavaRockA', 2, [0.42, 0.36, 0.38]),
  lavaRockB: () => lavaRock('lavaRockB', 6, [0.36, 0.5, 0.34]),
  lavaEmber,
  lavaAsh,
  lavaBrazier,
  lavaOven,
  lavaIngots,
  lavaMould,
  lavaAnvil,
  lavaCrucible,
  lavaStatue,
  lavaKneeler,
  lavaAltar,
  lavaRibs,
};
