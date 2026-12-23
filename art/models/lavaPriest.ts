import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { PRIEST, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, cylinder, ellipsoid, place, shape, shell, sphere, torus } from '../../src/shared/sdf.ts';
import { arms, side } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { CHARRED, COPPER, flame, HOT, MELT, SCALED_IRON } from '../parts/lava.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
const P = PRIEST;

/** Pale ash above, black below, and a hem that never stopped burning. */
const gown = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 6, y * 3, z * 6, 3) + 0.5, 0, 1);
    const cloth = blend(blend(hex('#6d6157'), hex('#9d8f80'), t), hex('#1f1815'), smoothstep(0.72, 0.28, y));
    return blend(cloth, hex('#ff5410'), smoothstep(0.24, 0.06, y + noise3(x * 13, y * 13, z * 13) * 0.12));
  },
  { rough: 0.95, detail: 'cloth', edge: hex('#d8c8b4'), wear: 0.45, crease: 0.85, vary: 0.35, glow: 0.018 },
);
const stole = vary(M.redCloth, { color: hex('#6b1410'), edge: hex('#d06a3a') });

/** Prayed to the fire until it answered. */
function lavaPriest(): Sculpt {
  const s = new Sculptor();
  const dry = (x: number, y: number, z: number): number => fbm(x * 20, y * 11, z * 20, 3) * 0.006;
  arms(s, P, CHARRED, 0.66, 1.2, dry);

  // ---- A gown with a train
  s.layer(gown, {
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
        const zz = z + low * low * 0.16;
        const rx = y > 1.1 ? 0.16 : 0.158 + low * 0.235;
        const rz = y > 1.1 ? 0.118 : 0.124 + low * 0.25;
        const a = atan2(x, zz);
        const folds = (sin(a * 10 + y * 2) * 0.017 + sin(a * 4 + 2) * 0.016) * smoothstep(1.12, 0.55, y);
        const d = (hypot(x / rx, zz / rz) - 1) * rz + folds + max(0, y - 1.44) * 0.7;
        const hem = 0.035 + abs(sin(a * 6.5)) * 0.07 + noise3(x * 11, 2, z * 11) * 0.05;
        return max(abs(d) - 0.0115, y - 1.56, hem - y) * 0.66;
      },
      [0, 0.8, -0.05],
      0.86,
    ),
    'hips',
    0,
  );
  // Sleeves like bells
  const sleeves = s.layer(gown, {
    relief: (x, y, z) => sin(y * 40 + x * 18) * 0.0036 + noise3(x * 12, y * 12, z * 12) * 0.006,
    reliefMax: 0.009,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const m: V3 = [
      e[0] + (h[0] - e[0]) * 0.62,
      e[1] + (h[1] - e[1]) * 0.62 - 0.05,
      e[2] + (h[2] - e[2]) * 0.6 - 0.03,
    ];
    sleeves
      .add(shell(capsule(a, e, 0.082, 0.078), 0.01), `arm${tag}`, 0.02)
      .add(shell(capsule(e, m, 0.077, 0.135), 0.011), `elbow${tag}`, 0.03);
    sleeves.cut(
      sphere(
        [m[0] + (h[0] - m[0]) * 0.62, m[1] + (h[1] - m[1]) * 0.62 - 0.03, m[2] + (h[2] - m[2]) * 0.62],
        0.13,
      ),
    );
  }
  // ---- A stole of red cloth with copper seals, and a collar like a sun
  const band = s.layer(stole, {
    weights: (_x, y) => {
      const up = smoothstep(1.12, 1.26, y);
      return [
        ['chest', up],
        ['hips', 1 - up],
      ];
    },
  });
  const seals = s.layer(COPPER, { stiff: true });
  for (const k of [-1, 1]) {
    band.add(
      shape(
        (x, y, z) => {
          const low = max(0, 1.1 - y);
          const front = 0.142 + low * 0.225 - (y > 1.1 ? (y - 1.1) * 0.05 : 0);
          return (
            max(
              abs(z - front - 0.012) - 0.012,
              abs(x * k - 0.075 - low * 0.07) - 0.042,
              y - 1.5,
              0.42 + abs(x * k - 0.075) * 0.7 - y,
            ) * 0.7
          );
        },
        [0.08 * k, 0.95, 0.2],
        0.6,
      ),
      'hips',
      0,
    );
    for (const [y, bone] of [
      [1.28, 'chest'],
      [0.92, 'hips'],
      [0.62, 'hips'],
    ] as const) {
      const low = max(0, 1.1 - y);
      seals.add(
        place(
          cylinder([0, 0, 0], 0.036, 0.012, 0.004),
          [(0.075 + low * 0.07) * k, y, 0.165 + low * 0.225],
          [PI / 2, 0, 0],
        ),
        bone,
        0,
      );
    }
  }
  seals.add(torus([0, 1.1, 0], 0.158, 0.021), 'spine', 0);
  const rays = s.layer(COPPER, { bone: 'chest', stiff: true });
  rays.add(place(torus([0, 0, 0], 0.13, 0.026), [0, 1.5, -0.01], [0.12, 0, 0]), 'chest', 0);
  for (let i = 0; i < 13; i++) {
    const a = PI + ((i - 6) / 13) * PI * 1.62;
    const long = i % 2 ? 0.2 : 0.29;
    const [x, z] = [sin(a), cos(a)];
    rays.add(
      capsule(
        [x * 0.12, 1.5, z * 0.12 - 0.01],
        [x * (0.12 + long * 0.72), 1.5 + long * 0.78, z * (0.12 + long * 0.62)],
        0.019,
        0.003,
      ),
      'chest',
      0.006,
    );
  }

  // ---- A skull of ash under a crown that is a brazier
  const H = P.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  s.layer(vary(CHARRED, { color: hex('#8c8076'), edge: hex('#e6dccd') }), {
    bone: 'head',
    stiff: true,
    relief: dry,
    reliefMax: 0.006,
  })
    .add(ellipsoid(at(0, 0.1, 0), [0.09, 0.1, 0.105]), 'head', 0.03)
    .add(ellipsoid(at(0, 0.02, 0.045), [0.058, 0.066, 0.066]), 'head', 0.03)
    .add(capsule(at(-0.06, 0.112, 0.082), at(0.06, 0.112, 0.082), 0.02), 'head', 0.015)
    .cut(ellipsoid(at(0.038, 0.078, 0.105), [0.027, 0.024, 0.036]))
    .cut(ellipsoid(at(-0.038, 0.078, 0.105), [0.027, 0.024, 0.036]))
    .cut(ellipsoid(at(0, 0.036, 0.115), [0.012, 0.02, 0.03]))
    .cut(ellipsoid(at(0, -0.018, 0.115), [0.036, 0.011, 0.035]));
  s.layer(HOT, { bone: 'head', stiff: true }).add(
    ellipsoid(at(0, 0.02, 0.055), [0.044, 0.056, 0.044]),
    'head',
    0,
  );
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere(at(0.038, 0.078, 0.082), 0.02), 'head', 0)
    .add(sphere(at(-0.038, 0.078, 0.082), 0.02), 'head', 0);
  // Cowl
  s.layer(gown, { bone: 'head', stiff: true }).add(
    shape(
      (x, y, z) => {
        const py = y - H[1] - 0.06;
        const pz = z - H[2] + 0.015;
        const d = abs(hypot(x / 1.0, py / 1.28, pz / 1.05) - 0.122) - 0.011;
        return (
          max(
            d,
            pz * 0.9 + 0.12 - abs(x) * 0.6 > 0 && pz > 0.03 ? 0.075 - abs(x) + pz * 0.1 : -1,
            y - H[1] - 0.17,
          ) * 0.75
        );
      },
      at(0, 0.05, -0.01),
      0.2,
    ),
    'head',
    0,
  );
  const basket = s.layer(SCALED_IRON, { bone: 'head', stiff: true });
  basket
    .add(place(torus([0, 0, 0], 0.112, 0.018), at(0, 0.165, -0.005), [-0.06, 0, 0]), 'head', 0)
    .add(place(torus([0, 0, 0], 0.142, 0.014), at(0, 0.31, -0.02), [-0.06, 0, 0]), 'head', 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.2;
    const [x, z] = [sin(a), cos(a)];
    const tall = i % 2 ? 0.36 : 0.45;
    basket
      .add(
        capsule(at(x * 0.112, 0.16, z * 0.112), at(x * 0.144, 0.31, z * 0.144 - 0.02), 0.012),
        'head',
        0.006,
      )
      .add(
        capsule(at(x * 0.144, 0.31, z * 0.144 - 0.02), at(x * 0.17, tall, z * 0.17 - 0.025), 0.012, 0.003),
        'head',
        0.006,
      );
  }
  s.layer(vary(MELT, { glow: 0.7 }), { bone: 'head', stiff: true })
    .add(ellipsoid(at(0, 0.21, -0.01), [0.098, 0.06, 0.098]), 'head', 0.02)
    .add(place(flame(0.075, 0.36, 1), at(0, 0.22, -0.01), [-0.08, 0, 0.04]), 'head', 0.02)
    .add(place(flame(0.046, 0.24, 2), at(0.06, 0.22, 0.01), [0.06, 0, -0.24]), 'head', 0.02)
    .add(place(flame(0.046, 0.22, 3), at(-0.06, 0.22, -0.03), [-0.2, 0, 0.26]), 'head', 0.02);
  return {
    name: 'lavaPriest',
    layers: s.layers,
    min: [-0.72, -0.02, -0.62],
    max: [0.72, 2.24, 0.56],
    cell: 0.0096,
    vertices: 9800,
    crowd: 0.42,
    rig: RIGS.lavaPriest,
  };
}

/** A pole with a bowl of embers. The grip is at the origin, the bowl is up. */
function lavaCenser(): Sculpt {
  const s = new Sculptor();
  s.layer(SCALED_IRON, { relief: (x, y, z) => fbm(x * 26, y * 6, z * 26, 2) * 0.003, reliefMax: 0.004 })
    .add(capsule([0, -0.78, 0], [0, 0.72, 0], 0.0175))
    .add(capsule([0, -0.8, 0], [0, -0.92, 0], 0.022, 0.004))
    .add(torus([0, 0.7, 0], 0.03, 0.013))
    .add(torus([0, -0.22, 0], 0.022, 0.009))
    .add(torus([0, 0.24, 0], 0.022, 0.009));
  // A sun of copper that holds the bowl
  const sun = s.layer(COPPER);
  sun.add(
    shape(
      (x, y, z) => {
        const py = y - 0.86;
        const d = hypot(x, py, z) - 0.125;
        return max(abs(d) - 0.012, py - 0.035) * 0.9;
      },
      [0, 0.84, 0],
      0.15,
    ),
  );
  sun.add(torus([0, 0.892, 0], 0.122, 0.015));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const long = i % 2 ? 0.09 : 0.15;
    sun.add(
      capsule(
        [sin(a) * 0.12, 0.88, cos(a) * 0.12],
        [sin(a) * (0.13 + long), 0.9 + long * 0.75, cos(a) * (0.13 + long)],
        0.0155,
        0.003,
      ),
      undefined,
      0.008,
    );
  }
  s.layer(vary(MELT, { glow: 0.7 }))
    .add(ellipsoid([0, 0.875, 0], [0.108, 0.05, 0.108]), undefined, 0.02)
    .add(place(flame(0.055, 0.22, 4), [0, 0.89, 0]), undefined, 0.02)
    .add(place(flame(0.034, 0.15, 6), [0.045, 0.89, 0.02], [0.1, 0, -0.25]), undefined, 0.02)
    .add(place(flame(0.034, 0.14, 7), [-0.04, 0.89, -0.025], [-0.2, 0, 0.25]), undefined, 0.02);
  s.layer(stole).add(
    shape(
      (x, y, z) =>
        max(
          abs(z - sin(y * 13) * 0.02) - 0.006,
          abs(x - 0.03 - (0.7 - y) * 0.12) - 0.026 + (0.7 - y) * 0.02,
          y - 0.7,
          0.36 - y,
        ) * 0.75,
      [0.05, 0.53, 0],
      0.22,
    ),
  );
  return {
    name: 'lavaCenser',
    layers: s.layers,
    min: [-0.3, -0.96, -0.3],
    max: [0.3, 1.18, 0.3],
    cell: 0.0088,
    vertices: 3200,
    crowd: 0.4,
  };
}

export const MODELS = { lavaPriest, lavaCenser };
