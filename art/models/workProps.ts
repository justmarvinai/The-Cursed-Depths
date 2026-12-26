import { fbm, noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  extrude,
  halfSpace,
  place,
  shape,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { hewn } from '../parts/tomb.ts';

/** The machines of the levels. Their stone is grey, every stage gives it its own colour. */

const { abs, atan2, cos, hypot, max, min, sin, sqrt, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});

const GREY = material(
  (x, y, z) => blend(hex('#6d6964'), hex('#9b958d'), min(1, max(0, fbm(x * 3, y * 3, z * 3, 4) + 0.5))),
  { rough: 0.9, detail: 'stone', edge: hex('#cfc8be'), wear: 0.55, crease: 0.9, vary: 0.25 },
);
const DEEP = vary(GREY, { color: hex('#4a4744'), edge: hex('#8d8780') });
const RED = vary(M.iron, { color: hex('#8a2a1c'), edge: hex('#d8826a'), metal: 0.3, wear: 0.8 });
const chipped = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 4) * k,
  reliefMax: k,
});
const woodX = vary(M.oldWood, { grain: 'x' });
const woodZ = vary(M.oldWood, { grain: 'z' });

/** A frame in the floor, and the slab in it that gives way. */
function workRim(): Sculpt {
  const s = new Sculptor();
  s.layer(M.iron, chipped(16, 0.006))
    .add(subtract(box([0, 0.0, 0], [0.7, 0.05, 0.7], 0.012), box([0, 0, 0], [0.585, 0.2, 0.585], 0.01)))
    .cut(box([0.7, 0.06, 0], [0.05, 0.03, 0.2], 0.01))
    .cut(box([-0.7, 0.06, 0], [0.05, 0.03, 0.2], 0.01));
  const nails = s.layer(vary(M.iron, { wear: 0.9 }));
  for (const x of [-0.64, 0.64])
    for (const z of [-0.64, 0, 0.64]) nails.add(sphere([x, 0.05, z], 0.03), undefined, 0.004);
  for (const x of [-0.3, 0.3])
    for (const z of [-0.64, 0.64]) nails.add(sphere([x, 0.05, z], 0.024), undefined, 0.004);
  return done('workRim', s, [-0.76, -0.08, -0.76], [0.76, 0.12, 0.76], 0.014, 1700);
}

/** The top of the slab lies at 0.1. A ring for feet. */
function workPlate(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(9, 0.012))
    .add(box([0, 0.0, 0], [0.56, 0.1, 0.56], 0.03))
    .cut(torus([0, 0.112, 0], 0.36, 0.03))
    .cut(torus([0, 0.112, 0], 0.2, 0.022));
  s.layer(M.brass, chipped(20, 0.003)).add(cylinder([0, 0.09, 0], 0.1, 0.022, 0.01));
  return done('workPlate', s, [-0.6, -0.12, -0.6], [0.6, 0.16, 0.6], 0.014, 1500);
}

/** The same with a deep square: it waits for something that is square as well. */
function workPlateStone(): Sculpt {
  const s = new Sculptor();
  s.layer(DEEP, chipped(9, 0.012))
    .add(box([0, 0.0, 0], [0.56, 0.1, 0.56], 0.03))
    .cut(subtract(box([0, 0.12, 0], [0.43, 0.045, 0.43], 0.01), box([0, 0.12, 0], [0.34, 0.2, 0.34], 0.01)))
    .cut(box([0, 0.12, 0], [0.16, 0.04, 0.16], 0.01));
  s.layer(M.brass, chipped(20, 0.003))
    .add(box([0, 0.055, 0], [0.13, 0.02, 0.13], 0.008))
    .add(box([0.38, 0.062, 0.38], [0.05, 0.02, 0.05], 0.008))
    .add(box([-0.38, 0.062, 0.38], [0.05, 0.02, 0.05], 0.008))
    .add(box([0.38, 0.062, -0.38], [0.05, 0.02, 0.05], 0.008))
    .add(box([-0.38, 0.062, -0.38], [0.05, 0.02, 0.05], 0.008));
  return done('workPlateStone', s, [-0.6, -0.12, -0.6], [0.6, 0.16, 0.6], 0.014, 1700);
}

/** Two crooked posts with a beam. The bell hangs at a height of 1.62. */
function workBellFrame(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, chipped(14, 0.014))
    .add(place(box([0, 0.95, 0], [0.075, 1, 0.075], 0.018), [-0.62, 0, 0], [0, 0.2, -0.06]))
    .add(place(box([0, 0.95, 0], [0.075, 1, 0.075], 0.018), [0.62, 0, 0], [0, -0.15, 0.06]))
    .add(place(capsule([0, 0, 0], [0.34, 0.42, 0], 0.04), [-0.56, 1.36, 0]), undefined, 0.01)
    .add(place(capsule([0, 0, 0], [-0.34, 0.42, 0], 0.04), [0.56, 1.36, 0]), undefined, 0.01);
  s.layer(woodX, chipped(14, 0.012)).add(box([0, 1.86, 0], [0.88, 0.085, 0.1], 0.02));
  s.layer(woodZ, chipped(14, 0.012))
    .add(box([-0.62, 0.05, 0], [0.08, 0.06, 0.42], 0.02))
    .add(box([0.62, 0.05, 0], [0.08, 0.06, 0.42], 0.02));
  s.layer(M.iron)
    .add(torus([0, 1.72, 0], 0.05, 0.016))
    .add(box([-0.6, 1.86, 0], [0.05, 0.1, 0.115], 0.01), undefined, 0)
    .add(box([0.6, 1.86, 0], [0.05, 0.1, 0.115], 0.01), undefined, 0);
  return done('workBellFrame', s, [-0.95, -0.03, -0.5], [0.95, 2.02, 0.5], 0.02, 2600);
}

/** Hangs from the origin. */
function workBell(): Sculpt {
  const s = new Sculptor();
  const wall = (y: number): number =>
    0.17 + 0.075 * sqrt(max(0, -0.12 - y)) + 0.24 * max(0, (-y - 0.18) / 0.5) ** 3;
  s.layer(vary(M.brass, { wear: 0.9, vary: 0.5 }), chipped(12, 0.006))
    .add(
      shape(
        (x, y, z) => {
          const r = hypot(x, z);
          const outer = max(r - wall(y), y + 0.12, -0.66 - y);
          const inner = max(r - wall(y) + 0.035, y + 0.17);
          return max(outer, -inner) * 0.8;
        },
        [0, -0.4, 0],
        0.6,
      ),
    )
    .add(sphere([0, -0.13, 0], 0.13), undefined, 0.05)
    .add(torus([0, -0.6, 0], 0.4, 0.024), undefined, 0.02)
    .add(torus([0, -0.34, 0], 0.235, 0.013), undefined, 0.01)
    .add(place(torus([0, 0, 0], 0.055, 0.02), [0, 0.0, 0], [PI / 2, 0, 0]), undefined, 0.015);
  s.layer(M.iron)
    .add(capsule([0, -0.2, 0], [0, -0.66, 0], 0.018))
    .add(sphere([0, -0.68, 0], 0.065), undefined, 0.02);
  return done('workBell', s, [-0.48, -0.78, -0.48], [0.48, 0.1, 0.48], 0.014, 2600);
}

/** A thick pipe that comes out of the rock and bends into the ground. The wheel sits at a height of 1.05. */
function workPipe(): Sculpt {
  const s = new Sculptor();
  const bend = shape(
    (x, y, z) => {
      const [py, pz] = [y - 1.05, z + 0.55];
      const a = atan2(py, pz);
      const on = a > 0 && a < PI / 2;
      const ring = hypot(hypot(py, pz) - 0.35, x) - 0.15;
      return on ? ring : 9;
    },
    [0, 1.05, -0.4],
    0.7,
  );
  s.layer(M.rust, chipped(10, 0.012))
    .add(cylinder([0, 0.5, -0.2], 0.15, 0.56, 0.01))
    .add(bend, undefined, 0.02)
    .add(place(cylinder([0, 0, 0], 0.15, 0.3, 0.01), [0, 1.4, -0.82], [PI / 2, 0, 0]), undefined, 0.02);
  const collar = s.layer(M.iron, chipped(14, 0.006));
  collar
    .add(cylinder([0, 0.06, -0.2], 0.24, 0.05, 0.012))
    .add(cylinder([0, 0.86, -0.2], 0.21, 0.045, 0.012))
    .add(place(cylinder([0, 0, 0], 0.21, 0.045, 0.012), [0, 1.4, -0.66], [PI / 2, 0, 0]))
    .add(place(cylinder([0, 0, 0], 0.085, 0.16, 0.012), [0, 1.05, 0.02], [PI / 2, 0, 0]), undefined, 0.03)
    .add(sphere([0, 1.05, -0.2], 0.205), undefined, 0.02);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    collar
      .add(sphere([sin(a) * 0.19, 0.12, -0.2 + cos(a) * 0.19], 0.028), undefined, 0)
      .add(sphere([sin(a) * 0.17, 0.91, -0.2 + cos(a) * 0.17], 0.024), undefined, 0);
  }
  return done('workPipe', s, [-0.3, -0.03, -1.14], [0.3, 1.62, 0.22], 0.016, 2600);
}

/** Turns around z. */
function workWheel(): Sculpt {
  const s = new Sculptor();
  const wheel = s.layer(RED, chipped(18, 0.005));
  wheel.add(place(torus([0, 0, 0], 0.34, 0.036), [0, 0, 0], [PI / 2, 0, 0]));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    wheel
      .add(capsule([0, 0, 0.02], [sin(a) * 0.33, cos(a) * 0.33, 0], 0.026, 0.02), undefined, 0.02)
      .add(sphere([sin(a + 0.63) * 0.375, cos(a + 0.63) * 0.375, 0], 0.036), undefined, 0.02);
  }
  s.layer(M.iron).add(place(cylinder([0, 0, 0], 0.07, 0.06, 0.012), [0, 0, 0.02], [PI / 2, 0, 0]));
  return done('workWheel', s, [-0.45, -0.45, -0.08], [0.45, 0.45, 0.12], 0.0125, 1900);
}

/** An iron-bound case for the cogs that keep a trap going. Open at the front, the cog turns in it. */
function workBox(): Sculpt {
  const s = new Sculptor();
  s.layer(woodX, chipped(13, 0.012))
    .add(box([0, 0.46, 0], [0.5, 0.44, 0.3], 0.02))
    .cut(box([0, 0.5, 0.26], [0.39, 0.3, 0.22], 0.01));
  const iron = s.layer(M.iron, chipped(16, 0.005));
  for (const x of [-0.5, 0.5])
    for (const y of [0.05, 0.89]) iron.add(box([x * 0.96, y, 0], [0.06, 0.05, 0.325], 0.01), undefined, 0);
  iron
    .add(box([-0.48, 0.47, 0.285], [0.045, 0.46, 0.035], 0.008), undefined, 0)
    .add(box([0.48, 0.47, 0.285], [0.045, 0.46, 0.035], 0.008), undefined, 0)
    .add(box([0, 0.9, 0.285], [0.5, 0.035, 0.035], 0.008), undefined, 0)
    .add(box([0, 0.06, 0.285], [0.5, 0.045, 0.035], 0.008), undefined, 0);
  s.layer(vary(M.black, { color: hex('#171310') })).add(box([0, 0.5, 0.045], [0.4, 0.31, 0.012], 0.004));
  s.layer(M.brass)
    .add(place(cylinder([0, 0, 0], 0.035, 0.1, 0.006), [-0.13, 0.52, 0.13], [PI / 2, 0, 0]))
    .add(place(cylinder([0, 0, 0], 0.035, 0.1, 0.006), [0.21, 0.4, 0.13], [PI / 2, 0, 0]))
    .add(capsule([0.32, 0.93, 0], [0.32, 1.12, 0], 0.03))
    .add(sphere([0.32, 1.15, 0], 0.06), undefined, 0.01);
  return done('workBox', s, [-0.58, -0.03, -0.36], [0.58, 1.24, 0.36], 0.0155, 3000);
}

/** Turns around z. Twelve teeth that have bitten for a long time. */
function workCog(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.brass, { wear: 0.9, crease: 1 }), chipped(18, 0.004)).add(
    shape(
      (x, y, z) => {
        const r = hypot(x, y);
        const a = atan2(x, y) / (PI * 2) + 1;
        const tooth = abs(((a * 12) % 1) - 0.5) * 2;
        const rim = 0.235 + (tooth > 0.5 ? 0 : 0.055);
        const spoke = abs(((a * 4) % 1) - 0.5) * ((PI * 2) / 4) * r;
        const hole = r > 0.075 && r < 0.17 && spoke > 0.032 ? 0.03 : -1;
        return max(max(r - rim, abs(z) - 0.03), hole) * 0.7;
      },
      [0, 0, 0],
      0.32,
    ),
  );
  return done('workCog', s, [-0.32, -0.32, -0.05], [0.32, 0.32, 0.05], 0.0105, 1500);
}

/** Fire bowl on three legs. The coals lie at a height of 0.82. */
function workBrazier(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(M.iron, chipped(14, 0.008));
  iron.add(
    shape(
      (x, y, z) => {
        const r = hypot(x, z);
        const bowl = hypot(r, (y - 0.98) * 1.25) - 0.42;
        return max(abs(bowl) - 0.022, y - 0.96) * 0.8;
      },
      [0, 0.8, 0],
      0.5,
    ),
  );
  iron.add(torus([0, 0.95, 0], 0.42, 0.032), undefined, 0.01);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.5;
    const [x, z] = [sin(a), cos(a)];
    iron
      .add(capsule([x * 0.36, 0.86, z * 0.36], [x * 0.22, 0.42, z * 0.22], 0.03), undefined, 0.01)
      .add(capsule([x * 0.22, 0.42, z * 0.22], [x * 0.42, 0.03, z * 0.42], 0.03, 0.036), undefined, 0.01)
      .add(capsule([x * 0.42, 0.95, z * 0.42], [x * 0.5, 1.09, z * 0.5], 0.026, 0.012), undefined, 0.01);
  }
  iron.add(torus([0, 0.4, 0], 0.2, 0.02), undefined, 0.01);
  s.layer(material('#1c1512', { rough: 0.95, detail: 'stone', edge: hex('#4a3a30'), wear: 0.5 }), {
    relief: (x, y, z) => fbm(x * 13, y * 13, z * 13, 3) * 0.07,
    reliefMax: 0.07,
  }).add(ellipsoid([0, 0.8, 0], [0.36, 0.12, 0.36]));
  return done('workBrazier', s, [-0.56, -0.03, -0.56], [0.56, 1.14, 0.56], 0.0165, 3000);
}

/** One tile of a floor that thinks. Its top lies at 0.06. */
function workTile(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(7, 0.014))
    .add(box([0, 0, 0], [0.48, 0.06, 0.48], 0.022))
    .cut(
      subtract(box([0, 0.07, 0], [0.41, 0.022, 0.41], 0.006), box([0, 0.07, 0], [0.385, 0.2, 0.385], 0.006)),
    );
  return done('workTile', s, [-0.5, -0.07, -0.5], [0.5, 0.09, 0.5], 0.0125, 900);
}

/** A table for what was found elsewhere: three hollows in the top, at a height of 1. */
function workAltar(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(6, 0.02))
    .add(place(hewn([1.35, 0.14, 0.62], 3), [0, 0.86, 0]))
    .add(place(hewn([1.02, 0.34, 0.42], 5), [0, 0.42, 0]))
    .add(place(hewn([1.3, 0.11, 0.62], 7), [0, 0.08, 0]))
    .cut(ellipsoid([-0.82, 1.03, 0.04], [0.25, 0.11, 0.25]))
    .cut(ellipsoid([0, 1.03, 0.04], [0.25, 0.11, 0.25]))
    .cut(ellipsoid([0.82, 1.03, 0.04], [0.25, 0.11, 0.25]));
  const trim = s.layer(M.brass, chipped(18, 0.004));
  for (const x of [-0.82, 0, 0.82]) trim.add(torus([x, 1.0, 0.04], 0.265, 0.018), undefined, 0);
  const sign = s.layer(DEEP);
  for (const x of [-0.62, 0, 0.62])
    sign
      .add(place(torus([0, 0, 0], 0.13, 0.02), [x, 0.44, 0.425], [PI / 2, 0, 0]), undefined, 0)
      .add(capsule([x, 0.3, 0.43], [x, 0.58, 0.43], 0.018), undefined, 0);
  return done('workAltar', s, [-1.42, -0.04, -0.7], [1.42, 1.08, 0.7], 0.026, 3400);
}

/** A heavy cube with iron edges and a hole for hands on each side. Its foot is the origin. */
function workBlock(): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(GREY, chipped(5, 0.03)).add(place(hewn([0.66, 0.62, 0.66], 2, 4), [0, 0.64, 0]));
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    stone.cut(
      place(box([0, 0, 0], [0.25, 0.08, 0.1], 0.03), [sin(a) * 0.68, 0.74, cos(a) * 0.68], [0, a, 0]),
    );
    stone.cut(place(torus([0, 0, 0], 0.34, 0.018), [sin(a) * 0.665, 0.66, cos(a) * 0.665], [PI / 2, a, 0]));
  }
  const iron = s.layer(M.iron, chipped(14, 0.006));
  for (const x of [-0.6, 0.6])
    for (const z of [-0.6, 0.6]) {
      iron
        .add(box([x * 1.05, 0.17, z * 1.05], [0.075, 0.17, 0.075], 0.014), undefined, 0)
        .add(box([x * 1.05, 1.13, z * 1.05], [0.075, 0.14, 0.075], 0.014), undefined, 0)
        .add(sphere([x * 1.18, 1.16, z * 0.98], 0.026), undefined, 0)
        .add(sphere([x * 0.98, 1.16, z * 1.18], 0.026), undefined, 0);
    }
  return done('workBlock', s, [-0.76, -0.03, -0.76], [0.76, 1.32, 0.76], 0.024, 3200);
}

/** A slab as large as a door, leaning against something. What it says is drawn on its front. */
function workSlab(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(5, 0.025)).add(place(hewn([1.0, 1.0, 0.13], 4, 4), [0, 1.0, 0], [-0.22, 0, 0]));
  s.layer(DEEP, chipped(6, 0.02))
    .add(place(hewn([1.16, 0.13, 0.3], 6), [0, 0.1, 0.06]))
    .add(place(box([0, 0, 0], [0.09, 0.62, 0.09], 0.02), [-0.7, 0.56, -0.44], [0.4, 0, 0]))
    .add(place(box([0, 0, 0], [0.09, 0.62, 0.09], 0.02), [0.7, 0.56, -0.44], [0.4, 0, 0]));
  return done('workSlab', s, [-1.22, -0.04, -0.82], [1.22, 2.1, 0.42], 0.026, 2400);
}

/** One metre of a bridge, two metres wide. Several of them follow each other along z. */
function workPlanks(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(woodX, {
    relief: (x, y, z) => fbm(x * 3, y * 20, z * 24, 3) * 0.014,
    reliefMax: 0.014,
  });
  for (let i = 0; i < 4; i++) {
    const n = noise3(i * 3.7, 1.5, 2.5);
    wood.add(
      place(
        box([0, 0, 0], [0.98 + n * 0.05, 0.035, 0.108], 0.012),
        [n * 0.04, 0.0, -0.375 + i * 0.25],
        [0, n * 0.04, n * 0.02],
      ),
      undefined,
      0,
    );
  }
  s.layer(woodZ, chipped(12, 0.01))
    .add(box([-0.8, -0.1, 0], [0.07, 0.075, 0.5], 0.012))
    .add(box([0.8, -0.1, 0], [0.07, 0.075, 0.5], 0.012));
  const nail = s.layer(M.iron);
  for (let i = 0; i < 4; i++)
    for (const x of [-0.8, 0.8]) nail.add(sphere([x, 0.04, -0.375 + i * 0.25], 0.02), undefined, 0);
  return done('workPlanks', s, [-1.08, -0.2, -0.51], [1.08, 0.08, 0.51], 0.0165, 2000);
}

/** A platform of one by one metre, stretched to what is needed. Wood with an iron rim. */
function workLift(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(woodX, { relief: (x, y, z) => fbm(x * 3, y * 20, z * 24, 3) * 0.01, reliefMax: 0.01 });
  for (let i = 0; i < 5; i++)
    wood.add(box([0, 0, -0.38 + i * 0.19], [0.46, 0.03, 0.086], 0.008), undefined, 0);
  const iron = s.layer(M.iron, chipped(14, 0.004));
  iron.add(subtract(box([0, -0.02, 0], [0.5, 0.055, 0.5], 0.01), box([0, 0, 0], [0.455, 0.2, 0.455], 0.01)));
  iron.add(box([0, -0.085, 0], [0.48, 0.025, 0.05], 0.008), undefined, 0);
  for (const x of [-0.45, 0.45])
    for (const z of [-0.45, 0.45])
      iron
        .add(box([x, 0.02, z], [0.075, 0.03, 0.075], 0.008), undefined, 0)
        .add(sphere([x, 0.055, z], 0.022), undefined, 0);
  s.layer(M.rust)
    .add(cylinder([0, -0.15, 0], 0.16, 0.05, 0.02))
    .add(cylinder([0, -0.21, 0], 0.09, 0.03, 0.01));
  return done('workLift', s, [-0.54, -0.26, -0.54], [0.54, 0.09, 0.54], 0.0125, 2600);
}

/** The same out of one piece of stone, for places where nobody knows what carries it. */
function workFloat(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(6, 0.022))
    .add(box([0, -0.05, 0], [0.49, 0.06, 0.49], 0.018))
    .add(
      shape(
        (x, y, z) => {
          const deep = 0.42 - hypot(x, z) * 0.72 + fbm(x * 5, 2, z * 5, 3) * 0.16;
          return max(max(abs(x), abs(z)) - 0.46, -y - deep, y + 0.08) * 0.6;
        },
        [0, -0.25, 0],
        0.75,
      ),
      undefined,
      0.02,
    )
    .cut(
      subtract(box([0, 0.016, 0], [0.4, 0.014, 0.4], 0.004), box([0, 0.016, 0], [0.37, 0.2, 0.37], 0.004)),
    );
  return done('workFloat', s, [-0.52, -0.56, -0.52], [0.52, 0.03, 0.52], 0.0165, 1800);
}

/** A slab with deep cracks. Everybody sees that it will not hold for long. */
function workCracked(): Sculpt {
  const s = new Sculptor();
  const crack = (x: number, z: number): number => {
    const w = noise3(x * 3, 1, z * 3) * 0.12;
    const a = abs(x * 0.8 + z * 0.6 + w - 0.05);
    const b = abs(x * -0.5 + z * 0.9 + w * 1.4 + 0.1);
    const c = x > 0 ? abs(x * 0.3 - z + w + 0.22) : 1;
    return min(a, b, c);
  };
  s.layer(vary(GREY, { edge: hex('#d8d0c4'), wear: 0.8 }), {
    relief: (x, y, z) => fbm(x * 6, y * 6, z * 6, 4) * 0.02 + max(0, 0.022 - crack(x, z)) * 2.2,
    reliefMax: 0.07,
  }).add(place(hewn([0.49, 0.08, 0.49], 9, 4), [0, -0.05, 0]));
  return done('workCracked', s, [-0.53, -0.2, -0.53], [0.53, 0.06, 0.53], 0.0145, 1800);
}

/** Half of a lid: one by one metre, hinged on the left at x = 0. */
function workLid(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(woodZ, { relief: (x, y, z) => fbm(x * 24, y * 20, z * 3, 3) * 0.01, reliefMax: 0.01 });
  for (let i = 0; i < 4; i++)
    wood.add(box([0.13 + i * 0.245, 0, 0], [0.114, 0.035, 0.485], 0.01), undefined, 0);
  const iron = s.layer(M.rust, chipped(14, 0.005));
  for (const z of [-0.3, 0.3]) {
    iron
      .add(box([0.42, 0.04, z], [0.42, 0.014, 0.05], 0.006), undefined, 0)
      .add(place(cylinder([0, 0, 0], 0.045, 0.08, 0.01), [0.02, 0.03, z], [PI / 2, 0, 0]), undefined, 0);
    for (const x of [0.16, 0.45, 0.76]) iron.add(sphere([x, 0.056, z], 0.022), undefined, 0);
  }
  // Yellow and black teeth where both halves meet: here nobody stands still.
  s.layer(
    material((_x, _y, z) => ((z * 5 + 50) % 1 < 0.5 ? hex('#b98a2a') : hex('#1f1b18')), {
      rough: 0.8,
      wear: 0.6,
      crease: 0.7,
      vary: 0.3,
      detail: 'wood',
    }),
  ).add(box([0.965, 0.012, 0], [0.028, 0.045, 0.485], 0.006), undefined, 0);
  return done('workLid', s, [-0.05, -0.06, -0.51], [1.01, 0.1, 0.51], 0.0125, 2200);
}

/** A round plate on a coil. Whoever steps on it flies. The plate lies at 0.24. */
function workSpring(): Sculpt {
  const s = new Sculptor();
  s.layer(M.iron, chipped(16, 0.005)).add(cylinder([0, 0.03, 0], 0.62, 0.035, 0.012));
  s.layer(vary(M.steel, { wear: 0.9 })).add(
    shape(
      (x, y, z) => {
        const r = hypot(x, z);
        const a = atan2(x, z) / (PI * 2);
        const turn = ((y / 0.085 - a + 20.5) % 1) - 0.5;
        return max(hypot(r - 0.36, turn * 0.085) - 0.024, y - 0.2, 0.05 - y) * 0.7;
      },
      [0, 0.12, 0],
      0.48,
    ),
  );
  s.layer(M.brass, chipped(18, 0.004))
    .add(cylinder([0, 0.22, 0], 0.56, 0.024, 0.012))
    .cut(torus([0, 0.248, 0], 0.4, 0.016));
  s.layer(RED).add(
    place(
      extrude(
        [
          [-0.22, -0.1],
          [0.22, -0.1],
          [0, 0.24],
        ],
        0.012,
      ),
      [0, 0.25, 0.02],
      [-PI / 2, 0, 0],
    ),
  );
  return done('workSpring', s, [-0.66, -0.02, -0.66], [0.66, 0.28, 0.66], 0.0155, 2600);
}

/** Two and a half metres of rungs. */
function workLadder(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(M.oldWood, chipped(14, 0.01));
  wood
    .add(box([-0.32, 1.25, 0], [0.045, 1.28, 0.04], 0.012))
    .add(box([0.32, 1.25, 0], [0.045, 1.28, 0.04], 0.012));
  const rung = s.layer(woodX, chipped(14, 0.008));
  for (let i = 0; i < 7; i++)
    rung.add(box([0, 0.24 + i * 0.35, 0.015], [0.33, 0.028, 0.03], 0.01), undefined, 0);
  return done('workLadder', s, [-0.4, -0.05, -0.07], [0.4, 2.56, 0.08], 0.0155, 2000);
}

/** A face in the wall with an open mouth, at a height of 1. Whatever flies out of it looks along +z. */
function workMouth(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(6, 0.02))
    .add(place(hewn([0.44, 0.72, 0.2], 5), [0, 0.74, -0.16]))
    .add(ellipsoid([0, 1.04, 0.02], [0.33, 0.36, 0.22]), undefined, 0.06)
    .add(place(ellipsoid([0, 0, 0], [0.3, 0.075, 0.12]), [0, 1.24, 0.17]), undefined, 0.05)
    .add(place(ellipsoid([0, 0, 0], [0.09, 0.13, 0.11]), [0, 1.12, 0.22]), undefined, 0.04)
    .add(capsule([-0.2, 0.82, 0.12], [0.2, 0.82, 0.12], 0.075), undefined, 0.05)
    .add(capsule([-0.28, 1.36, 0.02], [-0.44, 1.62, -0.06], 0.075, 0.03), undefined, 0.05)
    .add(capsule([0.28, 1.36, 0.02], [0.44, 1.62, -0.06], 0.075, 0.03), undefined, 0.05)
    .cut(place(cylinder([0, 0, 0], 0.115, 0.3, 0.02), [0, 0.96, 0.24], [PI / 2, 0, 0]))
    .cut(ellipsoid([-0.13, 1.17, 0.26], [0.065, 0.045, 0.08]))
    .cut(ellipsoid([0.13, 1.17, 0.26], [0.065, 0.045, 0.08]));
  s.layer(M.black).add(place(cylinder([0, 0, 0], 0.12, 0.02, 0.004), [0, 0.96, 0.0], [PI / 2, 0, 0]));
  s.layer(vary(M.flame, { glow: 2.4 }))
    .add(sphere([-0.13, 1.165, 0.2], 0.03))
    .add(sphere([0.13, 1.165, 0.2], 0.03));
  return done('workMouth', s, [-0.52, -0.03, -0.4], [0.52, 1.72, 0.36], 0.0175, 3200);
}

/** Flies along +z. */
function workBolt(): Sculpt {
  const s = new Sculptor();
  s.layer(woodZ).add(capsule([0, 0, -0.34], [0, 0, 0.26], 0.02));
  s.layer(M.steel).add(
    place(
      extrude(
        [
          [-0.055, 0],
          [0, 0.2],
          [0.055, 0],
          [0, -0.04],
        ],
        0.012,
        0.006,
      ),
      [0, 0, 0.24],
      [PI / 2, 0, 0],
    ),
  );
  const f = s.layer(M.redCloth);
  for (let i = 0; i < 3; i++)
    f.add(
      place(box([0, 0.045, -0.28], [0.005, 0.04, 0.09], 0.003), [0, 0, 0], [0, 0, (i / 3) * PI * 2]),
      undefined,
      0,
    );
  return done('workBolt', s, [-0.1, -0.1, -0.4], [0.1, 0.1, 0.46], 0.0085, 700);
}

/** A block that falls: one by one metre, 1.1 high, with iron teeth below. Its foot is the origin. */
function workCrusher(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(5, 0.02))
    .add(place(hewn([0.47, 0.4, 0.47], 8, 4), [0, 0.62, 0]))
    .cut(box([0, 0.62, 0.47], [0.3, 0.22, 0.03], 0.01))
    .cut(box([0, 0.62, -0.47], [0.3, 0.22, 0.03], 0.01));
  const iron = s.layer(M.iron, chipped(14, 0.005));
  iron
    .add(box([0, 0.2, 0], [0.49, 0.045, 0.49], 0.012))
    .add(box([0, 1.03, 0], [0.16, 0.06, 0.16], 0.012), undefined, 0);
  // Painted corners: from above, this is what somebody has to understand.
  const paint = s.layer(RED, chipped(16, 0.008));
  for (const [x, z] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ])
    paint.add(
      place(
        box([0, 0, 0], [0.11, 0.2, 0.3], 0.02),
        [x * 0.33, 0.87, z * 0.33],
        [0, x * z > 0 ? PI / 4 : -PI / 4, 0],
      ),
      undefined,
      0,
    );
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 4; k++) {
      const [x, z] = [-0.36 + i * 0.24, -0.36 + k * 0.24];
      iron.add(capsule([x, 0.18, z], [x, 0.03, z], 0.05, 0.012), undefined, 0.004);
    }
  s.layer(M.rust).add(place(torus([0, 0, 0], 0.1, 0.03), [0, 1.16, 0], [PI / 2, 0, 0]));
  return done('workCrusher', s, [-0.52, -0.01, -0.52], [0.52, 1.3, 0.52], 0.0185, 3000);
}

/** Hangs from the origin, 3.3 m long. The edge of the axe lies along x. */
function workAxe(): Sculpt {
  const s = new Sculptor();
  s.layer(M.iron, chipped(14, 0.006))
    .add(capsule([0, 0, 0], [0, -2.6, 0], 0.045))
    .add(place(cylinder([0, 0, 0], 0.13, 0.12, 0.015), [0, 0, 0], [PI / 2, 0, 0]), undefined, 0.02)
    .add(box([0, -2.5, 0], [0.16, 0.22, 0.075], 0.02), undefined, 0.02);
  const blade = shape(
    (x, y, z) => {
      const py = y + 2.45;
      const outer = hypot(x, py + 0.05) - 0.84;
      const waist = 0.42 - hypot(abs(x) - 0.52, py - 0.18);
      const top = py + 0.02 - abs(x) * 0.1;
      const edge = max(0, hypot(x, py + 0.05) - 0.55) * 0.13;
      return max(outer, waist, top, abs(z) - 0.055 + edge) * 0.75;
    },
    [0, -2.9, 0],
    1.05,
  );
  s.layer(vary(M.blade, { crease: 0.8, vary: 0.35 }), chipped(10, 0.006)).add(blade);
  return done('workAxe', s, [-0.92, -3.4, -0.18], [0.92, 0.16, 0.18], 0.0205, 2600);
}

/** The ceiling beam from which something hangs. */
function workHanger(): Sculpt {
  const s = new Sculptor();
  s.layer(woodX, chipped(12, 0.014)).add(box([0, 0.1, 0], [1.1, 0.12, 0.13], 0.02));
  s.layer(M.iron, chipped(14, 0.005))
    .add(box([-0.2, 0.0, 0], [0.035, 0.2, 0.17], 0.01))
    .add(box([0.2, 0.0, 0], [0.035, 0.2, 0.17], 0.01));
  return done('workHanger', s, [-1.16, -0.24, -0.22], [1.16, 0.26, 0.22], 0.019, 1100);
}

/** A stone as tall as a man, round from all the walls it has met. Its middle is the origin, radius 1. */
function workRoller(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, {
    relief: (x, y, z) =>
      fbm(x * 2.2, y * 2.2, z * 2.2, 4) * 0.13 + max(0, 0.05 - abs(noise3(x * 1.6, y * 1.6, z * 1.6))) * 1.1,
    reliefMax: 0.18,
  }).add(sphere([0, 0, 0], 0.94));
  return done('workRoller', s, [-1.14, -1.14, -1.14], [1.14, 1.14, 1.14], 0.034, 3000);
}

/** A horn taller than a miner, on a crossed stand. Its mouth looks along +z. */
function workHorn(): Sculpt {
  const s = new Sculptor();
  const horn = (t: number): [number, number, number] => [0, 1.12 + t * t * 0.62, -0.95 + t * 1.75];
  const tube = s.layer(vary(M.bone, { color: hex('#a58c62'), edge: hex('#e2cf9f') }), {
    relief: (x, y, z) => sin((z * 1.2 + y) * 26) * 0.008 + fbm(x * 9, y * 9, z * 9, 3) * 0.01,
    reliefMax: 0.018,
  });
  for (let i = 0; i < 9; i++) {
    const [a, b] = [i / 9, (i + 1) / 9];
    tube.add(capsule(horn(a), horn(b), 0.035 + a * a * 0.24, 0.035 + b * b * 0.24), undefined, 0.05);
  }
  tube.cut(place(ellipsoid([0, 0, 0], [0.21, 0.21, 0.3]), [0, 1.86, 1.02], [-0.6, 0, 0]));
  s.layer(M.brass, chipped(18, 0.004))
    .add(place(torus([0, 0, 0], 0.262, 0.03), [0, 1.77, 0.87], [PI / 2 - 0.6, 0, 0]))
    .add(place(torus([0, 0, 0], 0.13, 0.026), [0, 1.36, 0.14], [PI / 2 - 0.35, 0, 0]))
    .add(place(torus([0, 0, 0], 0.052, 0.018), [0, 1.13, -0.86], [PI / 2, 0, 0]));
  s.layer(M.oldWood, chipped(14, 0.014))
    .add(capsule([-0.46, 0, -0.42], [0.09, 1.2, -0.12], 0.055))
    .add(capsule([0.46, 0, -0.42], [-0.09, 1.2, -0.12], 0.055))
    .add(capsule([-0.46, 0, 0.5], [0.12, 1.32, 0.2], 0.055), undefined, 0.01)
    .add(capsule([0.46, 0, 0.5], [-0.12, 1.32, 0.2], 0.055), undefined, 0.01);
  s.layer(M.sackcloth)
    .add(place(torus([0, 0, 0], 0.1, 0.03), [0, 1.08, -0.14], [0.2, 0, 0]))
    .add(place(torus([0, 0, 0], 0.12, 0.03), [0, 1.18, 0.23], [0.2, 0, 0]));
  return done('workHorn', s, [-0.56, -0.05, -1.02], [0.56, 2.12, 1.1], 0.0205, 3600);
}

/** Loose stones that somebody lies under. They are cleared away from above. */
function workHeap(): Sculpt {
  const s = new Sculptor();
  const heap = s.layer(GREY, chipped(5, 0.05));
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const r = 0.16 + sqrt(i / 15) * 0.72;
    const size = 0.3 - (i / 15) * 0.1 + noise3(i * 1.3, 2.2, 0.4) * 0.09;
    heap.add(
      place(
        hewn([size, size * 0.72, size * 0.86], i + 2, 3),
        [sin(a) * r, size * 0.45 + (1 - r) * 0.34, cos(a) * r * 0.8],
        [a * 1.7, a, a * 0.6],
      ),
      undefined,
      0,
    );
  }
  return done('workHeap', s, [-1.25, -0.06, -1.1], [1.25, 1.0, 1.1], 0.03, 3400);
}

/** Two timbers that have fallen with the stones. */
function workBeams(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, chipped(12, 0.02))
    .add(place(box([0, 0, 0], [0.09, 1.1, 0.09], 0.02), [0.24, 0.62, 0.12], [0.3, 0.5, 1.18]))
    .add(place(box([0, 0, 0], [0.08, 0.95, 0.08], 0.02), [-0.3, 0.48, -0.1], [-0.35, 0.2, -1.25]));
  return done('workBeams', s, [-1.35, -0.05, -0.75], [1.35, 1.3, 0.75], 0.026, 1300);
}

/** A block of ice as large as whoever stands in it. */
function workIce(): Sculpt {
  const s = new Sculptor();
  s.layer(
    material(
      (x, y, z) => blend(hex('#7fb4d8'), hex('#d5f0ff'), min(1, max(0, fbm(x * 2, y * 2, z * 2, 3) + 0.5))),
      {
        rough: 0.08,
        glow: 0.08,
        edge: hex('#ffffff'),
        wear: 0.7,
        crease: 0.2,
        vary: 0.2,
      },
    ),
    chipped(3, 0.05),
  ).add(place(hewn([0.6, 1.06, 0.5], 4, 5), [0, 1.03, 0]));
  return done('workIce', s, [-0.72, -0.03, -0.62], [0.72, 2.2, 0.62], 0.036, 1600);
}

/** A cage of roots that has grown around somebody. */
function workRoots(): Sculpt {
  const s = new Sculptor();
  const root = s.layer(vary(M.oldWood, { color: hex('#4b3a26'), edge: hex('#8c7650') }), chipped(9, 0.03));
  const ring = (a: number, y: number, r: number): V => [sin(a) * r, y, cos(a) * r];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + noise3(i, 3, 1) * 0.3;
    const w = a + (i % 2 ? 0.75 : -0.6);
    root
      .add(capsule(ring(a, 0, 0.86), ring(a * 0.6 + w * 0.4, 0.75, 0.62), 0.085, 0.07), undefined, 0.05)
      .add(capsule(ring(a * 0.6 + w * 0.4, 0.75, 0.62), ring(w, 1.5, 0.46), 0.07, 0.055), undefined, 0.05)
      .add(capsule(ring(w, 1.5, 0.46), ring(w + 0.4, 2.02, 0.08), 0.055, 0.03), undefined, 0.05);
  }
  return done('workRoots', s, [-1.05, -0.05, -1.05], [1.05, 2.12, 1.05], 0.027, 3000);
}

/** A coffin of webs, dust and iron: how the dead keep somebody. */
function workShackles(): Sculpt {
  const s = new Sculptor();
  s.layer(GREY, chipped(6, 0.02))
    .add(place(hewn([0.62, 0.1, 0.62], 3), [0, 0.08, 0]))
    .add(place(hewn([0.5, 1.05, 0.12], 6, 4), [0, 1.1, -0.44]));
  const iron = s.layer(M.iron, chipped(16, 0.005));
  for (const y of [0.75, 1.35]) iron.add(place(torus([0, 0, 0], 0.42, 0.035), [0, y, -0.06]), undefined, 0);
  for (const x of [-0.4, 0.4])
    for (let i = 0; i < 6; i++)
      iron.add(
        place(
          torus([0, 0, 0], 0.05, 0.016),
          [x, 1.42 + i * 0.075, -0.26 + (i % 2) * 0.012],
          [PI / 2, (i % 2) * 1.4, 0],
        ),
        undefined,
        0,
      );
  return done('workShackles', s, [-0.68, -0.05, -0.68], [0.68, 2.2, 0.68], 0.0215, 2600);
}

/** The belt of a conveyor, one by one metre: slats over two rollers. It runs along +z. */
function workBelt(): Sculpt {
  const s = new Sculptor();
  s.layer(M.darkLeather, chipped(10, 0.006)).add(box([0, -0.02, 0], [0.45, 0.03, 0.5], 0.004));
  const iron = s.layer(M.iron, chipped(14, 0.005));
  iron
    .add(box([-0.475, 0.0, 0], [0.025, 0.06, 0.5], 0.008))
    .add(box([0.475, 0.0, 0], [0.025, 0.06, 0.5], 0.008));
  for (const x of [-0.475, 0.475])
    for (const z of [-0.35, 0, 0.35]) iron.add(sphere([x, 0.055, z], 0.02), undefined, 0);
  return done('workBelt', s, [-0.52, -0.09, -0.51], [0.52, 0.09, 0.51], 0.0145, 1100);
}

/** One slat of it. */
function workSlat(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.rust, { wear: 0.9 }), chipped(14, 0.004)).add(box([0, 0, 0], [0.44, 0.018, 0.05], 0.008));
  return done('workSlat', s, [-0.46, -0.03, -0.07], [0.46, 0.03, 0.07], 0.0115, 300);
}

/** A tooth of rock that hangs from a ceiling into the water. */
function workFang(): Sculpt {
  const s = new Sculptor();
  s.layer(DEEP, chipped(4, 0.07))
    .add(capsule([0, 0.9, 0], [0.06, -0.35, 0.03], 0.42, 0.06))
    .add(capsule([0.45, 0.9, 0.1], [0.4, 0.05, 0.12], 0.26, 0.04), undefined, 0.12)
    .add(capsule([-0.42, 0.95, -0.08], [-0.46, 0.2, -0.05], 0.24, 0.04), undefined, 0.12)
    .cut(halfSpace([0, -1, 0], -1.05));
  return done('workFang', s, [-0.85, -0.5, -0.6], [0.85, 1.1, 0.6], 0.03, 1500);
}

export const MODELS: Record<string, () => Sculpt> = {
  workRim,
  workPlate,
  workPlateStone,
  workBellFrame,
  workBell,
  workPipe,
  workWheel,
  workBox,
  workCog,
  workBrazier,
  workTile,
  workAltar,
  workBlock,
  workSlab,
  workPlanks,
  workLift,
  workFloat,
  workCracked,
  workLid,
  workSpring,
  workLadder,
  workMouth,
  workBolt,
  workCrusher,
  workAxe,
  workHanger,
  workRoller,
  workHorn,
  workHeap,
  workBeams,
  workIce,
  workRoots,
  workShackles,
  workBelt,
  workSlat,
  workFang,
};
