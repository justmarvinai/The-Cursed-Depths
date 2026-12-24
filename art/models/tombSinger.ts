import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, SINGER, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, shape, sphere, torus } from '../../src/shared/sdf.ts';
import { add, limb, side } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { GRAVE_SKIN, STARE, TARNISH, VIOLET } from '../parts/tomb.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
const P = SINGER;

/** Lace that was white on the day of the funeral. */
const VEIL = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 7, y * 3, z * 7, 3) + 0.5, 0, 1);
    return blend(
      blend(hex('#8f8893'), hex('#cfc7c6'), t),
      hex('#4a3b66'),
      smoothstep(0.55, 0.05, y + noise3(x * 9, y * 9, z * 9) * 0.15) * 0.85,
    );
  },
  { rough: 0.95, detail: 'cloth', edge: hex('#f4eef0'), wear: 0.5, crease: 0.95, vary: 0.25, glow: 0.01 },
);
const DRESS = material('#2a2338', {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#6c5f8a'),
  wear: 0.4,
  crease: 0.85,
  vary: 0.35,
});

/** Sang at every funeral, and then there was nobody left to sing at hers. */
function tombSinger(): Sculpt {
  const s = new Sculptor();
  // ---- Thin arms in black gloves with long fingers
  const glove = s.layer(DRESS, {
    relief: (x, y, z) => fbm(x * 24, y * 12, z * 24, 2) * 0.003,
    reliefMax: 0.004,
  });
  const nails = s.layer(vary(VIOLET, { glow: 1.6 }), { stiff: true });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    glove.add(sphere(a, 0.058), `arm${tag}`, 0.03);
    for (const l of limb(a, e, 0.046, 0.042, 0.03)) glove.add(l, `arm${tag}`, 0.02);
    for (const l of limb(e, h, 0.031, 0.036, 0.022)) glove.add(l, `elbow${tag}`, 0.02);
    glove.add(ellipsoid(add(h, [0.012 * k, -0.038, 0.01]), [0.026, 0.046, 0.038]), `hand${tag}`, 0.015);
    for (let i = 0; i < 4; i++) {
      const from = add(h, [0.018 * k, -0.07, -0.022 + i * 0.021]);
      const mid = add(from, [0.02 * k, -0.07, 0.008 + i * 0.006]);
      const tip = add(mid, [-0.008 * k, -0.075, 0.014]);
      glove
        .add(capsule(from, mid, 0.0125, 0.0105), `hand${tag}`, 0.008)
        .add(capsule(mid, tip, 0.0105, 0.006), `hand${tag}`, 0.006);
      nails.add(sphere(tip, 0.0095), `hand${tag}`, 0);
    }
    glove.add(
      capsule(add(h, [0, -0.03, 0.03]), add(h, [-0.004 * k, -0.095, 0.08]), 0.012, 0.007),
      `hand${tag}`,
      0.01,
    );
  }
  // ---- Dress: narrow above, a wide train below
  s.layer(DRESS, {
    weights: (_x, y) => {
      const up = smoothstep(1.06, 1.18, y);
      const mid = smoothstep(0.94, 1.06, y) * (1 - up);
      return [
        ['chest', up],
        ['spine', mid],
        ['hips', max(0, 1 - up - mid)],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const low = max(0, 1.12 - y);
        const zz = z + low * low * 0.22;
        const chest = smoothstep(1.14, 1.32, y);
        const rx = 0.104 + low * 0.3 + chest * 0.062;
        const rz = 0.086 + low * 0.3 + chest * 0.034;
        const a = atan2(x, zz);
        const folds = (sin(a * 13) * 0.014 + sin(a * 5 + 1) * 0.014) * smoothstep(1.05, 0.4, y);
        const d = (hypot(x / rx, zz / rz) - 1) * rz + folds + max(0, y - 1.44) * 0.8;
        return max(y > 1.0 ? d : abs(d) - 0.012, y - 1.56, 0.03 + noise3(x * 9, 2, z * 9) * 0.05 - y) * 0.6;
      },
      [0, 0.78, -0.1],
      0.92,
    ),
    'hips',
    0,
  );
  // ---- Head: only the mouth is not covered. It is always open.
  const H = P.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  s.layer(GRAVE_SKIN, { bone: 'head', stiff: true })
    .add(capsule([0, 1.47, 0], at(0, 0.03, 0.005), 0.034, 0.032), 'chest', 0.02)
    .add(ellipsoid(at(0, 0.115, 0.01), [0.078, 0.098, 0.09]), 'head', 0.02)
    .add(ellipsoid(at(0, 0.015, 0.045), [0.046, 0.056, 0.046]), 'head', 0.035)
    .add(capsule(at(0, 0.11, 0.092), at(0, 0.075, 0.108), 0.009, 0.012), 'head', 0.012)
    .cut(ellipsoid(at(0, 0.022, 0.09), [0.02, 0.031, 0.04]));
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid(at(0, 0.03, 0.045), [0.03, 0.042, 0.034]),
    'head',
    0,
  );
  s.layer(vary(STARE, { glow: 2 }), { bone: 'head', stiff: true }).add(
    ellipsoid(at(0, 0.02, 0.058), [0.016, 0.022, 0.012]),
    'head',
    0,
  );
  // The veil lies over the eyes and falls down to the hips
  const veil = s.layer(VEIL, {
    weights: (_x, y) => {
      const head = smoothstep(1.44, 1.6, y);
      const chest = smoothstep(0.9, 1.3, y) * (1 - head);
      return [
        ['head', head],
        ['chest', chest],
        ['hips', max(0, 1 - head - chest)],
      ];
    },
  });
  veil.add(
    shape(
      (x, y, z) => {
        const t = max(0, H[1] + 0.13 - y);
        const back = t * t * 0.2 + t * 0.05;
        const zz = z - H[2] + back;
        const a = atan2(x, zz);
        const wide = 0.1 + t * 0.21 + smoothstep(0.1, 0.3, t) * 0.055;
        const folds = (sin(a * 11 + y * 2) * 0.012 + sin(a * 4) * 0.012) * smoothstep(0.05, 0.6, t);
        const round =
          y > H[1] + 0.13
            ? hypot(x, zz * 0.96, (y - H[1] - 0.13) * 1.1) - 0.1
            : hypot(x, zz * 0.96) - wide + folds;
        // In front it ends above the mouth, at the sides it opens for the arms.
        const front =
          zz > 0 ? (abs(a) < 1.02 + t * 0.35 ? H[1] + 0.062 + abs(sin(a * 6)) * 0.012 - y : -1) : -1;
        const hem = 0.34 + abs(sin(a * 4.5)) * 0.14 + noise3(x * 12, 4, z * 12) * 0.06 - y;
        return max(abs(round) - 0.0115, front, hem) * 0.62;
      },
      [0, 1.1, -0.15],
      0.86,
    ),
    'head',
    0,
  );
  // ---- A halo of silver thorns, like the saints on the walls
  const halo = s.layer(TARNISH, { bone: 'head', stiff: true });
  const hub = at(0, 0.16, -0.1);
  halo.add(place(torus([0, 0, 0], 0.2, 0.0125), hub, [PI / 2 - 0.12, 0, 0]), 'head', 0);
  for (let i = 0; i < 13; i++) {
    const w = ((i - 6) / 13) * PI * 1.7;
    const long = i % 2 ? 0.11 : 0.19;
    halo.add(
      capsule(
        add(hub, [sin(w) * 0.2, cos(w) * 0.2, 0]),
        add(hub, [sin(w) * (0.2 + long), cos(w) * (0.2 + long), -0.03]),
        0.0125,
        0.002,
      ),
      'head',
      0.005,
    );
  }
  const drops = s.layer(vary(VIOLET, { glow: 1.2 }), { bone: 'head', stiff: true });
  for (let i = 0; i < 5; i++) {
    const w = (i - 2) * 0.42;
    drops.add(sphere(at(sin(w) * 0.108, 0.155 - abs(i - 2) * 0.002, cos(w) * 0.108), 0.0105), 'head', 0);
  }
  return {
    name: 'tombSinger',
    layers: s.layers,
    min: [-0.62, -0.02, -0.72],
    max: [0.62, 2.2, 0.46],
    cell: 0.0092,
    vertices: 9000,
    crowd: 0.42,
    rig: RIGS.tombSinger,
  };
}

export const MODELS = { tombSinger };
