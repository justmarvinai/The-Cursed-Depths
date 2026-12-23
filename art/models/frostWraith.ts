import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, WRAITH } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, shape, sphere, torus } from '../../src/shared/sdf.ts';
import { add, limb, mix, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets, ICE, icicle, LIT_ICE } from '../parts/frost.ts';

const { abs, atan2, hypot, max, sin, PI } = Math;
const P = WRAITH;

const veil = material(
  (_x, y) => {
    // The hem melts into light.
    const t = smoothstep(0.75, 0.1, y);
    return [0.2 + t * 0.3, 0.3 + t * 0.4, 0.4 + t * 0.44];
  },
  { rough: 0.8, detail: 'cloth', edge: hex('#e4f6ff'), wear: 0.7, crease: 0.8, vary: 0.4, glow: 0.012 },
);
const bones = vary(M.bone, { color: hex('#a9c6d6'), edge: hex('#ffffff'), glow: 0.02 });

/** Somebody's mother froze here with her arms open. She still wants to keep others from harm. */
function frostWraith(): Sculpt {
  const s = new Sculptor();

  // ---- Thin arms, hands with long fingers
  const flesh = s.layer(bones, {
    relief: (x, y, z) => fbm(x * 26, y * 10, z * 26, 3) * 0.005,
    reliefMax: 0.005,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    flesh.add(sphere(a, 0.052), `arm${tag}`, 0.03);
    for (const l of limb(a, e, 0.038, 0.036, 0.026)) flesh.add(l, `arm${tag}`, 0.02);
    for (const l of limb(e, h, 0.028, 0.033, 0.02)) flesh.add(l, `elbow${tag}`, 0.02);
    flesh.add(ellipsoid(add(h, [0.014 * k, -0.035, 0.01]), [0.026, 0.045, 0.036]), `hand${tag}`, 0.015);
    for (let i = 0; i < 4; i++) {
      const from = add(h, [0.02 * k, -0.065, -0.022 + i * 0.02]);
      const middle = add(from, [0.022 * k, -0.075, 0.008 + i * 0.008]);
      flesh
        .add(capsule(from, middle, 0.0125, 0.0105), `hand${tag}`, 0.008)
        .add(capsule(middle, add(middle, [-0.012 * k, -0.085, 0.016]), 0.0105, 0.003), `hand${tag}`, 0.006);
    }
    flesh.add(
      capsule(add(h, [0, -0.03, 0.03]), add(h, [0.0, -0.09, 0.085]), 0.012, 0.004),
      `hand${tag}`,
      0.01,
    );
    // Frozen rags hang from the arms
    const rag = s.layer(veil, { bone: `elbow${tag}`, stiff: true });
    rag.add(
      shape(
        (x, y, z) => {
          const t = max(0, e[1] + 0.02 - y);
          const c = mix(e, h, 0.25);
          const r = 0.052 + t * 0.12;
          const d =
            hypot((x - c[0]) / 0.7, z - c[2] + t * 0.12) - r + sin(atan2(x - c[0], z - c[2]) * 7) * 0.008;
          return (
            max(abs(d) - 0.009, y - e[1] - 0.04, e[1] - 0.34 + noise3(x * 22, 3, z * 22) * 0.09 - y) * 0.68
          );
        },
        add(e, [0.03 * k, -0.15, 0]),
        0.3,
      ),
      `elbow${tag}`,
      0,
    );
  }
  // ---- An open breast: ribs around a cold heart
  const cage = s.layer(bones, { bone: 'chest', stiff: true });
  cage.add(capsule([0, 1.12, -0.05], [0, 1.5, -0.035], 0.026, 0.022), 'chest', 0.01);
  for (let i = 0; i < 5; i++)
    cage.add(
      place(
        torus([0, 0, 0], 0.125 - abs(i - 1.5) * 0.012, 0.0125),
        [0, 1.41 - i * 0.062, 0.025],
        [0.3, 0, (i % 2) * 0.06],
      ),
      'chest',
      0.008,
    );
  cage.add(capsule([-0.17, 1.475, 0.02], [0.17, 1.475, 0.02], 0.024), 'chest', 0.03);
  s.layer(vary(LIT_ICE, { glow: 0.9 }), { bone: 'chest', stiff: true })
    .add(place(facets(0.055, 0.13, 6, 3), [0.01, 1.27, 0.03], [0.1, 0.4, 0.1]), 'chest', 0)
    .add(place(facets(0.04, 0.1, 5, 5), [0.01, 1.29, 0.03], [PI, 0.4, 0.2]), 'chest', 0);

  // ---- A gown that ends in tongues of frost, nobody inside
  const gown = shape(
    (x, y, z) => {
      const low = max(0, 1.12 - y);
      const flare = low < 0.45 ? low * 0.3 : 0.135 + (low - 0.45) * 0.1;
      const back = low * low * 0.34;
      const zz = z + back;
      const rx = 0.128 + flare;
      const rz = 0.105 + flare * 0.95;
      const a = atan2(x, zz);
      const folds = (sin(a * 9 + y * 3) * 0.017 + sin(a * 4 + 1) * 0.014) * smoothstep(1.12, 0.6, y);
      const d = (hypot(x / rx, zz / rz) - 1) * rz + folds;
      const tongues = abs(sin(a * 4.5)) ** 0.7 * 0.36 + noise3(x * 12, 2, z * 12) * 0.05;
      return max(abs(d) - 0.0105, y - 1.17, 0.16 + tongues - y) * 0.62;
    },
    [0, 0.66, -0.12],
    0.72,
  );
  s.layer(veil, {
    weights: (_x, y) => {
      const up = smoothstep(1.04, 1.16, y);
      const mid = smoothstep(0.92, 1.04, y) * (1 - up);
      return [
        ['chest', up],
        ['spine', mid],
        ['hips', max(0, 1 - up - mid)],
      ];
    },
  }).add(gown, 'hips', 0);
  // A torn shawl over the shoulders
  s.layer(veil, { bone: 'chest', stiff: true }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.53 - y);
        const a = atan2(x, z);
        const d =
          (hypot(x / 1.35, (z + t * 0.12) / 0.86) - 0.062 - t * 0.78) * 0.7 + sin(a * 8 + y * 10) * 0.007;
        const hem = 1.3 + abs(sin(a * 5)) * 0.07 - (z < 0 ? 0.1 : 0);
        return max(abs(d) - 0.01, y - 1.54, hem - y, z > 0 ? 0.085 - abs(x) : -1) * 0.7;
      },
      [0, 1.4, -0.03],
      0.42,
    ),
    'chest',
    0,
  );

  // ---- Head: a skull behind long frozen hair, a crown of icicles
  const H = P.head;
  const skull = s.layer(bones, { bone: 'head', stiff: true });
  skull
    .add(capsule([0, 1.49, 0.0], [0, 1.58, 0.03], 0.028), 'head', 0.02)
    .add(ellipsoid([0, H[1] + 0.12, H[2] + 0.01], [0.084, 0.1, 0.1]), 'head', 0.02)
    .add(ellipsoid([0, H[1] + 0.03, H[2] + 0.055], [0.05, 0.052, 0.05]), 'head', 0.03)
    .cut(ellipsoid([0.034, H[1] + 0.105, H[2] + 0.105], [0.025, 0.03, 0.032]))
    .cut(ellipsoid([-0.034, H[1] + 0.105, H[2] + 0.105], [0.025, 0.03, 0.032]))
    .cut(ellipsoid([0, H[1] + 0.012, H[2] + 0.11], [0.022, 0.038, 0.03]));
  s.layer(vary(M.black, { color: [0.02, 0.05, 0.085] }), { bone: 'head', stiff: true }).add(
    ellipsoid([0, H[1] + 0.07, H[2] + 0.04], [0.06, 0.09, 0.055]),
    'head',
    0,
  );
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.034, H[1] + 0.105, H[2] + 0.088], 0.0165), 'head', 0)
    .add(sphere([-0.034, H[1] + 0.105, H[2] + 0.088], 0.0165), 'head', 0);
  const hair = shape(
    (x, y, z) => {
      const t = max(0, H[1] + 0.16 - y);
      const zz = z - H[2] + 0.02 + t * 0.2;
      const a = atan2(x, zz);
      const r = 0.1 + t * 0.16;
      const d = hypot(x, zz * 0.95) - r + abs(sin(a * 13 + y * 7)) * 0.013;
      const face = zz > 0 ? 0.62 - abs(a) : -1;
      const end = H[1] - 0.36 + abs(sin(a * 6.5)) * 0.15;
      const dome =
        y > H[1] + 0.14 ? hypot(x, zz * 0.95, y - H[1] - 0.14) - 0.108 + abs(sin(a * 13)) * 0.01 : d;
      return max(abs(dome) - 0.0125, end - y, face * 0.1) * 0.66;
    },
    [0, H[1], H[2] - 0.05],
    0.46,
  );
  s.layer(vary(veil, { color: hex('#c3dbe8'), detail: 'wood', glow: 0.01 }), {
    bone: 'head',
    stiff: true,
  }).add(hair, 'head', 0);
  const crown = s.layer(LIT_ICE, { bone: 'head', stiff: true });
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.52;
    const tall = 0.24 - abs(i - 4) * 0.032;
    crown.add(
      place(
        facets(0.018, tall, 5, i),
        [sin(a) * 0.1, H[1] + 0.19 - abs(i - 4) * 0.004, H[2] - 0.01 + Math.cos(a) * 0.09],
        [Math.cos(a) * 0.32 - 0.2, 0, -sin(a) * 0.55],
      ),
      'head',
      0,
    );
  }
  crown.add(
    place(torus([0, 0, 0], 0.104, 0.014), [0, H[1] + 0.185, H[2] - 0.005], [0.08, 0, 0]),
    'head',
    0.01,
  );
  const drops = s.layer(ICE, { bone: 'chest', stiff: true });
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++)
      drops.add(
        place(icicle(0.013, 0.12 - i * 0.02, i + k), [k * (0.12 + i * 0.045), 1.455, 0.03], [PI, 0, 0]),
        'chest',
        0,
      );
  return {
    name: 'frostWraith',
    layers: s.layers,
    min: [-0.66, 0.02, -0.62],
    max: [0.66, 2.1, 0.32],
    cell: 0.0088,
    vertices: 9000,
    crowd: 0.4,
    rig: RIGS.frostWraith,
  };
}

/** A splinter that circles around her. */
function frostShard(): Sculpt {
  const s = new Sculptor();
  s.layer(LIT_ICE)
    .add(place(facets(0.05, 0.2, 6, 3), [0, 0.01, 0]))
    .add(place(facets(0.048, 0.15, 6, 5), [0, -0.01, 0], [PI, 0, 0]));
  return {
    name: 'frostShard',
    layers: s.layers,
    min: [-0.07, -0.2, -0.07],
    max: [0.07, 0.24, 0.07],
    cell: 0.0065,
    vertices: 420,
  };
}

export const MODELS = { frostWraith, frostShard };
