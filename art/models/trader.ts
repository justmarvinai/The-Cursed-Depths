import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, TRADER } from '../../src/shared/rigs.ts';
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
  stretch,
  torus,
  type Vec3,
} from '../../src/shared/sdf.ts';
import { add, fist, limb, mix, side, sub } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** The trader who walks the mine as if it was a market street, his cart, and the mole that pulls it. */
const { abs, atan2, cos, hypot, max, min, sin, PI } = Math;

const ROBE = vary(M.ragsBlue, { color: hex('#3a4a45'), edge: hex('#7d9186'), wear: 0.4, crease: 0.85 });
const LINING = vary(M.sackcloth, { color: hex('#a8803f'), edge: hex('#dcb877') });

/** Bent and thin under a wide hood. Only two warm eyes and a long nose can be seen. */
function trader(): Sculpt {
  const s = new Sculptor();
  const p = TRADER;
  const folds = (x: number, y: number, z: number): number =>
    sin(atan2(x, z - 0.02) * 11 + y * 3 + noise3(x * 4, y * 3, z * 4) * 3) *
      0.011 *
      smoothstep(1.15, 0.5, y) +
    fbm(x * 9, y * 9, z * 9, 2) * 0.006;
  const hem = (x: number, z: number): number => 0.05 + noise3(x * 12, 3, z * 12) * 0.05;
  const legs = (x: number, y: number): [string, number][] => {
    const leg = smoothstep(0.95, 0.4, y) * 0.5;
    const left = smoothstep(-0.14, 0.14, x);
    const up = smoothstep(0.92, 1.12, y);
    return [
      ['hips', (1 - leg) * (1 - up)],
      ['spine', up],
      ['legL', leg * left],
      ['legR', leg * (1 - left)],
    ];
  };
  s.layer(ROBE, { weights: legs, relief: folds, reliefMax: 0.022 }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.18 - y);
        const r = 0.17 + t * 0.17 - t * t * 0.03;
        const d = (hypot(x * 0.96, z - 0.01) - r) * 0.94;
        return max(d, y - 1.2, hem(x, z) - y) * 0.9;
      },
      [0, 0.62, 0],
      0.72,
    ),
    undefined,
    0,
  );
  const top = s.layer(ROBE, { relief: folds, reliefMax: 0.022 });
  top
    .add(ellipsoid([0, 1.18, 0.01], [0.185, 0.16, 0.15]), 'spine', 0.05)
    .add(ellipsoid([0, 1.34, 0.03], [0.205, 0.16, 0.16]), 'chest', 0.08);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, p.arm), side(k, p.elbow), side(k, p.hand)];
    top.add(sphere(a, 0.092), `arm${tag}`, 0.06);
    for (const l of limb(a, e, 0.085, 0.085, 0.075)) top.add(l, `arm${tag}`, 0.04);
    // Wide sleeves
    const sleeve = s.layer(ROBE, { bone: `elbow${tag}`, relief: folds, reliefMax: 0.022 });
    sleeve
      .add(shell(capsule(e, mix(e, h, 0.88), 0.068, 0.108), 0.011), undefined, 0.02)
      .cut(place(halfSpace([0, 1, 0], 0), mix(e, h, 0.93), [0, 0, k * 0.46]));
    s.layer(LINING, { bone: `elbow${tag}`, stiff: true }).add(
      place(torus([0, 0, 0], 0.104, 0.011), mix(e, h, 0.88), [-0.25, 0, k * 0.46]),
      undefined,
      0,
    );
    const hand = s.layer(vary(M.skin, { color: hex('#8d6a4e') }), { bone: `hand${tag}`, stiff: true });
    for (const f of fist(h, sub(h, e), [0, 0.28, 1], 0.95, [k, 0, 0])) hand.add(f, undefined, 0.008);
    s.layer(M.gold, { bone: `hand${tag}`, stiff: true })
      .add(sphere(add(h, [0.026 * k, -0.07, 0.035]), 0.013), undefined, 0)
      .add(sphere(add(h, [0.026 * k, -0.076, -0.014]), 0.013), undefined, 0);
  }
  // Belt with keys, pouches and a small scale
  s.layer(M.leather, { bone: 'spine', stiff: true })
    .add(
      shape(
        (x, y, z) => max(abs(hypot(x * 0.96, z - 0.01) - 0.197) - 0.012, abs(y - 1.06 + x * 0.12) - 0.026),
        [0, 1.06, 0],
        0.24,
      ),
      undefined,
      0,
    )
    .add(box([0.17, 0.97, 0.12], [0.055, 0.06, 0.04], 0.022), undefined, 0)
    .add(box([-0.19, 0.98, 0.08], [0.045, 0.055, 0.045], 0.022), undefined, 0);
  const keys = s.layer(M.brass, { bone: 'hips', stiff: true });
  keys.add(place(torus([0, 0, 0], 0.036, 0.005), [0.02, 0.985, 0.225], [PI / 2, 0, 0]), undefined, 0);
  for (let i = 0; i < 3; i++)
    keys
      .add(capsule([0.0 + i * 0.02, 0.955, 0.228], [-0.018 + i * 0.03, 0.87, 0.236], 0.006), undefined, 0)
      .add(box([-0.012 + i * 0.03, 0.876, 0.236], [0.014, 0.008, 0.004], 0.002), undefined, 0);
  // Darkness under the hood, a nose, and two eyes that reflect every lamp
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid([0, 1.545, 0.075], [0.11, 0.14, 0.12]),
    undefined,
    0,
  );
  s.layer(vary(M.skin, { color: hex('#7d5b42') }), { bone: 'head', stiff: true })
    .add(capsule([0, 1.565, 0.17], [0, 1.5, 0.262], 0.017, 0.022), undefined, 0.02)
    .add(ellipsoid([0, 1.46, 0.15], [0.06, 0.05, 0.05]), undefined, 0.03);
  s.layer(vary(M.flame, { color: hex('#ffc861'), glow: 3 }), { bone: 'head', stiff: true })
    .add(ellipsoid([0.043, 1.577, 0.178], [0.015, 0.0105, 0.01]), undefined, 0)
    .add(ellipsoid([-0.043, 1.577, 0.178], [0.015, 0.0105, 0.01]), undefined, 0);
  const opening = place(ellipsoid([0, 0, 0], [0.105, 0.145, 0.17]), [0, 1.53, 0.23], [0.2, 0, 0]);
  s.layer(ROBE, {
    relief: folds,
    reliefMax: 0.022,
    weights: (_x, y, z) => {
      const up = smoothstep(1.38, 1.52, y - z * 0.1);
      return [
        ['head', up],
        ['chest', 1 - up],
      ];
    },
  })
    .add(shell(ellipsoid([0, 1.57, 0.045], [0.158, 0.185, 0.185]), 0.014), undefined, 0)
    .add(shell(capsule([0, 1.66, -0.03], [0, 1.56, -0.24], 0.1, 0.028), 0.013), undefined, 0.07)
    .add(
      shape(
        (x, y, z) => {
          const drop = max(0, 1.47 - y);
          const r =
            0.12 +
            drop * 0.95 -
            drop * drop * 1.2 +
            sin(atan2(x, z) * 8 + drop * 4) * 0.01 * min(1, drop * 6);
          return max(
            abs((hypot(x / 1.18, z - 0.02) - r) * 0.7) - 0.0115,
            y - 1.47,
            1.18 + noise3(x * 9, 2, z * 9) * 0.05 - y,
          );
        },
        [0, 1.34, 0],
        0.36,
      ),
      undefined,
      0.02,
    )
    .cut(opening)
    .cut(ellipsoid([0, 1.555, 0.06], [0.13, 0.155, 0.15]));
  s.layer(LINING, { bone: 'head', stiff: true }).add(
    intersect(shell(ellipsoid([0, 1.57, 0.045], [0.162, 0.189, 0.189]), 0.013), shell(opening, 0.011)),
    undefined,
    0,
  );
  // A bundle on the back: rolled blankets, a pot and a sword nobody claims
  s.layer(M.sackcloth, {
    bone: 'chest',
    stiff: true,
    relief: (x, y, z) => fbm(x * 12, y * 12, z * 12, 2) * 0.012,
    reliefMax: 0.012,
  }).add(ellipsoid([0, 1.22, -0.27], [0.19, 0.23, 0.14]), undefined, 0);
  s.layer(LINING, {
    bone: 'chest',
    stiff: true,
    relief: (_x, y, z) => sin(hypot(y - 1.49, z + 0.26) * 260) * 0.003,
    reliefMax: 0.004,
  }).add(capsule([-0.22, 1.49, -0.26], [0.22, 1.49, -0.26], 0.075), undefined, 0);
  s.layer(M.leather, { bone: 'chest', stiff: true })
    .add(place(torus([0, 0, 0], 0.078, 0.009), [0.12, 1.49, -0.26], [0, 0, PI / 2]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.078, 0.009), [-0.12, 1.49, -0.26], [0, 0, PI / 2]), undefined, 0);
  return {
    name: 'trader',
    layers: s.layers,
    min: [-0.66, -0.02, -0.45],
    max: [0.66, 1.82, 0.42],
    cell: 0.009,
    vertices: 12200,
    rig: RIGS.trader,
  };
}

const plank = (at: Vec3, half: Vec3, turn: Vec3 = [0, 0, 0]): Shape =>
  place(box([0, 0, 0], half, 0.008), at, turn);

/** A two-wheeled cart, higher than a man, with a patched roof and everything a dead miner owned. */
function cart(): Sculpt {
  const s = new Sculptor();
  const grain = (x: number, y: number, z: number): number => noise3(x * 5, y * 26, z * 26) * 0.004;
  const wood = s.layer(M.wood, { relief: grain, reliefMax: 0.005 });
  // Floor, sides and posts. The long axis is x, the shafts point to +x.
  for (let i = 0; i < 5; i++)
    wood.add(plank([0, 0.62, -0.36 + i * 0.18], [0.86, 0.022, 0.084]), undefined, 0);
  for (const z of [0.46, -0.46]) {
    for (let i = 0; i < 2; i++)
      wood.add(
        plank(
          [0, 0.72 + i * 0.125, z + noise3(i, z, 1) * 0.01],
          [0.86, 0.055, 0.02],
          [0, 0, noise3(i, z, 3) * 0.02],
        ),
        undefined,
        0,
      );
    for (const x of [-0.82, 0, 0.82]) wood.add(plank([x, 0.78, z * 1.05], [0.032, 0.2, 0.026]), undefined, 0);
  }
  for (let i = 0; i < 2; i++)
    wood.add(plank([-0.86, 0.72 + i * 0.125, 0], [0.02, 0.055, 0.46]), undefined, 0);
  const dark = s.layer(M.oldWood, { relief: grain, reliefMax: 0.005 });
  for (const x of [-0.8, 0.8])
    for (const z of [0.44, -0.44])
      dark.add(capsule([x, 0.6, z], [x * 0.97, 1.78, z], 0.03, 0.026), undefined, 0);
  for (const z of [0.36, -0.36])
    dark.add(capsule([0.7, 0.58, z], [1.75, 0.5, z * 0.86], 0.034, 0.024), undefined, 0);
  dark
    .add(capsule([-0.86, 1.78, 0.44], [0.86, 1.78, 0.44], 0.026), undefined, 0)
    .add(capsule([-0.86, 1.78, -0.44], [0.86, 1.78, -0.44], 0.026), undefined, 0)
    .add(capsule([-0.86, 2.005, 0], [0.86, 2.005, 0], 0.028), undefined, 0)
    .add(capsule([-0.15, 0.46, -0.62], [-0.15, 0.46, 0.62], 0.035), undefined, 0);
  // Wheels with eight spokes and an iron tyre
  for (const z of [0.6, -0.6]) {
    const at: Vec3 = [-0.15, 0.46, z];
    dark.add(place(torus([0, 0, 0], 0.4, 0.036), at, [PI / 2, 0, 0]), undefined, 0);
    dark.add(place(cylinder([0, 0, 0], 0.075, 0.062, 0.02), at, [PI / 2, 0, 0]), undefined, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + 0.2;
      dark.add(capsule(at, add(at, [sin(a) * 0.39, cos(a) * 0.39, 0]), 0.024, 0.018), undefined, 0);
    }
    s.layer(M.rust)
      .add(
        shape(
          (x, y, pz) => max(abs(hypot(x - at[0], y - at[1]) - 0.44) - 0.011, abs(pz - z) - 0.034),
          at,
          0.48,
        ),
        undefined,
        0,
      )
      .add(
        place(torus([0, 0, 0], 0.072, 0.014), add(at, [0, 0, 0.05 * Math.sign(z)]), [PI / 2, 0, 0]),
        undefined,
        0,
      );
  }
  // The roof: old cloth in stripes, hanging down with a torn edge
  const roof = (from: number, to: number): Shape =>
    shape(
      (x, y, z) => {
        const u = abs(z);
        const sag = sin((x / 0.93) * PI * 1.5 + 0.7) * 0.018 + sin(x * 9 + z * 3) * 0.008;
        const slope = 2.085 - u * 0.54 - sag;
        const over = max(0, u - 0.52);
        const plane = max(abs(y - slope) * 0.86 - 0.011, u - 0.56);
        const hang = max(
          abs(u - 0.555 - sin(x * 17) * 0.012) - 0.011,
          y - 1.8,
          1.6 + abs(sin(x * 11.5)) * 0.055 - y,
        );
        return max(min(plane, hang) + over * 0, abs(x) - 0.95, from - x, x - to) * 0.8;
      },
      [0, 1.85, 0],
      1.2,
    );
  const stripes = 7;
  for (let i = 0; i < stripes; i++) {
    const w = 1.9 / stripes;
    const from = -0.95 + i * w;
    s.layer(
      i % 2
        ? vary(LINING, { color: hex('#8a6b3a'), wear: 0.2, vary: 0.7 })
        : vary(M.redCloth, { color: hex('#4d1518'), vary: 0.7 }),
    ).add(roof(from, from + w + 0.001), undefined, 0);
  }
  // Goods: chests, sacks, a barrel, rolled cloth, blades, helmets, pots
  const chest = s.layer(M.wood, { relief: grain, reliefMax: 0.005 });
  chest.add(box([-0.5, 0.8, 0.12], [0.24, 0.13, 0.19], 0.012), undefined, 0);
  chest.add(
    intersect(
      place(cylinder([0, 0, 0], 0.19, 0.24, 0.01), [-0.5, 0.93, 0.12], [0, 0, PI / 2]),
      halfSpace([0, -1, 0], -0.94),
    ),
    undefined,
    0,
  );
  const iron = s.layer(M.iron);
  for (const x of [-0.66, -0.34])
    iron
      .add(box([x, 0.8, 0.12], [0.022, 0.137, 0.197], 0.006), undefined, 0)
      .add(
        intersect(
          place(cylinder([0, 0, 0], 0.197, 0.022, 0.004), [x, 0.93, 0.12], [0, 0, PI / 2]),
          halfSpace([0, -1, 0], -0.93),
        ),
        undefined,
        0,
      );
  const sack = s.layer(M.sackcloth, {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.02,
    reliefMax: 0.02,
  });
  sack
    .add(ellipsoid([0.55, 0.8, -0.18], [0.2, 0.19, 0.17]), undefined, 0)
    .add(ellipsoid([0.22, 0.76, -0.24], [0.17, 0.14, 0.15]), undefined, 0.01)
    .add(ellipsoid([0.6, 0.76, 0.2], [0.16, 0.14, 0.15]), undefined, 0.01);
  s.layer(vary(M.gold, { rough: 0.25 }), {
    relief: (x, y, z) => noise3(x * 48, y * 60, z * 48) * 0.012,
    reliefMax: 0.014,
  }).add(ellipsoid([0.2, 0.86, 0.2], [0.13, 0.055, 0.12]), undefined, 0);
  const barrel = shape(
    (x, y, z) => {
      const t = (y - 0.86) / 0.21;
      return max(hypot(x - 0.2, z - 0.2) - 0.155 + t * t * 0.022, abs(y - 0.78) - 0.15) * 0.9;
    },
    [0.2, 0.78, 0.2],
    0.24,
  );
  chest.add(barrel, undefined, 0);
  iron
    .add(torus([0.2, 0.7, 0.2], 0.148, 0.01), undefined, 0)
    .add(torus([0.2, 0.86, 0.2], 0.152, 0.01), undefined, 0);
  // Weapons in a rack along the front, and things on hooks under the roof
  const steel = s.layer(M.blade);
  const hilt = s.layer(M.brass);
  for (let i = 0; i < 4; i++) {
    const x = -0.72 + i * 0.13;
    const lean = 0.08 + noise3(i * 3.1, 1, 1) * 0.12;
    const sword = extrude(
      [
        [-0.026, 0],
        [0.026, 0],
        [0.021, 0.44],
        [0, 0.52],
        [-0.021, 0.44],
      ],
      0.009,
      0.02,
    );
    steel.add(place(sword, [x, 0.97, -0.38], [0, 0.2, lean]), undefined, 0);
    hilt
      .add(
        place(capsule([-0.065, 0, 0], [0.065, 0, 0], 0.013), [x, 0.97, -0.38], [0, 0.2, lean]),
        undefined,
        0,
      )
      .add(place(capsule([0, 0, 0], [0, -0.11, 0], 0.015), [x, 0.97, -0.38], [0, 0.2, lean]), undefined, 0);
  }
  const helmet = (at: Vec3, m: number): void => {
    s.layer(m ? M.brass : M.steel)
      .add(
        intersect(shell(ellipsoid(at, [0.105, 0.12, 0.12]), 0.009), halfSpace([0, -1, 0], -at[1])),
        undefined,
        0,
      )
      .add(torus([at[0], at[1] + 0.005, at[2]], 0.112, 0.012), undefined, 0);
  };
  helmet([-0.62, 1.135, 0.1], 0);
  helmet([-0.38, 1.13, 0.16], 1);
  const hooks: [number, number][] = [
    [-0.55, 0.47],
    [-0.2, 0.48],
    [0.12, 0.47],
    [0.5, 0.48],
  ];
  hooks.forEach(([x, z], i) => {
    iron.add(capsule([x, 1.78, z], [x, 1.62 - (i % 2) * 0.05, z], 0.006), undefined, 0);
    const y = 1.55 - (i % 2) * 0.05;
    if (i === 0)
      s.layer(M.brass)
        .add(
          intersect(
            shell(ellipsoid([x, y, z], [0.085, 0.075, 0.085]), 0.007),
            halfSpace([0, 1, 0], y + 0.03),
          ),
          undefined,
          0,
        )
        .add(torus([x, y + 0.03, z], 0.08, 0.009), undefined, 0);
    if (i === 1)
      s.layer(M.rags)
        .add(capsule([x, y + 0.05, z], [x + 0.01, y - 0.09, z], 0.02, 0.05), undefined, 0.02)
        .add(capsule([x, y + 0.05, z], [x - 0.05, y - 0.05, z], 0.014, 0.03), undefined, 0.02);
    if (i === 2)
      s.layer(M.iron)
        .add(cylinder([x, y, z], 0.06, 0.05, 0.02), undefined, 0)
        .add(capsule([x + 0.05, y + 0.02, z], [x + 0.15, y + 0.08, z], 0.011), undefined, 0);
  });
  // His lantern hangs at the last hook
  const lamp: Vec3 = [0.5, 1.44, 0.48];
  s.layer(M.brass)
    .add(cylinder(add(lamp, [0, 0.085, 0]), 0.055, 0.014, 0.006), undefined, 0)
    .add(capsule(add(lamp, [0, 0.09, 0]), add(lamp, [0, 0.14, 0]), 0.034, 0.01), undefined, 0.01)
    .add(cylinder(add(lamp, [0, -0.085, 0]), 0.058, 0.016, 0.006), undefined, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    iron.add(
      capsule(
        add(lamp, [sin(a) * 0.05, -0.08, cos(a) * 0.05]),
        add(lamp, [sin(a) * 0.05, 0.08, cos(a) * 0.05]),
        0.006,
      ),
      undefined,
      0,
    );
  }
  s.layer(vary(M.flame, { color: hex('#ffb347'), glow: 6 })).add(
    ellipsoid(lamp, [0.03, 0.055, 0.03]),
    undefined,
    0,
  );
  return {
    name: 'traderCart',
    layers: s.layers,
    min: [-1.02, -0.01, -0.72],
    max: [1.82, 2.16, 0.72],
    cell: 0.0125,
    vertices: 12800,
  };
}

const PELT = vary(M.darkCloth, {
  color: hex('#3b332f'),
  edge: hex('#8d7f74'),
  rough: 0.82,
  detail: 'skin',
  wear: 0.35,
  crease: 0.8,
  vary: 0.4,
});
const PINK = vary(M.skin, { color: hex('#c08078'), edge: hex('#e8b6ac') });
const fur = (x: number, y: number, z: number): number =>
  (noise3(x * 13, y * 13, z * 38) + noise3(x * 34, y * 34, z * 80) * 0.6) * 0.012;

/** A mole as big as a pony, in a harness with bells. It looks along +z. */
function mole(): Sculpt {
  const s = new Sculptor();
  s.layer(PELT, { relief: fur, reliefMax: 0.022 })
    .add(ellipsoid([0, 0.36, -0.12], [0.33, 0.33, 0.46]), 'body', 0.12)
    .add(ellipsoid([0, 0.34, 0.24], [0.28, 0.28, 0.32]), 'chest', 0.12)
    .add(ellipsoid([0.2, 0.17, -0.38], [0.13, 0.14, 0.17]), 'legL', 0.06)
    .add(ellipsoid([-0.2, 0.17, -0.38], [0.13, 0.14, 0.17]), 'legR', 0.06);
  const skin = s.layer(PINK, {
    relief: (x, y, z) => sin(z * 90) * 0.002 + noise3(x * 20, y * 20, z * 20) * 0.003,
    reliefMax: 0.005,
  });
  skin
    .add(capsule([0, 0.24, -0.53], [0.026, 0.17, -0.65], 0.04, 0.026), 'tail1', 0.03)
    .add(capsule([0.026, 0.17, -0.65], [0.05, 0.1, -0.76], 0.026, 0.013), 'tail2', 0.03);
  const claw = s.layer(M.bone);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    // Shovels for hands
    skin
      .add(capsule([0.24 * k, 0.2, 0.3], [0.36 * k, 0.1, 0.42], 0.08, 0.06), `arm${tag}`, 0.03)
      .add(
        place(ellipsoid([0, 0, 0], [0.095, 0.038, 0.115]), [0.4 * k, 0.065, 0.48], [0.1, 0.35 * k, 0.1 * k]),
        `hand${tag}`,
        0.03,
      )
      .add(capsule([0.2 * k, 0.19, -0.36], [0.225 * k, 0.07, -0.31], 0.06, 0.045), `leg${tag}`, 0.03)
      .add(ellipsoid([0.23 * k, 0.045, -0.24], [0.06, 0.035, 0.12]), `foot${tag}`, 0.03);
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.3 + 0.35 * k;
      const from: Vec3 = [0.4 * k + sin(a) * 0.09, 0.065, 0.48 + cos(a) * 0.09];
      claw.add(
        capsule(from, [from[0] + sin(a) * 0.1, 0.022, from[2] + cos(a) * 0.1], 0.019, 0.004),
        `hand${tag}`,
        0,
      );
    }
    for (let i = 0; i < 3; i++)
      claw.add(
        capsule([(0.2 + i * 0.03) * k, 0.03, -0.14], [(0.2 + i * 0.035) * k, 0.014, -0.08], 0.012, 0.003),
        `foot${tag}`,
        0,
      );
  }
  // Harness: collar, belly strap, bells
  const strap = s.layer(M.leather);
  strap
    .add(
      place(stretch(torus([0, 0, 0], 0.29, 0.03), [1.02, 1, 1.02]), [0, 0.34, 0.2], [PI / 2 - 0.12, 0, 0]),
      'chest',
      0,
    )
    .add(
      shape(
        (x, y, z) =>
          max(
            abs(ellipsoid([0, 0.36, -0.12], [0.33, 0.33, 0.46]).d(x, y, z) - 0.014) - 0.011,
            abs(z + 0.2) - 0.032,
          ),
        [0, 0.36, -0.2],
        0.42,
      ),
      'body',
      0,
    );
  const bell = s.layer(M.gold);
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.42;
    bell.add(sphere([sin(a) * 0.32, 0.34 + cos(a) * 0.32, 0.17 - cos(a) * 0.036], 0.028), 'chest', 0);
  }
  // A small blanket and a bag on its back
  s.layer(vary(M.redCloth, { color: hex('#5e1a1c') }), {
    relief: (x, _y, z) => sin(x * 40 + z * 8) * 0.004,
    reliefMax: 0.005,
  }).add(
    shape(
      (x, y, z) =>
        max(
          abs(ellipsoid([0, 0.36, -0.12], [0.33, 0.33, 0.46]).d(x, y, z) - 0.02) - 0.01,
          abs(z + 0.14) - 0.2,
          0.34 + abs(sin(z * 26)) * 0.03 - y,
        ),
      [0, 0.5, -0.14],
      0.42,
    ),
    'body',
    0,
  );
  return {
    name: 'mole',
    rig: RIGS.mole,
    layers: s.layers,
    min: [-0.58, -0.01, -0.8],
    max: [0.58, 0.75, 0.72],
    cell: 0.0095,
    vertices: 9400,
  };
}

/** The head of the mole on its own, so that it can sniff. The neck is at the origin. */
function moleHead(): Sculpt {
  const s = new Sculptor();
  s.layer(PELT, { relief: fur, reliefMax: 0.022 })
    .add(ellipsoid([0, 0.02, 0.06], [0.22, 0.21, 0.24]))
    .add(capsule([0, 0, 0.18], [0, -0.03, 0.33], 0.135, 0.075), undefined, 0.08);
  const nose = s.layer(PINK, { relief: (_x, _y, z) => sin(z * 120) * 0.0025, reliefMax: 0.003 });
  nose.add(capsule([0, -0.03, 0.32], [0, -0.022, 0.42], 0.066, 0.043), undefined, 0.03);
  // The star
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    nose.add(
      capsule(
        [sin(a) * 0.03, -0.02 + cos(a) * 0.03, 0.425],
        [sin(a) * 0.082, -0.02 + cos(a) * 0.082, 0.452],
        0.0145,
        0.009,
      ),
      undefined,
      0.008,
    );
  }
  s.layer(vary(M.black, { rough: 0.1 }))
    .add(sphere([0.105, 0.075, 0.235], 0.015))
    .add(sphere([-0.105, 0.075, 0.235], 0.015))
    .add(sphere([0.014, -0.02, 0.462], 0.01))
    .add(sphere([-0.014, -0.02, 0.462], 0.01));
  const hair = s.layer(vary(M.bone, { rough: 0.6 }));
  for (const k of [1, -1])
    for (let i = 0; i < 3; i++)
      hair.add(
        capsule([0.06 * k, -0.04 + i * 0.022, 0.33], [0.2 * k, -0.07 + i * 0.05, 0.37], 0.0038, 0.0018),
        undefined,
        0,
      );
  // Two teeth and a lantern strapped to the forehead
  hair
    .add(box([0.017, -0.105, 0.33], [0.013, 0.032, 0.007], 0.004), undefined, 0)
    .add(box([-0.017, -0.105, 0.33], [0.013, 0.032, 0.007], 0.004), undefined, 0);
  s.layer(M.leather).add(
    shape(
      (x, y, z) =>
        max(
          abs(ellipsoid([0, 0.02, 0.06], [0.22, 0.21, 0.24]).d(x, y, z) - 0.014) - 0.01,
          abs(z - 0.11 - y * 0.25) - 0.02,
        ),
      [0, 0.02, 0.1],
      0.28,
    ),
    undefined,
    0,
  );
  s.layer(M.brass)
    .add(place(cylinder([0, 0, 0], 0.052, 0.034, 0.01), [0, 0.238, 0.19], [1.1, 0, 0]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.05, 0.01), [0, 0.254, 0.222], [1.1, 0, 0]), undefined, 0);
  s.layer(vary(M.flame, { color: hex('#ffc56a'), glow: 5 })).add(
    place(ellipsoid([0, 0, 0], [0.041, 0.016, 0.041]), [0, 0.254, 0.22], [1.1, 0, 0]),
    undefined,
    0,
  );
  return {
    name: 'moleHead',
    layers: s.layers,
    min: [-0.26, -0.24, -0.22],
    max: [0.26, 0.34, 0.5],
    cell: 0.0066,
    vertices: 4200,
  };
}

export const MODELS = { trader, traderCart: cart, mole, moleHead };
