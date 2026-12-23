import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { GUARD, RIGS, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { arms, gem, legs, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, hypot, max, PI, sin } = Math;
const P = GUARD;

/** The strongest timberman of the shift, armoured with what the mine had to offer. */
function timberGuard(): Sculpt {
  const s = new Sculptor();
  const muscle = (x: number, y: number, z: number): number =>
    fbm(x * 11, y * 7, z * 11, 3) * 0.01 +
    abs(sin(y * 20 + x * 10 + noise3(x * 6, y * 6, z * 6) * 3)) * 0.004;
  const folds = (x: number, y: number, z: number): number =>
    sin(y * 30 + z * 18 + x * 9) * 0.006 + noise3(x * 9, y * 9, z * 9) * 0.009;
  arms(s, P, M.deadSkin, 1.62, 1.75, muscle);
  legs(s, P, M.ragsBlue, M.darkLeather, M.black, 1.36, 1.42, folds);

  // ---- Torso like an ox
  const torso = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.12, 1.3, y);
    const down = smoothstep(1.08, 0.96, y);
    const out = smoothstep(0.24, 0.38, abs(x)) * up * 0.5;
    return [
      ['chest', up - out],
      [x > 0 ? 'armL' : 'armR', out],
      ['spine', max(0, 1 - up - down)],
      ['hips', down],
    ];
  };
  s.layer(M.deadSkin, { weights: torso, relief: muscle, reliefMax: 0.014 })
    .add(ellipsoid([0, 1.38, 0.01], [0.335, 0.225, 0.225]), 'chest', 0.05)
    .add(ellipsoid([0, 1.15, 0.03], [0.265, 0.2, 0.205]), 'spine', 0.08)
    .add(ellipsoid([0.13, 1.42, 0.15], [0.14, 0.1, 0.09]), 'chest', 0.05)
    .add(ellipsoid([-0.13, 1.42, 0.15], [0.14, 0.1, 0.09]), 'chest', 0.05)
    .add(capsule([-0.28, 1.53, -0.02], [0.28, 1.53, -0.02], 0.115), 'chest', 0.08)
    .add(capsule([0, 1.55, 0.02], [0, 1.63, 0.08], 0.11, 0.095), 'chest', 0.05);

  // ---- Harness: chains over the chest, a plate in the middle
  const chain = s.layer(M.rust, { bone: 'chest', stiff: true });
  for (const k of [1, -1])
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = k * (0.27 - t * 0.27);
      const y = 1.6 - t * 0.3;
      const z = 0.06 + 0.2 * Math.sqrt(max(0, 1 - (x / 0.38) ** 2)) * smoothstep(0, 0.35, t) + 0.012;
      chain.add(
        place(torus([0, 0, 0], 0.026, 0.009), [x, y, z], [i % 2 ? 0.3 : PI / 2 - 0.2, k * 0.5, k * 0.7]),
        'chest',
        0,
      );
    }
  s.layer(M.darkSteel, {
    bone: 'chest',
    stiff: true,
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.008,
    reliefMax: 0.008,
  }).add(place(cylinder([0, 0, 0], 0.095, 0.014, 0.008), [0, 1.3, 0.25], [PI / 2 - 0.05, 0, 0]), 'chest', 0);
  s.layer(M.crystal, { bone: 'chest', stiff: true }).add(
    ellipsoid([0, 1.3, 0.266], [0.04, 0.04, 0.02]),
    'chest',
    0,
  );

  // ---- Shoulders: sawn timber with iron straps, different on each side
  const grainX = vary(M.oldWood, { grain: 'x' });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const a = side(k, P.arm);
    const wood = s.layer(grainX, {
      bone: `arm${tag}`,
      stiff: true,
      relief: (x, y, z) => noise3(x * 4, y * 30, z * 30) * 0.008,
      reliefMax: 0.008,
    });
    const iron = s.layer(M.iron, { bone: `arm${tag}`, stiff: true });
    const boards = k > 0 ? 3 : 2;
    for (let i = 0; i < boards; i++) {
      const at: V3 = [a[0] + k * (0.045 + i * 0.05), a[1] + 0.13 - i * 0.07, 0];
      const turn: V3 = [0, 0, -k * (0.35 + i * 0.32)];
      wood.add(
        place(box([0, 0, 0], [0.155 - i * 0.012, 0.032, 0.185 - i * 0.012], 0.012), at, turn),
        `arm${tag}`,
        0,
      );
      for (const z of [-0.12, 0.12]) {
        iron.add(
          place(box([0, 0.032, z], [0.158 - i * 0.012, 0.01, 0.022], 0.005), at, turn),
          `arm${tag}`,
          0,
        );
        iron.add(place(sphere([0.09 * k, 0.045, z], 0.018), at, turn), `arm${tag}`, 0);
      }
    }
    // Wrapped forearms
    const [e, h] = [side(k, P.elbow), side(k, P.hand)];
    const wrap = s.layer(M.darkLeather, { bone: `elbow${tag}`, stiff: true });
    const m: V3 = [e[0] + (h[0] - e[0]) * 0.3, e[1] + (h[1] - e[1]) * 0.3, e[2] + (h[2] - e[2]) * 0.3];
    const n: V3 = [e[0] + (h[0] - e[0]) * 0.88, e[1] + (h[1] - e[1]) * 0.88, e[2] + (h[2] - e[2]) * 0.88];
    wrap.add(shell(capsule(m, n, 0.118, 0.09), 0.012), `elbow${tag}`, 0);
    const studs = s.layer(M.rust, { bone: `elbow${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      studs.add(
        place(
          torus([0, 0, 0], 0.118 - i * 0.012, 0.013),
          [
            m[0] + (n[0] - m[0]) * (0.15 + i * 0.35),
            m[1] + (n[1] - m[1]) * (0.15 + i * 0.35),
            m[2] + (n[2] - m[2]) * (0.15 + i * 0.35),
          ],
          [-0.25, 0, k * 0.48],
        ),
        `elbow${tag}`,
        0,
      );
  }

  // ---- Head: an iron ore bucket with a slit
  const bucket = shape(
    (x, y, z) => {
      const r = 0.158 - (y - 1.68) * 0.13 + 0.004 * sin(y * 60);
      const dent = Math.exp(-((x + 0.09) ** 2 + (y - 1.8) ** 2) / 0.004) * 0.03;
      return max(hypot(x, (z - 0.1) / 1.04) - r + dent, y - 1.9, 1.545 - y - max(0, -z + 0.05) * 0.4) * 0.92;
    },
    [0, 1.72, 0.1],
    0.27,
  );
  s.layer(vary(M.darkSteel, { crease: 0.95, vary: 0.45 }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 8, y * 8, z * 8, 3) * 0.008,
    reliefMax: 0.008,
  })
    .add(shell(bucket, 0.011), 'head', 0)
    .cut(box([0, 1.715, 0.28], [0.095, 0.017, 0.12], 0.008))
    .cut(box([0, 1.64, 0.28], [0.013, 0.07, 0.12], 0.006));
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid([0, 1.7, 0.1], [0.122, 0.15, 0.125]),
    'head',
    0,
  );
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.05, 1.715, 0.212], 0.0175), 'head', 0)
    .add(sphere([-0.05, 1.715, 0.212], 0.0175), 'head', 0);
  const trim = s.layer(M.rust, { bone: 'head', stiff: true });
  trim
    .add(
      shape(
        (x, y, z) => max(abs(hypot(x, (z - 0.1) / 1.04) - 0.172) - 0.011, abs(y - 1.575) - 0.02),
        [0, 1.575, 0.1],
        0.2,
      ),
      'head',
      0,
    )
    .add(
      shape(
        (x, y, z) => max(abs(hypot(x, (z - 0.1) / 1.04) - 0.137) - 0.011, abs(y - 1.885) - 0.017),
        [0, 1.885, 0.1],
        0.17,
      ),
      'head',
      0,
    );
  for (let i = 0; i < 6; i++)
    trim.add(
      sphere([sin(i * 1.05 + 0.5) * 0.178, 1.575, 0.1 + Math.cos(i * 1.05 + 0.5) * 0.182], 0.0135),
      'head',
      0,
    );
  // The bucket's handle hangs over the back
  trim.add(
    place(intersect(torus([0, 0, 0], 0.165, 0.011), halfSpace([0, 0, 1], 0)), [0, 1.84, 0.09], [-0.5, 0, 0]),
    'head',
    0,
  );

  // ---- Belt, kilt of sackcloth, crystals tearing out of the back
  s.layer(M.leather, { bone: 'hips', stiff: true }).add(
    shape(
      (x, y, z) =>
        max(abs((hypot(x / 0.265, (z - 0.01) / 0.225) - 1) * 0.225) - 0.014, abs(y - 1.03) - 0.042),
      [0, 1.03, 0],
      0.3,
    ),
    'hips',
    0,
  );
  s.layer(M.iron, { bone: 'hips', stiff: true }).add(
    box([0, 1.03, 0.243], [0.062, 0.052, 0.014], 0.012),
    'hips',
    0,
  );
  s.layer(M.sackcloth, {
    weights: (x, y) => {
      const low = smoothstep(1.0, 0.72, y);
      const w = smoothstep(0, 0.14, abs(x)) * 0.85;
      return [
        ['hips', 1 - low * w],
        [x > 0 ? 'legL' : 'legR', low * w],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const flare = (1.02 - y) * 0.2;
        const d = (hypot(x / (0.25 + flare), (z - 0.01) / (0.215 + flare)) - 1) * 0.225;
        const wave = sin(Math.atan2(x, z) * 9) * 0.014 * smoothstep(1.0, 0.75, y);
        return max(abs(d + wave) - 0.011, y - 1.03, 0.68 + noise3(x * 8, 2, z * 8) * 0.07 - y) * 0.75;
      },
      [0, 0.86, 0],
      0.42,
    ),
    'hips',
    0,
  );
  const crystals = s.layer(M.crystal, { bone: 'chest', stiff: true });
  for (const [x, y, z, rx, rz, r, h] of [
    [0.08, 1.56, -0.17, -0.7, -0.2, 0.058, 0.3],
    [-0.1, 1.52, -0.18, -0.9, 0.35, 0.05, 0.25],
    [0.19, 1.46, -0.17, -1.0, -0.6, 0.04, 0.2],
    [-0.02, 1.42, -0.2, -1.25, 0.1, 0.045, 0.2],
    [-0.2, 1.42, -0.16, -1.1, 0.7, 0.034, 0.16],
    [0.09, 1.32, -0.19, -1.45, -0.3, 0.034, 0.14],
  ])
    crystals.add(place(gem(r, h), [x, y, z], [rx, 0, rz]), 'chest', 0);

  return {
    name: 'timberGuard',
    layers: s.layers,
    min: [-0.9, -0.02, -0.5],
    max: [0.9, 2.02, 0.42],
    cell: 0.0105,
    vertices: 10000,
    crowd: 0.4,
    rig: RIGS.timberGuard,
  };
}

export const MODELS = { timberGuard };
