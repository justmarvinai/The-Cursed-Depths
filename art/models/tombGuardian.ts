import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { GUARDIAN, RIGS } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  extrude,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, limb, mix, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets } from '../parts/frost.ts';
import { ONYX, PALE, POLISHED, STARE, TARNISH, thornCross, VIOLET, worn } from '../parts/tomb.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
const P = GUARDIAN;

/** A knight of stone. The sculptor gave him everything except a way to rest. */
function tombGuardian(): Sculpt {
  const s = new Sculptor();
  const cracked = (x: number, y: number, z: number): number =>
    fbm(x * 11, y * 11, z * 11, 3) * 0.009 + max(0, 1 - abs(noise3(x * 4.4, y * 4.4, z * 4.4)) * 26) * 0.012;
  const rough = { relief: cracked, reliefMax: 0.021 };
  // ---- Body below the armour: dark joints of black stone
  const core = s.layer(ONYX);
  core
    .add(ellipsoid([0, 1.36, 0], [0.25, 0.2, 0.17]), 'chest', 0.05)
    .add(ellipsoid([0, 1.12, 0], [0.19, 0.17, 0.145]), 'spine', 0.08)
    .add(ellipsoid([0, 0.97, 0], [0.2, 0.12, 0.155]), 'hips', 0.06)
    .add(capsule([0, 1.5, 0.01], [0, 1.68, 0.05], 0.085, 0.07), 'chest', 0.04);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const [l, n, f] = [side(k, P.leg), side(k, P.knee), side(k, P.foot)];
    for (const c of limb(a, e, 0.1, 0.1, 0.07)) core.add(c, `arm${tag}`, 0.04);
    for (const c of limb(e, h, 0.07, 0.08, 0.055)) core.add(c, `elbow${tag}`, 0.03);
    for (const c of limb(l, n, 0.125, 0.12, 0.085)) core.add(c, `leg${tag}`, 0.05);
    for (const c of limb(n, f, 0.085, 0.09, 0.07)) core.add(c, `knee${tag}`, 0.03);
  }
  const stone = s.layer(PALE, { ...rough, stiff: true });
  // ---- Breastplate carved as one block, with the sign on it
  stone
    .add(
      shape(
        (x, y, z) => {
          const t = smoothstep(1.52, 1.1, y);
          const rx = 0.292 - t * 0.075;
          const rz = 0.212 - t * 0.04;
          const ridge = z > 0 ? max(0, 1 - abs(x) / 0.05) * 0.018 : 0;
          const d = (hypot(x / rx, (z - 0.005) / rz) - 1) * rz - ridge + max(0, y - 1.47) * 0.6;
          return max(d, y - 1.6, 1.13 + abs(x) * 0.2 - y) * 0.78;
        },
        [0, 1.36, 0],
        0.4,
      ),
      'chest',
      0,
    )
    .add(place(torus([0, 0, 0], 0.15, 0.036), [0, 1.565, 0.015], [0.14, 0, 0]), 'chest', 0.01);
  s.layer(vary(VIOLET, { glow: 1.3 }), { bone: 'chest', stiff: true }).add(
    place(thornCross(0.098, 0.0125), [0, 1.375, 0.24], [-0.1, 0, 0]),
    'chest',
    0,
  );
  // Belly in rings
  for (let i = 0; i < 2; i++)
    stone.add(
      shape(
        (x, y, z) =>
          max(
            abs((hypot(x / (0.216 + i * 0.012), z / (0.172 + i * 0.01)) - 1) * 0.18) - 0.015,
            abs(y - 1.115 + i * 0.075) - 0.034,
          ) * 0.9,
        [0, 1.115 - i * 0.075, 0],
        0.27,
      ),
      i ? 'hips' : 'spine',
      0,
    );
  // ---- A skirt of stone cloth: front and back piece, and plates at the sides
  const tabard = s.layer(PALE, {
    ...rough,
    weights: (x, y) => {
      const low = smoothstep(0.98, 0.5, y) * 0.55;
      return [
        ['hips', 1 - low],
        [x > 0 ? 'legL' : 'legR', low],
      ];
    },
  });
  for (const f of [1, -1])
    tabard.add(
      shape(
        (x, y, z) => {
          const t = max(0, 1.0 - y);
          const at = (0.172 + t * 0.14) * f;
          const fold = sin(x * 44) * 0.0085 * smoothstep(1.0, 0.7, y);
          return (
            max(
              abs(z - at - fold) - 0.018,
              abs(x) - 0.115 - t * 0.055,
              y - 1.02,
              0.34 + abs(x) * 0.5 + noise3(x * 12, 1, f) * 0.05 - y,
            ) * 0.78
          );
        },
        [0, 0.68, 0.22 * f],
        0.42,
      ),
      'hips',
      0,
    );
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'legL' : 'legR';
    const hip = s.layer(PALE, {
      ...rough,
      weights: (_x, y) => {
        const low = smoothstep(1.0, 0.8, y) * 0.8;
        return [
          ['hips', 1 - low],
          [tag, low],
        ];
      },
    });
    for (let i = 0; i < 3; i++) {
      const y = 0.955 - i * 0.088;
      const r = 0.228 + i * 0.03;
      hip.add(
        shape(
          (x, yy, z) => {
            const a = atan2(x * k, z);
            return (
              max(abs(hypot(x, z * 1.1) - r) - 0.0135, abs(yy - y) - 0.054, (abs(a - PI / 2) - 0.78) * r) *
              0.85
            );
          },
          [0.1 * k, y, 0],
          r + 0.1,
        ),
        tag,
        0,
      );
    }
  }
  s.layer(TARNISH, { bone: 'hips', stiff: true })
    .add(
      shape(
        (x, y, z) => max(abs((hypot(x / 0.236, z / 0.19) - 1) * 0.19) - 0.018, abs(y - 1.008) - 0.03),
        [0, 1.008, 0],
        0.28,
      ),
      'hips',
      0,
    )
    .add(place(torus([0, 0, 0], 0.044, 0.013), [0, 1.008, 0.205], [PI / 2, 0, 0]), 'hips', 0);

  // ---- Arms and legs in plate
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const [n, f] = [side(k, P.knee), side(k, P.foot)];
    // Shoulders like the lids of urns. The left one has lost a piece.
    const shoulder = s.layer(PALE, { ...rough, bone: `arm${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      shoulder.add(
        intersect(
          place(
            shell(ellipsoid([0, 0, 0], [0.172 - i * 0.012, 0.124 - i * 0.006, 0.162 - i * 0.008]), 0.0145),
            add(a, [(0.02 + i * 0.036) * k, 0.035 - i * 0.062, 0]),
            [0, 0, -0.3 * k],
          ),
          halfSpace([0, -1, 0], -(a[1] - 0.05 - i * 0.066)),
        ),
        `arm${tag}`,
        0,
      );
    if (k > 0) {
      shoulder.cut(place(facets(0.075, 0.24, 5, 3), add(a, [0.13, 0.03, 0.06]), [0.5, 0, -0.9]));
      s.layer(vary(VIOLET, { glow: 0.8 }), { bone: `arm${tag}`, stiff: true })
        .add(place(facets(0.026, 0.12, 5, 2), add(a, [0.07, 0.03, 0.05]), [0.4, 0, -0.7]), `arm${tag}`, 0)
        .add(place(facets(0.022, 0.1, 5, 6), add(a, [0.08, 0.0, 0.07]), [0.8, 0, -1.1]), `arm${tag}`, 0);
    } else {
      // A mourning face on the right one
      shoulder.add(
        place(ellipsoid([0, 0, 0], [0.05, 0.062, 0.035]), add(a, [-0.115, 0.04, 0.095]), [-0.3, -0.75, 0]),
        `arm${tag}`,
        0.02,
      );
    }
    stone
      .add(shell(capsule(mix(e, h, 0.16), mix(e, h, 0.86), 0.098, 0.076), 0.013), `elbow${tag}`, 0)
      .add(
        place(facets(0.078, 0.14, 6, 4), add(e, [0.012 * k, 0, -0.045]), [-1.9, 0, 0.3 * k]),
        `elbow${tag}`,
        0,
      )
      .add(ellipsoid(add(h, [0.012 * k, -0.045, 0.012]), [0.062, 0.076, 0.07]), `hand${tag}`, 0.02);
    for (let i = 0; i < 4; i++)
      stone.add(
        capsule(
          add(h, [0.03 * k, -0.085, -0.042 + i * 0.032]),
          add(h, [-0.028 * k, -0.115, -0.038 + i * 0.03]),
          0.0185,
          0.017,
        ),
        `hand${tag}`,
        0.006,
      );
    stone
      .add(
        capsule(add(mix(n, f, 0.12), [0, 0, 0.012]), add(mix(n, f, 0.9), [0, 0, 0.012]), 0.112, 0.092),
        `knee${tag}`,
        0.01,
      )
      .add(ellipsoid(add(n, [0, 0.01, 0.052]), [0.092, 0.11, 0.082]), `knee${tag}`, 0.012)
      .add(ellipsoid(add(f, [0.012 * k, -0.02, 0.11]), [0.088, 0.066, 0.148]), `foot${tag}`, 0.02)
      .add(box(add(f, [0.008 * k, -0.082, 0.06]), [0.088, 0.018, 0.16], 0.012), `foot${tag}`, 0.01);
    s.layer(TARNISH, { stiff: true })
      .add(place(torus([0, 0, 0], 0.09, 0.0125), mix(e, h, 0.84), [-0.2, 0, 0.42 * k]), `elbow${tag}`, 0)
      .add(place(torus([0, 0, 0], 0.102, 0.013), mix(n, f, 0.86), [0, 0, 0]), `knee${tag}`, 0);
  }

  // ---- A helmet without a face: smooth, with one slit in the shape of the sign
  const [hy, hz] = [P.head[1] + 0.135, P.head[2] + 0.015];
  const helm = s.layer(vary(POLISHED, { rough: 0.4 }), { ...rough, bone: 'head', stiff: true });
  helm
    .add(
      shape(
        (x, y, z) => {
          const q = y - hy;
          const wide = 0.128 - max(0, -q) * 0.12;
          const keel = z > hz ? max(0, 1 - abs(x) / 0.07) * 0.024 : 0;
          const d = (hypot(x / wide, (z - hz) / (wide * 1.12)) - 1) * wide - keel;
          const top = hypot(x / 1.05, q - 0.03, (z - hz) / 1.12) - 0.148;
          return max(q > 0.03 ? top : d, -0.185 + max(0, -(z - hz)) * 0.35 - q, q - 0.2) * 0.8;
        },
        [0, hy, hz],
        0.29,
      ),
      'head',
      0,
    )
    .cut(box([0, hy + 0.012, hz + 0.15], [0.084, 0.0125, 0.06], 0.004))
    .cut(box([0, hy - 0.045, hz + 0.17], [0.0105, 0.095, 0.05], 0.004));
  s.layer(M.black, { bone: 'head', stiff: true }).add(
    ellipsoid([0, hy - 0.01, hz + 0.006], [0.103, 0.13, 0.112]),
    'head',
    0,
  );
  const glow = s.layer(STARE, { bone: 'head', stiff: true });
  for (const k of [-1, 1]) glow.add(sphere([0.043 * k, hy + 0.012, hz + 0.105], 0.017), 'head', 0);
  // A crown of thorns around the brow, and a crest with a broken end
  const crown = s.layer(TARNISH, { bone: 'head', stiff: true });
  crown.add(place(torus([0, 0, 0], 0.148, 0.015), [0, hy + 0.07, hz], [0.06, 0, 0]), 'head', 0);
  for (let i = 0; i < 12; i++) {
    const w = (i / 12) * PI * 2 + 0.26;
    crown.add(
      capsule(
        [sin(w) * 0.148, hy + 0.07, hz + cos(w) * 0.152],
        [sin(w) * 0.2, hy + 0.125 + (i % 2) * 0.05, hz + cos(w) * 0.2],
        0.0115,
        0.002,
      ),
      'head',
      0.004,
    );
  }
  helm.add(
    place(
      extrude(
        [
          [-0.16, 0],
          [0.13, 0],
          [0.1, 0.085],
          [0.02, 0.16],
          [-0.05, 0.12],
          [-0.12, 0.175],
          [-0.2, 0.08],
        ],
        0.016,
        0.007,
      ),
      [0, hy + 0.15, hz],
      [0, -PI / 2, 0],
    ),
    'head',
    0.012,
  );
  return {
    name: 'tombGuardian',
    layers: s.layers,
    min: [-0.84, -0.02, -0.46],
    max: [0.84, 2.18, 0.52],
    cell: 0.0105,
    vertices: 10500,
    crowd: 0.42,
    rig: RIGS.tombGuardian,
  };
}

/** Taller than he is. The grip is at the origin, the blade is up, its edge looks along +z. */
function tombGlaive(): Sculpt {
  const s = new Sculptor();
  s.layer(ONYX, { relief: (x, y, z) => fbm(x * 30, y * 8, z * 30, 2) * 0.003, reliefMax: 0.004 }).add(
    capsule([0, -0.92, 0], [0, 0.95, 0], 0.0235, 0.0215),
    undefined,
    0,
  );
  const silver = s.layer(TARNISH, worn(20, 0.003));
  for (const y of [-0.88, -0.3, -0.24, 0.3, 0.36, 0.84])
    silver.add(torus([0, y, 0], 0.029, 0.0105), undefined, 0);
  silver
    .add(place(facets(0.034, 0.2, 5, 3), [0, -0.92, 0], [PI, 0, 0]), undefined, 0)
    .add(capsule([0, 0.86, 0], [0, 1.05, 0], 0.038, 0.032), undefined, 0.01)
    .add(capsule([0, 0.95, -0.02], [0, 1.06, -0.2], 0.018, 0.004), undefined, 0.012)
    .add(capsule([0, 0.95, 0.02], [0, 0.86, 0.17], 0.016, 0.004), undefined, 0.012);
  // A blade of pale stone, sharp in front, with a long violet vein
  s.layer(vary(POLISHED, { color: hex('#d6cfca'), rough: 0.3, wear: 1 }), {
    relief: (x, y, z) =>
      (abs(noise3(x * 8, y * 6, z * 8)) < 0.03 ? 0.004 : 0) + fbm(x * 22, y * 22, z * 22, 2) * 0.0025,
    reliefMax: 0.006,
  }).add(
    shape(
      (x, y, z) => {
        const t = (y - 1.0) / 0.82;
        const front = 0.105 + 0.085 * sin(t * 2.7) - max(0, t - 0.55) * 0.34;
        const back = -0.045 - 0.02 * sin(t * 3) + max(0, t - 0.7) * 0.42;
        const thick = 0.0215 * (1 - smoothstep(back + 0.02, front, z) * 0.92);
        return max(z - front, back - z, abs(x) - thick, 1.0 - y, y - 1.82) * 0.62;
      },
      [0, 1.41, 0.04],
      0.5,
    ),
    undefined,
    0,
  );
  s.layer(vary(VIOLET, { glow: 1.5 }))
    .add(capsule([0, 1.05, 0.012], [0, 1.58, 0.02], 0.024, 0.008), undefined, 0)
    .add(place(thornCross(0.046, 0.0085), [0.026, 1.16, 0.03], [0, PI / 2, 0]), undefined, 0)
    .add(place(thornCross(0.046, 0.0085), [-0.026, 1.16, 0.03], [0, PI / 2, 0]), undefined, 0);
  return {
    name: 'tombGlaive',
    layers: s.layers,
    min: [-0.09, -1.16, -0.24],
    max: [0.09, 1.86, 0.26],
    cell: 0.0088,
    vertices: 3000,
    crowd: 0.45,
  };
}

export const MODELS = { tombGuardian, tombGlaive };
