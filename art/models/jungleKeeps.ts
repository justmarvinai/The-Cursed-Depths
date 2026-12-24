import { fbm } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  intersect,
  place,
  type Shape,
  shape,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { bark, blade, cord, curve, LEAF, LUMEN, MOSS, NECTAR, PETAL, ROOT, VINE } from '../parts/jungle.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;

/** What Hanna left behind in the jungle. Small things, about 40 cm wide, so that they can be recognised from above. */
const small = (name: string, s: Sculptor, w = 0.28, h = 0.3, cell = 0.0065, vertices = 1500): Sculpt => ({
  name,
  layers: s.layers,
  min: [-w, -0.03, -w],
  max: [w, h, w],
  cell,
  vertices,
});
const PAPER = material('#c9bb94', { rough: 0.95, edge: hex('#efe5c8'), crease: 0.7, vary: 0.3 });
const PALE_WOOD = material('#a88a5c', { rough: 0.7, detail: 'wood', edge: hex('#e2cb9c'), crease: 0.8 });
const BROWN = material('#6b4a2c', { rough: 0.8, detail: 'leather', edge: hex('#b58d5c'), crease: 0.85 });
const leaf = (
  at: readonly [number, number, number],
  turn: number,
  len: number,
  wide: number,
  rise = 0.5,
): Shape => place(blade(len, wide, { rise, bend: 0.6, fold: 0.3, thick: 0.009 }), at, [0, turn, 0]);

/** Between two pages, and not at all dead. */
function jungleKeepSeedling(): Sculpt {
  const s = new Sculptor();
  s.layer(PAPER, { relief: (x, _y, z) => fbm(x * 8, 1, z * 8, 3) * 0.012, reliefMax: 0.012 })
    .add(place(box([0, 0, 0], [0.13, 0.012, 0.17], 0.008), [-0.11, 0.035, 0], [0, 0.1, 0.16]), undefined, 0)
    .add(
      place(box([0, 0, 0], [0.13, 0.012, 0.17], 0.008), [0.12, 0.035, 0.01], [0, 0.1, -0.16]),
      undefined,
      0.01,
    );
  const green = s.layer(vary(LEAF, { color: hex('#5f9c3c'), edge: hex('#c4ea8a'), glow: 0.12 }));
  cord(
    green,
    curve(
      [
        [0, 0.05, 0.12],
        [0.02, 0.08, 0.02],
        [-0.01, 0.15, -0.06],
        [0.03, 0.22, -0.08],
      ],
      3,
    ),
    0.013,
    0.008,
    0.01,
  );
  for (const [x, y, z, turn, len] of [
    [0.01, 0.1, -0.01, 1.4, 0.15],
    [0.0, 0.12, -0.04, -1.5, 0.14],
    [0.03, 0.21, -0.08, 0.6, 0.12],
    [0.03, 0.21, -0.08, -2.4, 0.11],
  ] as const)
    green.add(leaf([x, y, z], turn, len, 0.042), undefined, 0.008);
  const root = s.layer(ROOT);
  cord(
    root,
    [
      [0, 0.05, 0.12],
      [0.07, 0.045, 0.18],
      [0.16, 0.02, 0.2],
    ],
    0.009,
    0.004,
    0.005,
  );
  cord(
    root,
    [
      [0, 0.05, 0.12],
      [-0.06, 0.045, 0.19],
      [-0.15, 0.02, 0.23],
    ],
    0.009,
    0.004,
    0.005,
  );
  return small('jungleKeepSeedling', s, 0.28, 0.32);
}

function jungleKeepHerbs(): Sculpt {
  const s = new Sculptor();
  const stem = s.layer(VINE);
  const green = s.layer(vary(LEAF, { color: hex('#6f9347'), edge: hex('#cfe39c') }));
  const bloom = s.layer(material('#6f8fd8', { rough: 0.7, glow: 0.12, edge: hex('#c9d8ff') }));
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.1;
    const y = 0.05 + (i % 3) * 0.032;
    const [x, z] = [sin(a) * 0.22, 0.03 + cos(a) * 0.2];
    stem.add(capsule([-sin(a) * 0.1, y, -0.2], [x, y + 0.02, z], 0.011, 0.007), undefined, 0.006);
    green.add(leaf([x * 0.55, y + 0.01, z * 0.4], a + 0.9, 0.12, 0.034, 0.35), undefined, 0.006);
    green.add(leaf([x * 0.75, y + 0.01, z * 0.6], a - 0.9, 0.11, 0.032, 0.35), undefined, 0.006);
    if (i % 2 === 0) bloom.add(sphere([x, y + 0.03, z + 0.01], 0.027), undefined, 0.01);
  }
  s.layer(M.redCloth).add(
    place(torus([0, 0, 0], 0.062, 0.017), [0, 0.075, -0.07], [PI / 2, 0, 0]),
    undefined,
    0.01,
  );
  return small('jungleKeepHerbs', s, 0.3, 0.2);
}

/** Its picture is brighter than the place where it lies. */
function jungleKeepMirror(): Sculpt {
  const s = new Sculptor();
  const wedge = (grow: number, half: number): Shape =>
    shape(
      (x, y, z) =>
        max(
          abs(y) - half,
          x * 0.94 + z * 0.34 - 0.13 - grow,
          -x * 0.88 + z * 0.47 - 0.12 - grow,
          -z * 0.97 - x * 0.24 - 0.17 - grow,
          x * 0.6 - z * 0.8 - 0.17 - grow,
        ) * 0.9,
      [0, 0, 0],
      0.34,
    );
  const at = [0, 0.09, 0] as const;
  const turn = [0.32, 0.3, -0.12] as const;
  s.layer(M.brass).add(place(wedge(0.004, 0.012), [0, 0.078, 0.004], turn), undefined, 0);
  s.layer(
    material('#9fd6d8', { rough: 0.08, metal: 0.5, glow: 0.32, edge: hex('#f2ffff'), wear: 0.7, vary: 0.35 }),
  ).add(place(wedge(0, 0.011), at, turn), undefined, 0);
  s.layer(vary(MOSS, { glow: 0.05 }))
    .add(ellipsoid([-0.12, 0.03, 0.12], [0.1, 0.035, 0.07]), undefined, 0.03)
    .add(ellipsoid([0.12, 0.025, -0.12], [0.09, 0.03, 0.06]), undefined, 0.03);
  return small('jungleKeepMirror', s, 0.28, 0.24);
}

function jungleKeepSpoon(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(PALE_WOOD, {
    relief: (x, y, z) => fbm(x * 4, y * 30, z * 30, 3) * 0.006,
    reliefMax: 0.006,
  });
  const at = (p: Shape): Shape => place(p, [0, 0.07, 0], [0.02, 0.5, 0.12]);
  wood
    .add(at(ellipsoid([-0.17, 0, 0], [0.095, 0.045, 0.07])), undefined, 0)
    .add(at(capsule([-0.09, 0.005, 0], [0.2, 0.02, 0], 0.019, 0.016)), undefined, 0.03)
    .add(at(sphere([0.23, 0.02, 0], 0.03)), undefined, 0.02)
    .add(at(ellipsoid([0.255, 0.045, 0], [0.028, 0.02, 0.018])), undefined, 0.02)
    .cut(at(ellipsoid([-0.17, 0.04, 0], [0.075, 0.045, 0.052])));
  // The soup is still warm.
  s.layer(vary(LUMEN, { color: hex('#d7a24a'), glow: 0.3, edge: hex('#ffe2a0') })).add(
    at(ellipsoid([-0.17, 0.014, 0], [0.068, 0.008, 0.046])),
    undefined,
    0,
  );
  return small('jungleKeepSpoon', s, 0.3, 0.18, 0.006);
}

/** Somebody's head was here for a long time. */
function jungleKeepPillow(): Sculpt {
  const s = new Sculptor();
  const pillow = (grow: number): Shape =>
    shape(
      (x, y, z) => {
        const u = max(abs(x) / (0.23 + grow), abs(z) / (0.16 + grow));
        const h = 0.07 * (1 - 0.72 * u ** 4) + grow;
        const dent = 0.045 * Math.exp(-((x + 0.03) ** 2 + z ** 2) / 0.006);
        return (
          max(
            abs(y - 0.075) - h + (y > 0.075 ? dent : 0),
            hypot(max(abs(x) - 0.19, 0), max(abs(z) - 0.12, 0)) - 0.045 - grow,
          ) * 0.6
        );
      },
      [0, 0.07, 0],
      0.32,
    );
  s.layer(material('#8d8468', { rough: 0.96, detail: 'cloth', edge: hex('#cfc6a4'), crease: 0.9 })).add(
    pillow(0),
    undefined,
    0,
  );
  s.layer(MOSS, { relief: (x, y, z) => fbm(x * 40, y * 40, z * 40, 3) * 0.02, reliefMax: 0.02 }).add(
    intersect(
      pillow(0.012),
      shape((x, y, z) => (fbm(x * 7 + 2, y * 5, z * 7, 3) - 0.02) * 0.09, [0, 0, 0], 9),
    ),
    undefined,
    0,
  );
  const flower = s.layer(vary(PETAL, { color: hex('#ff9fc8'), glow: 0.2 }));
  for (const [x, z] of [
    [0.13, 0.05],
    [0.16, -0.06],
    [-0.15, 0.09],
  ])
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2;
      flower.add(
        ellipsoid([x + sin(a) * 0.017, 0.14, z + cos(a) * 0.017], [0.012, 0.007, 0.012]),
        undefined,
        0.004,
      );
    }
  return small('jungleKeepPillow', s, 0.29, 0.2, 0.0068);
}

/** One of two. Something has begun to grow out of it. */
function jungleKeepBoot(): Sculpt {
  const s = new Sculptor();
  const at = (p: Shape): Shape => place(p, [0.02, 0.0, 0], [0, 0.6, 0.12]);
  s.layer(BROWN, { relief: (x, y, z) => fbm(x * 12, y * 12, z * 12, 4) * 0.012, reliefMax: 0.012 })
    .add(at(capsule([0, 0.1, -0.05], [0, 0.33, -0.07], 0.078, 0.09)), undefined, 0.03)
    .add(at(ellipsoid([0, 0.085, 0.09], [0.076, 0.07, 0.15])), undefined, 0.05)
    .cut(at(capsule([0, 0.3, -0.07], [0, 0.6, -0.08], 0.074)));
  s.layer(M.darkLeather)
    .add(at(box([0, 0.014, 0.035], [0.08, 0.018, 0.19], 0.016)), undefined, 0.01)
    .add(at(place(torus([0, 0, 0], 0.09, 0.012), [0, 0.32, -0.07], [0.05, 0, 0])), undefined, 0);
  const vine = s.layer(VINE);
  cord(
    vine,
    curve(
      [
        [0.02, 0.28, -0.03],
        [0.1, 0.4, 0.02],
        [0.16, 0.27, 0.1],
        [0.12, 0.12, 0.14],
        [0.2, 0.03, 0.2],
      ],
      4,
    ),
    0.014,
    0.007,
    0.01,
  );
  s.layer(LEAF)
    .add(leaf([0.1, 0.38, 0.02], 0.8, 0.12, 0.04), undefined, 0.006)
    .add(leaf([0.15, 0.26, 0.1], 2.2, 0.11, 0.038), undefined, 0.006)
    .add(leaf([0.03, 0.33, -0.04], -1.9, 0.12, 0.04), undefined, 0.006);
  return small('jungleKeepBoot', s, 0.3, 0.46, 0.0085);
}

function jungleKeepPetal(): Sculpt {
  const s = new Sculptor();
  const petal = (x: number, z: number, turn: number, k: number): Shape =>
    place(
      shape(
        (px, py, pz) => {
          const w = 0.1 * k * Math.sqrt(max(0, sin(Math.min(1, max(0, (pz + 0.17 * k) / (0.34 * k))) * PI)));
          return max(abs(px) - w, abs(py - 0.9 * px * px - 0.5 * pz * pz) - 0.007, abs(pz) - 0.17 * k) * 0.7;
        },
        [0, 0.02, 0],
        0.24 * k,
      ),
      [x, 0.04, z],
      [0, turn, 0],
    );
  s.layer(vary(PETAL, { glow: 0.28 }), {
    relief: (x, y, z) => sin(atan2(x, z + 0.4) * 60) * 0.0025 + y * 0,
    reliefMax: 0.003,
  })
    .add(petal(0, 0, 0.5, 1.15), undefined, 0)
    .add(petal(0.13, 0.13, 2.2, 0.7), undefined, 0)
    .add(petal(-0.15, 0.08, -0.7, 0.62), undefined, 0);
  s.layer(NECTAR)
    .add(sphere([0.05, 0.05, -0.12], 0.014), undefined, 0)
    .add(sphere([-0.02, 0.045, 0.05], 0.01), undefined, 0);
  return small('jungleKeepPetal', s, 0.28, 0.16);
}

function jungleKeepOar(): Sculpt {
  const s = new Sculptor();
  const at = (p: Shape): Shape => place(p, [0, 0.07, 0], [0.1, 0.55, 0.06]);
  const grain = {
    relief: (x: number, y: number, z: number): number => fbm(x * 3, y * 26, z * 26, 3) * 0.01,
    reliefMax: 0.01,
  };
  s.layer(vary(M.oldWood, { color: hex('#7d6443'), grain: 'x' }), grain)
    .add(at(box([-0.16, 0, 0], [0.15, 0.018, 0.085], 0.016)), undefined, 0)
    .add(at(capsule([-0.03, 0, 0], [0.23, 0.01, 0], 0.026, 0.026)), undefined, 0.04)
    .cut(at(box([0.27, 0.03, 0.02], [0.05, 0.03, 0.05], 0.003)))
    .cut(at(place(box([0, 0, 0], [0.05, 0.05, 0.016], 0.003), [-0.29, 0, 0.03], [0, 0.4, 0])));
  s.layer(M.redCloth).add(
    at(place(torus([0, 0, 0], 0.031, 0.009), [0.05, 0.003, 0], [0, 0, PI / 2])),
    undefined,
    0.006,
  );
  s.layer(vary(MOSS, { color: hex('#5f7f35') })).add(
    at(ellipsoid([-0.2, 0.016, -0.05], [0.09, 0.016, 0.04])),
    undefined,
    0.02,
  );
  return small('jungleKeepOar', s, 0.33, 0.2, 0.0068);
}

/** Open, with a blossom where a hand would be. */
function jungleKeepShears(): Sculpt {
  const s = new Sculptor();
  const steel = s.layer(vary(M.steel, { wear: 0.9 }));
  const wood = s.layer(M.oldWood, bark(0.006));
  for (const k of [-1, 1]) {
    const at = (p: Shape): Shape => place(p, [0, 0.055 + k * 0.007, 0], [0, k * 0.42, 0]);
    steel
      .add(
        at(
          subtract(
            ellipsoid([k * 0.012, 0, 0.13], [0.04, 0.012, 0.19]),
            box([-k * 0.08, 0, 0.13], [0.07, 0.1, 0.3], 0.002),
          ),
        ),
        undefined,
        0,
      )
      .add(at(capsule([0, 0, -0.03], [0, 0, 0.05], 0.018)), undefined, 0.02);
    wood.add(at(capsule([0, 0.004, -0.06], [k * 0.03, 0.006, -0.25], 0.024, 0.021)), undefined, 0);
  }
  s.layer(M.brass).add(cylinder([0, 0.065, 0], 0.026, 0.016, 0.006), undefined, 0);
  const petals = s.layer(vary(PETAL, { glow: 0.3 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    petals.add(
      place(ellipsoid([0, 0.03, 0.035], [0.022, 0.012, 0.036]), [0.13, 0.06, -0.2], [0, a, 0]),
      undefined,
      0.006,
    );
  }
  s.layer(NECTAR).add(sphere([0.13, 0.1, -0.2], 0.016), undefined, 0);
  return small('jungleKeepShears', s, 0.32, 0.18);
}

export const MODELS = {
  jungleKeepSeedling,
  jungleKeepHerbs,
  jungleKeepMirror,
  jungleKeepSpoon,
  jungleKeepPillow,
  jungleKeepBoot,
  jungleKeepPetal,
  jungleKeepOar,
  jungleKeepShears,
};
