import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { CASTER, RIGS, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  extrude,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, arms, mix, side } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets } from '../parts/frost.ts';
import { deathMask, GRAVE_SKIN, PALE, STARE, TARNISH, thornCross, VIOLET } from '../parts/tomb.ts';

const { abs, atan2, hypot, max, PI, sin } = Math;
const P = CASTER;

/** The black of mourning, grey with dust at the hem. */
const HABIT = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 6, y * 3, z * 6, 3) + 0.45, 0, 1);
    const dust = smoothstep(0.5, 0.05, y + noise3(x * 8, y * 8, z * 8) * 0.16);
    return blend(blend(hex('#1d1829'), hex('#352c48'), t), hex('#8d8590'), dust * 0.75);
  },
  { rough: 0.95, detail: 'cloth', edge: hex('#74688c'), wear: 0.45, crease: 0.85, vary: 0.35 },
);
const STOLE = material('#a79c98', {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#e8e0d8'),
  wear: 0.4,
  crease: 0.9,
  vary: 0.3,
});

/** Counted the dead of this place until there was nobody left who could count him. */
function tombCaster(): Sculpt {
  const s = new Sculptor();
  arms(s, P, GRAVE_SKIN, 0.68, 1.14, (x, y, z) => fbm(x * 18, y * 10, z * 18, 3) * 0.005);

  s.layer(HABIT, {
    weights: (x, y) => {
      const up = smoothstep(1.16, 1.3, y);
      const mid = smoothstep(1.0, 1.14, y) * (1 - up);
      const w = smoothstep(0, 0.14, abs(x)) * smoothstep(0.98, 0.5, y) * 0.7;
      const knee = smoothstep(0.6, 0.3, y) * 0.5;
      const n = x > 0 ? 'L' : 'R';
      return [
        ['chest', up],
        ['spine', mid],
        ['hips', max(0, 1 - up - mid - w)],
        [`leg${n}`, w * (1 - knee)],
        [`knee${n}`, w * knee],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const low = max(0, 1.1 - y);
        const rx = y > 1.1 ? 0.17 : 0.166 + low * 0.2;
        const rz = y > 1.1 ? 0.124 : 0.13 + low * 0.2;
        const zz = z + low * low * 0.07;
        const a = atan2(x, zz);
        const folds = (sin(a * 12 + 1) * 0.015 + sin(a * 5 + 2) * 0.014) * smoothstep(1.12, 0.5, y);
        const d = (hypot(x / rx, zz / rz) - 1) * rz + folds + max(0, y - 1.45) * 0.7;
        return max(abs(d) - 0.0115, y - 1.56, 0.025 + noise3(x * 11, 2, z * 11) * 0.03 - y) * 0.66;
      },
      [0, 0.8, -0.02],
      0.86,
    ),
    'hips',
    0,
  );
  // Wide sleeves that end in a point
  const sleeves = s.layer(HABIT, {
    relief: (x, y, z) => sin(y * 38 + x * 18) * 0.0036 + noise3(x * 12, y * 12, z * 12) * 0.006,
    reliefMax: 0.009,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const m = add(mix(e, h, 0.66), [0, -0.05, -0.03]);
    sleeves
      .add(shell(capsule(a, e, 0.085, 0.076), 0.01), `arm${tag}`, 0.02)
      .add(shell(capsule(e, m, 0.075, 0.12), 0.0105), `elbow${tag}`, 0.03)
      .cut(sphere(add(mix(m, h, 0.6), [0, -0.03, 0]), 0.115));
  }
  // ---- A stole with the names of the dead, down to the knees
  s.layer(STOLE, {
    relief: (x, y) =>
      abs(sin(y * 62)) > 0.55 && noise3(x * 34, Math.floor((y * 62) / PI) * 3.3, 2) > -0.1 ? 0.0035 : 0,
    reliefMax: 0.004,
    weights: (_x, y) => {
      const up = smoothstep(1.12, 1.26, y);
      return [
        ['chest', up],
        ['hips', 1 - up],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const low = max(0, 1.1 - y);
        const front = 0.146 + low * 0.19 - (y > 1.1 ? (y - 1.1) * 0.05 : 0);
        const across = abs(x) - 0.098 - low * 0.03;
        return max(abs(z - front - 0.012) - 0.0115, across, y - 1.47, 0.4 - abs(x) * 0.8 - y) * 0.7;
      },
      [0, 0.92, 0.2],
      0.64,
    ),
    'hips',
    0,
  );
  s.layer(vary(VIOLET, { glow: 0.9 }), { bone: 'hips', stiff: true }).add(
    place(thornCross(0.062, 0.0095), [0, 0.72, 0.246], [-0.2, 0, 0]),
    'hips',
    0,
  );
  // ---- Collar of silver plates
  const silver = s.layer(TARNISH, { bone: 'chest', stiff: true });
  silver.add(place(torus([0, 0, 0], 0.142, 0.022), [0, 1.49, 0], [0.12, 0, 0]), 'chest', 0);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    silver.add(
      place(
        extrude(
          [
            [-0.036, 0.02],
            [0.036, 0.02],
            [0.028, -0.07],
            [0, -0.11],
            [-0.028, -0.07],
          ],
          0.008,
          0.004,
        ),
        [sin(a) * 0.17, 1.465, Math.cos(a) * 0.15],
        [-0.5, a, 0],
      ),
      'chest',
      0,
    );
  }
  // ---- The stone in his left shoulder is still growing
  const grown = s.layer(vary(VIOLET, { glow: 0.75 }), { stiff: true });
  const a = P.arm;
  for (const [x, y, z, rx, rz, r, h] of [
    [0.02, 0.05, 0, -0.1, -0.35, 0.05, 0.31],
    [0.075, 0.03, 0.03, 0.4, -0.85, 0.038, 0.22],
    [0.05, 0.03, -0.06, -0.75, -0.5, 0.04, 0.25],
    [-0.035, 0.05, -0.05, -0.5, 0.15, 0.03, 0.2],
    [0.1, -0.02, -0.01, 0, -1.35, 0.03, 0.16],
  ])
    grown.add(place(facets(r, h, 6, x * 90), add(a, [x, y, z]), [rx, 0.3, rz]), 'armL', 0);
  grown.add(place(facets(0.026, 0.15, 5, 7), [-0.09, 1.42, -0.12], [-1, 0, 0.4]), 'chest', 0);
  grown.add(place(facets(0.022, 0.11, 5, 8), [0.03, 1.34, -0.13], [-1.2, 0, -0.2]), 'chest', 0);

  // ---- A mask without a mouth under a mitre
  const H = P.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  const mask = deathMask(1.32);
  const m = at(0, 0.1, 0.098);
  s.layer(GRAVE_SKIN, { bone: 'head', stiff: true })
    .add(capsule([0, 1.47, 0.0], at(0, 0.02, 0), 0.05, 0.046), 'chest', 0.02)
    .add(ellipsoid(at(0, 0.09, 0), [0.088, 0.115, 0.1]), 'head', 0.03);
  const face = s.layer(vary(PALE, { detail: 'skin', rough: 0.45 }), { bone: 'head', stiff: true });
  face.add(place(mask.face, m), 'head', 0);
  for (const h of mask.holes) face.cut(place(h, m));
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid(add(m, [0, -0.02, -0.036]), [0.08, 0.1, 0.034]),
    'head',
    0,
  );
  const eyes = s.layer(STARE, { bone: 'head', stiff: true });
  for (const h of mask.eyes) eyes.add(place(h, m), 'head', 0);
  // Three tears of violet
  for (const k of [-1, 0, 1])
    eyes.add(sphere(add(m, [k * 0.02, 0.075 - abs(k) * 0.008, 0.03]), 0.007), 'head', 0);
  /** One stiff plate before the forehead and one behind it, like bishops wear them. */
  const plate: (readonly [number, number])[] = [
    [-0.098, 0],
    [0.098, 0],
    [0.136, 0.2],
    [0, 0.43],
    [-0.136, 0.2],
  ];
  const mitre = s.layer(HABIT, { bone: 'head', stiff: true });
  const rim = s.layer(TARNISH, { bone: 'head', stiff: true });
  for (const k of [1, -1]) {
    const [foot, lean]: [V3, V3] = [at(0, 0.17, k * 0.05 - 0.012), [k * 0.16 - 0.1, 0, 0]];
    mitre.add(place(extrude(plate, 0.02, 0.012), foot, lean), 'head', 0.03);
    for (const i of [1, 2, 3, 4]) {
      const [p, q] = [plate[i], plate[(i + 1) % 5]];
      rim.add(place(capsule([p[0], p[1], 0], [q[0], q[1], 0], 0.0125, 0.0125), foot, lean), 'head', 0);
    }
  }
  // The space between the plates
  mitre.add(ellipsoid(at(0, 0.24, -0.012), [0.108, 0.17, 0.066]), 'head', 0.03);
  s.layer(vary(VIOLET, { glow: 1.1 }), { bone: 'head', stiff: true }).add(
    place(thornCross(0.075, 0.011), at(0, 0.38, 0.077), [0.06, 0, 0]),
    'head',
    0,
  );
  rim.add(place(torus([0, 0, 0], 0.108, 0.018), at(0, 0.18, -0.01), [-0.1, 0, 0]), 'head', 0);
  // Veil that covers the back of the head
  mitre.add(
    shape(
      (x, y, z) => {
        const t = max(0, H[1] + 0.18 - y);
        const zz = z - H[2] + 0.01 + t * 0.12;
        const d = hypot(x, zz) - 0.112 - t * 0.16 + sin(atan2(x, zz) * 9) * 0.008;
        return max(abs(d) - 0.0105, y - H[1] - 0.19, H[1] - 0.2 - y, zz + 0.012 - abs(x) * 0.25) * 0.72;
      },
      at(0, 0, -0.08),
      0.32,
    ),
    'head',
    0,
  );
  return {
    name: 'tombCaster',
    layers: s.layers,
    min: [-0.7, -0.02, -0.42],
    max: [0.7, 2.26, 0.44],
    cell: 0.0094,
    vertices: 9400,
    crowd: 0.4,
    rig: RIGS.tombCaster,
  };
}

/** One of the four that circle around him. The point is up. */
function tombShard(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(VIOLET, { glow: 1.7 }))
    .add(place(facets(0.062, 0.3, 6, 3), [0, 0.0, 0]), undefined, 0)
    .add(place(facets(0.06, 0.17, 6, 5), [0, -0.01, 0], [PI, 0, 0]), undefined, 0);
  s.layer(TARNISH)
    .add(place(torus([0, 0, 0], 0.062, 0.0125), [0, -0.015, 0]), undefined, 0)
    .add(box([0, -0.015, 0.06], [0.014, 0.02, 0.012], 0.004), undefined, 0);
  return {
    name: 'tombShard',
    layers: s.layers,
    min: [-0.1, -0.22, -0.1],
    max: [0.1, 0.34, 0.1],
    cell: 0.0066,
    vertices: 520,
  };
}

export const MODELS = { tombCaster, tombShard };
