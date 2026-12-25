import { fbm, noise3 } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
import {
  box,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, type Material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { boulder, facets, ICE, SNOW } from '../parts/frost.ts';
import { MOSS, VINE, WET_STONE } from '../parts/jungle.ts';
import { BASALT, column, MELT } from '../parts/lava.ts';
import { DUST, hewn, PALE, worn } from '../parts/tomb.ts';

const { abs, atan2, cos, hypot, max, sin } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});

const grain = (x: number, y: number, z: number): number => fbm(x * 2.2, y * 26, z * 26, 3) * 0.012;
const ALONG = vary(M.wood, { grain: 'x' });
const INSIDE = vary(M.wood, { grain: 'x', color: hex('#a9804f') });

/** A board that was torn in two: straight on the sides, splintered at both ends. */
const torn = (half: V, seed: number): Shape =>
  intersect(
    box([0, 0, 0], half, 0.006),
    shape(
      (x, y, z) => {
        const teeth = noise3(z * 22 + seed, y * 9, seed) * 0.3 + noise3(z * 55, seed, y * 14) * 0.12;
        return (abs(x + z * 0.25 * sin(seed)) - half[0] * (0.82 + teeth)) * 0.6;
      },
      [0, 0, 0],
      half[0] * 1.6,
    ),
  );

/** One piece of wood that flies through the air. */
function woodBit(): Sculpt {
  const s = new Sculptor();
  s.layer(ALONG, { relief: grain, reliefMax: 0.012 }).add(torn([0.2, 0.014, 0.05], 3));
  return done('woodBit', s, [-0.26, -0.04, -0.08], [0.26, 0.04, 0.08], 0.0095, 150);
}

/** One piece of a jar. */
function clayBit(): Sculpt {
  const s = new Sculptor();
  const wall = subtract(
    ellipsoid([0, 0, 0], [0.26, 0.26, 0.26]),
    ellipsoid([0, 0, 0], [0.232, 0.232, 0.232]),
  );
  let piece: Shape = wall;
  for (const [a, reach] of [
    [0.4, 0.1],
    [2.3, 0.08],
    [4.5, 0.11],
  ])
    piece = intersect(piece, halfSpace([cos(a), 0, sin(a)], reach));
  s.layer(vary(M.sackcloth, { color: hex('#8a7864'), detail: 'stone', rough: 0.8 })).add(
    place(intersect(piece, halfSpace([0, -1, 0], -0.05)), [0, -0.23, 0], [0, 0, 0]),
  );
  return done('clayBit', s, [-0.16, -0.08, -0.16], [0.16, 0.06, 0.16], 0.0105, 120);
}

/** What is left of a crate: boards, corners and nails, flat on the ground. */
function wreckWood(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(19, 2);
  const boards = s.layer(ALONG, { relief: grain, reliefMax: 0.012 });
  const bright = s.layer(INSIDE, { relief: grain, reliefMax: 0.012 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.3;
    const d = 0.12 + 0.42 * (i / 9);
    const [layer, half] = [
      i % 3 === 0 ? bright : boards,
      [r.range(0.14, 0.3), 0.014, r.range(0.05, 0.085)] as V,
    ];
    layer.add(
      place(
        torn(half, i + 1),
        [sin(a) * d, 0.025 + (i < 3 ? 0.05 : 0), cos(a) * d * 0.8],
        [r.range(-0.08, 0.08), r.range(0, 6), r.range(-0.12, 0.12)],
      ),
      undefined,
      0,
    );
  }
  const iron = s.layer(M.rust);
  iron.add(place(box([0, 0, 0], [0.13, 0.008, 0.024], 0.004), [0.3, 0.03, -0.2], [0, 0.7, 0]), undefined, 0);
  iron.add(place(torus([0, 0, 0], 0.2, 0.012), [-0.22, 0.03, 0.18], [0.06, 0, 0.05]), undefined, 0);
  return done('wreckWood', s, [-0.86, -0.02, -0.76], [0.86, 0.16, 0.76], 0.0165, 900);
}

/** Stones on a heap, after something bigger fell apart. */
function heap(
  name: string,
  material: Material,
  seed: number,
  split: (k: number, i: number) => Shape,
): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 4);
  const stone = s.layer(material, {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.02,
    reliefMax: 0.02,
  });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + seed;
    const d = 0.1 + 0.15 * i ** 0.72;
    const k = 0.17 * (1 - i * 0.07);
    stone.add(
      place(
        split(k, i),
        [sin(a) * d, k * 0.42, cos(a) * d],
        [r.range(-0.4, 0.4), r.range(0, 6), r.range(-0.4, 0.4)],
      ),
      undefined,
      0,
    );
  }
  return done(name, s, [-0.8, -0.04, -0.8], [0.8, 0.36, 0.8], 0.018, 700);
}

/** Shards of a jar in a ring of dust. */
function wreckClay(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 5);
  const clay = s.layer(
    vary(M.sackcloth, { color: hex('#8a7864'), detail: 'stone', rough: 0.8 }),
    worn(12, 0.008),
  );
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const d = 0.05 + 0.38 * (i / 11) ** 0.7;
    const k = r.range(0.06, 0.13);
    const bowl = subtract(
      ellipsoid([0, 0, 0], [0.22, 0.22, 0.22]),
      ellipsoid([0, 0.004, 0], [0.198, 0.198, 0.198]),
    );
    clay.add(
      place(
        intersect(bowl, box([0, -0.2, 0], [k, 0.09, k * r.range(0.6, 1)], 0.006)),
        [sin(a) * d, 0.215, cos(a) * d],
        [r.range(-0.2, 0.2), r.range(0, 6), r.range(-0.2, 0.2)],
      ),
      undefined,
      0,
    );
  }
  return done('wreckClay', s, [-0.62, -0.03, -0.62], [0.62, 0.22, 0.62], 0.0135, 700);
}

/** Rocks around the foot of every pillar that somebody could bring down. */
const foot = (layer: { add: (s: Shape, bone?: string, k?: number) => unknown }, seed: number): void => {
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + seed;
    const k = 0.08 + 0.05 * abs(sin(seed + i * 2.1));
    layer.add(
      place(boulder([k, k * 0.7, k], seed + i, 0.78, 12), [sin(a) * 0.47, k * 0.4, cos(a) * 0.47], [0, a, 0]),
      undefined,
      0,
    );
  }
};

/** A deep crack that runs once around the pillar, right above its foot. Everybody sees where it will break. */
const breach = (y: number, wide: number, seed: number): Shape =>
  shape(
    (x, py, z) => {
      const a = atan2(x, z);
      const line = y + sin(a * 2 + seed) * 0.1 + noise3(x * 6, seed, z * 6) * 0.12;
      return max(abs(py - line) - wide * (0.55 + 0.45 * sin(a * 3 + seed)), 0.2 - hypot(x, z)) * 0.6;
    },
    [0, y, 0],
    0.9,
  );

/** Leans a little, so it looks as if a push would be enough. */
const lean = (s: Shape, by: number): Shape => place(s, [0, 0, 0], [by * 0.6, 0, by]);

function minePillar(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(5, 7);
  // Lighter than the rock around it, so somebody notices it
  const stone = s.layer(vary(M.stone, { color: hex('#8f8376'), edge: hex('#b9ab9a') }), {
    relief: (x, y, z) => fbm(x * 6, y * 6, z * 6, 4) * 0.045,
    reliefMax: 0.045,
  });
  // Blocks that somebody has piled up in a hurry
  const rows = 7;
  for (let i = 0; i < rows; i++) {
    const y = 0.2 + i * 0.375;
    const wide = 0.4 - 0.025 * abs(i - 3) + (i === 0 || i === rows - 1 ? 0.05 : 0);
    stone.add(
      lean(
        place(
          hewn([wide, 0.185, wide * r.range(0.86, 0.98)], i + 3, 4),
          [r.range(-0.03, 0.03), y, r.range(-0.03, 0.03)],
          [r.range(-0.03, 0.03), r.range(-0.09, 0.09), r.range(-0.03, 0.03)],
        ),
        0.035,
      ),
      undefined,
      0.008,
    );
  }
  stone.cut(breach(0.78, 0.05, 2));
  foot(stone, 3);
  const iron = s.layer(M.rust);
  for (const y of [1.36, 2.1]) {
    const band = subtract(
      box([0, y, 0], [0.445, 0.045, 0.425], 0.03),
      box([0, y, 0], [0.405, 0.2, 0.385], 0.03),
    );
    iron.add(lean(band, 0.035), undefined, 0);
  }
  return done('minePillar', s, [-0.72, -0.04, -0.72], [0.72, 2.84, 0.72], 0.0215, 2600);
}

function frostPillar(): Sculpt {
  const s = new Sculptor();
  const ice = s.layer(ICE, {
    relief: (x, y, z) => fbm(x * 7, y * 2.6, z * 7, 3) * 0.03,
    reliefMax: 0.03,
  });
  ice
    .add(lean(intersect(facets(0.4, 3.6, 7, 2), halfSpace([0.1, 1, 0.05], 2.68)), 0.03), undefined, 0)
    .add(place(facets(0.17, 1.5, 5, 4, 0.05), [0.28, 0, 0.2], [0.05, 0.4, 0]), undefined, 0.02)
    .add(place(facets(0.14, 1.1, 5, 7, -0.05), [-0.3, 0, 0.12], [0.05, 1.4, 0]), undefined, 0.02)
    .cut(breach(0.86, 0.04, 1));
  foot(ice, 5);
  s.layer(SNOW, worn(9, 0.02))
    .add(ellipsoid([0, 0, 0.05], [0.62, 0.1, 0.58]), undefined, 0.05)
    .add(
      place(ellipsoid([0, 0, 0], [0.36, 0.09, 0.36]), [0.07, 2.66, 0.05], [0.05, 0, -0.1]),
      undefined,
      0.03,
    );
  return done('frostPillar', s, [-0.72, -0.04, -0.72], [0.72, 2.84, 0.72], 0.0215, 2300);
}

function lavaPillar(): Sculpt {
  const s = new Sculptor();
  const basalt = s.layer(BASALT, worn(7, 0.02));
  for (const [x, z, r, h, seed] of [
    [0.02, 0.02, 0.27, 2.72, 1],
    [0.27, 0.12, 0.17, 2.2, 3],
    [-0.24, 0.16, 0.18, 1.86, 5],
    [-0.12, -0.26, 0.19, 2.45, 8],
    [0.2, -0.22, 0.17, 1.55, 9],
  ])
    basalt.add(lean(place(column(r, h, seed, 0.012), [x, 0, z], [0, seed, 0]), 0.03), undefined, 0);
  basalt.cut(breach(0.74, 0.05, 4));
  foot(basalt, 8);
  // Something still glows deep in the crack
  s.layer(vary(MELT, { glow: 0.6 })).add(cylinder([0, 0.78, 0], 0.25, 0.1, 0.04), undefined, 0);
  return done('lavaPillar', s, [-0.72, -0.04, -0.72], [0.72, 2.84, 0.72], 0.0215, 2400);
}

function junglePillar(): Sculpt {
  const s = new Sculptor();
  // Rings with steps cut into them, like the heads of stone nearby
  const cut = (x: number, y: number, z: number): number => {
    const ring = abs(y - 0.4) < 0.1 || abs(y - 1.72) < 0.12 || abs(y - 2.42) < 0.06 ? 1 : 0;
    const u = abs((((atan2(x, z) * 2.55) % 1) + 1.5) % 1) - 0.5;
    return ring * (abs(u) < 0.2 ? 0.035 : 0);
  };
  const stone = s.layer(vary(WET_STONE, { color: hex('#8d9680') }), {
    relief: (x, y, z) => fbm(x * 5, y * 5, z * 5, 3) * 0.035 + cut(x, y, z),
    reliefMax: 0.07,
  });
  stone
    .add(box([0, 0.12, 0], [0.42, 0.14, 0.42], 0.05), undefined, 0)
    .add(lean(cylinder([0, 1.3, 0], 0.31, 1.2, 0.03), 0.03), undefined, 0.03)
    .add(lean(box([0, 2.56, 0], [0.42, 0.13, 0.42], 0.04), 0.03), undefined, 0.02)
    .add(lean(torus([0, 2.34, 0], 0.32, 0.06), 0.03), undefined, 0.02)
    .cut(breach(0.84, 0.05, 3))
    .cut(place(box([0, 0, 0], [0.24, 0.24, 0.24], 0.02), [0.52, 2.66, 0.34], [0.4, 0.3, 0.6]));
  foot(stone, 2);
  s.layer(MOSS, worn(14, 0.03))
    .add(ellipsoid([-0.02, 2.7, -0.02], [0.36, 0.09, 0.36]), undefined, 0.04)
    .add(ellipsoid([-0.26, 1.5, 0.22], [0.12, 0.34, 0.09]), undefined, 0.04)
    .add(ellipsoid([0, 0.24, 0.06], [0.46, 0.07, 0.44]), undefined, 0.05);
  const vine = s.layer(VINE, worn(20, 0.01));
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const a = 0.8 + t * 5.6;
    vine.add(
      ellipsoid([sin(a) * 0.345 + t * 0.07, 0.95 + t * 1.45, cos(a) * 0.345], [0.045, 0.055, 0.045]),
      undefined,
      0.05,
    );
  }
  return done('junglePillar', s, [-0.72, -0.04, -0.72], [0.72, 2.86, 0.72], 0.0215, 2700);
}

function tombPillar(): Sculpt {
  const s = new Sculptor();
  const flutes = shape(
    (x, y, z) => {
      const groove = max(0, cos(atan2(x, z) * 14)) ** 2 * 0.021;
      return max((hypot(x, z) - 0.3 + groove) * 0.85, y - 2.36, 0.24 - y);
    },
    [0, 1.3, 0],
    1.2,
  );
  const stone = s.layer(PALE, worn(9, 0.011));
  stone
    .add(box([0, 0.08, 0], [0.42, 0.09, 0.42], 0.025), undefined, 0)
    .add(torus([0, 0.22, 0], 0.31, 0.055), undefined, 0.01)
    .add(lean(flutes, 0.032), undefined, 0.01)
    .add(lean(torus([0, 2.38, 0], 0.3, 0.05), 0.032), undefined, 0.01)
    .add(lean(box([0, 2.52, 0], [0.4, 0.09, 0.4], 0.02), 0.032), undefined, 0.01)
    .add(lean(box([0, 2.66, 0], [0.45, 0.06, 0.45], 0.015), 0.032), undefined, 0)
    .cut(breach(0.82, 0.05, 5))
    .cut(place(box([0, 0, 0], [0.2, 0.2, 0.2], 0.02), [-0.42, 2.76, 0.4], [0.4, 0.3, 0.6]));
  foot(stone, 7);
  s.layer(DUST, worn(7, 0.03)).add(ellipsoid([0, -0.03, 0.03], [0.6, 0.09, 0.58]), undefined, 0.03);
  return done('tombPillar', s, [-0.72, -0.04, -0.72], [0.72, 2.84, 0.72], 0.0215, 2700);
}

const ROCK = (k: number, i: number): Shape => boulder([k, k * 0.72, k * 0.86], i + 2, 0.76, 13);

export const MODELS = {
  woodBit,
  clayBit,
  wreckWood,
  wreckClay,
  wreckStone: () => heap('wreckStone', M.stone, 3, ROCK),
  minePillar,
  frostWreck: () => heap('frostWreck', ICE, 5, (k, i) => facets(k * 0.62, k * 1.9, 5, i + 1)),
  frostPillar,
  lavaWreck: () => heap('lavaWreck', BASALT, 8, ROCK),
  lavaPillar,
  junglePillar,
  tombPillar,
  tombWreck: () => heap('tombWreck', PALE, 7, (k, i) => hewn([k, k * 0.62, k * 0.84], i + 1, 3)),
};
