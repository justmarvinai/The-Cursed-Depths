import { fbm, noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { hewn } from '../parts/tomb.ts';

/** Everything that somebody meets on a ride, and what carries them. The way goes along z, the ground lies at 0. */

const { abs, cos, max, min, sin, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});
const chipped = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 4) * k,
  reliefMax: k,
});
const woodX = vary(M.oldWood, { grain: 'x' });
const woodZ = vary(M.oldWood, { grain: 'z' });
const GREY = material(
  (x, y, z) => blend(hex('#6d6964'), hex('#9b958d'), min(1, max(0, fbm(x * 3, y * 3, z * 3, 4) + 0.5))),
  { rough: 0.9, detail: 'stone', edge: hex('#cfc8be'), wear: 0.55, crease: 0.9, vary: 0.25 },
);
/** Old warning paint. Whoever sees red has to do something. */
const RED = material('#a3271a', {
  rough: 0.7,
  detail: 'stone',
  edge: hex('#d8a08a'),
  wear: 0.55,
  crease: 0.6,
});
const EMBER = vary(M.flame, { color: hex('#ff2a12'), glow: 5 });
const ICE = material(
  (x, y, z) => blend(hex('#7fb4d8'), hex('#e2f5ff'), min(1, max(0, fbm(x * 2, y * 2, z * 2, 3) + 0.5))),
  { rough: 0.12, edge: hex('#ffffff'), wear: 0.6, crease: 0.3, vary: 0.2, glow: 0.05 },
);
const BARK = material(
  (x, y, z) => blend(hex('#3a2c1c'), hex('#6d5836'), min(1, max(0, fbm(x * 3, y * 3, z * 3, 3) + 0.5))),
  { rough: 0.95, edge: hex('#97814f'), wear: 0.5, crease: 0.9, vary: 0.3 },
);
const MOSS = material('#4e6b25', { rough: 1, edge: hex('#93b24a'), wear: 0.4, crease: 0.6, vary: 0.5 });

/** A small lamp behind red glass, 0.32 high. */
function redLamp(s: Sculptor, x: number, y: number, z: number): void {
  s.layer(vary(M.iron, { wear: 0.8 }))
    .add(cylinder([x, y - 0.14, z], 0.085, 0.022, 0.008), undefined, 0)
    .add(cylinder([x, y + 0.14, z], 0.1, 0.026, 0.01), undefined, 0)
    .add(torus([x, y + 0.2, z], 0.035, 0.011), undefined, 0)
    .add(capsule([x - 0.085, y - 0.13, z], [x - 0.085, y + 0.13, z], 0.011), undefined, 0)
    .add(capsule([x + 0.085, y - 0.13, z], [x + 0.085, y + 0.13, z], 0.011), undefined, 0);
  s.layer(EMBER).add(capsule([x, y - 0.06, z], [x, y + 0.06, z], 0.06));
}

/** Somebody has closed this rail: crossed timbers with red paint, a lamp, and rocks at their feet. */
function rideBuffer(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, chipped(12, 0.014))
    .add(place(box([0, 0, 0], [0.095, 0.86, 0.085], 0.02), [-0.1, 0.66, 0.02], [0.12, 0, 0.86]))
    .add(
      place(box([0, 0, 0], [0.095, 0.86, 0.085], 0.02), [0.1, 0.66, -0.14], [0.12, 0, -0.86]),
      undefined,
      0,
    );
  s.layer(woodX, chipped(12, 0.012))
    .add(place(box([0, 0, 0], [0.88, 0.11, 0.05], 0.014), [0, 0.92, 0.15], [0.04, 0, 0.03]))
    .add(
      place(box([0, 0, 0], [0.84, 0.1, 0.05], 0.014), [0.02, 0.42, 0.17], [-0.04, 0, -0.05]),
      undefined,
      0,
    );
  const paint = s.layer(RED, chipped(20, 0.006));
  for (const x of [-0.62, -0.02, 0.58])
    paint.add(
      place(box([0, 0, 0], [0.11, 0.118, 0.056], 0.012), [x, 0.92 + x * 0.03, 0.15], [0.04, 0, 0.22]),
      undefined,
      0,
    );
  const rock = s.layer(GREY, chipped(5, 0.03));
  for (let i = 0; i < 8; i++) {
    const a = i * 2.2;
    const size = 0.24 - (i % 3) * 0.05;
    rock.add(
      place(
        hewn([size, size * 0.8, size * 0.9], i + 5, 3),
        [sin(a) * 0.62, size * 0.6, cos(a) * 0.36 - 0.06],
        [a, a * 1.3, a * 0.4],
      ),
      undefined,
      0,
    );
  }
  redLamp(s, 0, 1.36, 0.06);
  return done('rideBuffer', s, [-1.02, -0.04, -0.62], [1.02, 1.6, 0.62], 0.0225, 3300);
}

/** A timber across the whole way, one metre and a quarter above the rails. */
function rideBeam(): Sculpt {
  const s = new Sculptor();
  s.layer(woodX, {
    relief: (x, y, z) => fbm(x * 1.4, y * 9, z * 9, 3) * 0.04 + noise3(x * 0.6, 1, 2) * 0.05,
    reliefMax: 0.09,
  }).add(box([0, 1.46, 0], [4.5, 0.17, 0.17], 0.04));
  const paint = s.layer(RED, chipped(16, 0.01));
  for (let i = -3; i <= 3; i++)
    paint.add(
      place(box([0, 0, 0], [0.19, 0.205, 0.205], 0.03), [i * 1.24, 1.46, 0], [0, 0, 0.42]),
      undefined,
      0,
    );
  const iron = s.layer(vary(M.iron, { wear: 0.8 }));
  for (const x of [-3.5, 3.5]) {
    iron.add(box([x, 1.46, 0], [0.06, 0.215, 0.215], 0.01), undefined, 0);
    for (let i = 0; i < 13; i++)
      iron.add(
        place(torus([0, 0, 0], 0.052, 0.018), [x, 1.74 + i * 0.105, 0], [PI / 2, 0, i % 2 ? PI / 2 : 0]),
        undefined,
        0,
      );
  }
  redLamp(s, -1.24 * 1.5, 1.08, 0);
  redLamp(s, 1.24 * 1.5, 1.08, 0);
  return done('rideBeam', s, [-4.6, 0.82, -0.26], [4.6, 3.1, 0.26], 0.03, 5200);
}

/** A root as thick as a man grows from one wall to the other. */
function rideRoot(): Sculpt {
  const s = new Sculptor();
  const bark = s.layer(BARK, {
    relief: (x, y, z) => fbm(x * 1.2, y * 6, z * 6, 3) * 0.05,
    reliefMax: 0.05,
  });
  const y = (t: number): number => 1.52 + sin(t * 2.4) * 0.09;
  const z = (t: number): number => sin(t * 1.7 + 1) * 0.12;
  for (let i = 0; i < 9; i++) {
    const [a, b] = [-4.5 + i, -3.5 + i];
    bark.add(capsule([a, y(a), z(a)], [b, y(b), z(b)], 0.17 + abs(a) * 0.018), undefined, 0.08);
  }
  for (let i = 0; i < 8; i++) {
    const x = -3.8 + i * 1.08;
    const l = 0.34 + noise3(i * 2.1, 4, 1) * 0.14;
    bark.add(
      capsule([x, y(x) - 0.05, z(x)], [x + 0.12 * sin(i * 3), y(x) - 0.2 - l, z(x) + 0.07], 0.045, 0.012),
      undefined,
      0.05,
    );
  }
  const moss = s.layer(MOSS, chipped(14, 0.03));
  for (let i = 0; i < 7; i++) {
    const x = -3.6 + i * 1.18;
    moss.add(ellipsoid([x, y(x) + 0.13, z(x)], [0.36, 0.09, 0.17]), undefined, 0.02);
  }
  const buds = s.layer(EMBER);
  for (const x of [-2.4, -0.7, 0.9, 2.6])
    buds.add(sphere([x, y(x) - 0.27, z(x) + 0.09], 0.065), undefined, 0);
  return done('rideRoot', s, [-4.6, 0.8, -0.45], [4.6, 1.9, 0.45], 0.03, 4200);
}

/** Icicles as long as an arm below a bar of ice. */
function rideIcicles(): Sculpt {
  const s = new Sculptor();
  const ice = s.layer(ICE, chipped(4, 0.04));
  ice.add(box([0, 1.78, 0], [4.5, 0.14, 0.2], 0.08));
  for (let i = 0; i < 19; i++) {
    const x = -4.1 + i * 0.455 + noise3(i * 1.7, 1, 1) * 0.1;
    const l = 0.4 + (noise3(i * 3.1, 2, 5) + 0.5) * 0.36;
    ice.add(
      capsule([x, 1.72, noise3(i, 7, 3) * 0.1], [x, 1.72 - l, noise3(i, 7, 3) * 0.1], 0.085, 0.012),
      undefined,
      0.05,
    );
  }
  const red = s.layer(vary(EMBER, { glow: 3 }));
  for (const x of [-2.6, 0, 2.6]) red.add(box([x, 1.8, 0.2], [0.24, 0.05, 0.02], 0.01), undefined, 0);
  return done('rideIcicles', s, [-4.6, 0.7, -0.35], [4.6, 2.0, 0.35], 0.03, 4600);
}

/** A bar of hewn stone on chains. Whoever built this wanted everybody to bow. */
function rideLintel(): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(GREY, chipped(5, 0.02));
  for (let i = 0; i < 5; i++)
    stone.add(
      place(hewn([0.86, 0.2, 0.24], i + 3, 3), [-3.5 + i * 1.75, 1.5, 0], [0, 0, noise3(i, 2, 2) * 0.03]),
      undefined,
      0,
    );
  const iron = s.layer(vary(M.iron, { wear: 0.8 }));
  for (const x of [-3.5, 0, 3.5])
    for (let i = 0; i < 12; i++)
      iron.add(
        place(torus([0, 0, 0], 0.055, 0.019), [x, 1.76 + i * 0.11, 0], [PI / 2, 0, i % 2 ? PI / 2 : 0]),
        undefined,
        0,
      );
  const bones = s.layer(M.bone, chipped(14, 0.01));
  for (const x of [-2.6, -0.9, 0.9, 2.6])
    bones
      .add(ellipsoid([x, 1.52, 0.23], [0.12, 0.14, 0.11]), undefined, 0)
      .add(box([x, 1.39, 0.27], [0.07, 0.05, 0.05], 0.02), undefined, 0.03);
  const eyes = s.layer(EMBER);
  for (const x of [-2.6, -0.9, 0.9, 2.6])
    for (const d of [-0.045, 0.045]) eyes.add(sphere([x + d, 1.53, 0.335], 0.028), undefined, 0);
  return done('rideLintel', s, [-4.5, 1.15, -0.32], [4.5, 3.1, 0.42], 0.03, 5000);
}

/** One wing of a gate, four metres and a half long. It turns around its left end. */
function rideWing(): Sculpt {
  const s = new Sculptor();
  const boards = s.layer(M.oldWood, {
    relief: (x, y, z) => fbm(x * 22, y * 2, z * 20, 3) * 0.014,
    reliefMax: 0.014,
  });
  for (let i = 0; i < 17; i++)
    boards.add(
      box([0.16 + i * 0.262, 0.72 + noise3(i * 1.9, 3, 1) * 0.12, 0], [0.12, 0.68, 0.035], 0.012),
      undefined,
      0,
    );
  s.layer(woodX, chipped(12, 0.012))
    .add(box([2.25, 1.05, 0.07], [2.2, 0.085, 0.05], 0.014))
    .add(box([2.25, 0.34, 0.07], [2.2, 0.085, 0.05], 0.014));
  const red = s.layer(RED, chipped(20, 0.006));
  for (let i = 0; i < 5; i++)
    red.add(
      place(box([0, 0, 0], [0.12, 0.092, 0.056], 0.012), [0.5 + i * 0.9, 1.05, 0.07], [0, 0, 0.4]),
      undefined,
      0,
    );
  s.layer(M.iron)
    .add(capsule([0, 0, 0], [0, 1.7, 0], 0.06))
    .add(box([0.24, 1.05, 0.1], [0.26, 0.05, 0.035], 0.01), undefined, 0)
    .add(box([0.24, 0.34, 0.1], [0.26, 0.05, 0.035], 0.01), undefined, 0);
  return done('rideWing', s, [-0.1, -0.04, -0.1], [4.6, 1.76, 0.18], 0.026, 4600);
}

/** The post of a signal. Its arm hangs at a height of 1.55 and turns when somebody hits it. */
function rideSignal(): Sculpt {
  const s = new Sculptor();
  s.layer(M.iron, chipped(14, 0.006))
    .add(capsule([0, 0, 0], [0, 1.86, 0], 0.05))
    .add(cylinder([0, 0.05, 0], 0.2, 0.06, 0.02), undefined, 0.02)
    .add(cylinder([0, 1.55, 0], 0.085, 0.07, 0.015), undefined, 0.01);
  s.layer(M.brass).add(sphere([0, 1.94, 0], 0.075), undefined, 0.02);
  return done('rideSignal', s, [-0.24, -0.04, -0.24], [0.24, 2.05, 0.24], 0.0155, 1500);
}

/** The plate of the signal, seen from both sides. Its middle is the origin. */
function rideDisc(): Sculpt {
  const s = new Sculptor();
  const turned = (r: number, half: number) =>
    place(cylinder([0, 0, 0], r, half, 0.01), [0, 0, 0], [PI / 2, 0, 0]);
  s.layer(M.iron, chipped(14, 0.005)).add(subtract(turned(0.46, 0.04), turned(0.38, 0.2)));
  s.layer(vary(M.flame, { color: hex('#ffb347'), glow: 3.4 })).add(turned(0.375, 0.022));
  s.layer(M.iron)
    .add(box([0, 0, 0], [0.4, 0.035, 0.035], 0.01))
    .add(box([0, 0, 0], [0.035, 0.4, 0.035], 0.01), undefined, 0);
  return done('rideDisc', s, [-0.5, -0.5, -0.08], [0.5, 0.5, 0.08], 0.0165, 1500);
}

/** A board on two chains. What is painted on it comes with the signs. */
function rideBoard(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(woodX, {
    relief: (x, y, z) => fbm(x * 3, y * 22, z * 20, 3) * 0.012,
    reliefMax: 0.012,
  });
  for (let i = 0; i < 4; i++)
    wood.add(
      place(
        box([0, 0, 0], [0.72, 0.135, 0.03], 0.012),
        [noise3(i, 1, 4) * 0.06, -0.42 + i * 0.28, 0],
        [0, 0, noise3(i, 5, 2) * 0.03],
      ),
      undefined,
      0,
    );
  s.layer(M.oldWood)
    .add(box([-0.5, 0, -0.045], [0.055, 0.56, 0.025], 0.01))
    .add(box([0.5, 0, -0.045], [0.055, 0.56, 0.025], 0.01), undefined, 0);
  const iron = s.layer(vary(M.iron, { wear: 0.8 }));
  for (const x of [-0.5, 0.5])
    for (let i = 0; i < 15; i++)
      iron.add(
        place(torus([0, 0, 0], 0.042, 0.014), [x, 0.62 + i * 0.085, -0.03], [PI / 2, 0, i % 2 ? PI / 2 : 0]),
        undefined,
        0,
      );
  return done('rideBoard', s, [-0.82, -0.62, -0.12], [0.82, 1.9, 0.08], 0.019, 2600);
}

/** Logs, rope, and a lamp on a stick. It floats: the water stands at 0. */
function rideRaft(): Sculpt {
  const s = new Sculptor();
  const logs = s.layer(vary(BARK, { grain: 'z' }), {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 1.5, 3) * 0.03,
    reliefMax: 0.03,
  });
  for (let i = 0; i < 6; i++) {
    const l = 1.45 + noise3(i * 2.3, 1, 1) * 0.28;
    const z = noise3(i * 1.1, 6, 2) * 0.16;
    const x = -0.9 + i * 0.36;
    logs.add(capsule([x, 0.03, z - l], [x, 0.03, z + l], 0.175), undefined, 0.01);
  }
  const ends = s.layer(material('#a98a5a', { rough: 0.9, edge: hex('#d6bd8c'), crease: 0.6 }));
  for (let i = 0; i < 6; i++) {
    const l = 1.45 + noise3(i * 2.3, 1, 1) * 0.28;
    const z = noise3(i * 1.1, 6, 2) * 0.16;
    const x = -0.9 + i * 0.36;
    ends
      .add(sphere([x, 0.03, z + l + 0.075], 0.11), undefined, 0)
      .add(sphere([x, 0.03, z - l - 0.075], 0.11), undefined, 0);
  }
  s.layer(woodX, chipped(10, 0.014))
    .add(box([0, 0.22, 0.95], [1.1, 0.05, 0.1], 0.02))
    .add(box([0, 0.22, -0.95], [1.1, 0.05, 0.1], 0.02), undefined, 0);
  const rope = s.layer(material('#b39a63', { rough: 1, crease: 0.8, vary: 0.4 }));
  for (const z of [-0.95, 0.95])
    for (let i = 0; i < 6; i++)
      rope.add(
        place(torus([0, 0, 0], 0.19, 0.022), [-0.9 + i * 0.36, 0.08, z], [0, 0, PI / 2]),
        undefined,
        0,
      );
  s.layer(M.oldWood).add(capsule([-0.86, 0.1, -1.1], [-0.86, 1.72, -1.16], 0.045, 0.03));
  s.layer(M.oldWood).add(capsule([-0.86, 1.64, -1.16], [-0.62, 1.7, -1.02], 0.025), undefined, 0.02);
  s.layer(vary(M.flame, { color: hex('#8dffb0'), glow: 3.6 })).add(
    ellipsoid([-0.6, 1.45, -1.0], [0.1, 0.14, 0.1]),
  );
  s.layer(MOSS).add(ellipsoid([0.6, 0.17, 0.5], [0.34, 0.06, 0.3]), undefined, 0.03);
  return done('rideRaft', s, [-1.24, -0.2, -1.95], [1.24, 1.8, 1.95], 0.028, 5600);
}

/** Runners of iron, a bed of boards, and the fur of something large. */
function rideSled(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(vary(M.darkSteel, { wear: 0.9 }));
  for (const x of [-0.56, 0.56]) {
    iron.add(box([x, 0.03, -0.12], [0.035, 0.035, 1.25], 0.01));
    for (let i = 0; i < 7; i++) {
      const [a, b] = [i * 0.26, (i + 1) * 0.26];
      iron.add(
        capsule(
          [x, 0.42 - cos(a) * 0.39, 1.12 + sin(a) * 0.42],
          [x, 0.42 - cos(b) * 0.39, 1.12 + sin(b) * 0.42],
          0.035,
        ),
        undefined,
        0.01,
      );
    }
  }
  const wood = s.layer(woodZ, {
    relief: (x, y, z) => fbm(x * 20, y * 20, z * 2, 3) * 0.012,
    reliefMax: 0.012,
  });
  for (let i = 0; i < 5; i++)
    wood.add(box([-0.48 + i * 0.24, 0.36, 0], [0.108, 0.035, 1.16], 0.012), undefined, 0);
  s.layer(M.oldWood, chipped(12, 0.012))
    .add(box([0, 0.27, 0.7], [0.64, 0.05, 0.06], 0.014))
    .add(box([0, 0.27, -0.7], [0.64, 0.05, 0.06], 0.014), undefined, 0)
    .add(box([-0.56, 0.17, 0.7], [0.045, 0.14, 0.045], 0.01), undefined, 0)
    .add(box([0.56, 0.17, 0.7], [0.045, 0.14, 0.045], 0.01), undefined, 0)
    .add(box([-0.56, 0.17, -0.7], [0.045, 0.14, 0.045], 0.01), undefined, 0)
    .add(box([0.56, 0.17, -0.7], [0.045, 0.14, 0.045], 0.01), undefined, 0)
    .add(capsule([-0.52, 0.36, -1.08], [-0.52, 1.18, -1.3], 0.04), undefined, 0.01)
    .add(capsule([0.52, 0.36, -1.08], [0.52, 1.18, -1.3], 0.04), undefined, 0.01)
    .add(capsule([-0.56, 1.16, -1.29], [0.56, 1.16, -1.29], 0.045), undefined, 0.01);
  s.layer(
    material('#8d8478', { rough: 1, edge: hex('#d9d2c5'), wear: 0.5, crease: 0.8, vary: 0.5 }),
    chipped(18, 0.035),
  )
    .add(ellipsoid([0, 0.42, -0.55], [0.5, 0.09, 0.42]), undefined, 0.03)
    .add(capsule([-0.4, 0.5, -1.06], [0.4, 0.5, -1.06], 0.11), undefined, 0.05);
  s.layer(M.leather)
    .add(capsule([-0.5, 0.8, 1.28], [-0.36, 0.62, 0.3], 0.02), undefined, 0)
    .add(capsule([0.5, 0.8, 1.28], [0.36, 0.62, 0.3], 0.02), undefined, 0);
  return done('rideSled', s, [-0.72, -0.02, -1.45], [0.72, 1.28, 1.62], 0.0235, 5200);
}

/** A narrow boat without a bottom to see. A soul burns in the lamp at its bow. */
function rideFerry(): Sculpt {
  const s = new Sculptor();
  const black = material('#2a2433', {
    rough: 0.7,
    edge: hex('#8d7fa6'),
    wear: 0.7,
    crease: 0.9,
    vary: 0.3,
    grain: 'z',
  });
  const hull = intersect(ellipsoid([0, 0.62, 0], [0.86, 0.78, 2.15]), halfSpace([0, 1, 0], 0.56));
  s.layer(black, {
    relief: (x, y, z) => abs(sin(y * 19 + x * 1.5)) * 0.018 + fbm(x * 9, y * 9, z * 1.4, 3) * 0.01,
    reliefMax: 0.03,
  })
    .add(subtract(hull, ellipsoid([0, 0.72, 0], [0.75, 0.68, 1.98])))
    .add(capsule([0, 0.42, 1.92], [0, 1.18, 2.42], 0.07, 0.045), undefined, 0.09)
    .add(capsule([0, 1.18, 2.42], [0, 1.36, 2.2], 0.045, 0.03), undefined, 0.04)
    .add(capsule([0, 0.42, -1.92], [0, 0.98, -2.3], 0.07, 0.04), undefined, 0.09);
  s.layer(woodX, chipped(12, 0.01))
    .add(box([0, 0.2, 0.0], [0.6, 0.03, 1.2], 0.012))
    .add(box([0, 0.42, -1.15], [0.6, 0.035, 0.16], 0.012), undefined, 0)
    .add(box([0, 0.42, 1.2], [0.56, 0.035, 0.14], 0.012), undefined, 0);
  const rim = s.layer(vary(M.brass, { wear: 0.9 }));
  for (const x of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const at = (t: number): V => {
        const z = -1.86 + t * 0.465;
        return [x * 0.86 * Math.sqrt(max(0.02, 1 - (z / 2.12) ** 2)), 0.56, z];
      };
      rim.add(capsule(at(i), at(i + 1), 0.022), undefined, 0);
    }
  s.layer(M.iron)
    .add(torus([0, 1.14, 2.2], 0.12, 0.014), undefined, 0)
    .add(cylinder([0, 0.98, 2.2], 0.1, 0.02, 0.006), undefined, 0);
  s.layer(vary(M.flame, { color: hex('#9a7bff'), glow: 4.5 })).add(
    ellipsoid([0, 1.12, 2.2], [0.075, 0.11, 0.075]),
  );
  return done('rideFerry', s, [-0.95, -0.2, -2.42], [0.95, 1.46, 2.55], 0.028, 5400);
}

/** A dead tree that somebody has not pulled out of the river. */
function rideSnag(): Sculpt {
  const s = new Sculptor();
  const bark = s.layer(BARK, chipped(6, 0.05));
  bark
    .add(capsule([-0.75, 0.1, 0.05], [0.72, 0.28, -0.1], 0.26, 0.2))
    .add(capsule([-0.1, 0.25, 0], [0.1, 1.05, 0.12], 0.17, 0.08), undefined, 0.1)
    .add(capsule([0.06, 0.8, 0.1], [0.5, 1.2, 0.2], 0.075, 0.025), undefined, 0.05)
    .add(capsule([-0.02, 0.6, 0.05], [-0.42, 1.02, -0.1], 0.08, 0.03), undefined, 0.05)
    .add(capsule([0.5, 0.3, -0.06], [0.86, 0.74, 0.12], 0.07, 0.025), undefined, 0.05)
    .add(capsule([-0.6, 0.2, 0.02], [-0.9, 0.62, 0.16], 0.07, 0.025), undefined, 0.05);
  s.layer(MOSS, chipped(14, 0.03))
    .add(ellipsoid([-0.32, 0.36, 0], [0.32, 0.08, 0.2]), undefined, 0.03)
    .add(ellipsoid([0.46, 0.44, -0.05], [0.22, 0.07, 0.17]), undefined, 0.03);
  const thorn = s.layer(vary(EMBER, { color: hex('#ff4a2a'), glow: 2.6 }));
  for (const [x, y, z] of [
    [0.52, 1.24, 0.2],
    [-0.45, 1.06, -0.1],
    [0.88, 0.78, 0.13],
    [-0.93, 0.66, 0.17],
    [0.12, 1.1, 0.13],
  ] as V[])
    thorn.add(sphere([x, y, z], 0.055), undefined, 0);
  return done('rideSnag', s, [-1.05, -0.2, -0.42], [1.02, 1.34, 0.42], 0.024, 3000);
}

/** Ice that has grown out of the snow like teeth. */
function rideFang(): Sculpt {
  const s = new Sculptor();
  const ice = s.layer(ICE, chipped(5, 0.035));
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const far = i === 0 ? 0 : 0.36 + (i % 3) * 0.12;
    const [x, z] = [sin(a) * far * 1.4, cos(a) * far * 0.8];
    const tall = i === 0 ? 1.5 : 0.75 + noise3(i * 2.7, 1, 4) * 0.35;
    ice.add(capsule([x, 0, z], [x * 1.5, tall, z * 1.5 - 0.1], i === 0 ? 0.3 : 0.2, 0.02), undefined, 0.05);
  }
  s.layer(
    material('#dfeaf5', { rough: 0.95, edge: hex('#ffffff'), crease: 0.3, vary: 0.15 }),
    chipped(6, 0.04),
  ).add(ellipsoid([0, 0, 0], [0.98, 0.24, 0.62]));
  const red = s.layer(vary(EMBER, { glow: 3 }));
  for (const [x, y, z] of [
    [0, 0.5, 0.27],
    [-0.42, 0.42, 0.34],
    [0.5, 0.42, 0.3],
  ] as V[])
    red.add(ellipsoid([x, y, z], [0.05, 0.15, 0.05]), undefined, 0);
  return done('rideFang', s, [-1.05, -0.2, -0.75], [1.05, 1.62, 0.75], 0.026, 3200);
}

/** Half of a pillar that hangs in the void where its hall was. */
function ridePillar(): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(GREY, chipped(5, 0.03));
  stone
    .add(place(cylinder([0, 0, 0], 0.5, 0.62, 0.03), [0, 0.32, 0], [0.12, 0, 0.1]))
    .cut(place(hewn([0.5, 0.3, 0.5], 4, 4), [0.3, 1.1, 0.15], [0.4, 0.3, 0.5]))
    .add(place(box([0, 0, 0], [0.66, 0.12, 0.66], 0.03), [0.04, -0.32, 0.03], [0.12, 0, 0.1]), undefined, 0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    stone.cut(
      place(
        capsule([sin(a) * 0.53, -0.5, cos(a) * 0.53], [sin(a) * 0.53, 0.6, cos(a) * 0.53], 0.07),
        [0, 0.32, 0],
        [0.12, 0, 0.1],
      ),
    );
  }
  for (let i = 0; i < 6; i++)
    stone.add(
      place(
        hewn([0.13, 0.11, 0.12], i + 9, 3),
        [sin(i * 1.9) * 0.82, 0.1 + (i % 3) * 0.32, cos(i * 1.9) * 0.62],
        [i, i * 2, i],
      ),
      undefined,
      0,
    );
  const red = s.layer(vary(EMBER, { glow: 3.2 }));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    red.add(box([sin(a) * 0.47 + 0.04, 0.72, cos(a) * 0.47], [0.05, 0.075, 0.05], 0.01), undefined, 0);
  }
  return done('ridePillar', s, [-1.0, -0.55, -0.85], [1.0, 1.2, 0.85], 0.026, 3000);
}

/** Two metres of a trestle under one pair of rails. Its legs end in the dark. */
function rideTrestle(): Sculpt {
  const s = new Sculptor();
  s.layer(woodZ, chipped(9, 0.016))
    .add(box([-0.42, -0.17, 0], [0.085, 0.1, 1.01], 0.02))
    .add(box([0.42, -0.17, 0], [0.085, 0.1, 1.01], 0.02), undefined, 0);
  s.layer(woodX, chipped(9, 0.016))
    .add(box([0, -0.35, 0], [0.86, 0.1, 0.11], 0.02))
    .add(box([0, -2.5, 0], [1.14, 0.08, 0.09], 0.02), undefined, 0);
  const legs = s.layer(M.oldWood, chipped(9, 0.016));
  for (const x of [-1, 1])
    legs
      .add(capsule([x * 0.66, -0.35, 0], [x * 1.5, -5.4, 0], 0.1), undefined, 0)
      .add(capsule([x * 0.7, -0.5, 0.02], [x * -1.08, -2.45, 0.02], 0.055), undefined, 0);
  return done('rideTrestle', s, [-1.7, -5.5, -1.03], [1.7, -0.04, 1.03], 0.036, 1900);
}

export const MODELS: Record<string, () => Sculpt> = {
  rideTrestle,
  rideFang,
  rideBuffer,
  rideBeam,
  rideRoot,
  rideIcicles,
  rideLintel,
  rideWing,
  rideSignal,
  rideDisc,
  rideBoard,
  rideRaft,
  rideSled,
  rideFerry,
  rideSnag,
  ridePillar,
};
