import { smoothstep } from '../../src/shared/math.ts';
import { noise3 } from '../../src/shared/noise.ts';
import type { V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, type Shape, shape, smoothMin, torus } from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { material } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { SIDES, worn } from '../parts/armour.ts';

/** Hair and beards for the hero. They are baked in grey, and the game gives them their colour. */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;

const HAIR = material('#8c8c8c', {
  rough: 0.5,
  detail: 'none',
  edge: hex('#e0e0e0'),
  wear: 0.5,
  crease: 1,
  vary: 0.4,
});
const BAND = material('#5a3a22', {
  rough: 0.7,
  detail: 'leather',
  edge: hex('#c79a5a'),
  wear: 0.5,
  crease: 0.7,
});

/** Strands that run along `v` and lie side by side along `u`. */
const strands = (u: number, v: number, seed: number): number =>
  (abs(sin(u * 1.0 + noise3(u * 0.35, v * 3.1, seed) * 2.2)) - 0.5) * 0.0034 +
  noise3(u * 0.9, v * 9, seed + 4) * 0.0022;

/** The skull that all hair grows on. Below 0 is inside. */
const SKULL = ellipsoid([0, 1.733, -0.012], [0.0785, 0.0955, 0.0995]);
const FORE = ellipsoid([0, 1.752, 0.012], [0.0672, 0.057, 0.075]);
const skull = (x: number, y: number, z: number): number => smoothMin(SKULL.d(x, y, z), FORE.d(x, y, z), 0.03);

/** Where hair grows: above the line over the forehead, around the ears, and down to the neck. Above 0 is skin. */
const line = (x: number, y: number, z: number, high = 1.772, neck = 1.655): number => {
  const q = abs(x);
  // Up from the front corner of the ear, then over the forehead
  const front = smoothstep(-0.005, 0.045, z);
  const edge =
    neck +
    (high - neck) * front -
    (q > 0.05 ? (q - 0.05) * 0.9 * front : 0) +
    noise3(x * 70, z * 70, 3) * 0.004;
  // The ears stay free.
  const ear = 0.024 - hypot((y - 1.69) / 1.25, z + 0.006) * (q > 0.055 ? 1 : 9);
  return max(edge - y, ear);
};

/** Hair of a certain thickness on the skull. */
const cap = (
  thick: (x: number, y: number, z: number) => number,
  edge: (x: number, y: number, z: number) => number,
): Shape =>
  shape(
    (x, y, z) => {
      const e = edge(x, y, z);
      // It gets thin where it ends.
      const t = thick(x, y, z) * smoothstep(0.012, -0.02, e);
      return max(skull(x, y, z) - t, e) * 0.72;
    },
    [0, 1.74, -0.012],
    0.17,
  );

/** One thick strand along some points, that gets thinner towards its end. */
function lock(points: readonly V3[], from: number, to: number): Shape[] {
  const all: Shape[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const t = i / (points.length - 1);
    const u = (i + 1) / (points.length - 1);
    all.push(capsule(points[i], points[i + 1], from + (to - from) * t, from + (to - from) * u));
  }
  return all;
}

/** Hair that hangs: the head carries it, and the shoulders hold it back. */
const hangs = (_x: number, y: number): [string, number][] => {
  const up = smoothstep(1.46, 1.66, y);
  return [
    ['head', up],
    ['chest', 1 - up],
  ];
};

const lengthwise =
  (seed: number, n = 46) =>
  (x: number, y: number, z: number): number =>
    strands(atan2(x, z + 0.012) * n * 0.5, y, seed);
/** From the forehead to the back. */
const back =
  (seed: number, n = 520) =>
  (x: number, y: number, z: number): number =>
    strands(x * n, z - y * 0.4, seed);

/** Hair that is only a head long: the grid can be small and fine. */
const small = (name: string, s: Sculptor, vertices: number): Sculpt =>
  worn(name, s, [-0.125, 1.6, -0.16], [0.125, 1.92, 0.13], vertices, 0.0042);

function cropped(): Sculpt {
  const s = new Sculptor();
  s.layer(HAIR, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => noise3(x * 210, y * 210, z * 210) * 0.0016 + back(1, 700)(x, y, z) * 0.5,
    reliefMax: 0.004,
  }).add(
    cap(
      (_x, y) => 0.0055 + smoothstep(1.74, 1.82, y) * 0.0065,
      (x, y, z) => line(x, y, z),
    ),
    undefined,
    0,
  );
  return small('hair-cropped', s, 2200);
}

/** Combed back, longer on top. */
function swept(): Sculpt {
  const s = new Sculptor();
  const hair = s.layer(HAIR, { bone: 'head', stiff: true, relief: back(2), reliefMax: 0.005 });
  hair.add(
    cap(
      (x, y, z) =>
        0.006 +
        smoothstep(1.735, 1.8, y) * (0.02 + smoothstep(0.02, 0.08, z) * 0.013) +
        smoothstep(-0.05, -0.1, z) * 0.012 +
        noise3(x * 40, z * 12, 8) * 0.004,
      (x, y, z) => line(x, y, z, 1.774, 1.645),
    ),
    undefined,
    0,
  );
  // Strands that have come loose
  for (const [x, w] of [
    [-0.03, 0.02],
    [0.012, -0.012],
    [0.042, 0.016],
  ] as const)
    for (const l of lock(
      [
        [x, 1.806, 0.066],
        [x + w * 0.5, 1.826, 0.04],
        [x + w, 1.838, -0.01],
        [x + w * 1.2, 1.826, -0.07],
        [x + w, 1.785, -0.118],
      ],
      0.009,
      0.006,
    ))
      hair.add(l, undefined, 0.01);
  return small('hair-swept', s, 2900);
}

/** Down to the shoulders, with a parting on one side. */
function long(): Sculpt {
  const s = new Sculptor();
  const hair = s.layer(HAIR, { weights: hangs, relief: lengthwise(3), reliefMax: 0.006 });
  hair
    .add(
      cap(
        (x, y) =>
          0.014 +
          smoothstep(1.76, 1.82, y) * 0.009 -
          max(0, 1 - abs(x - 0.022) / 0.008) * 0.009 * smoothstep(1.79, 1.81, y),
        (x, y, z) => line(x, y, z, 1.777, 1.6),
      ),
      undefined,
      0,
    )
    .add(
      shape(
        (x, y, z) => {
          // A curtain that starts behind the ears and falls on the shoulders
          const drop = max(0, 1.74 - y);
          const w = 0.088 + drop * 0.16 - max(0, drop - 0.2) * 0.2;
          const r = hypot(x / w, (z + 0.03) / (0.092 + drop * 0.04));
          const d = abs(r - 1) * 0.078 - 0.0135;
          const face = z - 0.012 + drop * 0.02 + (abs(x) > 0.07 ? -0.02 : 0);
          const hem = 1.432 + noise3(x * 45, 2, z * 45) * 0.022 + max(0, abs(x) - 0.06) * 0.35 - y;
          return max(d, face, hem, y - 1.76) * 0.7;
        },
        [0, 1.6, -0.05],
        0.24,
      ),
      undefined,
      0.02,
    );
  for (const k of SIDES)
    for (const l of lock(
      [
        [0.055 * k, 1.8, 0.05],
        [0.082 * k, 1.75, 0.034],
        [0.09 * k, 1.68, 0.026],
        [0.094 * k, 1.6, 0.034],
        [0.09 * k, 1.53, 0.052],
        [0.082 * k, 1.47, 0.072],
      ],
      0.016,
      0.007,
    ))
      hair.add(l, undefined, 0.018);
  return worn('hair-long', s, [-0.17, 1.38, -0.21], [0.17, 1.88, 0.12], 4200, 0.0052);
}

/** Bound at the back of the head. */
function tail(): Sculpt {
  const s = new Sculptor();
  const hair = s.layer(HAIR, { weights: hangs, relief: back(5), reliefMax: 0.005 });
  hair.add(
    cap(
      (_x, y, z) => 0.0085 + smoothstep(1.76, 1.82, y) * 0.007 + smoothstep(-0.06, -0.1, z) * 0.006,
      (x, y, z) => line(x, y, z, 1.776, 1.655),
    ),
    undefined,
    0,
  );
  const path: V3[] = [
    [0, 1.8, -0.118],
    [0, 1.818, -0.15],
    [0.002, 1.79, -0.182],
    [0.006, 1.72, -0.186],
    [0.012, 1.63, -0.172],
    [0.02, 1.54, -0.165],
    [0.026, 1.47, -0.172],
  ];
  for (const [i, l] of lock(path, 0.024, 0.009).entries()) hair.add(l, undefined, i === 0 ? 0.012 : 0.02);
  for (const k of SIDES)
    for (const l of lock(
      [
        [0.05 * k, 1.796, 0.058],
        [0.072 * k, 1.752, 0.05],
        [0.078 * k, 1.7, 0.044],
        [0.074 * k, 1.655, 0.048],
      ],
      0.0085,
      0.003,
    ))
      hair.add(l, undefined, 0.008);
  s.layer(BAND, { bone: 'head', stiff: true }).add(
    shape((x, y, z) => hypot(hypot(x, y - 1.812) - 0.021, z + 0.134) - 0.0072, [0, 1.812, -0.134], 0.03),
    undefined,
    0,
  );
  return worn('hair-tail', s, [-0.12, 1.42, -0.23], [0.12, 1.88, 0.12], 3600, 0.0048);
}

/** A braid: three strands that change places. */
function braid(path: (t: number) => V3, thick: (t: number) => number, turns: number, steps: number): Shape[] {
  const all: Shape[] = [];
  for (let s = 0; s < 3; s++)
    for (let i = 0; i < steps; i++) {
      const at = (t: number): V3 => {
        const [x, y, z] = path(t);
        const a = t * turns * PI * 2 + (s * PI * 2) / 3;
        const r = thick(t);
        return [x + sin(a) * r * 1.05, y, z + sin(a * 2) * r * 0.55];
      };
      all.push(
        capsule(at(i / steps), at((i + 1) / steps), thick(i / steps) * 0.92, thick((i + 1) / steps) * 0.92),
      );
    }
  return all;
}

/** Two braids that lie on the chest. */
function braids(): Sculpt {
  const s = new Sculptor();
  const hair = s.layer(HAIR, { weights: hangs, relief: lengthwise(7), reliefMax: 0.004 });
  hair.add(
    cap(
      (x, y) => 0.011 + smoothstep(1.76, 1.82, y) * 0.007 - max(0, 1 - abs(x) / 0.006) * 0.008,
      (x, y, z) => line(x, y, z, 1.777, 1.64),
    ),
    undefined,
    0,
  );
  const band = s.layer(BAND, { bone: 'chest', stiff: true });
  for (const k of SIDES) {
    const path = (t: number): V3 => [
      (0.084 + sin(min(1, t * 1.6) * PI * 0.5) * 0.018) * k,
      1.685 - t * 0.33,
      -0.012 + smoothstep(0.1, 0.75, t) * 0.142 + smoothstep(0.7, 1, t) * 0.012,
    ];
    for (const l of braid(path, (t) => 0.0125 * (1 - t * 0.35), 2.6, 18)) hair.add(l, undefined, 0.002);
    for (const l of lock(
      [
        [0.05 * k, 1.8, 0.05],
        [0.078 * k, 1.762, 0.024],
        [0.086 * k, 1.715, -0.002],
        [0.085 * k, 1.68, -0.012],
      ],
      0.013,
      0.013,
    ))
      hair.add(l, undefined, 0.014);
    const [x, y, z] = path(1);
    hair.add(capsule([x, y, z], [x, y - 0.045, z + 0.004], 0.0095, 0.003), undefined, 0.004);
    band.add(torus([x, y + 0.004, z], 0.0085, 0.0052), undefined, 0);
  }
  return worn('hair-braids', s, [-0.14, 1.28, -0.14], [0.14, 1.88, 0.19], 5200, 0.0048);
}

/** Shaved at the sides, and nobody dares to laugh. */
function mohawk(): Sculpt {
  const s = new Sculptor();
  s.layer(HAIR, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => noise3(x * 260, y * 260, z * 260) * 0.0008,
    reliefMax: 0.001,
  }).add(
    cap(
      () => 0.0022,
      (x, y, z) => line(x, y, z, 1.775),
    ),
    undefined,
    0,
  );
  const crest = s.layer(HAIR, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      strands(atan2(y - 1.7, z + 0.02) * 62, hypot(y - 1.7, z + 0.02), 9) * 1.5 +
      noise3(x * 30, y * 30, z * 30) * 0.003,
    reliefMax: 0.009,
  });
  crest.add(
    shape(
      (x, y, z) => {
        const a = atan2(y - 1.7, z + 0.02);
        const r = hypot(y - 1.7, z + 0.02);
        const along = smoothstep(0.42, 0.95, a) * smoothstep(3.75, 2.6, a);
        const top = 0.108 + along * (0.068 + sin(a * 26) * 0.009);
        const w = (0.0165 - max(0, r - 0.105) * 0.12) * smoothstep(0.25, 0.6, along + 0.2);
        return max(abs(x) - w, r - top, 0.085 - r, along <= 0 ? 1 : -1) * 0.6;
      },
      [0, 1.76, -0.03],
      0.19,
    ),
    undefined,
    0,
  );
  return worn('hair-mohawk', s, [-0.105, 1.62, -0.23], [0.105, 1.93, 0.14], 3400, 0.0042);
}

/** More curls than head. */
function curls(): Sculpt {
  const s = new Sculptor();
  const hair = s.layer(HAIR, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      (abs(sin(hypot(x * 1.2, y - 1.7, z) * 260 + noise3(x * 30, y * 30, z * 30) * 5)) - 0.5) * 0.003,
    reliefMax: 0.003,
  });
  hair.add(
    cap(
      () => 0.017,
      (x, y, z) => line(x, y, z, 1.779, 1.65),
    ),
    undefined,
    0,
  );
  // Little snails of hair, evenly spread over the head
  const n = 150;
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 1.72;
    const r = Math.sqrt(max(0, 1 - y * y));
    const a = i * 2.39996;
    const p: V3 = [cos(a) * r * 0.093, 1.742 + y * 0.108, -0.012 + sin(a) * r * 0.112];
    if (line(p[0], p[1], p[2], 1.788, 1.655) > -0.004) continue;
    const wide = 0.0165 + noise3(i * 1.7, 2, 5) * 0.005;
    hair.add(ellipsoid(p, [wide, wide * 0.92, wide]), undefined, 0.0035);
  }
  return worn('hair-curls', s, [-0.135, 1.6, -0.16], [0.135, 1.9, 0.14], 4600, 0.0046);
}

/** Tied up on the crown, so it is never in the way. */
function bun(): Sculpt {
  const s = new Sculptor();
  const up = (x: number, y: number, z: number): number => {
    // Everything leads to the knot.
    const a = atan2(x, z + 0.075);
    return strands(a * 26, hypot(y - 1.835, z + 0.075), 11);
  };
  s.layer(HAIR, { bone: 'head', stiff: true, relief: up, reliefMax: 0.005 }).add(
    cap(
      (_x, y) => 0.0078 + smoothstep(1.77, 1.83, y) * 0.004,
      (x, y, z) => line(x, y, z, 1.776, 1.66),
    ),
    undefined,
    0,
  );
  const knot = s.layer(HAIR, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => (abs(sin((atan2(x, z + 0.075) + (y - 1.86) * 44) * 3)) - 0.5) * 0.006,
    reliefMax: 0.006,
  });
  knot.add(ellipsoid([0, 1.857, -0.075], [0.04, 0.034, 0.04]), undefined, 0);
  const s2 = s.layer(HAIR, { bone: 'head', stiff: true });
  for (const k of SIDES)
    for (const l of lock(
      [
        [0.058 * k, 1.785, 0.05],
        [0.075 * k, 1.74, 0.045],
        [0.078 * k, 1.69, 0.04],
        [0.072 * k, 1.64, 0.044],
      ],
      0.0062,
      0.002,
    ))
      s2.add(l, undefined, 0.006);
  // A stick holds it all together.
  s.layer(BAND, { bone: 'head', stiff: true }).add(
    capsule([-0.066, 1.845, -0.05], [0.066, 1.872, -0.1], 0.0048, 0.0036),
    undefined,
    0,
  );
  return worn('hair-bun', s, [-0.11, 1.6, -0.16], [0.11, 1.91, 0.13], 3300, 0.0042);
}

/** It has not seen a comb since the mine was shut. */
function wild(): Sculpt {
  const s = new Sculptor();
  const hair = s.layer(HAIR, { weights: hangs, relief: lengthwise(13, 60), reliefMax: 0.006 });
  hair.add(
    cap(
      (x, y, z) => 0.016 + noise3(x * 22, y * 22, z * 22) * 0.008,
      (x, y, z) => line(x, y, z, 1.777, 1.62),
    ),
    undefined,
    0,
  );
  const n = 58;
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 1.62;
    const r = Math.sqrt(max(0, 1 - y * y));
    const a = i * 2.39996 + noise3(i * 3.1, 1, 1);
    const n0: V3 = [cos(a) * r, y, sin(a) * r];
    const p: V3 = [n0[0] * 0.078, 1.738 + n0[1] * 0.094, -0.012 + n0[2] * 0.098];
    if (line(p[0], p[1], p[2], 1.79, 1.64) > -0.004) continue;
    const long = 0.062 + noise3(i * 5.3, 4, 2) * 0.026 + max(0, -n0[2]) * 0.03;
    // Up at first, then everything falls to the back and down.
    const m: V3 = [
      p[0] + n0[0] * long * 0.6,
      p[1] + n0[1] * long * 0.45 + 0.012,
      p[2] + n0[2] * long * 0.42 - 0.012,
    ];
    const e: V3 = [
      m[0] + n0[0] * long * 0.5 + noise3(i, 7, 7) * 0.03,
      m[1] + n0[1] * long * 0.2 - (n0[2] > 0.5 ? 0.008 : 0.034) - max(0, -n0[2]) * 0.03,
      m[2] + n0[2] * long * 0.34 - 0.026,
    ];

    hair
      .add(capsule(p, m, 0.0165, 0.0125), undefined, 0.008)
      .add(capsule(m, e, 0.0125, 0.0022), undefined, 0.004);
  }
  return worn('hair-wild', s, [-0.2, 1.5, -0.24], [0.2, 1.95, 0.16], 5000, 0.0052);
}

/** Beards grow on the chin and jaw. `reach` is how far they hang. */
const jaw = (reach: number, side: number, thick: number): Shape =>
  shape(
    (x, y, z) => {
      const q = abs(x);
      // From the ear along the jaw and around the chin
      const top = 1.648 + smoothstep(0.03, 0.07, q) * 0.052 * side;
      const low =
        1.588 - reach * (1 - smoothstep(0, 0.062, q)) - reach * 0.3 + noise3(x * 90, 4, z * 60) * 0.006;
      const drop = max(0, 1.6 - y);
      const w = 0.0615 - smoothstep(1.64, 1.585, y) * 0.022 - drop * 0.25;
      const d = hypot(x / w, (z - 0.012 - drop * 0.12) / (0.071 + drop * 0.1));
      const face = (d - 1) * min(w, 0.07) - thick * smoothstep(top + 0.004, top - 0.02, y);
      return max(face, y - top, low - y, 0.004 + (q > 0.05 ? -0.012 : 0) - z) * 0.68;
    },
    [0, 1.6 - reach * 0.4, 0.05],
    0.11 + reach * 0.7,
  );
const whiskers = (s: Sculptor, relief: (x: number, y: number, z: number) => number, thick = 1): void => {
  const lip = s.layer(HAIR, { bone: 'head', stiff: true, relief, reliefMax: 0.004 });
  for (const k of SIDES)
    lip
      .add(
        capsule([0.0035 * k, 1.653, 0.0925], [0.02 * k, 1.648, 0.0835], 0.0056 * thick, 0.0058 * thick),
        undefined,
        0.002,
      )
      .add(
        capsule([0.02 * k, 1.648, 0.0835], [0.036 * k, 1.63, 0.0705], 0.0058 * thick, 0.0026),
        undefined,
        0.004,
      );
};
const downwards = (x: number, y: number, z: number): number => strands(atan2(x, z) * 30, y, 21);
/** What hangs below the chin moves with the head. */
const beard = (name: string, s: Sculptor, low: number, vertices: number): Sculpt =>
  worn(name, s, [-0.1, low, -0.03], [0.1, 1.73, 0.16], vertices, 0.0036);

function moustache(): Sculpt {
  const s = new Sculptor();
  whiskers(s, downwards, 1.12);
  // The ends are turned up, and somebody spends a lot of time on that.
  const tip = s.layer(HAIR, { bone: 'head', stiff: true });
  for (const k of SIDES)
    for (const l of lock(
      [
        [0.03 * k, 1.638, 0.077],
        [0.044 * k, 1.632, 0.069],
        [0.056 * k, 1.638, 0.064],
        [0.06 * k, 1.65, 0.063],
      ],
      0.0052,
      0.0016,
    ))
      tip.add(l, undefined, 0.004);
  return beard('beard-moustache', s, 1.6, 1000);
}

function goatee(): Sculpt {
  const s = new Sculptor();
  whiskers(s, downwards);
  s.layer(HAIR, { bone: 'head', stiff: true, relief: downwards, reliefMax: 0.004 })
    .add(ellipsoid([0, 1.605, 0.083], [0.0225, 0.0205, 0.0135]), undefined, 0)
    .add(capsule([0, 1.6, 0.086], [0, 1.555, 0.093], 0.0165, 0.004), undefined, 0.012);
  return beard('beard-goatee', s, 1.53, 1300);
}

function full(): Sculpt {
  const s = new Sculptor();
  s.layer(HAIR, { bone: 'head', stiff: true, relief: downwards, reliefMax: 0.005 }).add(
    jaw(0.055, 1, 0.0125),
    undefined,
    0,
  );
  whiskers(s, downwards, 1.1);
  return beard('beard-full', s, 1.48, 2600);
}

/** A braid with rings, and everybody at home has one like it. */
function braided(): Sculpt {
  const s = new Sculptor();
  const hair = s.layer(HAIR, { bone: 'head', stiff: true, relief: downwards, reliefMax: 0.004 });
  hair.add(jaw(0.03, 1, 0.0135), undefined, 0);
  whiskers(s, downwards, 1.25);
  const path = (t: number): V3 => [0, 1.578 - t * 0.135, 0.0925 + t * 0.052 - t * t * 0.01];
  const plait = s.layer(HAIR, { bone: 'head', stiff: true });
  for (const l of braid(path, (t) => 0.0125 * (1 - t * 0.35), 1.6, 12)) plait.add(l, undefined, 0.002);
  const [x, y, z] = path(1);
  plait.add(capsule([x, y, z], [x, y - 0.03, z + 0.006], 0.008, 0.0025), undefined, 0.004);
  const ring = s.layer(
    material('#b98a3a', { rough: 0.35, metal: 0.6, detail: 'metal', edge: hex('#ffe2a0'), wear: 0.6 }),
    {
      bone: 'head',
      stiff: true,
    },
  );
  for (const t of [0.02, 1]) {
    const p = path(t);
    ring.add(torus([p[0], p[1], p[2]], 0.0128 * (1 - t * 0.3), 0.0046), undefined, 0);
  }
  return beard('beard-braided', s, 1.4, 3200);
}

export const MODELS = {
  'hair-cropped': cropped,
  'hair-swept': swept,
  'hair-long': long,
  'hair-tail': tail,
  'hair-braids': braids,
  'hair-mohawk': mohawk,
  'hair-curls': curls,
  'hair-bun': bun,
  'hair-wild': wild,
  'beard-moustache': moustache,
  'beard-goatee': goatee,
  'beard-full': full,
  'beard-braided': braided,
};
