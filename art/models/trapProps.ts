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
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, cos, floor, hypot, max, PI, sin } = Math;

const paper = material('#a3231a', {
  rough: 0.8,
  detail: 'cloth',
  edge: [0.85, 0.42, 0.3],
  wear: 0.45,
  crease: 0.7,
  vary: 0.25,
});
const cord = material('#b9a37c', { rough: 0.95, detail: 'cloth', wear: 0.3, crease: 0.7 });
const done = (
  name: string,
  s: Sculptor,
  min: [number, number, number],
  max: [number, number, number],
  cell: number,
  vertices: number,
): Sculpt => ({ name, layers: s.layers, min, max, cell, vertices });

/** Three sticks, tied together. Grip at the origin, fuse at the top. */
function dynamite(): Sculpt {
  const s = new Sculptor();
  const sticks = s.layer(paper);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4;
    sticks.add(cylinder([sin(a) * 0.036, 0, cos(a) * 0.036], 0.032, 0.15, 0.006), undefined, 0);
  }
  s.layer(cord)
    .add(torus([0, 0.07, 0], 0.069, 0.0085))
    .add(torus([0, 0.052, 0], 0.069, 0.0085))
    .add(torus([0, -0.075, 0], 0.069, 0.0085))
    .add(capsule([0, 0.14, 0], [0.012, 0.2, 0.01], 0.0085), undefined, 0.008)
    .add(capsule([0.012, 0.2, 0.01], [0.04, 0.245, 0.004], 0.0085, 0.007), undefined, 0.008);
  s.layer(M.flame).add(sphere([0.043, 0.252, 0.004], 0.0145));
  return done('dynamite', s, [-0.1, -0.17, -0.1], [0.1, 0.29, 0.1], 0.0062, 2200);
}

/** What volatile elites leave behind: a crystal charge in an iron cage. */
function charge(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.flame, { glow: 3.2 }), {
    relief: (x, y, z) => fbm(x * 14, y * 14, z * 14, 2) * 0.02,
    reliefMax: 0.02,
  }).add(sphere([0, 0.15, 0], 0.095));
  const cage = s.layer(M.iron);
  for (let i = 0; i < 3; i++)
    cage.add(place(torus([0, 0, 0], 0.135, 0.014), [0, 0.15, 0], [PI / 2, (i / 3) * PI, 0]), undefined, 0.01);
  cage
    .add(torus([0, 0.15, 0], 0.138, 0.015), undefined, 0.01)
    .add(cylinder([0, 0.02, 0], 0.085, 0.02, 0.008));
  return done('charge', s, [-0.17, -0.02, -0.17], [0.17, 0.32, 0.17], 0.0085, 2200);
}

/** A small, fat keg with a red band and a skull burned into the wood. */
function powderKeg(): Sculpt {
  const s = new Sculptor();
  const belly = (y: number): number => 0.36 - ((y - 0.44) / 0.44) ** 2 * 0.075;
  s.layer(vary(M.wood, { crease: 0.95 })).add(
    shape(
      (x, y, z) => {
        const a = atan2(x, z);
        const stave = abs((((a / (PI * 2)) * 15 + 30) % 1) - 0.5);
        const groove = max(0, 0.06 - (0.5 - stave)) * 0.16;
        return max(hypot(x, z) - belly(y) + groove, y - 0.86, 0.02 - y) * 0.85;
      },
      [0, 0.44, 0],
      0.58,
    ),
  );
  s.layer(vary(M.oldWood, { grain: 'x' })).add(cylinder([0, 0.83, 0], 0.27, 0.012, 0.004));
  const hoop = (y: number, h: number): Shape =>
    shape((x, py, z) => max(abs(hypot(x, z) - belly(py) - 0.004) - 0.012, abs(py - y) - h), [0, y, 0], 0.42);
  s.layer(M.rust).add(hoop(0.1, 0.032)).add(hoop(0.78, 0.032));
  s.layer(vary(paper, { color: [0.23, 0.018, 0.014], edge: [0.45, 0.12, 0.08], detail: 'wood' })).add(
    hoop(0.44, 0.13),
  );
  // Skull and crossed bones
  const mark = s.layer(vary(M.bone, { color: [0.78, 0.7, 0.52], rough: 0.9 }));
  for (const turn of [0, PI]) {
    const at = (x: number, y: number): [number, number, number] => {
      const r = belly(y) + 0.014;
      return [sin(turn + x / r) * r, y, cos(turn + x / r) * r];
    };
    mark
      .add(sphere(at(0, 0.475), 0.052), undefined, 0.02)
      .add(sphere(at(0, 0.425), 0.032), undefined, 0.02)
      .add(capsule(at(-0.1, 0.36), at(0.1, 0.42), 0.012), undefined, 0.006)
      .add(capsule(at(0.1, 0.36), at(-0.1, 0.42), 0.012), undefined, 0.006)
      .cut(sphere(add3(at(0.02, 0.475), at(0.02, 0.475), 0.09), 0.02))
      .cut(sphere(add3(at(-0.02, 0.475), at(-0.02, 0.475), 0.09), 0.02));
  }
  s.layer(cord)
    .add(capsule([0.1, 0.83, 0.06], [0.12, 0.92, 0.07], 0.014, 0.012), undefined, 0.01)
    .add(capsule([0.12, 0.92, 0.07], [0.19, 0.965, 0.09], 0.012, 0.01), undefined, 0.01);
  s.layer(M.iron).add(cylinder([0.1, 0.85, 0.06], 0.035, 0.018, 0.006));
  return done('powderKeg', s, [-0.41, -0.01, -0.41], [0.41, 1.0, 0.41], 0.0125, 4500);
}
const add3 = (a: readonly number[], b: readonly number[], k: number): [number, number, number] => [
  a[0] + b[0] * k,
  a[1],
  a[2] + b[2] * k,
];

/** Iron plate with holes. One square metre and a bit; the spikes come from below. */
function spikePlate(): Sculpt {
  const s = new Sculptor();
  const holes = shape(
    (x, y, z) => {
      const cx = (floor(x / 0.36) + 0.5) * 0.36;
      const cz = (floor(z / 0.36) + 0.5) * 0.36;
      return max(hypot(x - cx, z - cz) - 0.072, abs(y) - 0.2);
    },
    [0, 0, 0],
    1.4,
  );
  s.layer(vary(M.rust, { crease: 1 }), {
    relief: (x, _y, z) => fbm(x * 5, 1, z * 5, 3) * 0.008,
    reliefMax: 0.008,
  })
    .add(box([0, 0.012, 0], [0.9, 0.022, 0.9], 0.01))
    .cut(holes);
  const rim = s.layer(M.iron);
  for (const k of [1, -1])
    rim
      .add(box([0.88 * k, 0.026, 0], [0.045, 0.03, 0.93], 0.012), undefined, 0)
      .add(box([0, 0.026, 0.88 * k], [0.93, 0.03, 0.045], 0.012), undefined, 0);
  const bolts = s.layer(M.darkSteel);
  for (const x of [-0.88, 0, 0.88])
    for (const z of [-0.88, 0, 0.88]) if (x || z) bolts.add(sphere([x, 0.052, z], 0.028), undefined, 0);
  // Dried blood around some of the holes
  s.layer(M.black).add(box([0, -0.03, 0], [0.86, 0.012, 0.86], 0.004));
  return done('spikePlate', s, [-0.95, -0.05, -0.95], [0.95, 0.1, 0.95], 0.0125, 4200);
}

/** The spikes below the plate, standing on the ground when out. Same grid as the holes. */
function spikes(): Sculpt {
  const s = new Sculptor();
  const steel = s.layer(vary(M.blade, { color: [0.55, 0.57, 0.6], vary: 0.3 }));
  const dirty = s.layer(vary(M.rust, { color: [0.24, 0.05, 0.035], metal: 0.3 }));
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const x = i * 0.36 + (i < 0 ? 0.18 : i > 0 ? -0.18 : 0);
      const z = j * 0.36 + (j < 0 ? 0.18 : j > 0 ? -0.18 : 0);
      if (i === 0 || j === 0) continue;
      const tall = 0.7 + noise3(x * 5, 2, z * 5) * 0.12;
      steel.add(
        shape(
          (px, py, pz) => {
            const w = 0.05 * (1 - max(0, py) / tall);
            return max(abs(px - x) + abs(pz - z) - w * 1.35, py - tall, -0.1 - py) * 0.68;
          },
          [x, tall / 2, z],
          tall * 0.7,
        ),
        undefined,
        0,
      );
      dirty.add(cylinder([x, 0.03, z], 0.058, 0.05, 0.01), undefined, 0);
    }
  return done('spikes', s, [-0.65, -0.12, -0.65], [0.65, 0.86, 0.65], 0.0105, 2600);
}

/** Falls from the ceiling and breaks. */
function boulder(): Sculpt {
  const s = new Sculptor();
  s.layer(M.stone, {
    relief: (x, y, z) =>
      fbm(x * 3.4, y * 3.4, z * 3.4, 4) * 0.12 + abs(noise3(x * 2.2 + 4, y * 2.2, z * 2.2)) * 0.09,
    reliefMax: 0.2,
  })
    .add(ellipsoid([0, 0, 0], [0.56, 0.46, 0.52]))
    .cut(intersect(halfSpace([-1, -0.4, 0.2], -0.44), sphere([0, 0, 0], 2)))
    .cut(intersect(halfSpace([0.5, -0.2, -1], -0.46), sphere([0, 0, 0], 2)));
  return done('boulder', s, [-0.75, -0.65, -0.72], [0.75, 0.65, 0.72], 0.024, 2600);
}

/** Red draught in a round flask, bound in brass. Stands on the ground. */
function potion(): Sculpt {
  const s = new Sculptor();
  s.layer(
    material([0.5, 0.004, 0.012], {
      rough: 0.12,
      glow: 0.75,
      edge: [0.8, 0.1, 0.08],
      wear: 0.5,
      crease: 0.2,
      vary: 0.25,
    }),
  )
    .add(sphere([0, 0.13, 0], 0.105))
    .add(cylinder([0, 0.02, 0], 0.06, 0.02, 0.008), undefined, 0.02)
    .add(capsule([0, 0.21, 0], [0, 0.27, 0], 0.036, 0.034), undefined, 0.03);
  const band = s.layer(M.gold);
  band
    .add(torus([0, 0.225, 0], 0.04, 0.0105))
    .add(torus([0, 0.3, 0], 0.038, 0.012))
    .add(torus([0, 0.035, 0], 0.075, 0.012));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    const p = (r: number, y: number): [number, number, number] => [sin(a) * r, y, cos(a) * r];
    band.add(capsule(p(0.077, 0.04), p(0.108, 0.13), 0.008), undefined, 0.006);
    band.add(capsule(p(0.108, 0.13), p(0.04, 0.225), 0.008, 0.007), undefined, 0.006);
  }
  s.layer(M.oldWood).add(cylinder([0, 0.325, 0], 0.033, 0.03, 0.01));
  return done('potion', s, [-0.13, -0.01, -0.13], [0.13, 0.37, 0.13], 0.0065, 2600);
}

/** The door of a mine shaft, torn from its hinges. The grip is at the origin, the front looks along +z. */
function mineDoor(): Sculpt {
  const s = new Sculptor();
  const z = 0.13;
  const planks = s.layer(M.oldWood, {
    relief: (x, y) => noise3(x * 30, y * 2.4, 3) * 0.007 + fbm(x * 9, y * 1.6, 1, 3) * 0.01,
    reliefMax: 0.012,
  });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.235;
    const top = 0.82 + noise3(i * 3.1, 1, 2) * 0.09;
    const bottom = -0.74 + noise3(i * 2.3, 7, 2) * 0.06;
    planks.add(
      box([x, (top + bottom) / 2, z + (i % 2) * 0.012], [0.112, (top - bottom) / 2, 0.036], 0.012),
      undefined,
      0,
    );
  }
  // A chunk is missing where somebody tried to get out
  planks.cut(place(box([0, 0, 0], [0.09, 0.15, 0.2], 0.02), [0.53, 0.74, z], [0, 0, 0.5]));
  const beams = s.layer(vary(M.wood, { grain: 'x' }));
  beams
    .add(box([0, 0.5, z - 0.055], [0.56, 0.06, 0.03], 0.01))
    .add(box([0, -0.42, z - 0.055], [0.56, 0.06, 0.03], 0.01))
    .add(place(box([0, 0, 0], [0.62, 0.055, 0.026], 0.01), [0, 0.04, z - 0.055], [0, 0, 0.72]), undefined, 0);
  const bands = s.layer(M.iron, { relief: (x, y) => fbm(x * 12, y * 12, 5, 2) * 0.005, reliefMax: 0.005 });
  for (const y of [0.52, -0.42]) bands.add(box([0, y, z + 0.046], [0.6, 0.066, 0.014], 0.006), undefined, 0);
  bands.add(box([0, 0.05, z + 0.046], [0.17, 0.17, 0.016], 0.01), undefined, 0.02);
  const studs = s.layer(M.darkSteel);
  for (const y of [0.52, -0.42])
    for (let i = 0; i < 5; i++) studs.add(sphere([(i - 2) * 0.235, y, z + 0.062], 0.026), undefined, 0);
  studs.add(
    place(torus([0, 0, 0], 0.085, 0.017), [0, 0.005, z + 0.085], [PI / 2 - 0.25, 0, 0]),
    undefined,
    0,
  );
  studs.add(ellipsoid([0, 0.095, z + 0.07], [0.04, 0.03, 0.03]), undefined, 0.01);
  // Handle on the back
  s.layer(M.rust)
    .add(capsule([0, -0.13, 0], [0, 0.13, 0], 0.02))
    .add(capsule([0, 0.13, 0], [0, 0.16, z], 0.018), undefined, 0.01)
    .add(capsule([0, -0.13, 0], [0, -0.16, z], 0.018), undefined, 0.01);
  // Claw marks glow with the curse
  const claw = s.layer(vary(M.crystal, { glow: 1.4 }));
  for (let i = 0; i < 3; i++)
    claw.add(
      capsule(
        [-0.36 + i * 0.075, 0.4 - i * 0.03, z + 0.036],
        [-0.22 + i * 0.075, -0.24 - i * 0.03, z + 0.036],
        0.011,
        0.006,
      ),
      undefined,
      0,
    );
  return done('mineDoor', s, [-0.64, -0.86, -0.04], [0.68, 0.98, 0.26], 0.0115, 6000);
}

/** Crooked staff with a hook. Grip at the origin, runs along +y. */
function crook(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(M.oldWood, {
    relief: (x, y, z) => sin(atan2(z, x) * 4 + y * 11) * 0.003 + noise3(x * 20, y * 8, z * 20) * 0.004,
    reliefMax: 0.006,
  });
  const path: [number, number, number][] = [
    [0, -0.98, 0],
    [0.012, -0.4, 0.008],
    [-0.012, 0.2, 0],
    [0.01, 0.72, -0.008],
    [-0.005, 1.02, 0],
    [0.03, 1.18, 0.05],
    [0.02, 1.24, 0.18],
    [0.0, 1.2, 0.3],
    [0, 1.12, 0.34],
  ];
  for (let i = 0; i < path.length - 1; i++)
    wood.add(capsule(path[i], path[i + 1], i < 5 ? 0.024 : 0.021 - (i - 5) * 0.003), undefined, 0.02);
  s.layer(M.rust)
    .add(torus([-0.004, 0.95, 0], 0.028, 0.009))
    .add(torus([0, 0.62, 0], 0.028, 0.009))
    .add(place(torus([0, 0, 0], 0.024, 0.0065), [0, 1.105, 0.335], [PI / 2, 0.4, 0]))
    .add(capsule([0, -1.03, 0], [0, -0.95, 0], 0.014, 0.03));
  const wrap = s.layer(M.rags);
  for (let i = 0; i < 6; i++) wrap.add(torus([0, -0.1 + i * 0.035, 0], 0.024, 0.0125), undefined, 0.006);
  // Bones and charms
  s.layer(M.bone)
    .add(capsule([0.03, 0.88, 0.02], [0.05, 0.74, 0.03], 0.011, 0.008))
    .add(capsule([-0.03, 0.88, 0.02], [-0.045, 0.77, 0.03], 0.01, 0.007));
  return done('crook', s, [-0.09, -1.07, -0.06], [0.09, 1.3, 0.4], 0.0085, 3000);
}

/** A lantern with a stolen soul in it. Hangs from the origin. */
function soulLantern(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(M.iron);
  iron
    .add(place(torus([0, 0, 0], 0.03, 0.007), [0, -0.03, 0], [PI / 2, 0, 0]))
    .add(place(torus([0, 0, 0], 0.03, 0.007), [0, -0.075, 0], [PI / 2, PI / 2, 0]))
    .add(
      shape(
        (x, y, z) => max(hypot(x, z) - 0.02 - max(0, -0.1 - y) * 1.25, y + 0.1, -0.2 - y) * 0.7,
        [0, -0.15, 0],
        0.17,
      ),
    )
    .add(cylinder([0, -0.21, 0], 0.15, 0.012, 0.006))
    .add(cylinder([0, -0.5, 0], 0.14, 0.022, 0.008))
    .add(capsule([0, -0.52, 0], [0, -0.58, 0], 0.035, 0.008), undefined, 0.02);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    iron.add(
      capsule([sin(a) * 0.128, -0.21, cos(a) * 0.128], [sin(a) * 0.122, -0.49, cos(a) * 0.122], 0.0095),
      undefined,
      0,
    );
    iron.add(
      capsule([sin(a) * 0.14, -0.205, cos(a) * 0.14], [sin(a) * 0.17, -0.18, cos(a) * 0.17], 0.009, 0.004),
      undefined,
      0,
    );
  }
  s.layer(material('#8a30ff', { glow: 5.5, rough: 0.4, wear: 0, crease: 0, vary: 0.3 }), {
    relief: (x, y, z) => fbm(x * 12, y * 9, z * 12, 2) * 0.03,
    reliefMax: 0.03,
  })
    .add(ellipsoid([0, -0.37, 0], [0.072, 0.09, 0.072]), undefined, 0.02)
    .add(capsule([0, -0.33, 0], [0.012, -0.25, 0], 0.045, 0.008), undefined, 0.03);
  return done('soulLantern', s, [-0.19, -0.6, -0.19], [0.19, 0.01, 0.19], 0.0085, 3200);
}

export const MODELS = {
  dynamite,
  charge,
  powderKeg,
  spikePlate,
  spikes,
  boulder,
  potion,
  mineDoor,
  crook,
  soulLantern,
};
