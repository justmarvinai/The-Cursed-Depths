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
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets } from '../parts/frost.ts';
import { flame } from '../parts/lava.ts';
import {
  coffinShape,
  crossOnTop,
  DARK_SHROUD,
  DUST,
  drape,
  hewn,
  hollow,
  OLD_BONE,
  ONYX,
  PALE,
  POLISHED,
  SOUL,
  skull,
  TARNISH,
  thornCross,
  VIOLET,
  VOID_BLACK,
  worn,
} from '../parts/tomb.ts';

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

/** Grooves that run up a column. */
const fluted = (r: number, low: number, high: number, n = 14): Shape =>
  shape(
    (x, y, z) => {
      const a = atan2(x, z);
      const groove = max(0, cos(a * n)) ** 2 * r * 0.07;
      return max((hypot(x, z) - r + groove) * 0.85, y - high, low - y);
    },
    [0, (low + high) / 2, 0],
    hypot(r, (high - low) / 2),
  );

function brazier(): Sculpt {
  const s = new Sculptor();
  s.layer(PALE, worn(11, 0.01))
    .add(box([0, 0.09, 0], [0.33, 0.1, 0.33], 0.03), undefined, 0)
    .add(box([0, 0.24, 0], [0.25, 0.07, 0.25], 0.03), undefined, 0)
    .add(fluted(0.17, 0.28, 1.06, 10), undefined, 0.02)
    .add(cylinder([0, 1.1, 0], 0.22, 0.05, 0.03), undefined, 0.02);
  const bowl = hollow(
    intersect(ellipsoid([0, 1.5, 0], [0.44, 0.36, 0.44]), halfSpace([0, 1, 0], 1.47)),
    ellipsoid([0, 1.55, 0], [0.38, 0.3, 0.38]),
  );
  s.layer(ONYX)
    .add(bowl, undefined, 0)
    .add(torus([0, 1.47, 0], 0.425, 0.028), undefined, 0.01);
  const silver = s.layer(TARNISH);
  silver.add(torus([0, 1.18, 0], 0.13, 0.02), undefined, 0);
  // Four small hands hold the bowl.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    const p = (d: number, y: number, off = 0): V => [sin(a + off) * d, y, cos(a + off) * d];
    silver.add(capsule(p(0.16, 1.08), p(0.34, 1.24), 0.024, 0.03), undefined, 0.02);
    for (const off of [-0.14, 0, 0.14])
      silver.add(capsule(p(0.34, 1.24, off * 0.6), p(0.425, 1.36, off), 0.017, 0.009), undefined, 0.012);
  }
  s.layer(vary(SOUL, { glow: 0.8 })).add(ellipsoid([0, 1.42, 0], [0.32, 0.06, 0.32]));
  const fire = s.layer(SOUL);
  for (const [x, z, r, h, seed] of [
    [0, 0, 0.115, 0.56, 1],
    [-0.15, 0.05, 0.08, 0.36, 4],
    [0.14, -0.08, 0.075, 0.34, 7],
    [0.06, 0.16, 0.055, 0.24, 9],
  ])
    fire.add(place(flame(r, h, seed), [x, 1.42, z]), undefined, 0.03);
  return done('tombBrazier', s, [-0.52, -0.04, -0.52], [0.52, 2.06, 0.52], 0.0125, 4200);
}

/** Black crystal out of which the curse shines. */
function shards(name: string, seed: number, n: number, tall: number): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 7);
  const black = s.layer(ONYX);
  const light = s.layer(VIOLET);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed;
    const d = i === 0 ? 0 : r.range(0.14, 0.36);
    const h = i === 0 ? tall : tall * r.range(0.32, 0.72);
    const wide = (i === 0 ? 0.17 : r.range(0.08, 0.13)) * (tall > 1 ? 1 : 0.9);
    const tip: V = [cos(a) * d * 1.1, a, -sin(a) * d * 1.1];
    const at: V = [sin(a) * d, -0.05, cos(a) * d];
    const inner = i % 3 === 1;
    (inner ? light : black).add(place(facets(wide, h, 5 + (i % 2), i + seed), at, tip), undefined, 0);
    // A light runs along the foot of the big ones.
    if (!inner)
      light.add(
        place(facets(wide * 0.5, h * 0.3, 5, i), [at[0] * 1.35, -0.05, at[2] * 1.35 + 0.05], [0.3, a, 0]),
        undefined,
        0,
      );
  }
  s.layer(PALE, worn(9, 0.02)).add(ellipsoid([0, -0.07, 0], [0.5, 0.13, 0.46]), undefined, 0.02);
  return done(name, s, [-0.72, -0.08, -0.68], [0.72, tall * 1.08, 0.68], 0.013, 2300);
}

function coffin(open: boolean): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(PALE, worn(10, 0.008));
  const body = place(coffinShape(0.42, 0.96, 0.21), [0, 0.23, 0]);
  if (open) stone.add(hollow(body, place(coffinShape(0.35, 0.89, 0.24), [0, 0.32, 0])), undefined, 0);
  else stone.add(body, undefined, 0);
  stone.add(place(coffinShape(0.45, 0.99, 0.035), [0, 0.05, 0]), undefined, 0);
  // The lid is a low roof.
  const roof = intersect(
    place(coffinShape(0.46, 1, 0.12, 0.02), [0, 0, 0]),
    intersect(halfSpace([0.32, 0.947, 0], 0.045), halfSpace([-0.32, 0.947, 0], 0.045)),
  );
  const turn: V = open ? [0.02, 0.24, -0.16] : [0, 0, 0];
  const at: V = open ? [0.3, 0.5, 0.12] : [0, 0.5, 0];
  s.layer(POLISHED, worn(12, 0.006)).add(place(roof, at, turn), undefined, 0);
  const sign = place(place(thornCross(0.2, 0.017), [0, 0.05, -0.32], [-PI / 2, 0, 0]), at, turn);
  s.layer(TARNISH).add(sign, undefined, 0);
  if (open) {
    s.layer(VOID_BLACK).add(place(coffinShape(0.36, 0.9, 0.02), [0, 0.09, 0]), undefined, 0);
    const bone = s.layer(OLD_BONE);
    skull(bone, [-0.13, 0.36, -0.6], 0.5, 1.05, -0.5);
    // He nearly got out.
    bone
      .add(capsule([-0.2, 0.3, -0.36], [-0.4, 0.44, -0.14], 0.022, 0.018), undefined, 0.01)
      .add(capsule([-0.4, 0.44, -0.14], [-0.44, 0.45, 0], 0.024, 0.028), undefined, 0.01);
    for (let i = 0; i < 4; i++)
      bone.add(
        capsule(
          [-0.44 - i * 0.004, 0.46, -0.03 + i * 0.022],
          [-0.51, 0.36, -0.04 + i * 0.032],
          0.0105,
          0.007,
        ),
        undefined,
        0.006,
      );
  }
  const w = open ? 0.86 : 0.52;
  return done(
    open ? 'tombCoffinB' : 'tombCoffinA',
    s,
    [-0.58, -0.02, -1.05],
    [w, 0.72, 1.14],
    0.0145,
    open ? 2900 : 2000,
  );
}

/** Somebody important lies here, and on top lies what they looked like. */
function sarcophagus(): Sculpt {
  const s = new Sculptor();
  const arches = (x: number, y: number, z: number): number => {
    // Small arches run around the sides.
    const side = abs(x) / 0.62 > abs(z) / 1.24;
    const u = side ? z : x;
    const v = y - 0.42;
    const c = (((u / 0.31) % 1) + 1.5) % 1;
    const inArch = abs(c - 0.5) * 0.31 < 0.1 && v < 0.12 - (abs(c - 0.5) * 3) ** 2 * 0.1 && v > -0.2;
    return (inArch ? 0.028 : 0) + fbm(x * 9, y * 9, z * 9, 3) * 0.008;
  };
  s.layer(PALE, { relief: arches, reliefMax: 0.04 })
    .add(box([0, 0.08, 0], [0.64, 0.09, 1.26], 0.02), undefined, 0)
    .add(box([0, 0.42, 0], [0.55, 0.3, 1.16], 0.02), undefined, 0);
  s.layer(POLISHED, worn(12, 0.006))
    .add(box([0, 0.77, 0], [0.62, 0.06, 1.24], 0.025), undefined, 0)
    // The one who lies on top, with a cushion below the head.
    .add(box([0, 0.86, -0.86], [0.26, 0.05, 0.17], 0.04), undefined, 0.02)
    .add(
      place(
        drape(
          [
            [-0.98, 0.19, 0.12],
            [-0.2, 0.2, 0.13],
            [0.42, 0.25, 0.15],
            [0.58, 0.13, 0.1],
          ],
          6,
          0.02,
          2,
        ),
        [0, 0.9, -0.12],
        [-PI / 2, 0, 0],
      ),
      undefined,
      0.03,
    )
    .add(ellipsoid([0, 0.99, -0.83], [0.092, 0.1, 0.125]), undefined, 0.02)
    .add(ellipsoid([0, 1.075, -0.8], [0.018, 0.03, 0.03]), undefined, 0.012)
    .add(capsule([-0.23, 0.98, -0.5], [-0.17, 1.03, -0.14], 0.055, 0.045), undefined, 0.02)
    .add(capsule([0.23, 0.98, -0.5], [0.17, 1.03, -0.14], 0.055, 0.045), undefined, 0.02)
    .add(capsule([-0.17, 1.03, -0.14], [0.0, 1.08, -0.2], 0.04, 0.035), undefined, 0.02)
    .add(capsule([0.17, 1.03, -0.14], [0.0, 1.08, -0.2], 0.04, 0.035), undefined, 0.02);
  s.layer(TARNISH)
    .add(box([0, 1.09, 0.1], [0.024, 0.012, 0.5], 0.008), undefined, 0)
    .add(box([0, 1.09, -0.3], [0.12, 0.018, 0.02], 0.008), undefined, 0)
    .add(sphere([0, 1.09, -0.45], 0.034), undefined, 0);
  return done('tombSarcophagus', s, [-0.72, -0.02, -1.34], [0.72, 1.16, 1.34], 0.0155, 4600);
}

/** Skulls on a shelf. They all look into the room. */
function niche(): Sculpt {
  const s = new Sculptor();
  const [y, w, h] = [1.42, 0.52, 0.34];
  const arch = (k: number, d: number): Shape => {
    const low = box([0, y - 0.1, 0], [w * k, h * k, d], 0.01);
    const round = place(cylinder([0, 0, 0], w * k, d, 0.01), [0, y - 0.1 + h * k * 0.55, 0], [PI / 2, 0, 0]);
    const cap = intersect(round, halfSpace([0, 1, 0], y + h * k * 0.95 + 0.06));
    return shape(
      (x, py, z) => Math.min(low.d(x, py, z), cap.d(x, py, z)),
      [0, y, 0],
      hypot(w, h) * k * 1.4 + d,
    );
  };
  s.layer(PALE, worn(10, 0.012))
    .add(subtract(arch(1.17, 0.13), arch(0.98, 0.3)), undefined, 0)
    .add(box([0, y - 0.48, 0.07], [0.66, 0.06, 0.15], 0.02), undefined, 0)
    .add(place(hewn([0.1, 0.1, 0.08], 3, 2), [0, y + 0.44, 0.1]), undefined, 0);
  s.layer(VOID_BLACK).add(arch(1.02, 0.012), undefined, 0);
  const bone = s.layer(OLD_BONE);
  skull(bone, [-0.27, y - 0.33, 0.07], 0.25, 1.15, 0.05);
  skull(bone, [0.0, y - 0.33, 0.09], -0.1, 1.2, -0.06);
  skull(bone, [0.27, y - 0.335, 0.06], -0.35, 1.1, 0.12);
  skull(bone, [-0.13, y - 0.14, 0.05], 0.1, 1.08, 0.08);
  skull(bone, [0.14, y - 0.13, 0.05], -0.2, 1.12, 0.04);
  return done('tombNiche', s, [-0.72, 0.84, -0.16], [0.72, 2.06, 0.28], 0.0125, 2900);
}

function urn(broken: boolean): Sculpt {
  const s = new Sculptor();
  const body = shape(
    (x, y, z) => {
      const t = Math.min(1, max(0, y / 0.62));
      const r = 0.085 + 0.165 * sin(Math.min(1, t * 1.25) * PI * 0.86) ** 1.15;
      return max((hypot(x, z) - r) * 0.8, y - 0.6, -y);
    },
    [0, 0.3, 0],
    0.42,
  );
  const jar = hollow(
    body,
    shape((x, y, z) => body.d(x, y, z) + 0.026, [0, 0.3, 0], 0.42),
  );
  const cut = intersect(
    halfSpace([0.5, 0.8, 0.33], 0.36),
    shape((x, y, z) => y - 0.4 - noise3(x * 9, 1, z * 9) * 0.09, [0, 0.2, 0], 0.7),
  );
  const clay = s.layer(vary(PALE, { rough: 0.6 }), worn(14, 0.004));
  clay.add(broken ? intersect(jar, cut) : body, undefined, 0);
  clay.add(torus([0, 0.02, 0], 0.095, 0.022), undefined, 0.01);
  const band = s.layer(ONYX);
  band.add(
    intersect(
      shape((x, y, z) => body.d(x, y, z) - 0.006, [0, 0.3, 0], 0.42),
      box([0, 0.31, 0], [0.3, 0.035, 0.3], 0.004),
    ),
    undefined,
    0,
  );
  if (broken) {
    s.layer(DUST, worn(12, 0.02)).add(ellipsoid([0.1, -0.03, 0.12], [0.3, 0.085, 0.24]), undefined, 0.03);
    for (const [i, [x, z]] of [
      [0.32, 0.1],
      [0.24, 0.3],
      [-0.1, 0.33],
    ].entries())
      clay.add(
        place(box([0, 0, 0], [0.07, 0.011, 0.05], 0.006), [x, 0.045, z], [0.25, i * 2, 0.2]),
        undefined,
        0,
      );
  } else {
    clay
      .add(torus([0, 0.6, 0], 0.1, 0.024), undefined, 0.01)
      .add(ellipsoid([0, 0.63, 0], [0.105, 0.05, 0.105]), undefined, 0.01)
      .add(sphere([0, 0.7, 0], 0.03), undefined, 0.012);
    for (const side of [-1, 1])
      clay.add(
        place(torus([0, 0, 0], 0.075, 0.018), [side * 0.21, 0.47, 0], [PI / 2, 0, 0]),
        undefined,
        0.012,
      );
  }
  return done(
    broken ? 'tombUrnB' : 'tombUrnA',
    s,
    [-0.4, -0.04, -0.36],
    [0.46, 0.78, 0.44],
    0.0105,
    broken ? 1300 : 1400,
  );
}

function rubble(name: string, seed: number, big: boolean): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 3);
  const stone = s.layer(PALE, worn(8, 0.014));
  const n = big ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed;
    const d = 0.13 * i ** 0.62 * (big ? 1.25 : 1);
    const k = (big ? 0.24 : 0.18) * (1 - i * 0.07);
    const y = i < 2 ? k * 0.9 : k * 0.5;
    stone.add(
      place(
        hewn([k, k * r.range(0.52, 0.74), k * r.range(0.72, 0.95)], seed + i, 3),
        [sin(a) * d, y, cos(a) * d],
        [r.range(-0.3, 0.3), a, r.range(-0.35, 0.35)],
      ),
      undefined,
      0,
    );
  }
  s.layer(DUST, worn(7, 0.03)).add(
    ellipsoid([0, -0.05, 0.04], [big ? 0.62 : 0.5, 0.11, big ? 0.55 : 0.44]),
    undefined,
    0.03,
  );
  return done(name, s, [-0.8, -0.06, -0.74], [0.8, 0.66, 0.8], 0.0145, 1900);
}

/** What is left of a column. */
function stump(): Sculpt {
  const s = new Sculptor();
  const top = shape((x, y, z) => y - 0.86 - x * 0.42 - noise3(x * 4, 2, z * 4) * 0.13, [0, 0, 0], 3);
  s.layer(PALE, worn(9, 0.01))
    .add(box([0, 0.08, 0], [0.42, 0.09, 0.42], 0.025), undefined, 0)
    .add(torus([0, 0.2, 0], 0.32, 0.055), undefined, 0.01)
    .add(intersect(fluted(0.31, 0.16, 1.4), top), undefined, 0.01);
  s.layer(PALE, worn(9, 0.012))
    .add(place(hewn([0.2, 0.14, 0.17], 5), [0.55, 0.12, 0.26], [0.2, 0.7, 0.1]), undefined, 0)
    .add(place(hewn([0.12, 0.09, 0.12], 8), [0.3, 0.07, 0.56], [0.1, 0.2, 0.3]), undefined, 0);
  return done('tombStump', s, [-0.5, -0.02, -0.5], [0.84, 1.24, 0.78], 0.0145, 2300);
}

/** Somebody made of stone who has been crying since the tomb was closed. Both hands in front of the face. */
function mourner(): Sculpt {
  const s = new Sculptor();
  s.layer(PALE, worn(9, 0.012)).add(box([0, 0.12, 0], [0.42, 0.13, 0.38], 0.03), undefined, 0);
  const robe = s.layer(POLISHED, worn(14, 0.004));
  robe
    .add(
      place(
        drape(
          [
            [0, 0.36, 0.33],
            [0.35, 0.29, 0.26],
            [0.95, 0.21, 0.17],
            [1.28, 0.23, 0.15],
            [1.44, 0.11, 0.1],
          ],
          7,
          0.032,
          1,
        ),
        [0, 0.24, 0],
        [0.07, 0, 0],
      ),
      undefined,
      0.02,
    )
    // Bent forward, the hood hangs deep.
    .add(ellipsoid([0, 1.75, 0.13], [0.155, 0.19, 0.18]), undefined, 0.06)
    .add(ellipsoid([0, 1.88, 0.03], [0.11, 0.09, 0.14]), undefined, 0.05);
  s.layers[1].cuts = [ellipsoid([0, 1.7, 0.3], [0.1, 0.13, 0.12])];
  s.layer(vary(PALE, { crease: 1 })).add(ellipsoid([0, 1.7, 0.18], [0.085, 0.11, 0.09]), undefined, 0.02);
  for (const side of [-1, 1]) {
    robe
      .add(capsule([side * 0.2, 1.52, 0.03], [side * 0.27, 1.27, 0.2], 0.085, 0.1), undefined, 0.05)
      .add(capsule([side * 0.27, 1.27, 0.2], [side * 0.1, 1.53, 0.31], 0.1, 0.06), undefined, 0.04);
    const hand = s.layer(POLISHED);
    hand.add(ellipsoid([side * 0.055, 1.62, 0.31], [0.042, 0.055, 0.026]), undefined, 0.01);
    for (let i = 0; i < 4; i++)
      hand.add(
        capsule(
          [side * (0.03 + i * 0.018), 1.65, 0.315],
          [side * (0.024 + i * 0.02), 1.75, 0.29],
          0.0115,
          0.008,
        ),
        undefined,
        0.006,
      );
  }
  return done('tombMourner', s, [-0.5, -0.03, -0.46], [0.5, 2.0, 0.52], 0.0125, 4300);
}

/** Keeps watch. The sword points to the ground: nobody has to be stopped from coming in. */
function guard(): Sculpt {
  const s = new Sculptor();
  s.layer(PALE, worn(9, 0.012))
    .add(box([0, 0.16, 0], [0.5, 0.17, 0.46], 0.03), undefined, 0)
    .add(box([0, 0.36, 0], [0.42, 0.06, 0.38], 0.02), undefined, 0);
  const cloak = s.layer(POLISHED, worn(12, 0.006));
  cloak
    .add(
      place(
        drape(
          [
            [0, 0.36, 0.27],
            [0.8, 0.29, 0.2],
            [1.3, 0.34, 0.2],
            [1.52, 0.16, 0.13],
          ],
          8,
          0.026,
          4,
        ),
        [0, 0.41, 0],
      ),
      undefined,
      0.02,
    )
    // Shoulders of a man in armour, and a helmet without a face.
    .add(ellipsoid([-0.31, 1.76, 0], [0.15, 0.13, 0.16]), undefined, 0.02)
    .add(ellipsoid([0.31, 1.76, 0], [0.15, 0.13, 0.16]), undefined, 0.02)
    .add(cylinder([0, 2.06, 0], 0.135, 0.15, 0.04), undefined, 0.02)
    .add(ellipsoid([0, 2.2, 0], [0.135, 0.1, 0.135]), undefined, 0.02)
    .add(box([0, 2.07, 0.12], [0.018, 0.15, 0.03], 0.01), undefined, 0.01);
  s.layers[1].cuts = [box([0, 2.12, 0.15], [0.1, 0.014, 0.06], 0.004)];
  for (const side of [-1, 1])
    cloak
      .add(capsule([side * 0.36, 1.68, 0.03], [side * 0.34, 1.38, 0.2], 0.085, 0.075), undefined, 0.02)
      .add(capsule([side * 0.34, 1.38, 0.2], [side * 0.05, 1.33, 0.36], 0.075, 0.055), undefined, 0.02)
      .add(ellipsoid([side * 0.03, 1.33 + side * 0.03, 0.38], [0.055, 0.045, 0.05]), undefined, 0.01);
  s.layer(TARNISH)
    .add(box([0, 0.86, 0.39], [0.05, 0.44, 0.014], 0.008), undefined, 0)
    .add(box([0, 1.25, 0.39], [0.2, 0.026, 0.026], 0.012), undefined, 0)
    .add(sphere([0, 1.5, 0.39], 0.042), undefined, 0);
  s.layer(vary(VIOLET, { glow: 1.6 })).add(box([0, 2.12, 0.105], [0.085, 0.011, 0.012], 0.003), undefined, 0);
  return done('tombGuard', s, [-0.58, -0.03, -0.54], [0.58, 2.36, 0.56], 0.0145, 5000);
}

/** A slab in the floor. Whoever walks over it wipes away a little of the name. */
function slab(): Sculpt {
  const s = new Sculptor();
  const lines = (x: number, _y: number, z: number): number => {
    const row = Math.floor(z / 0.13);
    const on = row >= 1 && row <= 5 && abs(((((z / 0.13) % 1) + 1) % 1) - 0.5) < 0.16;
    const word = noise3(x * 13, row * 3.7, 1) > -0.12 && abs(x) < 0.3 - (row % 2) * 0.05;
    const rim = max(abs(x) / 0.46, abs(z) / 0.86);
    return (on && word ? 0.012 : 0) + (abs(rim - 0.88) < 0.025 ? 0.012 : 0) + fbm(x * 8, 0, z * 8, 3) * 0.006;
  };
  // Darker than all other stone here: people have walked over it for a hundred years.
  const stone = s.layer(vary(PALE, { color: [0.2, 0.19, 0.2], rough: 0.86 }), {
    relief: lines,
    reliefMax: 0.03,
  });
  stone
    .add(box([0, -0.044, 0], [0.46, 0.052, 0.86], 0.014), undefined, 0)
    .cut(crossOnTop(0.15, 0.016, [0, 0.009, -0.4]));
  return done('tombSlab', s, [-0.52, -0.03, -0.92], [0.52, 0.07, 0.92], 0.0115, 1500);
}

/** Cloth on a wall. The sign on it was gold once. */
function cloth(): Sculpt {
  const s = new Sculptor();
  const wave = (x: number, y: number): number =>
    sin(x * 13 + 1) * 0.022 * (0.4 + (2.7 - y) * 0.45) + noise3(x * 3, y * 2, 4) * 0.03;
  const low = (x: number): number =>
    1.02 + abs(((x * 4.1 + 8) % 1) - 0.5) * 0.34 + noise3(x * 8, 3, 1) * 0.24 + max(0, x) * 0.5;
  const sheet = shape(
    (x, y, z) => max(abs(z - 0.09 - wave(x, y)) - 0.011, abs(x) - 0.44, y - 2.66, low(x) - y) * 0.7,
    [0, 1.85, 0.09],
    1.05,
  );
  const holes = [
    ellipsoid([0.21, 1.72, 0.1], [0.05, 0.15, 0.3]),
    ellipsoid([-0.26, 1.42, 0.1], [0.035, 0.1, 0.3]),
    ellipsoid([-0.12, 2.3, 0.1], [0.025, 0.07, 0.3]),
  ];
  const c = s.layer(DARK_SHROUD);
  c.add(sheet, undefined, 0);
  for (const h of holes) c.cut(h);
  s.layer(vary(M.gold, { rough: 0.6, metal: 0.3, crease: 0.9 })).add(
    shape((x, y, z) => thornCross(0.24, 0.02).d(x, y - 2.05, z - 0.1 - wave(x, y)), [0, 2.05, 0.1], 0.42),
    undefined,
    0,
  );
  s.layer(TARNISH)
    .add(capsule([-0.52, 2.68, 0.09], [0.52, 2.68, 0.09], 0.02, 0.02), undefined, 0)
    .add(sphere([-0.53, 2.68, 0.09], 0.036), undefined, 0)
    .add(sphere([0.53, 2.68, 0.09], 0.036), undefined, 0);
  return done('tombCloth', s, [-0.6, 0.72, -0.04], [0.6, 2.74, 0.24], 0.0115, 2500);
}

/** Names, and names, and names. The last lines are empty. */
function tablet(): Sculpt {
  const s = new Sculptor();
  const text = (x: number, y: number, z: number): number => {
    const row = Math.floor((2.2 - y) / 0.115);
    const on = row >= 0 && row <= 9 && abs((((2.2 - y) / 0.115) % 1) - 0.5) < 0.2;
    const word = noise3(x * 16, row * 5.3, 7) > -0.1 && abs(x) < 0.52 - ((row * 7) % 5) * 0.03;
    return (on && word && z > 0.05 ? 0.016 : 0) + fbm(x * 7, y * 7, z * 7, 3) * 0.01;
  };
  s.layer(PALE, { relief: text, reliefMax: 0.03 })
    .add(box([0, 1.5, 0.04], [0.68, 1, 0.07], 0.02), undefined, 0)
    .add(place(cylinder([0, 0, 0], 0.68, 0.07, 0.02), [0, 2.42, 0.04], [PI / 2, 0, 0]), undefined, 0);
  s.layer(PALE, worn(10, 0.01))
    .add(box([0, 0.36, 0.08], [0.8, 0.12, 0.15], 0.025), undefined, 0)
    .add(box([0, 0.14, 0.08], [0.72, 0.15, 0.12], 0.02), undefined, 0);
  s.layer(TARNISH).add(place(thornCross(0.2, 0.02), [0, 2.62, 0.13]), undefined, 0);
  return done('tombTablet', s, [-0.86, -0.02, -0.08], [0.86, 3.14, 0.28], 0.0165, 3600);
}

/** A grave with a stone at its head. */
function grave(open: boolean): Sculpt {
  const s = new Sculptor();
  const kerb = s.layer(PALE, worn(10, 0.012));
  kerb.add(
    subtract(box([0, 0.08, 0.04], [0.5, 0.1, 0.92], 0.025), box([0, 0.1, 0.04], [0.38, 0.3, 0.8], 0.02)),
    undefined,
    0,
  );
  const stone = (y: number): Shape =>
    subtract(
      intersect(
        box([0, y, 0], [0.31, 0.6, 0.075], 0.025),
        place(cylinder([0, 0, 0], 0.62, 0.3, 0.01), [0, y - 0.02, 0], [PI / 2, 0, 0]),
      ),
      place(thornCross(0.17, 0.017), [0, y + 0.22, 0.078]),
    );
  if (open) {
    s.layer(VOID_BLACK).add(box([0, 0.02, 0.04], [0.4, 0.02, 0.82], 0.005), undefined, 0);
    const earth = s.layer(DUST, worn(7, 0.04));
    earth
      .add(ellipsoid([0.56, 0, 0.32], [0.28, 0.2, 0.62]), undefined, 0.05)
      .add(ellipsoid([-0.5, -0.02, 0.62], [0.2, 0.13, 0.34]), undefined, 0.05);
    // It fell over when somebody came up.
    kerb.add(place(stone(0), [-0.06, 0.32, -0.86], [-0.5, 0.12, 0.28]), undefined, 0);
    const bone = s.layer(OLD_BONE);
    for (let i = 0; i < 4; i++)
      bone.add(
        capsule([-0.24 + i * 0.03, 0.17, 0.9], [-0.25 + i * 0.045, 0.2, 1.0], 0.012, 0.008),
        undefined,
        0.006,
      );
  } else {
    kerb.add(place(stone(0.62), [0, 0, -0.84], [-0.06, 0, 0.02]), undefined, 0);
    s.layer(DUST, worn(6, 0.045)).add(ellipsoid([0, 0.02, 0.04], [0.42, 0.2, 0.84]), undefined, 0.02);
  }
  return done(
    open ? 'tombGraveOpen' : 'tombGrave',
    s,
    [-0.78, -0.03, -1.12],
    [0.9, open ? 0.98 : 1.24, 1.08],
    0.0155,
    2700,
  );
}

/** A piece of the floor that has forgotten to fall. Its top lies at 0. */
function float(name: string, seed: number, w: number): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 11);
  const top = s.layer(PALE, worn(7, 0.016));
  // Slabs on top, torn rock below.
  for (let i = 0; i < 4; i++) {
    const [x, z] = [(i % 2) - 0.5, (i >> 1) - 0.5];
    top.add(
      place(
        hewn([w * 0.31 * r.range(0.8, 1.05), 0.075, w * 0.31 * r.range(0.8, 1.05)], seed + i, 2),
        [x * w * 0.64, -0.06 - r.range(0, 0.05), z * w * 0.64],
        [r.range(-0.05, 0.05), r.range(-0.12, 0.12), r.range(-0.05, 0.05)],
      ),
      undefined,
      0,
    );
  }
  const root = shape(
    (x, y, z) => {
      const t = max(0, -y / (w * 0.95));
      const reach = w * 0.62 * (1 - t) ** 0.62;
      return max((hypot(x, z) - reach + noise3(x * 3.2, y * 3.2 + seed, z * 3.2) * 0.2) * 0.62, y + 0.12);
    },
    [0, -w * 0.4, 0],
    w * 0.92,
  );
  s.layer(vary(PALE, { crease: 1 }), worn(6, 0.045)).add(root, undefined, 0.02);
  const glow = s.layer(VIOLET);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + seed;
    glow.add(
      place(
        facets(0.05, 0.26, 5, i),
        [sin(a) * w * 0.4, -w * 0.3 - 0.06 * i, cos(a) * w * 0.4],
        [PI + 0.5 * cos(a), a, -0.5 * sin(a)],
      ),
      undefined,
      0,
    );
  }
  return done(name, s, [-w * 0.82, -w * 1.02, -w * 0.82], [w * 0.82, 0.08, w * 0.82], 0.021, 2600);
}

/** The door that kept it closed. The miners did not open it, they broke it. */
function door(): Sculpt {
  const s = new Sculptor();
  const broken = shape(
    (x, y, z) => y - 2.35 + (x + 0.9) * 0.42 - noise3(x * 5, z * 5, 3) * 0.12,
    [0, 0, 0],
    4,
  );
  const panels = (x: number, y: number, z: number): number => {
    const u = abs(abs(x) - 0.42) / 0.33;
    const v = abs((((y - 0.2) / 0.78) % 1) - 0.5) / 0.38;
    const inside = max(u, v);
    return (inside < 1 ? 0.03 : 0) + fbm(x * 9, y * 9, z * 9, 3) * 0.01;
  };
  s.layer(PALE, { relief: panels, reliefMax: 0.045 }).add(
    intersect(box([0, 1.3, 0], [0.94, 1.32, 0.13], 0.025), broken),
    undefined,
    0,
  );
  const band = s.layer(TARNISH);
  for (const y of [0.62, 1.42])
    band.add(intersect(box([0, y, 0], [0.96, 0.045, 0.155], 0.012), broken), undefined, 0);
  for (const y of [0.62, 1.42])
    for (let i = 0; i < 5; i++) band.add(sphere([-0.8 + i * 0.4, y, 0.158], 0.032), undefined, 0);
  s.layer(PALE, worn(9, 0.014))
    .add(place(hewn([0.24, 0.16, 0.18], 4), [0.7, 0.13, 0.42], [0.2, 0.5, 0.2]), undefined, 0)
    .add(place(hewn([0.15, 0.1, 0.13], 6), [0.3, 0.08, 0.36], [0.1, 1.2, 0.2]), undefined, 0)
    .add(place(hewn([0.17, 0.12, 0.14], 9), [0.95, 0.1, -0.34], [0.3, 0.2, 0.1]), undefined, 0);
  return done('tombDoor', s, [-1.02, -0.03, -0.56], [1.18, 2.6, 0.68], 0.0165, 3600);
}

/**
 * The tomb of the one who could not rest. The lid has been pushed aside, light comes out of it, and around its
 * edge are four hollows for the four seals.
 */
function grand(): Sculpt {
  const s = new Sculptor();
  const [w, l] = [1.22, 1.92];
  const steps = s.layer(PALE, worn(7, 0.012));
  steps
    .add(box([0, 0.08, 0], [w + 0.34, 0.1, l + 0.34], 0.03), undefined, 0)
    .add(box([0, 0.26, 0], [w + 0.14, 0.1, l + 0.14], 0.03), undefined, 0);
  const sides = (x: number, y: number, z: number): number => {
    const long = abs(x) / w > abs(z) / l;
    const u = long ? z : x;
    const n = long ? 0.64 : 0.61;
    const c = (((u / n) % 1) + 1.5) % 1;
    const v = (y - 0.78) / 0.26;
    const inside = max(abs(c - 0.5) / 0.38, abs(v));
    return (inside < 1 ? 0.045 : 0) + fbm(x * 8, y * 8, z * 8, 3) * 0.01;
  };
  const body = s.layer(PALE, { relief: sides, reliefMax: 0.06 });
  body.add(
    hollow(box([0, 0.76, 0], [w, 0.44, l], 0.025), box([0, 0.96, 0], [w - 0.2, 0.62, l - 0.2], 0.02)),
    undefined,
    0,
  );
  const rim = s.layer(POLISHED, worn(12, 0.006));
  rim.add(
    hollow(
      box([0, 1.2, 0], [w + 0.07, 0.075, l + 0.07], 0.025),
      box([0, 1.2, 0], [w - 0.18, 0.3, l - 0.18], 0.02),
    ),
    undefined,
    0,
  );
  // Four hollows in the corners. They shine once a seal lies in them.
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    rim.cut(cylinder([x * (w - 0.06), 1.28, z * (l - 0.06)], 0.1, 0.03, 0.006));
  const silver = s.layer(TARNISH);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      silver.add(torus([x * (w - 0.06), 1.274, z * (l - 0.06)], 0.105, 0.013), undefined, 0);
  // Columns at the corners, and a skull below each of them.
  const bone = s.layer(OLD_BONE);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      body.add(place(fluted(0.105, 0.34, 1.14, 9), [x * w, 0, z * l]), undefined, 0.01);
      skull(bone, [x * (w + 0.12), 0.46, z * (l + 0.12)], atan2(x, z), 1.2);
    }
  // The lid: too heavy for a man. Something has pushed it from inside.
  const lid = place(
    intersect(
      box([0, 0, 0], [w + 0.05, 0.13, l + 0.05], 0.03),
      intersect(halfSpace([0.1, 0.995, 0], 0.09), halfSpace([-0.1, 0.995, 0], 0.09)),
    ),
    [-0.98, 1.27, -0.34],
    [0.02, 0.2, 0.3],
  );
  const top = s.layer(vary(ONYX, { rough: 0.32 }), worn(12, 0.005));
  top.add(lid, undefined, 0);
  // The fifth mould. It was never filled.
  top.cut(place(cylinder([0, 0.09, -0.75], 0.32, 0.05, 0.01), [-0.98, 1.27, -0.34], [0.02, 0.2, 0.3]));
  silver
    .add(place(torus([0, 0.092, -0.75], 0.335, 0.016), [-0.98, 1.27, -0.34], [0.02, 0.2, 0.3]), undefined, 0)
    .add(
      place(crossOnTop(0.42, 0.024, [0, 0.092, 0.5]), [-0.98, 1.27, -0.34], [0.02, 0.2, 0.3]),
      undefined,
      0,
    );
  s.layer(vary(VIOLET, { glow: 1.5 })).add(
    shape(
      (x, y, z) =>
        max(abs(y - 0.98 - noise3(x * 2, 1, z * 2) * 0.05) - 0.03, abs(x) - w + 0.19, abs(z) - l + 0.19) *
        0.8,
      [0, 0.98, 0],
      hypot(w, l),
    ),
    undefined,
    0,
  );
  return done('tombGrand', s, [-2.5, -0.03, -2.5], [1.66, 2.0, 2.34], 0.024, 9000);
}

/** One candle on a stand of old silver, as tall as a child. Someone has to light it. */
function candle(): Sculpt {
  const s = new Sculptor();
  const silver = s.layer(TARNISH, worn(18, 0.003));
  silver
    .add(cylinder([0, 0.5, 0], 0.026, 0.42, 0.01), undefined, 0.02)
    .add(sphere([0, 0.52, 0], 0.052), undefined, 0.02)
    .add(sphere([0, 0.24, 0], 0.04), undefined, 0.02)
    .add(sphere([0, 0.82, 0], 0.04), undefined, 0.02)
    .add(intersect(ellipsoid([0, 0.98, 0], [0.17, 0.08, 0.17]), halfSpace([0, 1, 0], 0.97)), undefined, 0.02)
    .add(torus([0, 0.965, 0], 0.16, 0.014), undefined, 0.01);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4;
    const p = (d: number, y: number): V => [sin(a) * d, y, cos(a) * d];
    silver
      .add(capsule(p(0.01, 0.14), p(0.13, 0.13), 0.026, 0.022), undefined, 0.02)
      .add(capsule(p(0.13, 0.13), p(0.23, 0.02), 0.022, 0.026), undefined, 0.02);
  }
  const wax = s.layer(
    vary(M.bone, {
      color: [0.72, 0.62, 0.44],
      rough: 0.4,
      detail: 'none',
      crease: 0.35,
      vary: 0.1,
      glow: 0.02,
    }),
  );
  wax
    .add(cylinder([0, 1.14, 0], 0.075, 0.18, 0.02), undefined, 0.01)
    .add(ellipsoid([0, 0.975, 0], [0.12, 0.03, 0.12]), undefined, 0.03)
    .cut(ellipsoid([0, 1.335, 0], [0.05, 0.03, 0.05]));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.13 + 0.3;
    const y = 1.0 + ((i * 37) % 11) * 0.018;
    wax.add(
      capsule([sin(a) * 0.074, 1.29, cos(a) * 0.074], [sin(a) * 0.08, y, cos(a) * 0.08], 0.013, 0.02),
      undefined,
      0.012,
    );
  }
  s.layer(M.black).add(capsule([0, 1.29, 0], [0.008, 1.37, 0], 0.007, 0.006), undefined, 0);
  return done('tombCandle', s, [-0.3, -0.01, -0.3], [0.3, 1.4, 0.3], 0.0085, 1900);
}

export const MODELS: Record<string, () => Sculpt> = {
  tombBrazier: brazier,
  tombShardsA: () => shards('tombShardsA', 3, 8, 1.25),
  tombShardsB: () => shards('tombShardsB', 8, 7, 0.86),
  tombCoffinA: () => coffin(false),
  tombCoffinB: () => coffin(true),
  tombSarcophagus: sarcophagus,
  tombNiche: niche,
  tombUrnA: () => urn(false),
  tombUrnB: () => urn(true),
  tombRubbleA: () => rubble('tombRubbleA', 3, true),
  tombRubbleB: () => rubble('tombRubbleB', 7, false),
  tombStump: stump,
  tombMourner: mourner,
  tombGuard: guard,
  tombSlab: slab,
  tombCloth: cloth,
  tombTablet: tablet,
  tombGrave: () => grave(false),
  tombGraveOpen: () => grave(true),
  tombFloatA: () => float('tombFloatA', 2, 1.15),
  tombFloatB: () => float('tombFloatB', 6, 0.75),
  tombDoor: door,
  tombGrand: grand,
  tombCandle: candle,
};
