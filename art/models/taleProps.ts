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
import { gem } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, type Material, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** Things that somebody has lost, things that somebody needs, and gems in the rock. */
const { abs, atan2, cos, hypot, max, min, sin, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  ...{ name, layers: s.layers, min: lo, max: hi, cell, vertices },
});
const rough =
  (f: number, k: number) =>
  (x: number, y: number, z: number): number =>
    fbm(x * f, y * f, z * f, 4) * k;
const grain =
  (axis: 'x' | 'y' | 'z', k: number) =>
  (x: number, y: number, z: number): number => {
    const [u, v, w] = axis === 'x' ? [y, z, x] : axis === 'z' ? [x, y, z] : [x, z, y];
    return fbm(u * 24, v * 24, w * 2.2, 3) * k;
  };
const woodX = vary(M.oldWood, { grain: 'x', wear: 0.7 });
const woodY = vary(M.oldWood, { wear: 0.7 });
const bronze = vary(M.brass, { color: hex('#7d5a2e'), edge: hex('#d9ad67'), vary: 0.5 });
/** Glass, ice and light. */
const shine = (color: string, edge: string, glow: number): Material =>
  material(color, { rough: 0.12, glow, wear: 0.8, edge: hex(edge), crease: 0, vary: 0.15 });
const wax = material('#cdbd97', { rough: 0.55, glow: 0.12, wear: 0.2, crease: 0.4, vary: 0.2 });
const parchment = material('#b9a57a', {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#e6d9b6'),
  wear: 0.5,
  crease: 0.7,
  vary: 0.4,
});

/** Flat stones around something that has a place of its own. */
function plinth(s: Sculptor, r: number, h: number, m: Material = M.stone): void {
  s.layer(m, { relief: rough(9, 0.03), reliefMax: 0.03 }).add(
    shape(
      (x, y, z) => max(hypot(x, z) - r - noise3(x * 5, 2, z * 5) * r * 0.2, abs(y) - h) * 0.85,
      [0, 0, 0],
      r * 1.3 + h,
    ),
    undefined,
    0,
  );
}

/** A wheel, a drum and a rope that goes down into the dark. */
function soulWinch(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(woodY, { relief: grain('y', 0.016), reliefMax: 0.018 });
  for (const x of [-0.52, 0.52])
    for (const d of [1, -1])
      wood.add(
        place(box([0, 0, 0], [0.055, 0.66, 0.05], 0.014), [x, 0.6, d * 0.2], [d * 0.34, 0, 0]),
        undefined,
        0,
      );
  s.layer(woodX, { relief: grain('x', 0.014), reliefMax: 0.016 })
    .add(box([0, 0.06, 0.42], [0.66, 0.05, 0.05], 0.014), undefined, 0)
    .add(box([0, 0.06, -0.42], [0.66, 0.05, 0.05], 0.014), undefined, 0)
    .add(place(cylinder([0, 0, 0], 0.13, 0.36, 0.02), [0, 1.08, 0], [0, 0, PI / 2]), undefined, 0);
  s.layer(M.iron)
    .add(place(cylinder([0, 0, 0], 0.03, 0.74, 0.006), [0, 1.08, 0], [0, 0, PI / 2]), undefined, 0)
    .add(place(cylinder([0, 0, 0], 0.2, 0.018, 0.006), [-0.37, 1.08, 0], [0, 0, PI / 2]), undefined, 0)
    .add(place(cylinder([0, 0, 0], 0.2, 0.018, 0.006), [0.37, 1.08, 0], [0, 0, PI / 2]), undefined, 0);
  const wheel = s.layer(vary(M.rust, { wear: 0.8 }));
  wheel.add(place(torus([0, 0, 0], 0.36, 0.028), [0.7, 1.08, 0], [0, 0, PI / 2]), undefined, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * PI) / 3 + 0.3;
    const [y, z] = [sin(a) * 0.36, cos(a) * 0.36];
    wheel.add(capsule([0.7, 1.08 - y, -z], [0.7, 1.08 + y, z], 0.018), undefined, 0);
  }
  wheel.add(capsule([0.7, 1.4, 0.16], [0.86, 1.4, 0.16], 0.022), undefined, 0.01);
  const rope = s.layer(M.sackcloth, {
    relief: (x, y, z) => sin((x + y + z) * 140) * 0.004,
    reliefMax: 0.004,
  });
  for (let i = 0; i < 9; i++)
    rope.add(
      place(torus([0, 0, 0], 0.142, 0.021), [-0.24 + i * 0.05, 1.08, 0], [0, 0, PI / 2 + 0.05]),
      undefined,
      0,
    );
  rope.add(capsule([0.1, 1.0, 0.14], [0.1, 0.02, 0.15], 0.02), undefined, 0);
  // The mouth of the shaft
  plinth(s, 0.62, 0.05);
  s.layer(M.black).add(cylinder([0.05, 0.05, 0.12], 0.26, 0.02, 0.01), undefined, 0);
  return done('soulWinch', s, [-0.86, -0.06, -0.86], [0.96, 1.5, 0.86], 0.0165, 3800);
}

/** An iron basket on three legs, with coals that have almost gone out. */
function soulHearth(): Sculpt {
  const s = new Sculptor();
  plinth(s, 0.55, 0.06);
  const iron = s.layer(vary(M.iron, { wear: 0.8 }));
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3 + 0.4;
    iron.add(
      capsule([sin(a) * 0.4, 0.03, cos(a) * 0.4], [sin(a) * 0.24, 0.5, cos(a) * 0.24], 0.03, 0.024),
      undefined,
      0,
    );
  }
  iron
    .add(
      subtract(ellipsoid([0, 0.62, 0], [0.38, 0.26, 0.38]), ellipsoid([0, 0.72, 0], [0.33, 0.24, 0.33])),
      undefined,
      0.01,
    )
    .add(torus([0, 0.72, 0], 0.36, 0.025), undefined, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i * PI * 2) / 9;
    iron.add(
      capsule([sin(a) * 0.36, 0.7, cos(a) * 0.36], [sin(a) * 0.42, 0.86, cos(a) * 0.42], 0.018, 0.006),
      undefined,
      0,
    );
  }
  const r = new Rng(12, 3);
  const coal = s.layer(vary(M.stone, { color: hex('#221c1a') }), {
    relief: rough(16, 0.02),
    reliefMax: 0.02,
  });
  const ember = s.layer(
    material('#c4461a', { rough: 0.6, glow: 1.4, wear: 0.4, edge: hex('#ffb45e'), crease: 0 }),
  );
  for (let i = 0; i < 16; i++) {
    const a = r.range(0, 7);
    const d = r.range(0, 0.25);
    const at: V = [sin(a) * d, 0.7 + r.range(-0.03, 0.05), cos(a) * d];
    (i % 3 === 0 ? ember : coal).add(
      ellipsoid(at, [r.range(0.05, 0.09), 0.05, r.range(0.05, 0.08)]),
      undefined,
      0.01,
    );
  }
  return done('soulHearth', s, [-0.72, -0.08, -0.72], [0.72, 0.94, 0.72], 0.0155, 3400);
}

/** A bud as high as a child. It opens once in a hundred years. */
function soulBlossom(): Sculpt {
  const s = new Sculptor();
  const green = material('#33512c', {
    rough: 0.7,
    detail: 'skin',
    edge: hex('#7ea058'),
    wear: 0.5,
    crease: 0.8,
    vary: 0.4,
  });
  const petal = material('#9c5fa8', {
    rough: 0.5,
    glow: 0.18,
    edge: hex('#f0c4ee'),
    wear: 0.8,
    crease: 0.7,
    vary: 0.3,
  });
  const stem = s.layer(green, { relief: rough(12, 0.012), reliefMax: 0.014 });
  stem.add(capsule([0, 0, 0], [0.04, 0.34, 0.02], 0.09, 0.06), undefined, 0.04);
  for (let i = 0; i < 7; i++) {
    const a = (i * PI * 2) / 7 + 0.2;
    const tip: V = [sin(a) * 0.7, 0.05 + (i % 2) * 0.09, cos(a) * 0.7];
    const mid: V = [sin(a) * 0.36, 0.22 + (i % 2) * 0.06, cos(a) * 0.36];
    stem
      .add(capsule([0, 0.08, 0], mid, 0.03, 0.045), undefined, 0.03)
      .add(
        place(
          ellipsoid([0, 0, 0], [0.13, 0.022, 0.26]),
          [(mid[0] + tip[0]) / 2, (mid[1] + tip[1]) / 2, (mid[2] + tip[2]) / 2],
          [0.4, a, 0],
        ),
        undefined,
        0.03,
      );
  }
  const bud = s.layer(petal, {
    relief: (x, y, z) => sin(atan2(x, z) * 14 + y * 7) * 0.006,
    reliefMax: 0.008,
  });
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < 5; i++) {
      const a = (i * PI * 2) / 5 + ring * 0.63;
      const lean = 0.3 - ring * 0.2;
      bud.add(
        place(
          ellipsoid([0, 0.27, 0], [0.15, 0.33, 0.04]),
          [0.04 + sin(a) * (0.13 - ring * 0.03), 0.36, 0.02 + cos(a) * (0.13 - ring * 0.03)],
          [lean, a, 0],
        ),
        undefined,
        0.012,
      );
    }
  s.layer(shine('#ffe9a8', '#ffffff', 2.2)).add(sphere([0.04, 0.72, 0.02], 0.09), undefined, 0);
  return done('soulBlossom', s, [-0.86, -0.04, -0.86], [0.86, 1.08, 0.86], 0.0165, 4200);
}

/** A small altar with a bowl of oil and the names of those who had none. */
function soulShrine(): Sculpt {
  const s = new Sculptor();
  const stone = vary(M.stone, { color: hex('#5f5a66'), edge: hex('#a7a0b0') });
  const cut = s.layer(stone, { relief: rough(8, 0.018), reliefMax: 0.02 });
  cut
    .add(box([0, 0.07, 0], [0.56, 0.08, 0.4], 0.02), undefined, 0)
    .add(box([0, 0.34, -0.04], [0.42, 0.24, 0.26], 0.02), undefined, 0)
    .add(box([0, 0.62, -0.02], [0.52, 0.055, 0.34], 0.018), undefined, 0)
    .add(
      intersect(box([0, 1.0, -0.26], [0.36, 0.42, 0.07], 0.02), cylinder([0, 0.94, -0.26], 0.46, 2, 0.01)),
      undefined,
      0,
    )
    .add(ellipsoid([0, 1.38, -0.26], [0.36, 0.15, 0.07]), undefined, 0.03);
  for (let i = 0; i < 5; i++)
    cut.cut(box([(i % 2) * 0.03 - 0.02, 0.86 + i * 0.1, -0.185], [0.2 - (i % 3) * 0.03, 0.01, 0.018], 0.004));
  const bowl = s.layer(M.brass);
  bowl.add(
    subtract(ellipsoid([0, 0.77, 0.1], [0.17, 0.11, 0.17]), ellipsoid([0, 0.83, 0.1], [0.145, 0.1, 0.145])),
    undefined,
    0,
  );
  bowl.add(cylinder([0, 0.685, 0.1], 0.07, 0.02, 0.008), undefined, 0.01);
  s.layer(shine('#8fb7ff', '#e6f0ff', 0.9)).add(cylinder([0, 0.78, 0.1], 0.13, 0.012, 0.006), undefined, 0);
  const candles = s.layer(wax);
  for (const [x, h, z] of [
    [-0.4, 0.17, 0.05],
    [-0.34, 0.1, 0.18],
    [0.4, 0.13, 0.12],
    [0.33, 0.2, -0.02],
  ])
    candles.add(cylinder([x, 0.68 + h / 2, z], 0.036, h / 2, 0.01), undefined, 0.01);
  return done('soulShrine', s, [-0.62, -0.03, -0.44], [0.62, 1.58, 0.48], 0.0155, 3600);
}

/** He has lost his drum, but not his bearing. */
function tinSoldier(): Sculpt {
  const s = new Sculptor();
  plinth(s, 0.24, 0.05);
  const red = vary(M.redCloth, {
    color: hex('#a3202a'),
    edge: hex('#e8c08a'),
    rough: 0.4,
    detail: 'metal',
    wear: 0.9,
  });
  const tin = vary(M.steel, { wear: 0.9, crease: 0.9 });
  const blue = vary(M.steel, { color: hex('#2c4470'), edge: hex('#c4ccd6'), wear: 0.9 });
  const skin = vary(M.skin, { rough: 0.35 });
  const g = s.layer(tin);
  g.add(cylinder([0, 0.07, 0], 0.11, 0.022, 0.008), undefined, 0);
  s.layer(blue)
    .add(capsule([-0.032, 0.09, 0], [-0.03, 0.24, 0], 0.033, 0.036), undefined, 0.01)
    .add(capsule([0.032, 0.09, 0], [0.03, 0.24, 0], 0.033, 0.036), undefined, 0.01);
  s.layer(red)
    .add(capsule([0, 0.25, 0], [0, 0.36, 0], 0.068, 0.076), undefined, 0.01)
    .add(capsule([0.08, 0.37, 0], [0.095, 0.25, 0.01], 0.026, 0.022), undefined, 0.01)
    .add(capsule([-0.08, 0.37, 0], [-0.1, 0.3, 0.05], 0.026, 0.022), undefined, 0.01);
  s.layer(M.gold)
    .add(sphere([0, 0.3, 0.07], 0.012), undefined, 0)
    .add(sphere([0, 0.35, 0.076], 0.012), undefined, 0)
    .add(box([0.08, 0.4, 0], [0.032, 0.01, 0.028], 0.005), undefined, 0)
    .add(box([-0.08, 0.4, 0], [0.032, 0.01, 0.028], 0.005), undefined, 0)
    .add(place(ellipsoid([0, 0, 0], [0.03, 0.036, 0.01]), [0, 0.56, 0.062]), undefined, 0);
  s.layer(skin).add(sphere([0, 0.455, 0.005], 0.052), undefined, 0);
  s.layer(vary(M.black, { rough: 0.35, wear: 0.6, edge: hex('#6a6a70') }))
    .add(cylinder([0, 0.555, 0], 0.057, 0.068, 0.012), undefined, 0)
    .add(cylinder([0, 0.492, 0.03], 0.055, 0.007, 0.004), undefined, 0);
  g.add(capsule([-0.12, 0.2, 0.06], [-0.09, 0.62, 0.03], 0.011, 0.008), undefined, 0);
  s.layer(woodY).add(capsule([-0.122, 0.17, 0.062], [-0.112, 0.33, 0.05], 0.018, 0.013), undefined, 0);
  return done('tinSoldier', s, [-0.3, -0.06, -0.3], [0.3, 0.68, 0.3], 0.0085, 2600);
}

function sledBell(): Sculpt {
  const s = new Sculptor();
  plinth(s, 0.26, 0.045, vary(M.stone, { color: hex('#6d7a86'), edge: hex('#c9d8e4') }));
  const strap = s.layer(vary(M.leather, { color: hex('#7a2f22') }));
  strap.add(place(torus([0, 0, 0], 0.17, 0.03), [0, 0.26, -0.02], [PI / 2 - 0.2, 0, 0]), undefined, 0);
  const bell = s.layer(vary(M.gold, { wear: 0.9 }));
  for (const [x, y, r] of [
    [0, 0.14, 0.105],
    [-0.16, 0.2, 0.07],
    [0.16, 0.2, 0.07],
  ])
    bell
      .add(sphere([x, y, 0.09], r), undefined, 0)
      .add(place(torus([0, 0, 0], r, r * 0.09), [x, y, 0.09], [0.1, 0, 0]), undefined, 0.004)
      .cut(box([x, y - r * 0.72, 0.09], [r * 0.09, r * 0.5, r * 1.2], 0.002));
  s.layer(M.redCloth, { relief: rough(16, 0.008), reliefMax: 0.01 })
    .add(place(ellipsoid([0, 0, 0], [0.09, 0.05, 0.02]), [0.09, 0.45, 0.0], [0, 0, 0.4]), undefined, 0.01)
    .add(place(ellipsoid([0, 0, 0], [0.09, 0.05, 0.02]), [-0.09, 0.45, 0.0], [0, 0, -0.4]), undefined, 0.01)
    .add(capsule([0.01, 0.43, 0.01], [0.09, 0.3, 0.05], 0.022, 0.028), undefined, 0.01);
  return done('sledBell', s, [-0.32, -0.06, -0.3], [0.32, 0.54, 0.3], 0.0085, 2400);
}

function glassBird(): Sculpt {
  const s = new Sculptor();
  plinth(s, 0.24, 0.05, vary(M.stone, { color: hex('#3a3230') }));
  const glass = s.layer(shine('#38b6b0', '#d9fffb', 0.55));
  glass
    .add(ellipsoid([0, 0.2, 0], [0.1, 0.105, 0.15]), undefined, 0.02)
    .add(sphere([0, 0.33, 0.1], 0.068), undefined, 0.05)
    .add(place(ellipsoid([0, 0, 0], [0.05, 0.022, 0.14]), [0, 0.26, -0.21], [0.5, 0, 0]), undefined, 0.03);
  for (const d of [1, -1])
    glass.add(
      place(ellipsoid([0, 0, 0], [0.024, 0.085, 0.15]), [0.1 * d, 0.28, -0.05], [0.5, 0, -0.55 * d]),
      undefined,
      0.015,
    );
  s.layer(shine('#f08a3c', '#ffe0b0', 0.7))
    .add(capsule([0, 0.33, 0.15], [0, 0.31, 0.22], 0.022, 0.004), undefined, 0)
    .add(ellipsoid([0, 0.17, 0.1], [0.06, 0.06, 0.055]), undefined, 0);
  s.layer(M.black)
    .add(sphere([0.045, 0.35, 0.14], 0.012), undefined, 0)
    .add(sphere([-0.045, 0.35, 0.14], 0.012), undefined, 0);
  return done('glassBird', s, [-0.3, -0.06, -0.38], [0.3, 0.46, 0.3], 0.0085, 2200);
}

function moonSeed(): Sculpt {
  const s = new Sculptor();
  const husk = material('#4a3a22', {
    rough: 0.8,
    detail: 'wood',
    edge: hex('#a08850'),
    wear: 0.6,
    crease: 0.9,
    vary: 0.4,
  });
  const h = s.layer(husk, { relief: rough(16, 0.014), reliefMax: 0.016 });
  for (let i = 0; i < 5; i++) {
    const a = (i * PI * 2) / 5;
    h.add(
      place(
        intersect(
          shell(ellipsoid([0, 0.1, 0], [0.14, 0.2, 0.14]), 0.012),
          box([0, 0.1, 0.12], [0.07, 0.24, 0.1], 0.02),
        ),
        [sin(a) * 0.045, 0.06, cos(a) * 0.045],
        [0.35, a, 0],
      ),
      undefined,
      0.01,
    );
  }
  s.layer(shine('#cfe0ff', '#ffffff', 1.5)).add(ellipsoid([0, 0.2, 0], [0.105, 0.15, 0.105]), undefined, 0);
  s.layer(material('#2f4a26', { rough: 0.8, edge: hex('#7ea058'), wear: 0.4, crease: 0.8, vary: 0.4 }))
    .add(place(ellipsoid([0, 0, 0], [0.09, 0.016, 0.19]), [0.18, 0.04, 0.1], [0, 1, 0.1]), undefined, 0.01)
    .add(
      place(ellipsoid([0, 0, 0], [0.08, 0.016, 0.17]), [-0.16, 0.04, -0.12], [0, 0.8, -0.1]),
      undefined,
      0.01,
    );
  return done('moonSeed', s, [-0.36, -0.03, -0.34], [0.38, 0.42, 0.34], 0.0085, 2000);
}

/** The third part of a name that somebody has broken off a coffin. */
function namePlate(): Sculpt {
  const s = new Sculptor();
  plinth(s, 0.26, 0.045, vary(M.stone, { color: hex('#4c4856') }));
  const outline: [number, number][] = [
    [-0.24, -0.11],
    [0.1, -0.13],
    [0.16, -0.05],
    [0.12, 0.02],
    [0.23, 0.12],
    [-0.02, 0.13],
    [-0.1, 0.09],
    [-0.25, 0.12],
  ];
  const at: V = [0, 0.2, 0.02];
  const lean: V = [-0.55, 0.15, 0.05];
  s.layer(vary(M.brass, { color: hex('#a87a38'), wear: 0.95 }), {
    relief: rough(10, 0.006),
    reliefMax: 0.008,
  }).add(place(extrude(outline, 0.018, 0.006), at, lean), undefined, 0);
  const letters = s.layer(shine('#cbb8ff', '#ffffff', 0.9));
  for (const [x0, y0, x1, y1] of [
    [-0.18, -0.06, -0.18, 0.06],
    [-0.18, 0.06, -0.1, -0.05],
    [-0.1, -0.05, -0.1, 0.05],
    [-0.02, -0.07, 0.02, 0.06],
    [0.02, 0.06, 0.06, -0.07],
    [0, -0.02, 0.045, -0.02],
  ])
    letters.add(place(capsule([x0, y0, 0.02], [x1, y1, 0.02], 0.0085), at, lean), undefined, 0);
  return done('namePlate', s, [-0.32, -0.06, -0.3], [0.32, 0.38, 0.3], 0.0085, 2000);
}

/** A large piece of a cast bell. Who hits it hears the rest of it. */
function bellPiece(): Sculpt {
  const s = new Sculptor();
  const wall = (x: number, y: number, z: number): number => {
    const t = max(0, min(1, (0.8 - y) / 0.8));
    const r = 0.24 + t * t * 0.3 + (t > 0.9 ? (t - 0.9) * 0.5 : 0);
    return max((abs(hypot(x, z) - r) - 0.035) * 0.85, y - 0.8, -y + 0.02);
  };
  const jag = (x: number, y: number, z: number): number => {
    const a = atan2(x, z);
    return (abs(a - 0.1) - 0.85 - noise3(a * 5, y * 6, 1) * 0.35) * 0.3;
  };
  s.layer(bronze, { relief: rough(7, 0.01), reliefMax: 0.012 })
    .add(
      place(
        shape((x, y, z) => max(wall(x, y, z), jag(x, y, z)), [0, 0.4, 0.3], 0.62),
        [0, 0.02, -0.34],
        [-0.3, 0, 0.12],
      ),
      undefined,
      0,
    )
    .add(
      place(
        shape(
          (x, y, z) =>
            max((abs(hypot(x, z) - 0.44 - 0.03) - 0.018) * 0.9, abs(y - 0.24) - 0.022, jag(x, y, z)),
          [0, 0.24, 0.3],
          0.5,
        ),
        [0, 0.02, -0.34],
        [-0.3, 0, 0.12],
      ),
      undefined,
      0.004,
    );
  plinth(s, 0.4, 0.05, vary(M.stone, { color: hex('#6d7a86'), edge: hex('#c9d8e4') }));
  return done('bellPiece', s, [-0.56, -0.06, -0.5], [0.56, 0.92, 0.56], 0.014, 2600);
}

function herbPage(): Sculpt {
  const s = new Sculptor();
  s.layer(M.stone, { relief: rough(9, 0.03), reliefMax: 0.03 }).add(
    shape(
      (x, y, z) => max(hypot(x, z) - 0.32 - noise3(x * 5, 2, z * 5) * 0.06, abs(y - 0.02) - 0.07) * 0.85,
      [0, 0, 0],
      0.5,
    ),
    undefined,
    0,
  );
  const at: V = [0, 0.13, 0.02];
  const lean: V = [-0.95, 0.12, 0.06];
  const curl = (x: number, y: number): number =>
    (x * x + y * y * 0.4) * 0.5 + noise3(x * 5, y * 5, 2) * 0.012;
  s.layer(parchment).add(
    place(
      shape(
        (x, y, z) =>
          max(
            (abs(z - curl(x, y)) - 0.008) * 0.75,
            abs(x) - 0.19 - noise3(y * 14, 1, 1) * 0.012,
            abs(y) - 0.26 - noise3(x * 14, 5, 1) * 0.015,
          ),
        [0, 0, 0],
        0.4,
      ),
      at,
      lean,
    ),
    undefined,
    0,
  );
  const ink = s.layer(shine('#4f8a3c', '#c8ff9a', 0.45));
  const line = (x0: number, y0: number, x1: number, y1: number, r = 0.008): void => {
    ink.add(
      place(capsule([x0, y0, curl(x0, y0) + 0.009], [x1, y1, curl(x1, y1) + 0.009], r), at, lean),
      undefined,
      0,
    );
  };
  line(0, -0.18, 0.01, 0.12);
  for (const [y, d] of [
    [-0.1, 1],
    [-0.04, -1],
    [0.02, 1],
    [0.07, -1],
  ])
    line(0, y, d * 0.09, y + 0.06, 0.013);
  s.layer(shine('#e06aa8', '#ffd0ea', 0.6)).add(
    place(sphere([0.01, 0.15, curl(0.01, 0.15) + 0.012], 0.032), at, lean),
    undefined,
    0,
  );
  return done('herbPage', s, [-0.4, -0.07, -0.38], [0.4, 0.44, 0.42], 0.0095, 2200);
}

function crownPiece(): Sculpt {
  const s = new Sculptor();
  // A cushion of dust and velvet
  s.layer(vary(M.redCloth, { color: hex('#3c1840'), edge: hex('#8a5a96') }), {
    relief: rough(9, 0.02),
    reliefMax: 0.022,
  }).add(ellipsoid([0, 0.06, 0], [0.32, 0.1, 0.28]), undefined, 0);
  const gold = s.layer(vary(M.gold, { wear: 0.95 }));
  const bend = 0.24;
  const point = (a: number): V => [sin(a) * bend, 0, cos(a) * bend - 0.1];
  for (let i = 0; i < 10; i++) {
    const a = -0.95 + i * 0.21;
    const [x, , z] = point(a);
    const [u, , w] = point(a + 0.21);
    gold
      .add(capsule([x, 0.19, z], [u, 0.19, w], 0.022), undefined, 0.006)
      .add(capsule([x, 0.24, z], [u, 0.24, w], 0.014), undefined, 0.006);
  }
  for (const a of [-0.72, -0.06, 0.6]) {
    const [x, , z] = point(a);
    gold.add(capsule([x, 0.24, z], [x * 1.12, 0.46, z * 1.12 + 0.01], 0.034, 0.008), undefined, 0.03);
    s.layer(shine(a === -0.06 ? '#d8265c' : '#4878e8', '#ffd6e4', 0.9)).add(
      sphere([x * 1.09, 0.265, z + 0.026], 0.026),
      undefined,
      0,
    );
  }
  return done('crownPiece', s, [-0.38, -0.06, -0.34], [0.38, 0.54, 0.34], 0.0095, 2400);
}

/** Pillars of ice that ring. */
function songIce(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(77, 4);
  const ice = s.layer(shine('#7db7e8', '#f2fbff', 0.35), { relief: rough(5, 0.015), reliefMax: 0.016 });
  for (let i = 0; i < 6; i++) {
    const a = (i * PI * 2) / 6 + 0.3;
    const d = i === 0 ? 0 : 0.2;
    const h = i === 0 ? 1.3 : r.range(0.5, 0.95);
    ice.add(
      place(
        gem(i === 0 ? 0.17 : r.range(0.08, 0.13), h),
        [sin(a) * d, 0.08, cos(a) * d],
        [cos(a) * d * 0.8, a, -sin(a) * d * 0.8],
      ),
      undefined,
      0,
    );
  }
  plinth(s, 0.36, 0.07, vary(M.stone, { color: hex('#6d7a86'), edge: hex('#c9d8e4') }));
  return done('songIce', s, [-0.52, -0.08, -0.52], [0.52, 1.5, 0.52], 0.0165, 2200);
}

/** Struck so often that it remembers the tune. */
function songAnvil(): Sculpt {
  const s = new Sculptor();
  s.layer(woodY, { relief: grain('y', 0.02), reliefMax: 0.022 }).add(
    cylinder([0, 0.22, 0], 0.27, 0.24, 0.03),
    undefined,
    0,
  );
  s.layer(M.iron)
    .add(torus([0, 0.12, 0], 0.275, 0.018), undefined, 0)
    .add(torus([0, 0.36, 0], 0.275, 0.018), undefined, 0);
  const steel = s.layer(vary(M.darkSteel, { wear: 0.95, crease: 0.9 }), {
    relief: rough(9, 0.008),
    reliefMax: 0.01,
  });
  steel
    .add(box([0, 0.52, 0], [0.2, 0.05, 0.13], 0.02), undefined, 0.03)
    .add(box([0, 0.62, 0], [0.11, 0.08, 0.085], 0.02), undefined, 0.05)
    .add(box([0.03, 0.76, 0], [0.27, 0.07, 0.12], 0.015), undefined, 0.03)
    .add(capsule([-0.22, 0.78, 0], [-0.5, 0.8, 0], 0.075, 0.012), undefined, 0.03);
  s.layer(material('#ff8a3a', { rough: 0.4, glow: 0.9, wear: 0, crease: 0 })).add(
    box([0.06, 0.835, 0], [0.13, 0.008, 0.03], 0.004),
    undefined,
    0,
  );
  return done('songAnvil', s, [-0.54, -0.04, -0.32], [0.36, 0.88, 0.32], 0.0125, 2600);
}

function songFlower(): Sculpt {
  const s = new Sculptor();
  const green = material('#2f4f2a', { rough: 0.75, edge: hex('#86a85e'), wear: 0.5, crease: 0.8, vary: 0.4 });
  const stem = s.layer(green, { relief: rough(12, 0.01), reliefMax: 0.012 });
  let last: V = [0, 0, 0];
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const next: V = [sin(t * 2.6) * 0.12, t * 1.12 - max(0, t - 0.75) * 0.5, t * t * 0.26];
    stem.add(capsule(last, next, 0.042 - t * 0.014, 0.04 - t * 0.014), undefined, 0.02);
    last = next;
  }
  for (const [a, h] of [
    [0.4, 0.1],
    [2.3, 0.16],
    [4.2, 0.08],
    [5.4, 0.3],
  ])
    stem.add(place(ellipsoid([0, 0, 0.2], [0.085, 0.02, 0.24]), [0, h, 0], [-0.35, a, 0]), undefined, 0.02);
  // The bell looks at whoever stands in front of it.
  const bell = s.layer(
    material('#3f66c4', { rough: 0.45, glow: 0.35, edge: hex('#c6e2ff'), wear: 0.9, crease: 0.5, vary: 0.2 }),
  );
  const cup = shape(
    (x, y, z) => {
      const t = max(0, min(1, (0.16 - y) / 0.36));
      const r = 0.05 + t * 0.13 + t * t * t * 0.09 + (t > 0.7 ? sin(atan2(x, z) * 6) * 0.018 : 0);
      return max((abs(hypot(x, z) - r) - 0.012) * 0.75, y - 0.16, -0.2 - y);
    },
    [0, 0, 0],
    0.36,
  );
  bell
    .add(place(cup, [last[0], last[1] - 0.08, last[2] + 0.1], [-0.95, 0, 0]), undefined, 0)
    .add(sphere([last[0], last[1], last[2]], 0.055), undefined, 0.03);
  s.layer(shine('#ffe08a', '#ffffff', 1.8)).add(
    sphere([last[0], last[1] - 0.12, last[2] + 0.18], 0.045),
    undefined,
    0,
  );
  return done('songFlower', s, [-0.5, -0.04, -0.46], [0.5, 1.2, 0.66], 0.0145, 2800);
}

/** A mining lamp on a crooked hook. */
function soulLamp(): Sculpt {
  const s = new Sculptor();
  const post = s.layer(woodY, { relief: grain('y', 0.016), reliefMax: 0.018 });
  post
    .add(place(box([0, 0.66, 0], [0.05, 0.7, 0.05], 0.014), [0, 0, -0.06], [0.05, 0.3, 0.03]), undefined, 0)
    .add(capsule([0, 1.2, -0.02], [0.02, 1.32, 0.26], 0.034, 0.026), undefined, 0.02);
  const stones = s.layer(M.stone, { relief: rough(9, 0.03), reliefMax: 0.03 });
  for (let i = 0; i < 5; i++)
    stones.add(
      ellipsoid([sin(i * 1.3) * 0.14, 0.04, cos(i * 1.3) * 0.13 - 0.05], [0.1, 0.075, 0.09]),
      undefined,
      0.02,
    );
  const iron = s.layer(vary(M.brass, { wear: 0.8 }));
  const at: V = [0.02, 1.02, 0.27];
  iron
    .add(place(torus([0, 0, 0], 0.045, 0.008), [at[0], at[1] + 0.24, at[2]], [PI / 2, 0, 0]), undefined, 0)
    .add(ellipsoid([at[0], at[1] + 0.13, at[2]], [0.095, 0.06, 0.095]), undefined, 0)
    .add(cylinder([at[0], at[1] - 0.12, at[2]], 0.1, 0.03, 0.01), undefined, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + 0.78;
    iron.add(
      capsule(
        [at[0] + sin(a) * 0.09, at[1] - 0.1, at[2] + cos(a) * 0.09],
        [at[0] + sin(a) * 0.082, at[1] + 0.11, at[2] + cos(a) * 0.082],
        0.01,
      ),
      undefined,
      0,
    );
  }
  s.layer(material('#6d6456', { rough: 0.2, glow: 0.05, wear: 0.4, edge: hex('#d8cfb8'), crease: 0 })).add(
    cylinder([at[0], at[1], at[2]], 0.07, 0.1, 0.02),
    undefined,
    0,
  );
  return done('soulLamp', s, [-0.3, -0.05, -0.28], [0.3, 1.42, 0.42], 0.0125, 2600);
}

/** A bulge in the rock that the diggers have left. The front looks along z. */
function oreRock(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 9);
  const stone = s.layer(vary(M.stone, { color: hex('#4b4648'), wear: 0.5 }), {
    relief: (x, y, z) => fbm(x * 4, y * 4, z * 4, 4) * 0.08,
    reliefMax: 0.085,
  });
  for (const [x, y, z, w, h, d] of [
    [0, 0.42, -0.32, 0.72, 0.62, 0.46],
    [-0.52, 0.26, -0.18, 0.36, 0.34, 0.34],
    [0.5, 0.3, -0.2, 0.4, 0.4, 0.34],
    [0.12, 0.86, -0.4, 0.42, 0.36, 0.34],
  ]) {
    let body: Shape = ellipsoid([0, 0, 0], [w, h, d]);
    for (let k = 0; k < 6; k++)
      body = intersect(
        body,
        halfSpace([r.range(-1, 1), r.range(-0.7, 1), r.range(-0.3, 1)], min(w, h) * r.range(0.72, 0.95)),
      );
    stone.add(place(body, [x, y, z], [0, r.range(-0.4, 0.4), 0]), undefined, 0.05);
  }
  // Chips on the ground: somebody has worked here before.
  for (let i = 0; i < 9; i++)
    stone.add(
      ellipsoid(
        [r.range(-0.7, 0.7), 0.02, r.range(0.08, 0.36)],
        [r.range(0.04, 0.09), 0.04, r.range(0.04, 0.08)],
      ),
      undefined,
      0,
    );
  return done('oreRock', s, [-1.0, -0.06, -0.86], [1.0, 1.3, 0.46], 0.021, 2600);
}

/** One cluster of gems. Every blow of the pickaxe gets one of the three. */
function gems(
  name: string,
  seed: number,
  colors: readonly (readonly [string, string])[],
  at: readonly V[],
): Sculpt {
  const s = new Sculptor();
  const r = new Rng(seed, 5);
  const clear = colors.map(([c, e]) => s.layer(shine(c, e, 0.85)));
  at.forEach(([x, y, z], i) => {
    for (let k = 0; k < 4; k++) {
      const size = (k === 0 ? 0.088 : r.range(0.035, 0.058)) * (i === 0 ? 1.15 : 1);
      clear[(i + (k > 1 ? 1 : 0)) % clear.length].add(
        place(
          gem(size, size * r.range(2.1, 2.8)),
          [x + (k ? r.range(-0.1, 0.1) : 0), y + (k ? r.range(-0.09, 0.09) : 0), z],
          [1.15 + r.range(-0.45, 0.35), r.range(-0.5, 0.5), r.range(-0.7, 0.7)],
        ),
        undefined,
        0,
      );
    }
  });
  const lo: V = [
    min(...at.map((p) => p[0])) - 0.3,
    min(...at.map((p) => p[1])) - 0.28,
    min(...at.map((p) => p[2])) - 0.16,
  ];
  const hi: V = [
    max(...at.map((p) => p[0])) + 0.3,
    max(...at.map((p) => p[1])) + 0.32,
    max(...at.map((p) => p[2])) + 0.36,
  ];
  return done(name, s, lo, hi, 0.0125, 1100);
}
const ROSE = ['#e0408e', '#ffc2e2'] as const;
const TEAL = ['#1fb59c', '#c4fff2'] as const;
const VIOLET = ['#5a4be0', '#cfc8ff'] as const;
const AMBER = ['#e8902a', '#ffe6b0'] as const;
const oreGems1 = (): Sculpt =>
  gems(
    'oreGems1',
    3,
    [ROSE, AMBER],
    [
      [-0.08, 0.56, 0.08],
      [0.14, 0.32, 0.06],
    ],
  );
const oreGems2 = (): Sculpt =>
  gems(
    'oreGems2',
    8,
    [TEAL, VIOLET],
    [
      [-0.46, 0.38, 0.06],
      [-0.3, 0.12, 0.1],
    ],
  );
const oreGems3 = (): Sculpt =>
  gems(
    'oreGems3',
    14,
    [VIOLET, ROSE, TEAL],
    [
      [0.46, 0.46, 0.02],
      [0.24, 0.86, -0.08],
    ],
  );

/** Twenty years, and not one crack. Built like the other pickaxe, so it fits into every hand. */
function runaPick(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.wood, { wear: 0.8 }), { relief: grain('y', 0.004), reliefMax: 0.005 }).add(
    capsule([0, -0.5, 0], [0, 0.44, 0], 0.027, 0.023),
  );
  const head = s.layer(vary(M.steel, { grain: 'x', wear: 0.9 }));
  head.add(box([0, 0.4, 0], [0.06, 0.05, 0.04], 0.012));
  for (const side of [-1, 1])
    head
      .add(capsule([side * 0.03, 0.408, 0], [side * 0.24, 0.385, 0], 0.034, 0.026), undefined, 0.02)
      .add(capsule([side * 0.24, 0.385, 0], [side * 0.45, 0.28, 0], 0.026, 0.004), undefined, 0.012);
  s.layer(M.gold)
    .add(torus([0, 0.345, 0], 0.028, 0.009))
    .add(torus([0, 0.456, 0], 0.026, 0.009));
  const red = s.layer(wrap, { relief: (_x, y) => sin(y * 190) * 0.003, reliefMax: 0.003 });
  red.add(capsule([0, -0.46, 0], [0, -0.24, 0], 0.033));
  red.add(capsule([0.02, -0.25, 0.02], [0.08, -0.38, 0.05], 0.012, 0.018), undefined, 0.01);
  red.add(capsule([0.02, 0.3, 0.02], [0.02, 0.24, 0.02], 0.03), undefined, 0.01);
  return done('runaPick', s, [-0.48, -0.56, -0.12], [0.48, 0.5, 0.12], 0.0085, 2600);
}
const wrap = vary(M.redCloth, { color: hex('#b23a26'), edge: hex('#f0905e') });

export const MODELS = {
  ...{ soulWinch, soulHearth, soulBlossom, soulShrine, tinSoldier, sledBell, glassBird, moonSeed, namePlate },
  ...{ bellPiece, herbPage, crownPiece, songIce, songAnvil, songFlower, soulLamp },
  ...{ oreRock, oreGems1, oreGems2, oreGems3, runaPick },
};
