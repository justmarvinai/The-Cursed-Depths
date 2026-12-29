import { FACE } from '../../src/shared/face.ts';
import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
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
  shell,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, type Material, vary } from '../lib/materials.ts';
import { type Layer, type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { furry, leatherGrain, SIDES, worn } from '../parts/armour.ts';
import { CAP, cord, curve, LUMEN, STALK } from '../parts/jungle.ts';
import { flame } from '../parts/lava.ts';

/** What the trader is so proud of. None of it is of any use, and all of it is worn with dignity. */
const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math;
type P = [number, number, number];

/** Paint: one even colour. */
const paint = (color: string, more: Partial<Material> = {}): Material =>
  vary(M.bone, {
    color: hex(color),
    detail: 'none',
    rough: 0.7,
    wear: 0.15,
    crease: 0.55,
    vary: 0.15,
    ...more,
  });
const HEAD = { bone: 'head', stiff: true } as const;
const BACK = { bone: 'chest', stiff: true } as const;
const WHITE = paint('#e9e4d8');
const wax: Material = paint('#e6d3a2', { rough: 0.35 });
const CLOSER = 0.045;
const [EX, EY] = FACE.eye;
/** Moves all of it closer to the back. Whoever wears plate has it stuck in there a little deeper. */
function closer(s: Sculptor, by: number): Sculptor {
  for (const l of s.layers) {
    const { relief, material: m } = l;
    const { color } = m;
    for (const p of l.parts) p.shape = place(p.shape, [0, 0, by]);
    l.cuts = l.cuts?.map((c) => place(c, [0, 0, by]));
    if (relief) l.relief = (x, y, z) => relief(x, y, z - by);
    if (typeof color === 'function') l.material = { ...m, color: (x, y, z) => color(x, y, z - by) };
  }
  return s;
}
/** Leans everything that belongs to a hat to one side, around the top of the head. */
const tilted = (s: Shape, x: number, z: number): Shape =>
  place(place(s, [0, -1.79, 0]), [0, 1.79, 0], [x, 0, z]);

/** Paper, glue, and a birthday that everybody has forgotten. */
function partyHat(): Sculpt {
  const s = new Sculptor();
  const [low, high] = [1.79, 2.06];
  const cone = shape(
    (x, y, z) => max((hypot(x, z + 0.01) - (high - y) * 0.31) * 0.93, low - y, y - high),
    [0, 1.92, 0],
    0.17,
  );
  const lean = (q: Shape): Shape => tilted(q, -0.12, -0.2);
  // Stripes that wind up to the top, in two colours
  const stripes = (k: number): Shape =>
    shape(
      (x, y, z) => {
        const u = (atan2(x, z + 0.01) / (PI * 2)) * 2 + (y - low) * 9 + 20;
        const on = (abs((u % 1) - 0.5) - 0.25) * k * 0.06;
        return max(cone.d(x, y, z), on);
      },
      cone.c,
      cone.r,
    );
  s.layer(paint('#c3273a', { rough: 0.55 }), HEAD).add(lean(stripes(1)), undefined, 0);
  s.layer(paint('#f0c94a', { rough: 0.55 }), HEAD).add(lean(stripes(-1)), undefined, 0);
  const wool = s.layer(paint('#7fd0e8', { rough: 1 }), {
    ...HEAD,
    relief: (x, y, z) => noise3(x * 120, y * 120, z * 120) * 0.012,
    reliefMax: 0.012,
  });
  wool.add(lean(sphere([0, high - 0.004, -0.01], 0.032)), undefined, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    wool.add(lean(sphere([sin(a) * 0.086, low + 0.002, cos(a) * 0.086 - 0.01], 0.0145)), undefined, 0.004);
  }
  // The rubber band that hurts
  s.layer(M.black, HEAD)
    .add(capsule([0.08, 1.79, 0.0], [0.074, 1.66, 0.012], 0.002), undefined, 0)
    .add(capsule([-0.09, 1.76, 0.0], [-0.074, 1.66, 0.012], 0.002), undefined, 0)
    .add(capsule([0.074, 1.66, 0.012], [0, 1.578, 0.07], 0.002), undefined, 0)
    .add(capsule([-0.074, 1.66, 0.012], [0, 1.578, 0.07], 0.002), undefined, 0);
  return worn('partyHat', s, [-0.16, 1.55, -0.18], [0.16, 2.13, 0.14], 3800, 0.0058);
}

/** Tall, white and full of air. */
function cookHat(): Sculpt {
  const s = new Sculptor();
  const cloth = vary(M.sackcloth, { color: hex('#e4dfd4'), edge: hex('#ffffff'), wear: 0.3, vary: 0.2 });
  s.layer(cloth, HEAD).add(
    shape(
      (x, y, z) =>
        max(abs(hypot(x / 0.099, (z + 0.012) / 0.12) - 1) * 0.105 - 0.0085, abs(y - 1.812) - 0.037),
      [0, 1.81, 0],
      0.14,
    ),
    undefined,
    0,
  );
  s.layer(cloth, {
    ...HEAD,
    relief: (x, y, z) =>
      (abs(sin(atan2(x, z) * 7 + sin(y * 20) * 0.6)) - 0.6) * 0.018 + fbm(x * 12, y * 12, z * 12, 2) * 0.012,
    reliefMax: 0.026,
  })
    .add(ellipsoid([0.01, 1.945, -0.015], [0.15, 0.078, 0.155]), undefined, 0)
    .add(ellipsoid([0.05, 1.985, 0.01], [0.09, 0.055, 0.09]), undefined, 0.03)
    .add(capsule([0, 1.84, -0.01], [0, 1.9, -0.012], 0.1, 0.112), undefined, 0.03);
  // Tomato, probably
  s.layer(paint('#a52a1c', { rough: 0.4 }), HEAD)
    .add(ellipsoid([-0.06, 1.822, 0.092], [0.018, 0.012, 0.008]), undefined, 0)
    .add(ellipsoid([-0.038, 1.805, 0.104], [0.008, 0.007, 0.006]), undefined, 0);
  return worn('cookHat', s, [-0.2, 1.76, -0.21], [0.2, 2.08, 0.18], 4200, 0.0066);
}

/** She laid an egg up there once and has not left since. */
function henHat(): Sculpt {
  const s = new Sculptor();
  const straw = s.layer(vary(M.sackcloth, { color: hex('#c49a4a'), edge: hex('#f3da92'), wear: 0.6 }), {
    ...HEAD,
    relief: (x, y, z) => sin(atan2(x, z) * 34 + y * 160 + noise3(x * 30, y * 30, z * 30) * 5) * 0.005,
    reliefMax: 0.006,
  });
  straw.add(place(torus([0, 0, 0], 0.094, 0.03), [0, 1.8, -0.012]), undefined, 0);
  straw.add(ellipsoid([0, 1.806, -0.012], [0.09, 0.03, 0.1]), undefined, 0.01);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    straw.add(
      capsule(
        [sin(a) * 0.1, 1.8, cos(a) * 0.1 - 0.012],
        [sin(a + 0.5) * 0.158, 1.786 + ((i * 7) % 5) * 0.012, cos(a + 0.5) * 0.158 - 0.012],
        0.0035,
        0.0018,
      ),
      undefined,
      0,
    );
  }
  const feathers = (x: number, y: number, z: number): number => {
    const u = atan2(x, y - 1.9) * 5;
    const v = z * 34;
    const row = Math.floor(v);
    const a = u + (row % 2 ? 0.5 : 0);
    const fx = a - Math.floor(a) - 0.5;
    return max(0, v - row - sqrt(max(0, 0.27 - fx * fx))) * 0.0085;
  };
  const down = s.layer(paint('#b5673a', { rough: 0.95, edge: hex('#e9b27c'), wear: 0.5, crease: 0.9 }), {
    ...HEAD,
    relief: feathers,
    reliefMax: 0.006,
  });
  down
    .add(ellipsoid([0, 1.888, -0.018], [0.084, 0.082, 0.108]), undefined, 0)
    .add(capsule([0, 1.94, 0.045], [0, 2.028, 0.078], 0.05, 0.034), undefined, 0.03)
    .add(ellipsoid([0, 2.045, 0.084], [0.034, 0.035, 0.037]), undefined, 0.016);
  for (const k of SIDES)
    down.add(
      place(ellipsoid([0, 0, 0], [0.02, 0.05, 0.082]), [0.08 * k, 1.912, -0.03], [0.2, 0.1 * k, 0.12 * k]),
      undefined,
      0.006,
    );
  // The tail stands up like a fan.
  const tail = s.layer(paint('#3f2a22', { rough: 0.8, edge: hex('#a8653c'), wear: 0.6 }), HEAD);
  for (let i = -2; i <= 2; i++)
    tail.add(
      place(
        ellipsoid([0, 0.05, 0], [0.017, 0.062, 0.0085]),
        [i * 0.014, 1.94, -0.108],
        [-0.75 + abs(i) * 0.1, 0, -i * 0.24],
      ),
      undefined,
      0.003,
    );
  s.layer(paint('#d32a2a', { rough: 0.5 }), HEAD)
    .add(sphere([0, 2.082, 0.104], 0.013), undefined, 0.004)
    .add(sphere([0, 2.09, 0.085], 0.0155), undefined, 0.004)
    .add(sphere([0, 2.084, 0.064], 0.0125), undefined, 0.004)
    .add(ellipsoid([0.008, 2.012, 0.117], [0.0065, 0.0145, 0.0065]), undefined, 0.002)
    .add(ellipsoid([-0.008, 2.012, 0.117], [0.0065, 0.0145, 0.0065]), undefined, 0.002);
  s.layer(paint('#eda52b', { rough: 0.4 }), HEAD).add(
    capsule([0, 2.042, 0.112], [0, 2.034, 0.145], 0.0125, 0.002),
    undefined,
    0,
  );
  const eyes = s.layer(WHITE, HEAD);
  const dots = s.layer(M.black, HEAD);
  for (const k of SIDES) {
    eyes.add(sphere([0.026 * k, 2.054, 0.104], 0.0095), undefined, 0);
    // One of them looks somewhere else.
    dots.add(sphere([(k > 0 ? 0.031 : 0.029) * k, k > 0 ? 2.056 : 2.05, 0.1115], 0.0048), undefined, 0);
  }
  return worn('henHat', s, [-0.19, 1.77, -0.22], [0.19, 2.12, 0.19], 6200, 0.0056);
}

/** The oldest lamp a miner can wear. It drips. */
function candleHat(): Sculpt {
  const s = new Sculptor();
  const felt = s.layer(vary(M.darkCloth, { color: hex('#4b3a2b'), edge: hex('#a48a66') }), {
    ...HEAD,
    relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.008,
    reliefMax: 0.008,
  });
  felt
    .add(
      intersect(ellipsoid([0, 1.752, -0.012], [0.104, 0.118, 0.125]), halfSpace([0, -1, 0], -1.79)),
      undefined,
      0,
    )
    .add(
      shape(
        (x, y, z) => {
          const r = hypot(x, z + 0.012);
          const lift =
            1.795 + smoothstep(0.1, 0.2, r) * 0.016 * sin(atan2(x, z) * 2) + noise3(x * 9, 2, z * 9) * 0.012;
          return max(abs(y - lift) - 0.0075, r - 0.176 - noise3(x * 14, 5, z * 14) * 0.012) * 0.85;
        },
        [0, 1.8, 0],
        0.21,
      ),
      undefined,
      0.016,
    );
  s.layer(paint('#8a2f26', { detail: 'cloth', rough: 0.9 }), HEAD).add(
    shape(
      (x, y, z) => max(abs(hypot(x / 0.1, (z + 0.012) / 0.121) - 1) * 0.11 - 0.009, abs(y - 1.822) - 0.012),
      [0, 1.82, 0],
      0.14,
    ),
    undefined,
    0,
  );
  const candles: [number, number, number, number][] = [
    [0, 0.02, 0.115, 0.024],
    [0.072, 0.012, 0.074, 0.02],
    [-0.068, -0.012, 0.088, 0.021],
    [0.014, -0.066, 0.058, 0.02],
    [-0.105, 0.085, 0.04, 0.017],
  ];
  const tallow = s.layer(wax, {
    ...HEAD,
    relief: (x, y, z) => max(0, noise3(x * 70, y * 14, z * 70)) * -0.008,
    reliefMax: 0.006,
  });
  const wick = s.layer(M.black, HEAD);
  const fire = s.layer(vary(M.flame, { glow: 2.6 }), HEAD);
  for (const [x, z, h, r] of candles) {
    const y = 1.8 + sqrt(max(0, 1 - (x / 0.11) ** 2 - ((z + 0.012) / 0.13) ** 2)) * 0.066;
    tallow
      .add(capsule([x, y, z], [x, y + h, z], r * 1.05, r * 0.92), undefined, 0)
      .add(ellipsoid([x, y + 0.004, z], [r * 1.7, 0.011, r * 1.6]), undefined, 0.012);
    wick.add(capsule([x, y + h, z], [x + 0.002, y + h + r + 0.009, z], 0.0028), undefined, 0);
    fire.add(place(flame(0.0135, 0.058, x * 50 + 2), [x + 0.002, y + h + r + 0.007, z]), undefined, 0);
  }
  return worn('candleHat', s, [-0.21, 1.76, -0.22], [0.21, 2.1, 0.2], 5600, 0.006);
}

/** It has grown there on its own. The trader sells it as a hat. */
function capHat(): Sculpt {
  const s = new Sculptor();
  const [y0, r, h] = [1.79, 0.196, 0.17];
  const dome = shape(
    (x, y, z) => {
      const t = max(0, min(1, (y - y0) / h));
      const wide = r * sqrt(max(0.0001, 1 - t * t)) * (1 + 0.05 * sin(atan2(x, z) * 3 + 1));
      return max((hypot(x, z + 0.01) - wide) * 0.75, y0 - 0.012 - y + hypot(x, z) * 0.12, y - y0 - h);
    },
    [0, y0 + 0.07, 0],
    0.24,
  );
  const lean = (q: Shape): Shape => tilted(q, 0.06, 0.14);
  s.layer(paint('#b2221c', { rough: 0.32, edge: hex('#ff8a6a'), wear: 0.35 }), HEAD)
    .add(lean(dome), undefined, 0)
    .cut(lean(ellipsoid([0, 1.76, -0.01], [0.165, 0.06, 0.17])));
  s.layer(STALK, {
    ...HEAD,
    relief: (x, _y, z) => (0.5 - 0.5 * cos(atan2(x, z + 0.01) * 46)) * 0.006,
    reliefMax: 0.006,
  })
    .add(
      lean(
        shape(
          (x, y, z) => max(abs(y - 1.8 - hypot(x, z) * 0.06) - 0.012, hypot(x, z + 0.01) - 0.17),
          [0, 1.8, 0],
          0.2,
        ),
      ),
      undefined,
      0,
    )
    .add(capsule([0, 1.79, -0.01], [0, 1.83, -0.01], 0.104, 0.1), undefined, 0.02);
  const spots = s.layer(paint('#f2e6cc', { rough: 0.9 }), HEAD);
  for (const [a, t, q] of [
    [0.1, 0.5, 0.034],
    [1.3, 0.3, 0.028],
    [2.4, 0.55, 0.036],
    [3.7, 0.35, 0.03],
    [4.8, 0.6, 0.026],
    [5.6, 0.25, 0.022],
    [0.7, 0.86, 0.03],
    [3.1, 0.9, 0.022],
  ]) {
    const w = r * sqrt(1 - t * t);
    spots.add(
      lean(ellipsoid([sin(a) * w, y0 + h * t, cos(a) * w - 0.01], [q, q * 0.62, q])),
      undefined,
      0.002,
    );
  }
  // A small one has moved in.
  spots.add(lean(capsule([0.085, 1.925, 0.05], [0.098, 1.985, 0.056], 0.0085, 0.007)), undefined, 0.004);
  s.layer(CAP, HEAD).add(lean(ellipsoid([0.1, 1.99, 0.057], [0.029, 0.021, 0.029])), undefined, 0);
  s.layer(LUMEN, HEAD).add(lean(ellipsoid([0.1, 1.979, 0.057], [0.02, 0.008, 0.02])), undefined, 0);
  return worn('capHat', s, [-0.24, 1.72, -0.24], [0.24, 2.05, 0.23], 5200, 0.0066);
}

/** The light inside comes from an idea. */
function pumpkinHat(): Sculpt {
  const s = new Sculptor();
  const outside = shape(
    (x, y, z) => {
      const a = atan2(x, z);
      const groove = 1 - abs(cos(a * 5)) ** 0.5;
      const w = 0.168 - groove * 0.02;
      const q = (hypot(hypot(x, z) / w, (y - 1.735) / 0.148) - 1) * 0.14;
      const dent = 0.026 * smoothstep(0.06, 0, hypot(x, z)) * (y > 1.735 ? 1 : 0);
      return (q + dent) * 0.8;
    },
    [0, 1.735, 0],
    0.2,
  );
  const holes: Shape[] = [];
  for (const k of SIDES)
    holes.push(
      place(
        shape(
          (x, y, z) => max(-y - 0.022, (y * 0.62 + abs(x) * 0.95 - 0.021) * 0.85, abs(z) - 0.09),
          [0, 0, 0],
          0.1,
        ),
        [0.055 * k, 1.758, 0.135],
        [0, 0.35 * k, -0.18 * k],
      ),
    );
  holes.push(
    shape(
      (x, y, z) => max(-(y - 1.706) - 0.0, y - 1.706 + abs(x) * 1.4 - 0.019, abs(z - 0.16) - 0.06) * 0.7,
      [0, 1.71, 0.16],
      0.07,
    ),
    // A grin with four teeth
    shape(
      (x, y, z) => {
        const mid = 1.655 + x * x * 5;
        const tooth = ((abs(x) + 0.012) % 0.044) - 0.022;
        const upper = abs(tooth) < 0.0095 ? 0.012 : 0;
        const under = abs(abs(tooth) - 0.022) < 0.009 ? 0.011 : 0;
        return (
          max(y - mid - 0.021 + upper, mid - 0.021 + under - y, abs(x) - 0.088, abs(z - 0.13) - 0.08) * 0.6
        );
      },
      [0, 1.665, 0.14],
      0.13,
    ),
  );
  const rind = s.layer(paint('#d8701c', { rough: 0.45, edge: hex('#ffc070'), wear: 0.35, crease: 0.9 }), {
    ...HEAD,
    relief: (x, y, z) => fbm(x * 22, y * 9, z * 22, 3) * 0.004,
    reliefMax: 0.004,
  });
  rind.add(shell(outside, 0.0095), undefined, 0).cut(ellipsoid([0, 1.585, -0.01], [0.092, 0.05, 0.09]));
  for (const h of holes) rind.cut(h);
  // Light, and nobody behind it
  s.layer(vary(M.flame, { color: hex('#ff9a2a'), glow: 1.15 }), HEAD).add(
    shape((x, y, z) => outside.d(x, y, z) + 0.021, outside.c, outside.r),
    undefined,
    0,
  );
  const stalk = s.layer(
    paint('#5c6a2a', { rough: 0.85, detail: 'wood', edge: hex('#a8b46a'), wear: 0.5 }),
    HEAD,
  );
  cord(
    stalk,
    curve(
      [
        [0, 1.85, 0],
        [0.004, 1.892, -0.004],
        [0.028, 1.932, -0.012],
        [0.058, 1.94, -0.016],
      ],
      3,
    ) as P[],
    0.024,
    0.0135,
    0.012,
  );
  s.layer(paint('#4a6a26', { rough: 0.6 }), HEAD).add(
    place(ellipsoid([0, 0, 0], [0.052, 0.0055, 0.034]), [-0.052, 1.885, 0.02], [0.2, 0.5, 0.3]),
    undefined,
    0,
  );
  return worn('pumpkinHat', s, [-0.2, 1.54, -0.2], [0.2, 1.98, 0.2], 7200, 0.0056);
}

/** Dented on three sides. Every dent is a story, and every story ends the same way. */
function potHat(): Sculpt {
  const s = new Sculptor();
  const lean = (q: Shape): Shape => place(tilted(q, -0.1, 0.1), [0, -0.022, 0]);
  const pot = shape(
    (x, y, z) => {
      const r = hypot(x, z + 0.012);
      const wall = r - 0.119 - (1.9 - y) * 0.05;
      const dent = smoothstep(0.075, 0, hypot(x - 0.11, y - 1.86, z - 0.07)) * 0.022;
      const q: [number, number] = [max(0, wall + 0.02), max(0, y - 1.905 + 0.02)];
      return (max(min(max(wall + 0.02, y - 1.885), 0) + hypot(...q) - 0.02, 1.775 - y) + dent) * 0.85;
    },
    [0, 1.84, 0],
    0.17,
  );
  const iron = s.layer(vary(M.iron, { color: hex('#6a6d70'), edge: hex('#dfe3e6'), rough: 0.4, wear: 0.9 }), {
    ...HEAD,
    relief: (x, y, z) => fbm(x * 16, y * 16, z * 16, 3) * 0.004,
    reliefMax: 0.004,
  });
  iron
    .add(intersect(shell(lean(pot), 0.006), lean(halfSpace([0, -1, 0], -1.782))), undefined, 0)
    .add(lean(place(torus([0, 0, 0], 0.1265, 0.0075), [0, 1.784, -0.012])), undefined, 0);
  // The handle sticks out behind, and there is a second one in front of the forehead.
  iron
    .add(lean(capsule([0, 1.815, -0.135], [0, 1.838, -0.3], 0.0125, 0.0135)), undefined, 0.008)
    .add(lean(place(torus([0, 0, 0], 0.026, 0.0062), [0, 1.818, 0.128], [0, 0, 0])), undefined, 0.004);
  for (const x of [0.02, -0.02]) iron.add(lean(sphere([x, 1.826, -0.127], 0.0085)), undefined, 0);
  s.layer(M.oldWood, HEAD).add(
    lean(capsule([0, 1.834, -0.235], [0, 1.848, -0.325], 0.0175, 0.0165)),
    undefined,
    0,
  );
  s.layer(M.leather, HEAD)
    .add(capsule([0.108, 1.785, 0.008], [0.081, 1.655, 0.014], 0.0055), undefined, 0)
    .add(capsule([-0.108, 1.775, 0.008], [-0.081, 1.655, 0.014], 0.0055), undefined, 0)
    .add(capsule([0.081, 1.655, 0.014], [0, 1.578, 0.068], 0.0055), undefined, 0)
    .add(capsule([-0.081, 1.655, 0.014], [0, 1.578, 0.068], 0.0055), undefined, 0);
  return worn('potHat', s, [-0.17, 1.55, -0.38], [0.17, 1.96, 0.2], 4600, 0.006);
}

/** Fresh, last week. It has tried to eat the hero, and both have agreed to a draw. */
function fishHat(): Sculpt {
  const s = new Sculptor();
  // The body stands on the head, the tail hangs over to one side.
  const spine = curve(
    [
      [0, 1.77, 0.0],
      [0.0, 1.87, -0.018],
      [0.03, 1.975, -0.05],
      [0.105, 2.03, -0.075],
      [0.168, 2.005, -0.085],
    ],
    5,
  ) as P[];
  const skin = s.layer(
    vary(M.bone, {
      color: (_x, y, z) => {
        const t = smoothstep(-0.05, 0.09, z + (y - 1.8) * 0.1);
        return [0.14 + t * 0.46, 0.27 + t * 0.4, 0.33 + t * 0.32];
      },
      edge: hex('#dff2f2'),
      rough: 0.25,
      detail: 'none',
      wear: 0.4,
      crease: 0.9,
    }),
    {
      ...HEAD,
      relief: (x, y, z) => {
        const u = atan2(x, z) * 5.5;
        const v = y * 46;
        const row = Math.floor(v);
        const a = u + (row % 2 ? 0.5 : 0);
        const fx = a - Math.floor(a) - 0.5;
        return max(0, sqrt(max(0, 0.27 - fx * fx)) - (v - row)) * 0.006 * smoothstep(1.83, 1.87, y);
      },
      reliefMax: 0.004,
    },
  );
  const n = spine.length - 1;
  for (let i = 0; i < n; i++) {
    const r = (t: number): number => 0.125 * (1 - t) ** 0.62 + 0.014;
    skin.add(capsule(spine[i], spine[i + 1], r(i / n), r((i + 1) / n)), undefined, 0.012);
  }
  // The mouth, around the forehead
  skin.cut(ellipsoid([0, 1.72, 0.012], [0.106, 0.098, 0.122])).cut(halfSpace([0, 1, 0.1], 1.752));
  s.layer(paint('#d98a84', { rough: 0.3 }), HEAD).add(
    shape(
      (x, y, z) => hypot(hypot(x / 0.96, (z - 0.004) / 1.12) - 0.117, y - 1.764 + z * 0.06) - 0.0145,
      [0, 1.765, 0],
      0.16,
    ),
    undefined,
    0,
  );
  const fin = s.layer(paint('#c7673a', { rough: 0.4, edge: hex('#ffd0a0'), wear: 0.5 }), {
    ...HEAD,
    relief: (x, y, z) => sin((x * 0.7 + y + z * 0.4) * 130) * 0.0012,
    reliefMax: 0.003,
  });
  const blade = (at: P, turn: P, long: number, wide: number): void => {
    fin.add(
      place(
        shape(
          (x, y, z) => {
            const t = max(0, min(1, y / long));
            return (
              max(
                abs(z) - 0.0075 * (1 - t * 0.4),
                abs(x) - wide * (0.3 + t * 0.7),
                -y,
                y - long + (abs(x) / wide) ** 2 * -0.02 + 0.01,
              ) * 0.75
            );
          },
          [0, long / 2, 0],
          long,
        ),
        at,
        turn,
      ),
      undefined,
      0.003,
    );
  };
  blade([0.165, 2.005, -0.084], [0.1, 0, -1.1], 0.1, 0.044);
  blade([0.165, 2.0, -0.084], [0.1, 0, -2.2], 0.09, 0.04);
  blade([0.118, 1.85, 0.0], [0.3, 0.2, -1.25], 0.085, 0.034);
  blade([-0.112, 1.85, 0.0], [0.3, -0.2, 1.25], 0.085, 0.034);
  blade([0.0, 1.9, -0.115], [-0.9, 0, 0], 0.085, 0.04);
  const eyes = s.layer(paint('#f2e9b8', { rough: 0.15 }), HEAD);
  const dots = s.layer(M.black, HEAD);
  for (const k of SIDES) {
    eyes.add(sphere([0.076 * k, 1.856, 0.082], 0.0275), undefined, 0);
    dots.add(sphere([0.088 * k, 1.864, 0.102], 0.0125), undefined, 0);
  }
  return worn('fishHat', s, [-0.23, 1.73, -0.24], [0.28, 2.12, 0.16], 6600, 0.006);
}

const TEMPLES = (s: Sculptor, m: Material, y: number): void => {
  const arms = s.layer(m, HEAD);
  for (const k of SIDES)
    arms.add(capsule([0.071 * k, y, 0.076], [0.088 * k, y + 0.004, -0.02], 0.0032), undefined, 0);
};

/** Nobody recognises you. Everybody asks who you are supposed to be. */
function noseGlasses(): Sculpt {
  const s = new Sculptor();
  const frame = s.layer(paint('#15110f', { rough: 0.25 }), HEAD);
  for (const k of SIDES)
    frame.add(
      place(torus([0, 0, 0], 0.0245, 0.0044), [EX * 1.08 * k, EY, 0.1015], [PI / 2 - 0.05, 0, -0.12 * k]),
      undefined,
      0,
    );
  frame.add(capsule([-0.012, EY + 0.006, 0.1065], [0.012, EY + 0.006, 0.1065], 0.0038), undefined, 0.002);
  TEMPLES(s, paint('#15110f', { rough: 0.25 }), EY + 0.006);
  s.layer(paint('#e3a184', { rough: 0.4 }), HEAD)
    .add(capsule([0, 1.697, 0.104], [0, 1.67, 0.137], 0.0125, 0.0215), undefined, 0)
    .add(sphere([0.0165, 1.664, 0.122], 0.0125), undefined, 0.008)
    .add(sphere([-0.0165, 1.664, 0.122], 0.0125), undefined, 0.008);
  const hair = s.layer(paint('#231812', { rough: 1, detail: 'wood', grain: 'x' }), {
    ...HEAD,
    relief: (x, y, z) => sin(x * 260 + y * 190 + noise3(x * 40, y * 40, z * 40) * 4) * 0.003,
    reliefMax: 0.004,
  });
  for (const k of SIDES) {
    hair
      .add(capsule([0.004 * k, 1.647, 0.121], [0.034 * k, 1.638, 0.106], 0.0125, 0.0095), undefined, 0.004)
      .add(capsule([0.034 * k, 1.638, 0.106], [0.05 * k, 1.645, 0.089], 0.0095, 0.002), undefined, 0.004)
      .add(
        capsule([0.015 * k, EY + 0.031, 0.108], [0.056 * k, EY + 0.037, 0.093], 0.0095, 0.0055),
        undefined,
        0.002,
      );
  }
  return worn('noseGlasses', s, [-0.1, 1.61, -0.03], [0.1, 1.76, 0.17], 2600, 0.0036);
}

/** It squeaks. Only the enemies can hear it. */
function redNose(): Sculpt {
  const s = new Sculptor();
  s.layer(paint('#d3161c', { rough: 0.12, edge: hex('#ff9a90'), wear: 0.2 }), HEAD).add(
    sphere([0, 1.671, 0.117], 0.0245),
    undefined,
    0,
  );
  const band = s.layer(M.black, HEAD);
  for (const k of SIDES)
    band
      .add(capsule([0.02 * k, 1.673, 0.104], [0.062 * k, 1.685, 0.076], 0.0016), undefined, 0)
      .add(capsule([0.062 * k, 1.685, 0.076], [0.089 * k, 1.692, 0.0], 0.0016), undefined, 0);
  return worn('redNose', s, [-0.1, 1.64, -0.01], [0.1, 1.71, 0.15], 900, 0.004);
}

/** Both eyes are fine. It just looks better this way. */
function eyePatch(): Sculpt {
  const s = new Sculptor();
  const hide = s.layer(vary(M.darkLeather, { color: hex('#1d1512'), edge: hex('#7a5a40') }), {
    ...HEAD,
    relief: leatherGrain,
    reliefMax: 0.003,
  });
  hide.add(
    place(ellipsoid([0, 0, 0], [0.0275, 0.0295, 0.0085]), [EX, EY - 0.001, 0.0945], [0, 0.42, 0]),
    undefined,
    0,
  );
  // The strap goes over the forehead on one side and below the ear on the other.
  const strap = curve(
    [
      [0.052, 1.713, 0.084],
      [0.084, 1.735, 0.036],
      [0.092, 1.752, -0.02],
      [0.066, 1.768, -0.086],
      [0, 1.772, -0.118],
      [-0.068, 1.768, -0.084],
      [-0.09, 1.762, -0.02],
      [-0.078, 1.758, 0.05],
      [-0.04, 1.748, 0.086],
      [0.012, 1.722, 0.1],
    ],
    3,
  ) as P[];
  cord(hide, strap, 0.0042, 0.0042, 0.003);
  s.layer(M.gold, HEAD).add(
    place(ellipsoid([0, 0, 0], [0.0085, 0.0085, 0.0035]), [EX + 0.002, EY, 0.1025], [0, 0.42, 0]),
    undefined,
    0,
  );
  return worn('eyePatch', s, [-0.11, 1.65, -0.14], [0.11, 1.79, 0.12], 1700, 0.004);
}

/** He would have given back all of it for an audience. */
function magpieMask(): Sculpt {
  const s = new Sculptor();
  const face = shape(
    (x, y, z) => {
      const skin = (hypot(x / 0.088, (y - 1.705) / 0.13, (z - 0.004) / 0.107) - 1) * 0.095;
      const top = y - 1.752 - abs(x) * 0.62 + x * x * 3;
      const low = 1.674 + abs(x) * 0.22 - y;
      return max(abs(skin) - 0.0048, top, low, 0.03 - z);
    },
    [0, 1.71, 0.06],
    0.13,
  );
  const black = s.layer(paint('#14151c', { rough: 0.3, edge: hex('#5a78a8'), wear: 0.5 }), HEAD);
  black.add(face, undefined, 0);
  const white = s.layer(paint('#e6e2da', { rough: 0.5 }), HEAD);
  for (const k of SIDES) {
    const hole = place(
      ellipsoid([0, 0, 0], [0.0205, 0.0125, 0.05]),
      [EX * 1.04 * k, EY, 0.09],
      [0, 0.2 * k, 0.16 * k],
    );
    black.cut(hole);
    white.add(
      intersect(
        shape((x, y, z) => face.d(x, y, z) - 0.0022, face.c, face.r),
        subtract(
          place(
            ellipsoid([0, 0, 0], [0.0285, 0.0205, 0.05]),
            [EX * 1.04 * k, EY, 0.09],
            [0, 0.2 * k, 0.16 * k],
          ),
          hole,
        ),
      ),
      undefined,
      0,
    );
    // Feathers at the temples
    for (let i = 0; i < 4; i++)
      (i % 2 ? white : black).add(
        place(
          ellipsoid([0, 0.034, 0], [0.0095, 0.04 - i * 0.003, 0.0035]),
          [(0.062 + i * 0.006) * k, 1.735 - i * 0.012, 0.064 - i * 0.008],
          [-0.3, 0.6 * k, (-0.5 - i * 0.28) * k],
        ),
        undefined,
        0,
      );
  }
  s.layer(paint('#2b2a30', { rough: 0.22, edge: hex('#9a98a4'), wear: 0.5 }), HEAD)
    .add(capsule([0, 1.704, 0.1], [0, 1.676, 0.165], 0.0195, 0.0085), undefined, 0)
    .add(capsule([0, 1.676, 0.165], [0, 1.646, 0.192], 0.0085, 0.0015), undefined, 0.006);
  s.layer(vary(M.gold, {}), HEAD).add(sphere([0, 1.748, 0.112], 0.0085), undefined, 0);
  TEMPLES(s, M.black, 1.712);
  return worn('magpieMask', s, [-0.14, 1.62, -0.03], [0.14, 1.83, 0.21], 3800, 0.0038);
}

/** They came from a statue that was much smaller than the hero. */
function tinyWings(): Sculpt {
  const s = new Sculptor();
  const white = s.layer(paint('#ece7da', { rough: 0.85, edge: hex('#ffffff'), wear: 0.4, crease: 0.9 }), {
    ...BACK,
    relief: (x, y, z) => sin((abs(x) * 0.8 + y) * 330) * 0.0008 + noise3(x * 50, y * 50, z * 50) * 0.0014,
    reliefMax: 0.002,
  });
  for (const k of SIDES) {
    const root: P = [0.045 * k, 1.385, -0.228];
    white.add(capsule(root, [0.13 * k, 1.47, -0.255], 0.0225, 0.0175), undefined, 0.01);
    white.add(capsule([0.13 * k, 1.47, -0.255], [0.175 * k, 1.45, -0.262], 0.0175, 0.01), undefined, 0.01);
    // Three rows of feathers, the long ones below
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 6 - row; i++) {
        const t = i / (5 - row * 0.6);
        const long = (0.115 - row * 0.03) * (0.72 + t * 0.4);
        white.add(
          place(
            ellipsoid([0, -long * 0.5, 0], [0.0155 - row * 0.002, long * 0.56, 0.0055]),
            [
              (0.055 + t * 0.12) * k,
              1.4 + sin(min(1, t * 1.25) * 2.2) * 0.065,
              -0.24 - row * 0.0075 - t * 0.016,
            ],
            [0.1, 0, (0.18 + t * 0.72) * k],
          ),
          undefined,
          0.002,
        );
      }
  }
  // Held by a harness that is hard to put on alone
  const strap = s.layer(M.leather, { ...BACK, relief: leatherGrain, reliefMax: 0.003 });
  strap.add(
    place(box([0, 0, 0], [0.052, 0.062, 0.0085], 0.01), [0, 1.37, -0.222], [-0.06, 0, 0]),
    undefined,
    0,
  );
  s.layer(M.brass, BACK)
    .add(place(torus([0, 0, 0], 0.0165, 0.0045), [0, 1.37, -0.233], [PI / 2, 0, 0]), undefined, 0)
    .add(sphere([0.036, 1.41, -0.231], 0.0055), undefined, 0)
    .add(sphere([-0.036, 1.41, -0.231], 0.0055), undefined, 0);
  return worn('tinyWings', closer(s, CLOSER), [-0.28, 1.25, -0.31], [0.28, 1.53, -0.14], 5000, 0.005);
}

/** Please do not turn it while the hero is awake. */
function keyBack(): Sculpt {
  const s = new Sculptor();
  const brass = s.layer(vary(M.brass, { edge: hex('#ffe6a8'), wear: 0.8 }), {
    ...BACK,
    relief: (x, y, z) => fbm(x * 20, y * 20, z * 20, 3) * 0.0025,
    reliefMax: 0.003,
  });
  brass
    .add(place(cylinder([0, 0, 0], 0.052, 0.012, 0.005), [0, 1.33, -0.205], [PI / 2, 0, 0]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.05, 0.0085), [0, 1.33, -0.215], [PI / 2, 0, 0]), undefined, 0)
    .add(capsule([0, 1.33, -0.2], [0, 1.33, -0.35], 0.0175, 0.0165), undefined, 0)
    .add(place(torus([0, 0, 0], 0.0195, 0.0065), [0, 1.33, -0.29], [PI / 2, 0, 0]), undefined, 0.002);
  const lean = (q: Shape): Shape => place(q, [0, 1.33, -0.375], [0, 0, 0.42]);
  for (const k of SIDES)
    brass.add(
      lean(
        shape(
          (x, y, z) => {
            const r = hypot((x - 0.072 * k) / 1.12, y);
            return max(abs(r - 0.05) - 0.019, abs(z) - 0.0125) * 0.85;
          },
          [0.072 * k, 0, 0],
          0.1,
        ),
      ),
      undefined,
      0.006,
    );
  brass.add(lean(sphere([0, 0, 0], 0.0265)), undefined, 0.01);
  const rivets = s.layer(M.steel, BACK);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    rivets.add(sphere([sin(a) * 0.036, 1.33 + cos(a) * 0.036, -0.218], 0.0068), undefined, 0);
  }
  return worn('keyBack', closer(s, CLOSER), [-0.17, 1.2, -0.41], [0.17, 1.46, -0.13], 3600, 0.0058);
}

/** He is on holiday. Do not ask him to pull anything. */
function moleBack(): Sculpt {
  const s = new Sculptor();
  // The basket
  s.layer(vary(M.sackcloth, { color: hex('#9a7038'), edge: hex('#e6c484'), wear: 0.6, crease: 1 }), {
    ...BACK,
    relief: (x, y, z) => {
      const a = atan2(x, z + 0.32) * 14;
      const row = Math.floor(y * 52);
      return (0.5 + 0.5 * sin(a * PI * 0.5 + (row % 2) * PI)) * 0.0085;
    },
    reliefMax: 0.009,
  }).add(
    shape(
      (x, y, z) => {
        const t = (y - 1.09) / 0.27;
        const r = hypot(x / 1.18, z + 0.315) - 0.092 - t * 0.022;
        return max(abs(r) - 0.013, y - 1.36, 1.085 - y) * 0.85;
      },
      [0, 1.22, -0.315],
      0.22,
    ),
    undefined,
    0,
  );
  s.layer(M.leather, { ...BACK, relief: leatherGrain, reliefMax: 0.003 })
    .add(
      shape(
        (x, y, z) => hypot(hypot(x / 1.18, z + 0.315) - 0.116, y - 1.362) - 0.0145,
        [0, 1.362, -0.315],
        0.19,
      ),
      undefined,
      0,
    )
    .add(box([0, 1.09, -0.315], [0.09, 0.012, 0.076], 0.01), undefined, 0);
  const fur = s.layer(
    vary(M.rags, {
      color: hex('#3a3136'),
      edge: hex('#8f8288'),
      detail: 'wood',
      grain: 'y',
      rough: 1,
      wear: 0.4,
    }),
    {
      ...BACK,
      relief: furry(0.008, 1.5),
      reliefMax: 0.008,
    },
  );
  fur
    .add(ellipsoid([0, 1.33, -0.32], [0.098, 0.1, 0.08]), undefined, 0)
    .add(ellipsoid([0.0, 1.452, -0.325], [0.072, 0.07, 0.068]), undefined, 0.03)
    .add(capsule([0, 1.445, -0.36], [0.012, 1.432, -0.425], 0.043, 0.024), undefined, 0.02);
  // Pink nose and hands, as they should be
  const pink = s.layer(paint('#e08a90', { rough: 0.4 }), BACK);
  pink.add(ellipsoid([0.0145, 1.434, -0.449], [0.0155, 0.013, 0.012]), undefined, 0);
  for (const k of SIDES) {
    pink.add(ellipsoid([0.072 * k, 1.375, -0.408], [0.028, 0.013, 0.021]), undefined, 0);
    for (let i = -1; i <= 1; i++)
      pink.add(
        capsule(
          [(0.072 + i * 0.015) * k, 1.374, -0.422],
          [(0.072 + i * 0.019) * k, 1.352, -0.44],
          0.0068,
          0.0035,
        ),
        undefined,
        0.003,
      );
  }
  const glass = s.layer(M.black, BACK);
  const frame = s.layer(M.brass, BACK);
  // Dark glasses: it is far too bright up there.
  for (const k of SIDES) {
    glass.add(
      place(ellipsoid([0, 0, 0], [0.0205, 0.0165, 0.006]), [0.026 * k, 1.473, -0.386], [0.1, 0.35 * k, 0]),
      undefined,
      0,
    );
    frame.add(
      place(torus([0, 0, 0], 0.0195, 0.0032), [0.026 * k, 1.473, -0.385], [PI / 2 + 0.1, 0, 0.35 * k]),
      undefined,
      0,
    );
  }
  frame.add(capsule([-0.008, 1.477, -0.392], [0.008, 1.477, -0.392], 0.003), undefined, 0);
  // And a straw hat
  s.layer(vary(M.sackcloth, { color: hex('#d1ad62'), edge: hex('#fff0be'), wear: 0.5 }), {
    ...BACK,
    relief: (x, _y, z) => sin(hypot(x, z + 0.32) * 520) * 0.0018,
    reliefMax: 0.002,
  })
    .add(
      place(ellipsoid([0, 0, 0], [0.105, 0.0085, 0.1]), [0, 1.515, -0.315], [-0.22, 0, 0.08]),
      undefined,
      0,
    )
    .add(ellipsoid([0.002, 1.528, -0.312], [0.056, 0.042, 0.054]), undefined, 0.008);
  s.layer(paint('#b52a34', { detail: 'cloth' }), BACK).add(
    shape(
      (x, y, z) =>
        hypot(max(0, abs(hypot(x, z + 0.312) - 0.0545) - 0.002), max(0, abs(y - 1.53) - 0.006)) - 0.003,
      [0, 1.53, -0.312],
      0.08,
    ),
    undefined,
    0,
  );
  return worn('moleBack', closer(s, CLOSER), [-0.17, 1.05, -0.48], [0.17, 1.6, -0.13], 7600, 0.006);
}

/** There is still a letter in it for somebody who has moved out. */
function shellBack(): Sculpt {
  const s = new Sculptor();
  const turns = 2.6;
  // A tube that winds outwards and grows on its way
  const tube: P[] = [];
  const radii: number[] = [];
  const steps = 34;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * PI * 2 + 0.6;
    const r = 0.012 + 0.118 * t ** 1.35;
    tube.push([(1 - t) * -0.07 + 0.012, 1.3 + sin(a) * r, -0.315 + cos(a) * r * 0.92]);
    radii.push(0.014 + 0.062 * t ** 1.2);
  }
  const stripes: Material = vary(M.bone, {
    color: (x, y, z) => {
      const r = hypot(y - 1.3, z + 0.315);
      const band = 0.5 + 0.5 * sin(atan2(y - 1.3, z + 0.315) * 9 + r * 60);
      const t = smoothstep(0.35, 0.65, band + x * 2);
      return [0.55 - t * 0.29, 0.36 - t * 0.24, 0.2 - t * 0.14];
    },
    edge: hex('#f2dcb4'),
    rough: 0.28,
    detail: 'none',
    wear: 0.45,
    crease: 1,
  });
  const both: Partial<Layer> = {
    ...BACK,
    relief: (_x, y, z) => sin(atan2(y - 1.3, z + 0.315) * 40) * 0.0016,
    reliefMax: 0.002,
  };
  const house = s.layer(stripes, both);
  for (let i = 0; i < steps; i++) {
    house.add(capsule(tube[i], tube[i + 1], radii[i], radii[i + 1]), undefined, 0.002);
    const other = (p: P): P => [0.024 - p[0], p[1], p[2]];
    house.add(capsule(other(tube[i]), other(tube[i + 1]), radii[i], radii[i + 1]), undefined, 0.002);
  }
  // Moss, a door sign and the chimney of whoever lives there now
  s.layer(paint('#5a7a2c', { rough: 1, detail: 'cloth' }), {
    ...BACK,
    relief: (x, y, z) => fbm(x * 40, y * 40, z * 40, 2) * 0.012,
    reliefMax: 0.012,
  })
    .add(ellipsoid([0.02, 1.468, -0.29], [0.045, 0.018, 0.04]), undefined, 0)
    .add(ellipsoid([-0.03, 1.44, -0.38], [0.028, 0.017, 0.025]), undefined, 0);
  s.layer(M.brass, BACK)
    .add(capsule([-0.015, 1.45, -0.33], [-0.018, 1.532, -0.334], 0.0115, 0.0105), undefined, 0)
    .add(
      place(ellipsoid([0, 0, 0], [0.022, 0.0065, 0.022]), [-0.018, 1.544, -0.334], [0, 0, 0.1]),
      undefined,
      0,
    );
  return worn('shellBack', closer(s, CLOSER), [-0.17, 1.08, -0.52], [0.17, 1.57, -0.1], 6400, 0.006);
}

export const MODELS = {
  partyHat,
  cookHat,
  henHat,
  candleHat,
  capHat,
  pumpkinHat,
  potHat,
  fishHat,
  noseGlasses,
  redNose,
  eyePatch,
  magpieMask,
  tinyWings,
  keyBack,
  moleBack,
  shellBack,
};
