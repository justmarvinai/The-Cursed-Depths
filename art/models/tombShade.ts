import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, SHADE } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, shape, sphere } from '../../src/shared/sdf.ts';
import { add, limb, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { GLOOM, STARE } from '../parts/tomb.ts';

const { abs, atan2, hypot, max, sin } = Math;
const P = SHADE;

const CLAW = vary(GLOOM, { color: hex('#17111f'), edge: hex('#c9a8ff'), rough: 0.25, wear: 1 });

/** Everybody has one. This one has lost its owner. */
function tombShade(): Sculpt {
  const s = new Sculptor();
  const smoke = (x: number, y: number, z: number): number =>
    fbm(x * 13, y * 6, z * 13, 3) * 0.014 + sin(y * 30 + x * 14 + noise3(x * 6, y * 6, z * 6) * 4) * 0.004;
  const body = s.layer(GLOOM, { relief: smoke, reliefMax: 0.02 });
  body
    .add(ellipsoid([0, 1.38, -0.01], [0.17, 0.2, 0.118]), 'chest', 0.05)
    .add(ellipsoid([0, 1.14, 0], [0.108, 0.17, 0.088]), 'spine', 0.09)
    .add(capsule([-0.18, 1.525, -0.015], [0.18, 1.525, -0.015], 0.062), 'chest', 0.07)
    .add(capsule([0, 1.52, 0.01], [0, 1.68, 0.07], 0.058, 0.05), 'chest', 0.05);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    for (const l of limb(a, e, 0.056, 0.05, 0.034)) body.add(l, `arm${tag}`, 0.04);
    for (const l of limb(e, h, 0.034, 0.046, 0.03)) body.add(l, `elbow${tag}`, 0.03);
    body.add(ellipsoid(add(h, [0.012 * k, -0.05, 0.012]), [0.032, 0.06, 0.05]), `hand${tag}`, 0.02);
    // Fingers like sickles
    const claw = s.layer(CLAW, { bone: `hand${tag}`, stiff: true });
    for (let i = 0; i < 4; i++) {
      const from = add(h, [0.018 * k, -0.09, -0.032 + i * 0.03]);
      const mid = add(from, [0.05 * k, -0.115, 0.012 + i * 0.012]);
      const tip = add(mid, [-0.022 * k, -0.175 + abs(i - 1.5) * 0.02, 0.05]);
      claw
        .add(capsule(from, mid, 0.0165, 0.013), `hand${tag}`, 0.008)
        .add(capsule(mid, tip, 0.013, 0.0018), `hand${tag}`, 0.008);
    }
    claw.add(
      capsule(add(h, [0, -0.04, 0.045]), add(h, [-0.03 * k, -0.17, 0.12]), 0.015, 0.002),
      `hand${tag}`,
      0.01,
    );
    // Tatters that hang from the arms
    body.add(
      shape(
        (x, y, z) => {
          const t = clamp((x * k - a[0] * k) / (h[0] * k - a[0] * k), 0, 1);
          const top = a[1] + (h[1] - a[1]) * t;
          const hang = 0.2 * (0.35 + abs(sin(x * 31 + k)) * 0.65) * (1 - t * 0.45);
          return (
            max(
              abs(z + 0.02 - sin(x * 16) * 0.02) - 0.011,
              y - top,
              top - hang - y,
              a[0] * k + 0.02 - x * k,
              x * k - h[0] * k + 0.03,
            ) * 0.5
          );
        },
        add(e, [0, -0.1, 0]),
        0.42,
      ),
      `elbow${tag}`,
      0.02,
    );
  }
  // ---- Below the waist it runs out into strips
  s.layer(GLOOM, {
    relief: (x, y, z) => smoke(x, y, z) * 0.5,
    reliefMax: 0.01,
    weights: (x, y) => {
      const up = smoothstep(1.0, 1.14, y);
      const low = smoothstep(0.85, 0.35, y) * smoothstep(0, 0.1, abs(x)) * 0.7;
      return [
        ['spine', up],
        ['hips', max(0, 1 - up - low)],
        [x > 0 ? 'legL' : 'legR', low],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const low = max(0, 1.1 - y);
        const zz = z + low * low * 0.22;
        const rx = 0.092 + low * 0.18;
        const rz = 0.07 + low * 0.175;
        const a = atan2(x, zz);
        const d =
          (hypot(x / rx, zz / rz) - 1) * rz +
          (sin(a * 7 + y * 5) * 0.022 + sin(a * 3 + y * 3) * 0.02) * smoothstep(1.05, 0.5, y);
        const strips = abs(sin(a * 4 + 0.6)) ** 0.6 * 0.62 + noise3(x * 10, 2, z * 10) * 0.08;
        return max(abs(d) - 0.0125, y - 1.14, 0.03 + strips - y) * 0.6;
      },
      [0, 0.6, -0.08],
      0.72,
    ),
    'hips',
    0.02,
  );
  // ---- A head without a face, drawn out to the back like smoke in the wind
  const H = P.head;
  const head = s.layer(GLOOM, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => smoke(x, y, z) * 0.35,
    reliefMax: 0.008,
  });
  head
    .add(ellipsoid([0, H[1] + 0.1, H[2] + 0.02], [0.08, 0.115, 0.1]), 'head', 0.03)
    .add(capsule([0, H[1] + 0.02, H[2] + 0.06], [0, H[1] - 0.05, H[2] + 0.09], 0.048, 0.022), 'head', 0.04);
  for (let i = 0; i < 5; i++) {
    const w = (i - 2) * 0.042;
    head.add(
      capsule(
        [w * 0.9, H[1] + 0.17 - abs(w) * 0.6, H[2] - 0.03],
        [w * 2.3, H[1] + 0.29 - abs(w) * 1.6 + (i % 2) * 0.05, H[2] - 0.27 - (i % 2) * 0.05],
        0.042,
        0.003,
      ),
      'head',
      0.04,
    );
  }
  const eyes = s.layer(vary(STARE, { glow: 6 }), { bone: 'head', stiff: true });
  for (const k of [-1, 1])
    eyes.add(
      place(
        ellipsoid([0, 0, 0], [0.026, 0.0085, 0.02]),
        [0.036 * k, H[1] + 0.105, H[2] + 0.108],
        [0, 0.4 * k, 0.42 * k],
      ),
      'head',
      0,
    );
  // Something beats where a heart should be.
  s.layer(vary(STARE, { glow: 2.4 }), { bone: 'chest', stiff: true }).add(
    sphere([0.025, 1.4, 0.096], 0.026),
    'chest',
    0,
  );
  return {
    name: 'tombShade',
    layers: s.layers,
    min: [-0.72, -0.02, -0.56],
    max: [0.72, 2.0, 0.34],
    cell: 0.0092,
    vertices: 7200,
    crowd: 0.4,
    rig: RIGS.tombShade,
  };
}

export const MODELS = { tombShade };
