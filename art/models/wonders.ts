import { fbm, noise3 } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  extrude,
  intersect,
  place,
  type Shape,
  shape,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { gem } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, type Material, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** Things that answer when somebody touches them, and the animals that live between them. */
const { abs, atan2, cos, hypot, max, min, sin, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  ...{ name, layers: s.layers, min: lo, max: hi, cell, vertices },
});
const rough =
  (f: number, k: number) =>
  (x: number, y: number, z: number): number =>
    fbm(x * f, y * f, z * f, 4) * k;
const bronze = vary(M.brass, { color: hex('#7d5a2e'), edge: hex('#e2b56c'), vary: 0.5 });
const moss = material('#3f5a26', {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#8ca84a'),
  wear: 0.5,
  vary: 0.5,
});
const wax = material('#cdbd97', { rough: 0.55, glow: 0.12, wear: 0.2, crease: 0.4, vary: 0.2 });
const flame = material('#ffb45a', { rough: 0.5, glow: 5, wear: 0, crease: 0, vary: 0 });
/** Something that floats and shines by itself. */
const spirit = (color: string, edge: string, glow = 1.3): Material =>
  material(color, { rough: 0.3, glow, wear: 1, edge: hex(edge), crease: 0, vary: 0.12 });

/** A ring of blocks, each with a face of its own. */
const course =
  (count: number, y: number, shift: number) =>
  (x: number, py: number, z: number): number => {
    const a = ((atan2(x, z) / (2 * PI)) * count + shift + 100) % 1;
    const joint = max(0, 1 - min(a, 1 - a) / 0.07);
    return joint * 0.03 * (abs(py - y) < 0.3 ? 1 : 0) + fbm(x * 8, py * 8, z * 8, 4) * 0.022;
  };

function candle(s: Sculptor, x: number, y: number, z: number, h: number): void {
  s.layer(wax, { relief: rough(30, 0.004), reliefMax: 0.004 }).add(
    capsule([x, y, z], [x, y + h, z], 0.034, 0.028),
    undefined,
    0.01,
  );
  s.layer(flame).add(ellipsoid([x, y + h + 0.052, z], [0.012, 0.032, 0.012]));
}

/** A bowl on a pillar. The miners put a candle here for whatever they hoped for. */
function shrine(): Sculpt {
  const s = new Sculptor();
  const stone = vary(M.stone, { color: hex('#6d655c'), edge: hex('#b3a899'), wear: 0.8 });
  s.layer(stone, { relief: course(7, 0.08, 0.2), reliefMax: 0.055 }).add(
    cylinder([0, 0.07, 0], 0.6, 0.12, 0.03),
  );
  s.layer(stone, { relief: course(5, 0.26, 0.6), reliefMax: 0.055 }).add(
    cylinder([0, 0.25, 0], 0.43, 0.09, 0.025),
  );
  // Eight flutes, and a collar above and below
  s.layer(stone, {
    relief: (x, y, z) => max(0, sin(atan2(x, z) * 8)) * 0.02 + fbm(x * 10, y * 10, z * 10, 4) * 0.018,
    reliefMax: 0.04,
  })
    .add(capsule([0, 0.3, 0], [0, 0.86, 0], 0.2, 0.16), undefined, 0.02)
    .add(torus([0, 0.38, 0], 0.2, 0.045), undefined, 0.02)
    .add(torus([0, 0.8, 0], 0.18, 0.04), undefined, 0.02);
  const bowl = shape(
    (x, y, z) => {
      const d = hypot(x, y - 1.24, z);
      return max(abs(d - 0.4) - 0.035, y - 1.07) * 0.9;
    },
    [0, 1, 0],
    0.5,
  );
  const metal = s.layer(bronze, { relief: rough(12, 0.008), reliefMax: 0.008 });
  metal.add(bowl).add(torus([0, 1.075, 0], 0.365, 0.034), undefined, 0.01);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    metal.add(sphere([sin(a) * 0.385, 1.08, cos(a) * 0.385], 0.045), undefined, 0.012);
  }
  // What others have left here
  candle(s, 0.42, 0.34, 0.16, 0.13);
  candle(s, 0.34, 0.18, 0.36, 0.2);
  candle(s, -0.46, 0.18, 0.2, 0.1);
  const r = new Rng(5, 9);
  const gold = s.layer(vary(M.gold, { wear: 0.9 }));
  for (let i = 0; i < 9; i++)
    gold.add(
      place(
        cylinder([0, 0, 0], 0.034, 0.008, 0.003),
        [r.range(-0.3, 0.2), 0.202, r.range(0.44, 0.54)],
        [r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)],
      ),
      undefined,
      0,
    );
  s.layer(moss, { relief: rough(26, 0.02), reliefMax: 0.02 })
    .add(ellipsoid([-0.36, 0.2, -0.34], [0.2, 0.05, 0.16]))
    .add(ellipsoid([0.5, 0.09, -0.22], [0.16, 0.08, 0.2]));
  return done('shrine', s, [-0.75, -0.08, -0.75], [0.75, 1.24, 0.75], 0.017, 5200);
}

/** The five signs above the bowl, all made of light. */
function sign(name: string, build: (s: Sculptor) => void, vertices = 700): Sculpt {
  const s = new Sculptor();
  build(s);
  return done(name, s, [-0.3, -0.34, -0.2], [0.3, 0.34, 0.2], 0.012, vertices);
}
const signHammer = (): Sculpt =>
  sign('signHammer', (s) => {
    s.layer(spirit('#b04a10', '#ffce8a', 0.8))
      .add(box([0, 0.15, 0], [0.19, 0.085, 0.085], 0.02))
      .add(box([0, 0.15, 0], [0.14, 0.1, 0.1], 0.02))
      .add(capsule([0, 0.08, 0], [0, -0.27, 0], 0.03, 0.036), undefined, 0.01);
  });
const signWind = (): Sculpt =>
  sign('signWind', (s) => {
    // Three gusts that curl at their ends
    const layer = s.layer(spirit('#3f8fd0', '#d8f2ff', 0.8));
    for (const [y, from, to, r, up] of [
      [0.12, -0.2, 0.1, 0.1, 1],
      [0.0, -0.27, 0.14, 0.085, -1],
      [-0.13, -0.16, 0.02, 0.075, -1],
    ]) {
      let a: V = [from, y, 0];
      const n = 16;
      for (let i = 1; i <= n + 6; i++) {
        const turn = (max(0, i - 6) / n) * PI * 1.62;
        const curl = r * (1 - 0.42 * (max(0, i - 6) / n));
        const b: V =
          i <= 6
            ? [from + ((to - from) * i) / 6, y, 0]
            : [to + sin(turn) * curl, y + up * (r - cos(turn) * curl), 0];
        layer.add(
          capsule(a, b, 0.012 + 0.014 * min(1, i / 6), 0.012 + 0.014 * min(1, (i + 1) / 6)),
          undefined,
          0.004,
        );
        a = b;
      }
    }
  });
const signStone = (): Sculpt =>
  sign('signStone', (s) => {
    const face = extrude(
      [
        [0, -0.28],
        [0.15, -0.12],
        [0.2, 0.06],
        [0.2, 0.22],
        [0, 0.28],
        [-0.2, 0.22],
        [-0.2, 0.06],
        [-0.15, -0.12],
      ],
      0.03,
      0.02,
    );
    s.layer(spirit('#56708c', '#e4f0ff', 0.5)).add(face);
    s.layer(spirit('#b9d2ec', '#ffffff', 1.3)).add(ellipsoid([0, 0.05, 0.03], [0.07, 0.07, 0.05]));
    for (const [x, y] of [
      [0.13, 0.19],
      [-0.13, 0.19],
      [0.13, -0.03],
      [-0.13, -0.03],
      [0, -0.2],
    ])
      s.layer(spirit('#b9d2ec', '#ffffff', 1.3)).add(sphere([x, y, 0.03], 0.022), undefined, 0);
  });
const signVein = (): Sculpt =>
  sign('signVein', (s) => {
    const at = (h: number, r: number, p: V, turn: V): Shape => place(gem(r, h), p, turn);
    s.layer(spirit('#b52b78', '#ffc0e4', 0.75)).add(at(0.42, 0.13, [0, -0.2, 0], [0, 0.3, 0]));
    s.layer(spirit('#14917a', '#b8ffec', 0.75)).add(at(0.28, 0.09, [0.13, -0.24, 0.04], [0, 0, -0.5]));
    s.layer(spirit('#c07a14', '#ffe2a0', 0.75)).add(at(0.26, 0.085, [-0.12, -0.24, 0.04], [0, 0, 0.5]));
  });
const signHearth = (): Sculpt =>
  sign('signHearth', (s) => {
    // A heart in which a flame burns
    const heart = shape(
      (x, y, z) => {
        const u = abs(x);
        const top = hypot(u - 0.09, y - 0.07) - 0.12;
        const tip = max(0.811 * u - 0.585 * (y + 0.26), y - 0.07 + 0.726 * max(0, u - 0.09));
        return max(min(top, tip), abs(z) - 0.055 + hypot(x, y) * 0.1) * 0.8;
      },
      [0, -0.02, 0],
      0.32,
    );
    s.layer(spirit('#8c1c16', '#ff9a78', 0.7)).add(heart);
    s.layer(spirit('#ffbf5a', '#fff3cf', 2.6)).add(
      shape(
        (x, y, z) => {
          const t = min(1, max(0, (y + 0.09) / 0.2));
          const w = 0.052 * sin(min(1, t * 1.02 + 0.12) * PI) ** 0.8;
          return max(hypot(x, (z - 0.05) * 1.4) - w, abs(y - 0.01) - 0.1) * 0.7;
        },
        [0, 0.01, 0.05],
        0.14,
      ),
    );
  });

/** A round wall of field stones, dark inside. Water glows at the bottom of it. */
function wishWell(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 4);
  const stone = vary(M.stone, { color: hex('#625b54'), edge: hex('#ab9f90'), wear: 0.75 });
  const other = vary(stone, { color: hex('#756a5c') });
  const relief = { relief: rough(7, 0.045), reliefMax: 0.045 };
  const [a, b] = [s.layer(stone, relief), s.layer(other, relief)];
  for (const [y, n, h] of [
    [0.13, 13, 0.16],
    [0.4, 12, 0.14],
  ])
    for (let i = 0; i < n; i++) {
      const turn = ((i + (y > 0.2 ? 0.5 : 0)) / n) * PI * 2;
      const block = place(
        box([0, 0, 0], [0.86 * sin(PI / n) * 1.02, h, 0.14], 0.05),
        [sin(turn) * 0.84, y + r.range(-0.012, 0.012), cos(turn) * 0.84],
        [r.range(-0.05, 0.05), turn + r.range(-0.05, 0.05), r.range(-0.03, 0.03)],
      );
      (r.chance(0.6) ? a : b).add(block, undefined, 0);
    }
  // Flat stones on top, worn by many hands
  const cap = s.layer(vary(stone, { color: hex('#857b6e'), wear: 1 }), relief);
  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * PI * 2 + 0.2;
    cap.add(
      place(
        box([0, 0, 0], [0.31, 0.05, 0.19], 0.03),
        [sin(turn) * 0.86, 0.585, cos(turn) * 0.86],
        [r.range(-0.03, 0.03), turn, r.range(-0.04, 0.04)],
      ),
      undefined,
      0,
    );
  }
  s.layer(material('#0c1014', { rough: 0.9, wear: 0, crease: 0 })).add(
    cylinder([0, 0.1, 0], 0.76, 0.1, 0.01),
  );
  const gold = s.layer(vary(M.gold, { wear: 0.9 }));
  for (const [turn, far] of [
    [0.5, 0.84],
    [0.62, 0.9],
    [1.1, 0.83],
    [2.9, 0.88],
    [4.4, 0.85],
    [4.5, 0.92],
    [4.62, 0.84],
  ])
    gold.add(
      place(
        cylinder([0, 0, 0], 0.048, 0.01, 0.004),
        [sin(turn) * far, 0.655, cos(turn) * far],
        [r.range(-0.2, 0.2), 0, r.range(-0.2, 0.2)],
      ),
      undefined,
      0,
    );
  s.layer(moss, { relief: rough(30, 0.04), reliefMax: 0.04 })
    .add(ellipsoid([0.62, 0.62, -0.6], [0.24, 0.035, 0.2]))
    .add(ellipsoid([-0.95, 0.14, 0.1], [0.05, 0.16, 0.24]))
    .add(ellipsoid([0.3, 0.05, 0.94], [0.34, 0.1, 0.08]));
  return done('wishWell', s, [-1.12, -0.08, -1.12], [1.12, 0.72, 1.12], 0.0225, 5400);
}

/** Two posts and a beam, with a club that hangs on a hook. */
function gongFrame(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(vary(M.oldWood, { wear: 0.8 }), {
    relief: (x, y, z) => fbm(x * 22, y * 2.4, z * 22, 3) * 0.014,
    reliefMax: 0.014,
  });
  for (const side of [-1, 1]) {
    wood
      .add(place(box([0, 0, 0], [0.085, 0.98, 0.085], 0.02), [side * 0.86, 0.98, 0], [0, 0, side * 0.05]))
      .add(box([side * 0.9, 0.07, 0], [0.12, 0.08, 0.42], 0.025), undefined, 0.01)
      .add(capsule([side * 0.9, 0.12, 0.34], [side * 0.86, 0.62, 0.06], 0.045), undefined, 0.01)
      .add(capsule([side * 0.9, 0.12, -0.34], [side * 0.86, 0.62, -0.06], 0.045), undefined, 0.01);
  }
  s.layer(vary(M.oldWood, { wear: 0.8, grain: 'x' }), {
    relief: (x, y, z) => fbm(x * 2.4, y * 22, z * 22, 3) * 0.014,
    reliefMax: 0.014,
  }).add(box([0, 1.92, 0], [1.08, 0.095, 0.1], 0.025));
  const iron = s.layer(vary(M.iron, { wear: 0.9 }));
  for (const side of [-1, 1])
    iron
      .add(box([side * 0.82, 1.92, 0], [0.05, 0.115, 0.12], 0.012), undefined, 0)
      .add(torus([side * 0.3, 1.82, 0], 0.045, 0.014), undefined, 0);
  // The club
  s.layer(M.oldWood).add(capsule([0.98, 1.56, 0.16], [0.98, 0.98, 0.2], 0.022), undefined, 0);
  s.layer(vary(M.leather, { color: hex('#8a4a2a') }), { relief: rough(18, 0.012), reliefMax: 0.012 }).add(
    ellipsoid([0.98, 0.93, 0.2], [0.085, 0.12, 0.085]),
  );
  return done('gongFrame', s, [-1.16, -0.05, -0.48], [1.16, 2.08, 0.48], 0.0225, 3000);
}

/** It hangs from the point 0, 0, 0. */
function gongDisc(): Sculpt {
  const s = new Sculptor();
  const y = -0.68;
  const disc = shape(
    (x, py, z) => {
      const d = hypot(x, py - y);
      const dome = 0.075 * max(0, 1 - (d / 0.17) ** 2) ** 0.5;
      const bend = 0.05 * (d / 0.56) ** 4;
      return max(abs(z - dome + bend) - 0.026, d - 0.56) * 0.7;
    },
    [0, y, 0],
    0.62,
  );
  s.layer(vary(bronze, { wear: 0.9 }), {
    // Rings that a hammer has left
    relief: (x, py, z) => {
      const d = hypot(x, py - y);
      return abs(sin(d * 42)) * 0.005 + abs(noise3(x * 16, py * 16, z * 16)) * 0.007;
    },
    reliefMax: 0.013,
  }).add(disc);
  s.layer(vary(M.darkLeather, { wear: 0.9 }))
    .add(capsule([-0.3, 0, 0], [-0.3, -0.24, 0], 0.017), undefined, 0)
    .add(capsule([0.3, 0, 0], [0.3, -0.24, 0], 0.017), undefined, 0);
  return done('gongDisc', s, [-0.62, -1.28, -0.12], [0.62, 0.04, 0.14], 0.0145, 2000);
}

const eyes = (s: Sculptor, x: number, y: number, z: number, r: number, glow?: Material): void => {
  const layer = s.layer(glow ?? material('#0b0908', { rough: 0.15, wear: 0, crease: 0, vary: 0 }));
  layer.add(sphere([x, y, z], r), undefined, 0).add(sphere([-x, y, z], r), undefined, 0);
};
const fur = (color: string, belly: string, edge: string): Material => {
  const [c, b] = [hex(color), hex(belly)];
  return vary(M.darkCloth, {
    color: (x, y, z) => {
      const t = min(1, max(0, 1.4 - y * 16 + fbm(x * 20, y * 20, z * 20, 2) * 0.5));
      return [c[0] + (b[0] - c[0]) * t, c[1] + (b[1] - c[1]) * t, c[2] + (b[2] - c[2]) * t];
    },
    ...{ edge: hex(edge), wear: 0.5, detail: 'wood', grain: 'z', rough: 0.9 },
  });
};
const hairs = (x: number, y: number, z: number): number => abs(sin(x * 210 + z * 60 + y * 150)) * 0.0022;

/** Large ears, and a tail as long as the rest. Nothing to be afraid of. */
function critterMouse(): Sculpt {
  const s = new Sculptor();
  s.layer(fur('#9a9086', '#e6dccc', '#d8cfc2'), { relief: hairs, reliefMax: 0.003, soften: 0.01 })
    .add(ellipsoid([0, 0.068, -0.05], [0.06, 0.062, 0.085]))
    .add(ellipsoid([0, 0.07, 0.045], [0.046, 0.046, 0.055]), undefined, 0.02)
    .add(capsule([0, 0.066, 0.08], [0, 0.056, 0.118], 0.03, 0.013), undefined, 0.015);
  const pink = vary(M.skin, { color: hex('#c98a80'), edge: hex('#f0c0b4'), rough: 0.6 });
  const bare = s.layer(pink);
  for (const side of [-1, 1]) {
    bare.add(
      place(
        ellipsoid([0, 0, 0], [0.036, 0.04, 0.009]),
        [side * 0.046, 0.128, 0.03],
        [-0.25, side * 0.5, side * -0.3],
      ),
    );
    bare.add(ellipsoid([side * 0.036, 0.012, 0.045], [0.012, 0.01, 0.024]));
    bare.add(ellipsoid([side * 0.046, 0.012, -0.06], [0.014, 0.011, 0.032]));
  }
  bare.add(sphere([0, 0.058, 0.133], 0.009));
  let from: V = [0, 0.05, -0.12];
  for (let i = 1; i <= 7; i++) {
    const to: V = [sin(i * 0.8) * 0.03, 0.045 - i * 0.004, -0.12 - i * 0.03];
    bare.add(capsule(from, to, 0.009 - i * 0.0007, 0.008 - i * 0.0007), undefined, 0.004);
    from = to;
  }
  eyes(s, 0.028, 0.086, 0.084, 0.0095);
  return done('critterMouse', s, [-0.12, -0.01, -0.36], [0.12, 0.19, 0.16], 0.0068, 850);
}

/** Still half in its summer coat. The ears are black at the tips. */
function critterHare(): Sculpt {
  const s = new Sculptor();
  const white = fur('#8f7a66', '#f4f2ee', '#e6d8c6');
  s.layer(white, { relief: hairs, reliefMax: 0.003, soften: 0.014 })
    .add(ellipsoid([0, 0.13, -0.07], [0.098, 0.115, 0.125]))
    .add(ellipsoid([0, 0.12, 0.06], [0.07, 0.085, 0.085]), undefined, 0.04)
    .add(ellipsoid([0, 0.215, 0.135], [0.056, 0.054, 0.07]), undefined, 0.03)
    .add(sphere([0, 0.14, -0.2], 0.042), undefined, 0.02)
    .add(capsule([0.075, 0.09, -0.06], [0.085, 0.03, 0.01], 0.05, 0.028), undefined, 0.03)
    .add(capsule([-0.075, 0.09, -0.06], [-0.085, 0.03, 0.01], 0.05, 0.028), undefined, 0.03)
    .add(capsule([0.04, 0.08, 0.1], [0.04, 0.018, 0.13], 0.024, 0.018), undefined, 0.02)
    .add(capsule([-0.04, 0.08, 0.1], [-0.04, 0.018, 0.13], 0.024, 0.018), undefined, 0.02)
    .add(capsule([0.03, 0.25, 0.1], [0.05, 0.38, 0.03], 0.021, 0.022), undefined, 0.012)
    .add(capsule([-0.03, 0.25, 0.1], [-0.055, 0.37, 0.01], 0.021, 0.022), undefined, 0.012);
  s.layer(material('#23262c', { rough: 0.9 }))
    .add(ellipsoid([0.052, 0.398, 0.018], [0.022, 0.026, 0.018]))
    .add(ellipsoid([-0.058, 0.388, -0.002], [0.022, 0.026, 0.018]))
    .add(sphere([0, 0.212, 0.206], 0.009));
  eyes(s, 0.044, 0.228, 0.165, 0.0125);
  return done('critterHare', s, [-0.16, -0.01, -0.26], [0.16, 0.44, 0.24], 0.0098, 950);
}

/** Black, with spots that glow like coal under ash. */
function critterNewt(): Sculpt {
  const s = new Sculptor();
  const spots = (x: number, y: number, z: number): number =>
    noise3(x * 26 + 3, y * 26, z * 22) > 0.22 && y > 0.035 ? 1 : 0;
  const skin = material('#1d1614', { rough: 0.35, edge: hex('#7a3a20'), wear: 0.4 });
  const parts: [Shape, number][] = [
    [ellipsoid([0, 0.045, 0], [0.045, 0.034, 0.12]), 0],
    [ellipsoid([0, 0.05, 0.15], [0.046, 0.03, 0.055]), 0.03],
    [capsule([0, 0.042, -0.1], [0.03, 0.03, -0.22], 0.03, 0.02), 0.02],
    [capsule([0.03, 0.03, -0.22], [-0.02, 0.022, -0.33], 0.02, 0.007), 0.01],
    [capsule([0.03, 0.04, 0.08], [0.105, 0.012, 0.11], 0.015, 0.011), 0.01],
    [capsule([-0.03, 0.04, 0.08], [-0.105, 0.012, 0.07], 0.015, 0.011), 0.01],
    [capsule([0.03, 0.04, -0.07], [0.105, 0.012, -0.11], 0.016, 0.011), 0.01],
    [capsule([-0.03, 0.04, -0.07], [-0.105, 0.012, -0.06], 0.016, 0.011), 0.01],
  ];
  const body = s.layer(skin, { relief: rough(40, 0.002), reliefMax: 0.002 });
  for (const [p, k] of parts) body.add(p, undefined, k);
  const glow = s.layer(material('#ff6a1e', { rough: 0.5, glow: 2.6, wear: 0, crease: 0, vary: 0.2 }));
  for (const [p] of parts.slice(0, 4)) {
    const spot = shape((x, y, z) => (spots(x, y, z) ? -0.01 : 0.02), p.c, p.r);
    glow.add(
      intersect(
        shape((x, y, z) => p.d(x, y, z) - 0.0025, p.c, p.r + 0.003),
        spot,
      ),
      undefined,
      0,
    );
  }
  eyes(s, 0.032, 0.066, 0.172, 0.0095, material('#ffd06a', { rough: 0.2, glow: 2, wear: 0, crease: 0 }));
  return done('critterNewt', s, [-0.14, -0.01, -0.35], [0.14, 0.1, 0.22], 0.0066, 900);
}

/** It has eaten something that glows. */
function critterFrog(): Sculpt {
  const s = new Sculptor();
  const skin = material('#3f9a4a', { rough: 0.3, edge: hex('#b8f08a'), wear: 0.5, vary: 0.5, glow: 0.1 });
  s.layer(skin, { relief: rough(34, 0.004), reliefMax: 0.004, soften: 0.008 })
    .add(place(ellipsoid([0, 0, 0], [0.078, 0.056, 0.098]), [0, 0.078, -0.01], [-0.28, 0, 0]))
    .add(ellipsoid([0, 0.098, 0.07], [0.066, 0.036, 0.05]), undefined, 0.02)
    .add(sphere([0.042, 0.132, 0.068], 0.024), undefined, 0.008)
    .add(sphere([-0.042, 0.132, 0.068], 0.024), undefined, 0.008)
    .add(capsule([0.06, 0.06, -0.06], [0.112, 0.04, 0.02], 0.03, 0.02), undefined, 0.012)
    .add(capsule([-0.06, 0.06, -0.06], [-0.112, 0.04, 0.02], 0.03, 0.02), undefined, 0.012)
    .add(capsule([0.112, 0.036, 0.02], [0.098, 0.01, -0.06], 0.016, 0.012), undefined, 0.008)
    .add(capsule([-0.112, 0.036, 0.02], [-0.098, 0.01, -0.06], 0.016, 0.012), undefined, 0.008)
    .add(capsule([0.05, 0.05, 0.07], [0.068, 0.01, 0.1], 0.014, 0.012), undefined, 0.008)
    .add(capsule([-0.05, 0.05, 0.07], [-0.068, 0.01, 0.1], 0.014, 0.012), undefined, 0.008);
  const light = s.layer(material('#8dffd0', { rough: 0.4, glow: 2.2, wear: 0, crease: 0 }));
  for (const [x, y, z, r] of [
    [0.03, 0.134, -0.02, 0.012],
    [-0.024, 0.132, -0.045, 0.014],
    [0.012, 0.112, -0.085, 0.011],
    [-0.055, 0.108, -0.01, 0.01],
    [0.056, 0.1, -0.055, 0.01],
  ])
    light.add(sphere([x, y, z], r), undefined, 0);
  eyes(s, 0.053, 0.139, 0.083, 0.014);
  return done('critterFrog', s, [-0.15, -0.01, -0.13], [0.15, 0.17, 0.14], 0.0072, 850);
}

/** The sacred beetle of a grave. Gold and lapis, and always in a hurry. */
function critterBeetle(): Sculpt {
  const s = new Sculptor();
  const shell = material('#1f4a86', { rough: 0.18, metal: 0.6, edge: hex('#9fd0ff'), wear: 0.7, glow: 0.12 });
  s.layer(shell, {
    relief: (x, _y, z) => abs(sin(x * 120)) * 0.0024 + (abs(x) < 0.004 && z < 0.03 ? 0.006 : 0),
    reliefMax: 0.008,
  }).add(ellipsoid([0, 0.052, -0.035], [0.066, 0.05, 0.088]));
  const gold = s.layer(vary(M.gold, { wear: 0.9 }));
  gold
    .add(ellipsoid([0, 0.05, 0.062], [0.054, 0.036, 0.034]))
    .add(ellipsoid([0, 0.04, 0.102], [0.032, 0.02, 0.026]), undefined, 0.006)
    .add(capsule([0.016, 0.04, 0.12], [0.03, 0.05, 0.15], 0.007, 0.004), undefined, 0.004)
    .add(capsule([-0.016, 0.04, 0.12], [-0.03, 0.05, 0.15], 0.007, 0.004), undefined, 0.004);
  const legs = s.layer(material('#17120f', { rough: 0.4, edge: hex('#a98650'), wear: 0.6 }));
  for (const side of [-1, 1])
    for (const [z, to] of [
      [0.055, 0.1],
      [-0.01, -0.01],
      [-0.07, -0.13],
    ])
      legs
        .add(capsule([side * 0.045, 0.034, z], [side * 0.09, 0.05, (z + to) / 2], 0.009, 0.007), undefined, 0)
        .add(
          capsule([side * 0.09, 0.05, (z + to) / 2], [side * 0.118, 0.004, to], 0.007, 0.004),
          undefined,
          0,
        );
  return done('critterBeetle', s, [-0.14, -0.01, -0.15], [0.14, 0.12, 0.17], 0.0066, 850);
}

export const MODELS = {
  ...{ shrine, signHammer, signWind, signStone, signVein, signHearth },
  ...{ wishWell, gongFrame, gongDisc },
  ...{ critterMouse, critterHare, critterNewt, critterFrog, critterBeetle },
};
