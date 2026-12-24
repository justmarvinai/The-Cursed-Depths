import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { DELVER, RIGS } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, arms, legs, mix, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { flame } from '../parts/lava.ts';
import { deathMask, GRAVE_SKIN, PALE, SHROUD, SOUL, STARE, VIOLET, wraps } from '../parts/tomb.ts';

const { abs, atan2, hypot, max, sin } = Math;
const P = DELVER;

const SHIRT = vary(M.ragsBlue, { color: hex('#3a3f55'), edge: hex('#7f86a4') });
const VEST = vary(M.leather, { color: hex('#4a3428'), edge: hex('#94745c') });

/** Went in with nine others. The mask was already waiting for him. */
function tombDelver(): Sculpt {
  const s = new Sculptor();
  const folds = (x: number, y: number, z: number): number =>
    sin(y * 34 + z * 20 + x * 9) * 0.005 + noise3(x * 11, y * 11, z * 11) * 0.007;
  const dead = (x: number, y: number, z: number): number =>
    fbm(x * 15, y * 9, z * 15, 3) * 0.006 + abs(sin(y * 24 + x * 13)) * 0.0025;
  arms(s, P, GRAVE_SKIN, 0.98, 1.28, dead);
  legs(s, P, vary(M.rags, { color: hex('#4c4239') }), M.darkLeather, M.black, 1.04, 1.18, folds);

  const torso = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.12, 1.28, y);
    const down = smoothstep(1.1, 0.96, y);
    const out = smoothstep(0.17, 0.28, abs(x)) * up * 0.5;
    return [
      ['chest', up - out],
      [x > 0 ? 'armL' : 'armR', out],
      ['spine', max(0, 1 - up - down)],
      ['hips', down],
    ];
  };
  s.layer(SHIRT, { weights: torso, relief: folds, reliefMax: 0.012 })
    .add(ellipsoid([0, 1.33, 0.005], [0.212, 0.19, 0.15]), 'chest', 0.05)
    .add(ellipsoid([0, 1.1, 0.005], [0.168, 0.17, 0.132]), 'spine', 0.08)
    .add(capsule([-0.17, 1.455, -0.01], [0.17, 1.455, -0.01], 0.078), 'chest', 0.06);
  s.layer(GRAVE_SKIN, { relief: dead, reliefMax: 0.008 }).add(
    capsule([0, 1.44, 0.01], [0, 1.6, 0.04], 0.062, 0.054),
    'chest',
    0.04,
  );
  // Sleeves, rolled up
  const sleeve = s.layer(SHIRT, { relief: folds, reliefMax: 0.012 });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    sleeve.add(capsule(a, mix(a, e, 0.86), 0.094, 0.08), `arm${tag}`, 0.03);
    sleeve.add(place(torus([0, 0, 0], 0.07, 0.021), mix(a, e, 0.88), [0, 0, k * 0.62]), `arm${tag}`, 0.02);
    // The tomb has begun to wrap him.
    const cloth = s.layer(SHROUD, { bone: `elbow${tag}`, stiff: true });
    wraps(
      cloth,
      `elbow${tag}`,
      mix(e, h, k > 0 ? 0.1 : 0.45),
      mix(e, h, 0.92),
      0.076,
      0.056,
      k > 0 ? 6 : 4,
      k,
    );
  }
  // Leather vest, open in front
  s.layer(VEST, {
    weights: torso,
    relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.005,
    reliefMax: 0.006,
  }).add(
    shape(
      (x, y, z) => {
        const t = smoothstep(1.42, 1.0, y);
        const d =
          (hypot(x / (0.232 - t * 0.03), (z - 0.003) / (0.17 - t * 0.012)) - 1) * 0.17 +
          max(0, y - 1.38) * 0.55;
        const open = z > 0 ? 0.062 + max(0, y - 1.2) * 0.1 - abs(x) : -1;
        const hole = hypot((abs(x) - 0.25) / 0.09, (y - 1.42) / 0.12) - 1;
        return (
          max(abs(d) - 0.0105, y - 1.52, 0.94 + noise3(x * 14, 1, z * 14) * 0.03 - y, open, -hole * 0.09) *
          0.76
        );
      },
      [0, 1.22, 0],
      0.42,
    ),
    'chest',
    0,
  );
  // Burial cloth across the breast, with one end that hangs down
  s.layer(SHROUD, {
    weights: torso,
    relief: (x, y, z) => sin((x * 0.7 + y) * 120) * 0.0025 + noise3(x * 20, y * 20, z * 20) * 0.004,
    reliefMax: 0.006,
  }).add(
    shape(
      (x, y, z) => {
        const d = (hypot(x / 0.246, (z - 0.003) / 0.184) - 1) * 0.18 + max(0, y - 1.4) * 0.5;
        const strip = abs(y - 1.27 - x * 0.72) - 0.055;
        return max(abs(d) - 0.0115, strip * 0.78) * 0.78;
      },
      [0, 1.27, 0],
      0.36,
    ),
    'chest',
    0,
  );
  s.layer(SHROUD, {
    weights: (_x, y) => {
      const low = smoothstep(0.98, 0.7, y) * 0.75;
      return [
        ['hips', 1 - low],
        ['legL', low],
      ];
    },
  })
    .add(
      shape(
        (x, y, z) => {
          const t = max(0, 1.0 - y);
          const wave = sin(y * 17) * 0.012;
          return (
            max(
              abs(z - 0.148 - t * 0.16 - wave) - 0.0105,
              abs(x - 0.12 - t * 0.05) - 0.047 + noise3(x * 25, y * 25, 1) * 0.012,
              y - 1.03,
              0.55 + abs(x - 0.14) * 0.9 - y,
            ) * 0.8
          );
        },
        [0.13, 0.8, 0.18],
        0.32,
      ),
      'hips',
      0,
    )
    .add(
      shape(
        (x, y, z) =>
          max(abs((hypot(x / 0.196, z / 0.164) - 1) * 0.165) - 0.017, abs(y - 0.985 - x * 0.06) - 0.036),
        [0, 0.985, 0],
        0.24,
      ),
      'hips',
      0,
    );
  // A coil of rope that he will not need again
  const rope = s.layer(vary(M.sackcloth, { color: hex('#6d5b45') }), { bone: 'hips', stiff: true });
  for (let i = 0; i < 3; i++)
    rope.add(
      place(
        torus([0, 0, 0], 0.088 - i * 0.006, 0.0145),
        [-0.205, 0.88, 0.02 + i * 0.016 - 0.016],
        [0.1, 1.45, 0.1],
      ),
      'hips',
      0,
    );

  // ---- Something shines through where he was torn
  const wound = s.layer(vary(VIOLET, { glow: 1.6 }), { stiff: true });
  const cut: [number, number, number][] = [
    [0.02, 1.47, 0.128],
    [0.055, 1.4, 0.158],
    [0.03, 1.33, 0.16],
    [0.06, 1.25, 0.152],
  ];
  for (let i = 1; i < cut.length; i++) wound.add(capsule(cut[i - 1], cut[i], 0.011, 0.013), 'chest', 0.004);
  const e = P.elbow;
  wound.add(
    capsule(
      add(mix(P.arm, e, 0.35), [0.03, 0.02, 0.085]),
      add(mix(P.arm, e, 0.75), [0.01, 0.01, 0.075]),
      0.009,
      0.006,
    ),
    'armL',
    0.004,
  );

  // ---- The mask, and a miner's helmet over it. The candle burns with the wrong light.
  const H = P.head;
  const mask = deathMask(1.3, 1);
  const [mx, my, mz] = [0, H[1] + 0.105, H[2] + 0.1];
  s.layer(GRAVE_SKIN, { bone: 'head', stiff: true }).add(
    ellipsoid([0, H[1] + 0.09, H[2]], [0.094, 0.118, 0.105]),
    'head',
    0.02,
  );
  const face = s.layer(vary(PALE, { detail: 'skin', rough: 0.5 }), { bone: 'head', stiff: true });
  face.add(place(mask.face, [mx, my, mz]), 'head', 0);
  for (const h of mask.holes) face.cut(place(h, [mx, my, mz]));
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid([0, my - 0.02, mz - 0.03], [0.07, 0.09, 0.032]),
    'head',
    0,
  );
  const eyes = s.layer(STARE, { bone: 'head', stiff: true });
  for (const h of mask.eyes) eyes.add(place(h, [mx, my, mz]), 'head', 0);
  s.layer(vary(VIOLET, { glow: 1.1 }), { bone: 'head', stiff: true }).add(
    place(mask.sign, [mx, my, mz]),
    'head',
    0,
  );

  const [cy, cz] = [H[1] + 0.155, H[2] - 0.005];
  const dome = shape(
    (x, y, z) => {
      const dent = Math.exp(-((x + 0.06) ** 2 + (z - cz + 0.04) ** 2) / 0.002) * 0.02;
      const ridge = max(0, 1 - abs(x) / 0.016) * 0.011;
      return (hypot(x / 0.122, (y - cy) / 0.118, (z - cz) / 0.142) - 1) * 0.118 + dent - ridge;
    },
    [0, cy, cz],
    0.17,
  );
  s.layer(vary(M.brass, { color: hex('#6f5a3a'), edge: hex('#cbb18a') }), { bone: 'head', stiff: true })
    .add(intersect(shell(dome, 0.0085), halfSpace([0, -1, 0.1], -(cy + 0.004) + 0.1 * cz)), 'head', 0)
    .add(
      place(
        shape(
          (x, y, z) => {
            const r = hypot(x, z / 1.16);
            return max(r - 0.17, 0.112 - r, abs(y + r * r * 0.9) - 0.0075) * 0.9;
          },
          [0, 0, 0],
          0.21,
        ),
        [0, cy + 0.035, cz],
        [0.1, 0, 0],
      ),
      'head',
      0,
    )
    .add(box([0, cy + 0.072, cz + 0.128], [0.036, 0.009, 0.026], 0.004), 'head', 0.01);
  s.layer(vary(M.bone, { detail: 'none' }), { bone: 'head', stiff: true }).add(
    capsule([0, cy + 0.08, cz + 0.13], [0, cy + 0.13, cz + 0.13], 0.017, 0.015),
    'head',
    0,
  );
  s.layer(vary(SOUL, { glow: 2.6 }), { bone: 'head', stiff: true }).add(
    place(flame(0.019, 0.085, 2), [0, cy + 0.145, cz + 0.13]),
    'head',
    0,
  );
  // Long hair under the helmet
  s.layer(vary(M.darkCloth, { color: hex('#37323c'), detail: 'wood', edge: hex('#7d7685') }), {
    bone: 'head',
    stiff: true,
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, cy - y);
        const a = atan2(x, z - cz + 0.02 + t * 0.2);
        const d = hypot(x, z - cz + 0.02 + t * 0.2) - 0.098 - t * 0.12 + abs(sin(a * 11 + y * 9)) * 0.012;
        return (
          max(
            abs(d) - 0.014,
            y - cy - 0.02,
            H[1] - 0.12 + abs(sin(a * 5)) * 0.08 - y,
            z - cz > -0.02 ? 0.09 - abs(x) : -1,
          ) * 0.66
        );
      },
      [0, H[1], cz - 0.05],
      0.32,
    ),
    'head',
    0,
  );
  s.layer(M.black, { bone: 'head', stiff: true }).add(sphere([0, cy - 0.02, cz], 0.09), 'head', 0);
  return {
    name: 'tombDelver',
    layers: s.layers,
    min: [-0.7, -0.02, -0.36],
    max: [0.7, 2.02, 0.36],
    cell: 0.0088,
    vertices: 9600,
    crowd: 0.38,
    rig: RIGS.tombDelver,
  };
}

export const MODELS = { tombDelver };
