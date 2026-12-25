import { fbm } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  place,
  type Shape,
  shape,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** The smithy behind the hall. The miners made their own tools here, before somebody else did. */
const { abs, atan2, hypot, max, min, sin, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  ...{ name, layers: s.layers, min: lo, max: hi, cell, vertices },
});
const rough = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 4) * k,
  reliefMax: k,
});
const EMBER = material('#d8501a', {
  ...{ rough: 0.6, glow: 1.7, wear: 0.5, edge: hex('#ffc070'), crease: 0 },
});
const HOT = material('#ff8a30', { rough: 0.5, glow: 2.4, wear: 0, crease: 0 });
const SOOT = vary(M.stone, { color: hex('#4a4442'), edge: hex('#8d827a'), wear: 0.8 });
const LEATHER = vary(M.leather, { color: hex('#7a4426'), edge: hex('#c08a58') });

/** A hood of stone: wide below, narrow at the top. */
const hood = (
  y0: number,
  y1: number,
  low: readonly [number, number],
  top: readonly [number, number],
): Shape =>
  shape(
    (x, y, z) => {
      const t = min(1, max(0, (y - y0) / (y1 - y0)));
      const [w, d] = [low[0] + (top[0] - low[0]) * t, low[1] + (top[1] - low[1]) * t];
      const [qx, qy, qz] = [abs(x) - w, abs(y - (y0 + y1) / 2) - (y1 - y0) / 2, abs(z) - d];
      const out = hypot(max(qx, 0), max(qy, 0), max(qz, 0));
      return (out + min(max(qx, qy, qz), 0)) * 0.86;
    },
    [0, (y0 + y1) / 2, 0],
    hypot(low[0], (y1 - y0) / 2, low[1]),
  );

function forgeHearth(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(77, 3);
  // Blocks in courses, black where the smoke has gone for a hundred years
  const wall = s.layer(SOOT, {
    relief: (x, y, z) => {
      const row = Math.floor(y / 0.27);
      const along = abs(x) > abs(z) * 1.6 ? x : x + z * 0.7;
      const u = abs((((along / 0.5 + (row & 1) * 0.5) % 1) + 1) % 1);
      const joint = max(0, 1 - min(u, 1 - u) / 0.05, 1 - min((y / 0.27) % 1, 1 - ((y / 0.27) % 1)) / 0.09);
      return joint * 0.03 + fbm(x * 7, y * 7, z * 7, 4) * 0.035;
    },
    reliefMax: 0.07,
  });
  wall
    .add(box([0, 0.4, 0], [1.18, 0.42, 0.72], 0.05), undefined, 0.04)
    .add(place(hood(0, 1.6, [0.92, 0.42], [0.42, 0.3]), [0, 1.32, -0.3]), undefined, 0.06)
    .add(box([-0.94, 1.05, -0.3], [0.17, 0.34, 0.36], 0.04), undefined, 0.05)
    .add(box([0.94, 1.05, -0.3], [0.17, 0.34, 0.36], 0.04), undefined, 0.05)
    .add(box([0, 1.05, -0.62], [1.05, 0.34, 0.12], 0.04), undefined, 0.05)
    .cut(place(box([0, 0, 0], [0.8, 0.2, 0.46], 0.06), [0, 0.92, 0.1]))
    .cut(place(cylinder([0, 0, 0], 0.26, 0.5), [0, 0.34, 0.74], [PI / 2, 0, 0]));
  // The mouth below, where the ash falls out
  s.layer(vary(M.stone, { color: hex('#1c1817') }), rough(9, 0.03)).add(
    ellipsoid([0, 0.2, 0.6], [0.26, 0.16, 0.14]),
  );
  const iron = s.layer(vary(M.iron, { wear: 0.9 }));
  iron
    .add(box([0, 0.85, 0.74], [1.2, 0.045, 0.035], 0.012), undefined, 0)
    .add(box([0, 1.36, 0.12], [0.94, 0.05, 0.03], 0.012), undefined, 0);
  for (const x of [-1.02, -0.5, 0.5, 1.02])
    iron.add(ellipsoid([x, 0.85, 0.785], [0.035, 0.035, 0.02]), undefined, 0);
  // A hammer over an anvil on the hood: the sign of the smith
  const gold = s.layer(vary(M.gold, { wear: 0.7 }));
  const sign = (b: Shape, at: V, roll = 0): void => {
    gold.add(place(b, at, [0.13, 0, roll]), undefined, 0.01);
  };
  sign(box([0, 0, 0], [0.028, 0.23, 0.02], 0.01), [0.02, 2.02, 0.07], -0.6);
  sign(box([0, 0, 0], [0.12, 0.055, 0.03], 0.012), [0.145, 2.2, 0.05], -0.6);
  sign(box([0, 0, 0], [0.2, 0.04, 0.025], 0.012), [0, 1.74, 0.115]);
  sign(box([0, 0, 0], [0.08, 0.06, 0.02], 0.012), [0, 1.66, 0.125]);
  // The bed of coals
  const coal = s.layer(vary(M.stone, { color: hex('#2a2220') }), rough(16, 0.02));
  coal.add(box([0, 0.78, 0.1], [0.78, 0.05, 0.44], 0.02), undefined, 0.02);
  const ember = s.layer(EMBER);
  for (let i = 0; i < 64; i++) {
    const x = r.range(-0.74, 0.74);
    const z = r.range(-0.3, 0.5);
    const heap = 0.1 * (1 - (x / 0.8) ** 2) * (1 - (z - 0.1) ** 2 * 3);
    (hypot(x * 0.8, z - 0.1) < r.range(0.2, 0.62) ? ember : coal).add(
      ellipsoid([x, 0.84 + heap, z], [r.range(0.045, 0.085), r.range(0.035, 0.06), r.range(0.045, 0.08)]),
      undefined,
      0.004,
    );
  }
  // Tongs lie in the fire, with something in them that is not ready yet
  iron
    .add(capsule([0.32, 0.98, 0.2], [0.62, 0.95, 0.96], 0.016), undefined, 0)
    .add(capsule([0.27, 0.98, 0.21], [0.54, 0.95, 0.98], 0.016), undefined, 0);
  s.layer(HOT).add(
    place(box([0, 0, 0], [0.035, 0.018, 0.24], 0.01), [0.24, 0.98, 0.08], [0, 0.36, 0]),
    undefined,
    0,
  );
  // The bellows on the right: two boards, and leather in folds between them
  const wood = s.layer(M.oldWood, {
    relief: (x, y, z) => fbm(x * 3, y * 22, z * 22, 3) * 0.008,
    reliefMax: 0.008,
  });
  const pear = (y: number, tilt: number, thick: number, k: number): Shape =>
    place(
      shape(
        (x, h, z) => {
          const u = min(1, max(0, (x + 0.5) / 1));
          const wide = (0.09 + 0.25 * sin(min(1, u * 1.05) ** 1.4 * PI * 0.62)) * k;
          return max(abs(z) - wide, abs(x) - 0.5 * k, abs(h) - thick) * 0.8;
        },
        [0, 0, 0],
        0.64,
      ),
      [1.78, y, 0.02],
      [0, 0, tilt],
    );
  wood.add(pear(0.52, 0, 0.03, 1), undefined, 0).add(pear(0.98, 0.34, 0.03, 1), undefined, 0);
  const skin = s.layer(LEATHER, rough(14, 0.008));
  for (let i = 0; i < 4; i++)
    skin.add(pear(0.6 + i * 0.105, 0.06 + i * 0.075, 0.032, 0.92 - (i % 2) * 0.1), undefined, 0.02);
  iron.add(capsule([1.34, 0.72, 0.02], [1.0, 0.86, 0.02], 0.06, 0.035), undefined, 0.02);
  for (const [x, z] of [
    [1.5, -0.2],
    [1.5, 0.24],
    [2.12, -0.24],
    [2.12, 0.28],
  ])
    wood.add(box([x, 0.24, z], [0.04, 0.27, 0.04], 0.01), undefined, 0);
  wood.add(capsule([2.2, 1.14, 0.02], [2.42, 1.26, 0.02], 0.03), undefined, 0);
  return done('forgeHearth', s, [-1.3, -0.08, -0.86], [2.5, 3.0, 1.1], 0.0235, 8200);
}

function forgeAnvil(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, {
    relief: (x, y, z) => fbm(atan2(x, z) * 5, y * 2.4, 3, 3) * 0.045,
    reliefMax: 0.045,
  })
    .add(cylinder([0, 0.27, 0], 0.4, 0.3, 0.03))
    .add(capsule([0.28, 0.08, 0.14], [0.52, -0.03, 0.26], 0.1, 0.05), undefined, 0.08)
    .add(capsule([-0.3, 0.08, 0.06], [-0.54, -0.03, 0.14], 0.1, 0.05), undefined, 0.08);
  const iron = s.layer(vary(M.iron, { wear: 0.9 }));
  iron
    .add(torus([0, 0.44, 0], 0.405, 0.028), undefined, 0)
    .add(torus([0, 0.16, 0], 0.42, 0.028), undefined, 0);
  s.layer(vary(M.steel, { wear: 1, grain: 'x' }), rough(13, 0.008))
    .add(box([0, 0.6, 0], [0.27, 0.05, 0.19], 0.02), undefined, 0.02)
    .add(box([0, 0.71, 0], [0.13, 0.1, 0.1], 0.03), undefined, 0.07)
    .add(box([0.05, 0.86, 0], [0.34, 0.085, 0.15], 0.014), undefined, 0.04)
    .add(place(capsule([0, 0, 0], [-0.38, 0.05, 0], 0.095, 0.016), [-0.26, 0.87, 0]), undefined, 0.02)
    .cut(box([0.3, 0.95, 0], [0.03, 0.05, 0.03]));
  // What will be a blade
  s.layer(HOT).add(
    place(box([0, 0, 0], [0.24, 0.016, 0.034], 0.01), [0.06, 0.962, 0.02], [0, 0.3, 0]),
    undefined,
    0,
  );
  s.layer(EMBER).add(
    place(box([0, 0, 0], [0.12, 0.015, 0.028], 0.01), [0.4, 0.962, -0.085], [0, 0.3, 0]),
    undefined,
    0,
  );
  return done('forgeAnvil', s, [-0.72, -0.08, -0.5], [0.62, 1.02, 0.5], 0.0125, 2900);
}

/** Blades that were never picked up, and one that is still too good to leave here. */
function forgeRack(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(M.wood, {
    relief: (x, y, z) => fbm(x * 20, y * 3, z * 20, 3) * 0.008,
    reliefMax: 0.008,
  });
  for (const x of [-0.72, 0.72])
    wood
      .add(box([x, 0.72, 0], [0.055, 0.74, 0.055], 0.012), undefined, 0)
      .add(place(box([0, 0, 0], [0.05, 0.05, 0.34], 0.012), [x, 0.05, 0.06]), undefined, 0.01);
  wood
    .add(box([0, 1.2, 0.02], [0.8, 0.055, 0.05], 0.012), undefined, 0)
    .add(box([0, 0.24, 0.12], [0.8, 0.045, 0.1], 0.012), undefined, 0);
  const steel = s.layer(vary(M.steel, { wear: 0.9 }));
  const dark = s.layer(vary(M.iron, { wear: 0.8 }));
  const grip = s.layer(LEATHER);
  const lean = (x: number, y: number, z: number, roll = 0): [V, V] => [
    [x, y, z],
    [-0.16, 0, roll],
  ];
  // A sword
  steel.add(place(box([0, 0, 0], [0.036, 0.46, 0.01], 0.006), ...lean(-0.5, 0.78, 0.13)), undefined, 0);
  dark.add(place(box([0, 0, 0], [0.13, 0.02, 0.022], 0.008), ...lean(-0.5, 1.26, 0.05)), undefined, 0);
  grip.add(place(capsule([0, -0.08, 0], [0, 0.09, 0], 0.02), ...lean(-0.5, 1.37, 0.03)), undefined, 0);
  // A spear
  wood.add(place(capsule([0, -0.6, 0], [0, 0.62, 0], 0.019), ...lean(-0.16, 0.86, 0.13, 0.03)), undefined, 0);
  steel.add(
    place(ellipsoid([0, 0, 0], [0.05, 0.17, 0.014]), ...lean(-0.18, 1.6, 0.01, 0.03)),
    undefined,
    0.01,
  );
  // A hammer, head up
  wood.add(place(capsule([0, -0.5, 0], [0, 0.44, 0], 0.024), ...lean(0.2, 0.76, 0.14, -0.04)), undefined, 0);
  dark.add(place(box([0, 0, 0], [0.17, 0.085, 0.08], 0.02), ...lean(0.22, 1.27, 0.06, -0.04)), undefined, 0);
  // A round shield
  const disc = place(
    subtract(ellipsoid([0, 0, 0], [0.31, 0.31, 0.09]), ellipsoid([0, 0, -0.06], [0.29, 0.29, 0.08])),
    [0.56, 0.62, 0.22],
    [-0.2, 0, 0],
  );
  s.layer(vary(M.redCloth, { color: hex('#7c2a20'), edge: hex('#d08a5a') })).add(disc, undefined, 0);
  dark
    .add(place(torus([0, 0, 0], 0.3, 0.026), [0.56, 0.62, 0.22], [PI / 2 - 0.2, 0, 0]), undefined, 0)
    .add(ellipsoid([0.56, 0.62, 0.31], [0.075, 0.075, 0.05]), undefined, 0.01);
  return done('forgeRack', s, [-0.9, -0.06, -0.36], [0.94, 1.8, 0.46], 0.0135, 4200);
}

/** Not heavy. It is the wrist that does the work. */
function runaHammer(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.wood, { wear: 0.8 })).add(capsule([0, -0.14, 0], [0, 0.32, 0], 0.021, 0.018));
  s.layer(vary(M.steel, { wear: 0.9 }))
    .add(box([0, 0.33, 0], [0.045, 0.045, 0.1], 0.012))
    .add(ellipsoid([0, 0.33, -0.12], [0.036, 0.036, 0.05]), undefined, 0.02);
  s.layer(vary(M.redCloth, { color: hex('#b23a26') })).add(capsule([0, -0.11, 0], [0, 0.03, 0], 0.026));
  return done('runaHammer', s, [-0.09, -0.2, -0.2], [0.09, 0.42, 0.14], 0.0062, 900);
}

export const MODELS = { forgeHearth, forgeAnvil, forgeRack, runaHammer };
