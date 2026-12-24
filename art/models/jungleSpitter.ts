import { clamp } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, SPITTER, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, halfSpace, intersect, place, sphere, torus } from '../../src/shared/sdf.ts';
import { add } from '../lib/body.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { blade, cord, curve, knots, LEAF, PETAL, ROOT, THORN, VENOM, VINE } from '../parts/jungle.ts';

const { cos, hypot, PI, sin } = Math;
const P = SPITTER;

/** The bag behind the blossom: thin skin over poison. */
const SACK = vary(VENOM, {
  color: (x: number, y: number, z: number): Rgb =>
    blend(hex('#3d4a12'), hex('#b8cf2e'), clamp(fbm(x * 11, y * 11, z * 11, 3) * 1.5 + 0.35, 0, 1)),
  glow: 0.28,
  rough: 0.4,
  crease: 0.4,
});
const SPOTTED = vary(PETAL, {
  color: (x: number, y: number, z: number): Rgb => {
    const q = hypot(x, y - 1.05);
    const dots = noise3(x * 26, y * 26, z * 26) > 0.32 ? 1 : 0;
    const base = blend(hex('#ff62a6'), hex('#8c0f55'), clamp((q - 0.1) * 2.6, 0, 1));
    return blend(base, hex('#f6e27a'), dots * 0.55 * clamp(1.3 - q * 2.4, 0, 1));
  },
});

/** The most beautiful thing down here. It turns its face to whoever looks at it, and then it spits. */
function jungleSpitter(): Sculpt {
  const s = new Sculptor();
  // ---- Foot: roots that hold on, and leaves that lie flat
  const wood = s.layer(ROOT, knots(0.018));
  wood.add(ellipsoid([0, 0.02, 0], [0.24, 0.13, 0.24]), 'foot', 0.06);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    cord(
      { add: (shape, _b, k) => wood.add(shape, 'foot', k) },
      curve(
        [
          [0, 0.1, 0],
          [sin(a) * 0.22, 0.1, cos(a) * 0.22],
          [sin(a + 0.3) * 0.42, 0.03, cos(a + 0.3) * 0.42],
          [sin(a + 0.45) * 0.56, -0.05, cos(a + 0.45) * 0.56],
        ],
        3,
      ),
      0.075,
      0.03,
      0.04,
    );
  }
  const leaves = s.layer(LEAF);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + 0.7;
    leaves.add(
      place(
        blade(0.56 + (i % 2) * 0.1, 0.13, { rise: 0.45, bend: 0.6, fold: 0.3, belly: 0.45, thick: 0.014 }),
        [0, 0.1, 0],
        [0, a, 0],
      ),
      'foot',
      0.006,
    );
  }
  // ---- The stalk, thick as a neck, with thorns
  const stem = s.layer(VINE, { ...knots(0.014), soften: 0.09 });
  const joints: [string, V3, V3, number, number][] = [
    ['stem1', P.stem1, P.stem2, 0.1, 0.082],
    ['stem2', P.stem2, P.stem3, 0.082, 0.07],
    ['stem3', P.stem3, P.head, 0.07, 0.075],
  ];
  const thorns = s.layer(THORN, { stiff: true });
  joints.forEach(([bone, a, b, r0, r1], j) => {
    stem.add(capsule(a, b, r0, r1), bone, 0.05);
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      const at: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const w = i * 2.4 + j * 1.3;
      thorns.add(
        capsule(
          add(at, [sin(w) * 0.06, 0, cos(w) * 0.06]),
          add(at, [sin(w) * 0.14, 0.035, cos(w) * 0.14]),
          0.02,
          0.002,
        ),
        bone,
        0.004,
      );
    }
  });
  // ---- The head looks along +z
  s.layer(SACK, { relief: (x, y, z) => Math.abs(noise3(x * 9, y * 9, z * 9)) * 0.03, reliefMax: 0.03 })
    .add(ellipsoid([0, 1.06, -0.05], [0.19, 0.185, 0.2]), 'head', 0.03)
    .add(ellipsoid([0, 0.97, 0.02], [0.13, 0.1, 0.13]), 'head', 0.05);
  const ribs = s.layer(VINE, { bone: 'head', stiff: true });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.52;
    cord(
      { add: (shape, _b, k) => ribs.add(shape, 'head', k) },
      curve(
        [
          [0, 1.05, -0.27],
          [sin(a) * 0.15, 1.05 + cos(a) * 0.15, -0.17],
          [sin(a) * 0.2, 1.05 + cos(a) * 0.19, 0],
          [sin(a) * 0.13, 1.05 + cos(a) * 0.13, 0.12],
        ],
        3,
      ),
      0.026,
      0.016,
      0.01,
    );
  }
  // The throat: a lit well with a lip
  const lip = s.layer(vary(PETAL, { glow: 0.3 }), { bone: 'head', stiff: true });
  lip.add(place(torus([0, 0, 0], 0.105, 0.036), [0, 1.05, 0.14], [PI / 2, 0, 0]), 'head', 0.02);
  s.layer(vary(VENOM, { glow: 2.2 }), { bone: 'head', stiff: true }).add(
    intersect(sphere([0, 1.05, 0.08], 0.105), halfSpace([0, 0, 1], 0.145)),
    'head',
    0,
  );
  // Teeth around it, bent inwards
  const teeth = s.layer(THORN, { bone: 'head', stiff: true });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    teeth.add(
      capsule(
        [sin(a) * 0.104, 1.05 + cos(a) * 0.104, 0.165],
        [sin(a) * 0.05, 1.05 + cos(a) * 0.05, 0.235],
        0.016,
        0.002,
      ),
      'head',
      0.004,
    );
  }
  // ---- Six petals, each on its own joint
  const petals = s.layer(SPOTTED, { soften: 0.02 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    // A leaf along +z becomes one that stands out from the throat and bends forward.
    const leaf = place(
      place(
        blade(0.44, 0.15, { rise: 0.32, bend: 0.75, fold: 0.25, belly: 0.56, thick: 0.015 }),
        [0, 0, 0],
        [-PI / 2, 0, 0],
      ),
      [0, 0, 0],
      [0.42, 0, 0],
    );
    petals.add(place(leaf, [sin(a) * 0.115, 1.05 + cos(a) * 0.115, 0.11], [0, 0, -a]), `petal${i}`, 0.004);
  }
  return {
    name: 'jungleSpitter',
    layers: s.layers,
    min: [-0.72, -0.05, -0.72],
    max: [0.72, 1.68, 0.76],
    cell: 0.0112,
    vertices: 6400,
    rig: RIGS.jungleSpitter,
  };
}

export const MODELS = { jungleSpitter };
