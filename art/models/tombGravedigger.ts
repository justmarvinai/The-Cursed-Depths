import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { GRAVEDIGGER, RIGS, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  extrude,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
  stretch,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { arms, legs, mix, side } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { OLD_BONE, PALE, SHROUD, TARNISH, VOID_BLACK } from '../parts/tomb.ts';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;
const P = GRAVEDIGGER;

/** Oiled canvas, black with age and stiff with clay up to the knees. */
const OILSKIN = material(
  (x, y, z) => {
    const clay = smoothstep(0.82, 0.3, y + fbm(x * 5, y * 4, z * 5, 3) * 0.34);
    const worn = max(0, min(1, fbm(x * 6, y * 5, z * 6, 3) * 1.2 + 0.35));
    return blend(blend(hex('#20242a'), hex('#454a47'), worn), hex('#7d6a50'), clay * 0.85);
  },
  { rough: 0.5, detail: 'leather', edge: hex('#9aa39c'), wear: 0.55, crease: 0.85, vary: 0.3 },
);
const LINING = vary(OILSKIN, { color: hex('#3c2f2a'), edge: hex('#84705f') });
const HAT = vary(OILSKIN, { color: hex('#22211f'), edge: hex('#6f6a60'), rough: 0.72 });
const ROPE = material('#8f7a55', {
  rough: 0.95,
  detail: 'cloth',
  edge: hex('#d2bb8c'),
  wear: 0.5,
  crease: 0.95,
  vary: 0.35,
});
/** Boards that have been under the ground once already. */
const COFFIN = material(
  (x, y, z) => {
    const grain = abs(sin(x * 60 + noise3(x * 7, y * 1.6, z * 7) * 6)) * 0.35;
    const mould = smoothstep(0.1, 0.5, fbm(x * 4 + 2, y * 4, z * 4, 3));
    return blend(blend(hex('#4c382a'), hex('#7a5e42'), grain + 0.2), hex('#5c6650'), mould * 0.55);
  },
  { rough: 0.9, detail: 'wood', edge: hex('#b39570'), wear: 0.7, crease: 0.95, vary: 0.35, grain: 'y' },
);
const PALE_EYE = vary(M.crystal, { color: hex('#d8f0e0'), glow: 2.4, edge: hex('#ffffff') });
const LAMP_LIGHT = material('#ffb347', { rough: 0.6, glow: 2.6, wear: 0, crease: 0, vary: 0 });

const folds = (x: number, y: number, z: number): number =>
  sin(y * 22 + z * 14 + x * 11) * 0.007 + noise3(x * 7, y * 7, z * 7) * 0.012;

/** The same on thin cloth: it swells outwards only, or it would get holes. */
const drape = (x: number, y: number, z: number): number => folds(x, y, z) * 0.5 + 0.006;

/** Half of the width and depth of the coat, for a height. The back is round from a hundred years of digging. */
const girth = (y: number): readonly [number, number, number] => {
  const chest = smoothstep(1.05, 1.4, y) * smoothstep(1.75, 1.52, y);
  return [0.25 + chest * 0.11, 0.19 + chest * 0.05, smoothstep(1.0, 1.4, y) * 0.05];
};

/** He buried the first nine, and everybody who came to look for them. */
function gravedigger(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number =>
    fbm(x * 12, y * 8, z * 12, 3) * 0.009 + abs(sin(y * 26 + noise3(x * 6, y * 6, z * 6) * 3)) * 0.004;
  const skin = vary(M.deadSkin, { color: hex('#8b8d80'), edge: hex('#c8ccb8') });
  arms(s, P, skin, 1.4, 1.95, sinew);
  legs(s, P, vary(M.darkCloth, { color: hex('#2f2c2a') }), OILSKIN, M.black, 1.3, 1.7, folds);

  const torso = (x: number, y: number): [string, number][] => {
    const up = smoothstep(1.1, 1.3, y);
    const down = smoothstep(1.08, 0.96, y);
    const out = smoothstep(0.26, 0.42, abs(x)) * up * 0.45;
    return [
      ['chest', up - out],
      [x > 0 ? 'armL' : 'armR', out],
      ['spine', max(0, 1 - up - down)],
      ['hips', down],
    ];
  };

  // ---- The coat: closed with rope, long enough to sweep the ground
  s.layer(OILSKIN, { weights: torso, relief: drape, reliefMax: 0.02 }).add(
    shape(
      (x, y, z) => {
        const [rx, rz, back] = girth(y);
        const hump = z < 0 ? back + 0.02 : 0;
        const wave = sin(atan2(x, z) * 7 + y * 4) * 0.009;
        const d = (hypot(x / rx, (z - 0.03) / (rz + hump)) - 1) * rz + wave;
        return max(abs(d) - 0.02, y - 1.62 + max(0, z) * 0.5, 0.95 - y) * 0.8;
      },
      [0, 1.28, 0],
      0.62,
    ),
    'chest',
    0,
  );
  s.layer(OILSKIN, {
    relief: drape,
    reliefMax: 0.02,
    weights: (x, y, z) => {
      const low = smoothstep(1.0, 0.5, y);
      const w = smoothstep(0, 0.18, abs(x)) * (z > 0 ? 0.9 : 0.62);
      return [
        ['hips', 1 - low * w],
        [x > 0 ? 'legL' : 'legR', low * w],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const f = (1.0 - y) * 0.24;
        const a = atan2(x, z);
        const wave = sin(a * 8 + 0.6) * 0.03 * smoothstep(0.98, 0.5, y);
        const d = (hypot(x / (0.262 + f), (z - 0.01) / (0.235 + f)) - 1) * 0.25;
        const open = 0.02 + (0.98 - y) * 0.24 - abs(x - 0.03) + (z > 0 ? 0 : 1);
        const hem = 0.23 + noise3(x * 6, 2, z * 6) * 0.1 + noise3(x * 17, 5, z * 17) * 0.05;
        return max(abs(d + wave) - 0.021, y - 1.0, hem - y, z > 0 ? open : -1) * 0.68;
      },
      [0, 0.62, 0],
      0.72,
    ),
    'hips',
    0,
  );

  // ---- The cape over his shoulders keeps the rain off. It has not rained down here yet.
  const cape = (r: number, thick: number, low: number, rag: number): Shape =>
    shape(
      (x, y, z) => {
        const t = max(0, 1.64 - y);
        const rx = 0.13 + sqrt(t) * 0.72 * r;
        // Over the hump, and then straight down behind it
        const rz = z > 0.02 ? 0.13 + sqrt(t) * 0.46 * r : 0.15 + min(0.2, t * 1.25) * r;
        const a = atan2(x, z - 0.02);
        const wave = sin(a * 9 + 1) * 0.02 * smoothstep(0.05, 0.35, t);
        const d = (hypot(x / rx, (z - 0.02) / rz) - 1) * min(rx, rz) * 0.9 + wave;
        const torn = noise3(x * 7, 3, z * 7) * rag + noise3(x * 19, 8, z * 19) * rag * 0.5;
        const gap = z > 0.05 ? 0.03 + t * 0.2 - abs(x - 0.02) : -1;
        return max(abs(d) - thick, y - 1.64, low + torn - y, gap) * 0.62;
      },
      [0, 1.42, 0.02],
      0.72,
    );
  const shoulders = (x: number, y: number): [string, number][] => {
    const out = smoothstep(0.14, 0.42, abs(x)) * 0.7;
    return [
      ['chest', 1 - out],
      [x > 0 ? 'armL' : 'armR', out * (0.5 + 0.5 * smoothstep(1.55, 1.25, y))],
    ];
  };
  s.layer(OILSKIN, { weights: shoulders, relief: drape, reliefMax: 0.02 })
    .add(cape(1, 0.019, 1.14, 0.08), 'chest', 0)
    .add(cape(0.86, 0.02, 1.34, 0.045), 'chest', 0);
  // The collar stands up to where his mouth would be.
  s.layer(LINING, { bone: 'chest', relief: folds, reliefMax: 0.012 }).add(
    shape(
      (x, y, z) => {
        const t = y - 1.56;
        const d = hypot(x / (0.165 + t * 0.12), (z - 0.09 - t * 0.35) / (0.155 + t * 0.12)) - 1;
        const gap = z > 0.1 ? 0.05 + t * 0.4 - abs(x) : -1;
        return max(abs(d * 0.15) - 0.014, t - 0.17 - z * 0.12, -t - 0.02, gap) * 0.7;
      },
      [0, 1.65, 0.12],
      0.32,
    ),
    'chest',
    0,
  );

  // ---- Sleeves, rolled up on the arm that does the work
  const sleeve = s.layer(OILSKIN, { relief: folds, reliefMax: 0.016 });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    sleeve.add(shell(capsule(a, e, 0.142, 0.118), 0.014), `arm${tag}`, 0.02);
    const end = k > 0 ? 0.76 : 0.24;
    sleeve.add(shell(capsule(e, mix(e, h, end), 0.118, k > 0 ? 0.128 : 0.116), 0.015), `elbow${tag}`, 0.03);
    if (k < 0)
      s.layer(LINING, { bone: 'elbowR', stiff: true, relief: folds, reliefMax: 0.01 })
        .add(place(torus([0, 0, 0], 0.112, 0.024), mix(e, h, 0.26), [-0.25, 0, -0.45]), 'elbowR', 0)
        .add(place(torus([0, 0, 0], 0.11, 0.022), mix(e, h, 0.38), [-0.25, 0, -0.45]), 'elbowR', 0.01);
  }
  // Burial cloth around his fists. He has never had blisters.
  const wrap = s.layer(SHROUD, { relief: (x, y) => abs(sin(y * 90 + x * 40)) * 0.004, reliefMax: 0.004 });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [e, h] = [side(k, P.elbow), side(k, P.hand)];
    wrap.add(shell(capsule(mix(e, h, 0.8), mix(e, h, 1.06), 0.079, 0.074), 0.012), `hand${tag}`, 0.01);
    for (let i = 0; i < 3; i++)
      wrap.add(
        place(torus([0, 0, 0], 0.079, 0.011), mix(e, h, 0.78 + i * 0.09), [-0.3 + i * 0.16, 0, k * 0.4]),
        `hand${tag}`,
        0.006,
      );
  }

  // ---- Rope for a belt, with everything a grave needs
  const belt = s.layer(ROPE, {
    bone: 'hips',
    stiff: true,
    relief: (x, y, z) => abs(sin(atan2(x, z) * 38 + y * 90)) * 0.009,
    reliefMax: 0.009,
  });
  for (const [y, r] of [
    [1.0, 0.0],
    [0.955, 0.008],
  ])
    belt.add(
      shape(
        (x, yy, z) =>
          hypot((hypot(x / 0.29, (z - 0.02) / 0.262) - 1) * 0.275 - r, yy - y - sin(atan2(x, z)) * 0.02) -
          0.023,
        [0, y, 0.02],
        0.34,
      ),
      'hips',
      0.004,
    );
  belt
    .add(capsule([0.06, 0.97, 0.292], [0.085, 0.72, 0.34], 0.017), 'hips', 0.01)
    .add(capsule([0.03, 0.97, 0.292], [0.01, 0.78, 0.335], 0.016), 'hips', 0.01)
    .add(sphere([0.045, 0.975, 0.3], 0.042), 'hips', 0.02)
    .add(sphere([0.086, 0.71, 0.342], 0.027), 'hips', 0.01);
  // A coil that lets coffins down
  for (let i = 0; i < 4; i++)
    belt.add(
      place(
        torus([0, 0, 0], 0.105 - i * 0.006, 0.017),
        [-0.315 - i * 0.014, 0.83 + (i % 2) * 0.012, 0.03 - i * 0.012],
        [0, 0.15 + i * 0.05, PI / 2 + 0.12],
      ),
      'hips',
      0.004,
    );
  // Small spades of bone: one for every child's grave
  const tags = s.layer(OLD_BONE, { bone: 'hips', stiff: true });
  for (let i = 0; i < 5; i++) {
    const a = -0.95 + i * 0.17;
    const [x, z] = [sin(a) * 0.31, 0.02 + cos(a) * 0.29];
    tags.add(capsule([x, 0.94, z], [x * 1.06, 0.83 - (i % 2) * 0.03, z * 1.08], 0.011, 0.02), 'hips', 0);
  }

  // ---- The straps that hold what he carries. They hang loose when it is gone.
  const chain = s.layer(TARNISH, { bone: 'chest', stiff: true });
  for (const k of [1, -1])
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const y = 1.53 - t * 0.5;
      const x = k * (0.17 - t * 0.02 + sin(t * PI) * 0.045);
      const [rx, rz] = girth(y);
      const z = 0.055 + rz * sqrt(max(0.05, 1 - (x / rx) ** 2)) + smoothstep(1.25, 1.5, y) * 0.03 + 0.012;
      chain.add(
        place(
          stretch(torus([0, 0, 0], 0.031, 0.013), [1, 1.4, 1]),
          [x, y, z],
          [PI / 2 + (i % 2 ? 0.25 : -0.1), i % 2 ? PI / 2.6 : 0.2, 0],
        ),
        i > 5 ? 'spine' : 'chest',
        0,
      );
    }
  s.layer(TARNISH, { bone: 'chest', stiff: true }).add(
    place(torus([0, 0, 0], 0.045, 0.012), [0, 1.3, girth(1.3)[1] + 0.075], [PI / 2 - 0.1, 0, 0]),
    'chest',
    0,
  );
  for (const k of [1, -1])
    chain.add(capsule([k * 0.17, 1.33, 0.27], [k * 0.045, 1.3, girth(1.3)[1] + 0.075], 0.012), 'chest', 0);

  // ---- His face is wound in cloth, and what looks out of it does not blink
  const [hy, hz] = [1.68, 0.3];
  s.layer(SHROUD, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      abs(sin(y * 58 + x * 12 + noise3(x * 9, y * 9, z * 9) * 1.4)) * 0.007 +
      fbm(x * 20, y * 20, z * 20, 2) * 0.004,
    reliefMax: 0.011,
  })
    .add(ellipsoid([0, hy, hz - 0.03], [0.12, 0.15, 0.142]), 'head', 0.02)
    .add(ellipsoid([0, hy - 0.11, hz + 0.045], [0.082, 0.072, 0.082]), 'head', 0.04)
    .add(capsule([0, hy - 0.12, hz - 0.03], [0, hy - 0.22, hz - 0.11], 0.095, 0.1), 'head', 0.04)
    .add(capsule([-0.07, hy + 0.05, hz + 0.09], [0.07, hy + 0.05, hz + 0.09], 0.03), 'head', 0.03)
    // One end has come loose
    .add(capsule([0.07, hy - 0.13, hz + 0.05], [0.125, hy - 0.34, hz + 0.1], 0.024, 0.014), 'head', 0.01)
    .cut(ellipsoid([0, hy + 0.012, hz + 0.128], [0.098, 0.026, 0.05]));
  s.layer(VOID_BLACK, { bone: 'head', stiff: true }).add(
    ellipsoid([0, hy + 0.012, hz + 0.062], [0.094, 0.036, 0.034]),
    'head',
    0,
  );
  s.layer(PALE_EYE, { bone: 'head', stiff: true })
    .add(ellipsoid([0.045, hy + 0.012, hz + 0.092], [0.021, 0.014, 0.014]), 'head', 0)
    .add(ellipsoid([-0.045, hy + 0.012, hz + 0.092], [0.021, 0.014, 0.014]), 'head', 0);

  // ---- The hat: as wide as his shoulders, and bent by everything that has fallen on it
  const [cx, cy, cz] = [0, hy + 0.1, hz - 0.03];
  const droop = (x: number, z: number): number => {
    const r = hypot(x, z);
    const a = atan2(x, z);
    return (r / 0.4) ** 2 * (-0.075 + sin(a * 2 + 0.7) * 0.035 + sin(a * 5) * 0.012);
  };
  s.layer(HAT, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 12, y * 12, z * 12, 3) * 0.008,
    reliefMax: 0.008,
  })
    .add(
      shape(
        (x, y, z) => {
          const [dx, dz] = [x - cx, z - cz];
          const r = hypot(dx, dz * 0.96);
          const torn = noise3(dx * 9, 1, dz * 9) * 0.02;
          const bite = 0.075 - hypot(dx + 0.36, dz - 0.16);
          return max(abs(y - cy - droop(dx, dz)) - 0.0125, r - 0.405 + torn, bite) * 0.75;
        },
        [cx, cy - 0.03, cz],
        0.45,
      ),
      'head',
      0,
    )
    .add(
      shape(
        (x, y, z) => {
          const t = y - cy;
          const r = 0.158 - t * 0.1;
          const dent = exp(-((x - 0.03) ** 2 + (t - 0.16) ** 2 * 1.4 + (z - cz) ** 2) / 0.006) * 0.05;
          return max(hypot(x - t * 0.12, z - cz + t * 0.08) - r, t - 0.15 + dent, -t - 0.01) * 0.85;
        },
        [cx, cy + 0.07, cz],
        0.23,
      ),
      'head',
      0.02,
    );
  s.layer(ROPE, { bone: 'head', stiff: true }).add(
    shape(
      (x, y, z) => hypot(hypot(x - 0.003, z - cz) - 0.163, y - cy - 0.026) - 0.016,
      [cx, cy + 0.026, cz],
      0.2,
    ),
    'head',
    0,
  );
  // Bells like those on the graves of people who were afraid of waking up. All of them have rung.
  const bells = s.layer(vary(M.brass, { edge: hex('#ffe0a0') }), { bone: 'head', stiff: true });
  const strings = s.layer(ROPE, { bone: 'head', stiff: true });
  for (const [a, long] of [
    [-0.85, 0.11],
    [-1.25, 0.16],
    [-1.75, 0.12],
    [1.45, 0.14],
    [2.6, 0.13],
    [-2.7, 0.15],
  ] as const) {
    const [dx, dz] = [sin(a) * 0.365, cos(a) * 0.365];
    const top = cy + droop(dx, dz);
    const at: V3 = [cx + dx, top - long, cz + dz];
    strings.add(capsule([at[0], top, at[2]], [at[0], at[1] + 0.02, at[2]], 0.005), 'head', 0);
    bells
      .add(
        shape(
          (x, y, z) => {
            const t = y - at[1];
            const r = 0.019 + smoothstep(0.02, -0.03, t) * 0.017;
            return max(abs(hypot(x - at[0], z - at[2]) - r + 0.004) - 0.005, t - 0.022, -0.032 - t) * 0.8;
          },
          at,
          0.06,
        ),
        'head',
        0,
      )
      .add(sphere([at[0], at[1] + 0.02, at[2]], 0.02), 'head', 0.006)
      .add(sphere([at[0], at[1] - 0.035, at[2]], 0.009), 'head', 0);
  }

  return {
    name: 'tombGravedigger',
    layers: s.layers,
    min: [-1.0, -0.02, -0.6],
    max: [1.0, 2.05, 0.75],
    cell: 0.0115,
    vertices: 15000,
    rig: RIGS.tombGravedigger,
  };
}

/** Six boards. Origin in the middle of the back, the head end is up. */
function coffin(): Sculpt {
  const s = new Sculptor();
  const outline = (k: number): [number, number][] => [
    [-0.14 * k, -0.72 * k],
    [0.14 * k, -0.72 * k],
    [0.29 * k, 0.34 * k],
    [0.19 * k, 0.72 * k],
    [-0.19 * k, 0.72 * k],
    [-0.29 * k, 0.34 * k],
  ];
  const at = (z: number): V3 => [0, 0, z];
  s.layer(COFFIN, {
    relief: (x, y, z) =>
      fbm(x * 9, y * 3, z * 9, 3) * 0.008 - exp(-((abs(x) - 0.095) ** 2) / 0.00003) * 0.014,
    reliefMax: 0.02,
  })
    .add(place(extrude(outline(1), 0.12, 0.012), at(-0.13)))
    .add(place(extrude(outline(1.05), 0.018, 0.008), at(-0.262)));
  // Bands, nails and a cross that has been turned over once too often
  const iron = s.layer(TARNISH);
  for (const [y, w] of [
    [-0.46, 0.21],
    [0.12, 0.275],
    [0.52, 0.255],
  ]) {
    iron.add(box([0, y, -0.286], [w, 0.024, 0.007], 0.004));
    for (const k of [1, -1]) {
      iron.add(box([k * w, y, -0.15], [0.009, 0.024, 0.135], 0.004));
      iron.add(sphere([k * w * 0.72, y, -0.294], 0.011));
    }
  }
  s.layer(vary(M.gold, { rough: 0.5, wear: 0.5 }))
    .add(box([0, 0.3, -0.29], [0.02, 0.15, 0.009], 0.004))
    .add(box([0, 0.36, -0.29], [0.085, 0.02, 0.009], 0.004));
  // Something inside has tried
  s.layer(VOID_BLACK).add(
    place(box([0, 0, 0], [0.012, 0.075, 0.006], 0.004), [0.09, -0.16, -0.283], [0, 0, 0.4]),
  );
  const chain = s.layer(TARNISH);
  for (const k of [1, -1])
    for (let i = 0; i < 7; i++)
      chain.add(
        place(
          stretch(torus([0, 0, 0], 0.025, 0.009), [1, 1.35, 1]),
          [k * (0.05 + i * 0.045), -0.2 + i * 0.045, -0.298],
          [PI / 2, i % 2 ? PI / 2.4 : 0.1, k * -0.8],
        ),
      );
  chain.add(place(box([0, 0, 0], [0.045, 0.055, 0.018], 0.012), [0, -0.215, -0.305]));
  return {
    name: 'tombDiggerCoffin',
    layers: s.layers,
    min: [-0.36, -0.8, -0.34],
    max: [0.36, 0.8, 0.05],
    cell: 0.011,
    vertices: 3400,
  };
}

/** The only light that has ever been down here at night. It hangs from its ring. */
function lamp(): Sculpt {
  const s = new Sculptor();
  const iron = s.layer(M.rust);
  iron
    .add(place(torus([0, -0.02, 0], 0.034, 0.007), [0, 0, 0], [PI / 2, 0, 0]))
    .add(capsule([0, -0.055, 0], [0, -0.085, 0], 0.014, 0.03))
    .add(cylinder([0, -0.1, 0], 0.068, 0.012, 0.006))
    .add(cylinder([0, -0.262, 0], 0.072, 0.016, 0.006))
    .add(cylinder([0, -0.288, 0], 0.056, 0.014, 0.006));
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    iron.add(
      capsule([cos(a) * 0.062, -0.1, sin(a) * 0.062], [cos(a) * 0.064, -0.26, sin(a) * 0.064], 0.0065),
    );
  }
  s.layer(LAMP_LIGHT).add(
    shape(
      (x, y, z) => {
        const t = (y + 0.18) / 0.07;
        return (hypot(x, z) - 0.047 * sqrt(max(0, 1 - t * t * 0.55))) * 0.8 + max(0, abs(t) - 1) * 0.07;
      },
      [0, -0.18, 0],
      0.1,
    ),
  );
  return {
    name: 'tombDiggerLamp',
    layers: s.layers,
    min: [-0.1, -0.33, -0.1],
    max: [0.1, 0.04, 0.1],
    cell: 0.0055,
    vertices: 900,
  };
}

/** Earth from a grave that has just been dug. Origin on the ground in the middle, long along z. */
function heap(): Sculpt {
  const s = new Sculptor();
  const earth = material(
    (x, y, z) => blend(hex('#33271d'), hex('#6e573f'), max(0, min(1, fbm(x * 7, y * 7, z * 7, 3) + 0.45))),
    { rough: 1, detail: 'stone', edge: hex('#8d7355'), wear: 0.4, crease: 1, vary: 0.4 },
  );
  s.layer(earth, {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 4) * 0.055 + abs(noise3(x * 22, y * 22, z * 22)) * 0.02,
    reliefMax: 0.07,
  })
    .add(ellipsoid([0, -0.04, -0.35], [0.36, 0.25, 0.68]), undefined, 0.08)
    .add(ellipsoid([0.05, -0.05, 0.5], [0.3, 0.2, 0.6]), undefined, 0.12)
    .add(ellipsoid([-0.22, -0.05, 0.1], [0.26, 0.14, 0.9]), undefined, 0.1);
  const bone = s.layer(OLD_BONE);
  bone
    .add(capsule([0.02, 0.2, -0.5], [0.2, 0.22, -0.3], 0.018, 0.022))
    .add(sphere([0.215, 0.225, -0.285], 0.03), undefined, 0.01)
    .add(sphere([-0.05, 0.13, 0.52], 0.062))
    .add(capsule([-0.03, 0.1, 0.57], [-0.01, 0.07, 0.62], 0.035), undefined, 0.03);
  return {
    name: 'tombHeap',
    layers: s.layers,
    min: [-0.62, -0.03, -1.15],
    max: [0.52, 0.34, 1.2],
    cell: 0.019,
    vertices: 620,
  };
}

/** A gravestone that nobody has written on yet. It grows out of the floor, so it goes on below it. */
function rowStone(): Sculpt {
  const s = new Sculptor();
  const round = (x: number, y: number): number => {
    const t = max(0, y - 0.62);
    return hypot(x, t) - 0.29 - max(0, 0.6 - y) * 0.02;
  };
  s.layer(vary(PALE, { edge: hex('#dcd8e6'), wear: 0.7 }), {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.022,
    reliefMax: 0.03,
  }).add(
    shape(
      (x, y, z) => {
        // A corner is missing, and it leans on nobody.
        const chip = 0.13 - hypot(x - 0.25, y - 0.86);
        return max(round(x, y), abs(z) - 0.085, -0.5 - y, chip) * 0.9;
      },
      [0, 0.25, 0],
      0.95,
    ),
  );
  s.layer(VOID_BLACK)
    .add(box([0, 0.56, 0.088], [0.02, 0.15, 0.012], 0.004))
    .add(box([0, 0.62, 0.088], [0.09, 0.02, 0.012], 0.004));
  s.layer(vary(M.leather, { color: hex('#4a3a2b'), rough: 1 }), {
    relief: (x, y, z) => fbm(x * 14, y * 14, z * 14, 3) * 0.04,
    reliefMax: 0.05,
  }).add(ellipsoid([0, 0, 0.02], [0.36, 0.1, 0.2]));
  return {
    name: 'tombRowStone',
    layers: s.layers,
    min: [-0.42, -0.52, -0.24],
    max: [0.42, 0.96, 0.26],
    cell: 0.016,
    vertices: 420,
  };
}

/** The spade. Its edge is brighter than any sword, because it has never been idle. */
function lastWord(): Sculpt {
  const s = new Sculptor();
  const wood = vary(M.wood, { color: hex('#5a4230'), edge: hex('#c09a6c'), wear: 0.8 });
  s.layer(wood, {
    relief: (x, y, z) => fbm(x * 30, y * 7, z * 30, 3) * 0.004,
    reliefMax: 0.004,
  }).add(capsule([0, -0.4, 0], [0, 1.12, 0], 0.0215, 0.024));
  // The handle, polished by one pair of hands
  s.layer(OLD_BONE)
    .add(capsule([-0.085, -0.462, 0], [0.085, -0.462, 0], 0.021))
    .add(sphere([-0.09, -0.462, 0], 0.027), undefined, 0.01)
    .add(sphere([0.09, -0.462, 0], 0.027), undefined, 0.01);
  const iron = s.layer(TARNISH, {
    relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.003,
    reliefMax: 0.003,
  });
  iron
    .add(capsule([0, -0.44, 0], [0, -0.33, 0], 0.028, 0.026))
    .add(capsule([0, 0.98, 0], [0, 1.2, 0], 0.029, 0.042))
    .add(torus([0, 0.98, 0], 0.03, 0.008))
    .add(torus([0, 0.13, 0], 0.024, 0.007));
  // The blade: shoulders to step on, a point for roots, hollow like a hand
  const half = (y: number): number => {
    const t = (y - 1.14) / 0.62;
    return 0.165 * (1 - smoothstep(0.42, 1.04, t) * 0.96) + 0.006;
  };
  const plate = (lo: number, thick: number): Shape =>
    shape(
      (x, y, z) => {
        const curve = (x / 0.17) ** 2 * 0.045 - 0.018;
        const w = half(y);
        const edge = max(0, 1 - (w - abs(x)) / 0.05);
        return (
          max(abs(z - curve) - thick * (1 - edge * 0.75), (abs(x) - w) * 0.8, lo - y, (y - 1.77) * 0.8) * 0.75
        );
      },
      [0, (lo + 1.77) / 2, 0],
      0.4,
    );
  const cross = [
    place(box([0, 0, 0], [0.012, 0.062, 0.08], 0.003), [0, 1.36, 0]),
    place(box([0, 0, 0], [0.036, 0.012, 0.08], 0.003), [0, 1.385, 0]),
  ];
  s.layer(vary(M.darkSteel, { edge: hex('#dfe6e4'), wear: 0.85, vary: 0.4 }), {
    relief: (x, y, z) => fbm(x * 15, y * 9, z * 15, 3) * 0.004 + abs(sin(x * 60 + y * 9)) * 0.0012,
    reliefMax: 0.005,
  })
    .add(subtract(subtract(plate(1.14, 0.0125), cross[0]), cross[1]))
    .add(capsule([-0.165, 1.147, 0.02], [0.165, 1.147, 0.02], 0.015), undefined, 0.008);
  // The sharp part
  s.layer(vary(M.blade, { edge: hex('#ffffff') })).add(
    intersect(
      shape(
        (x, y, z) => {
          const curve = (x / 0.17) ** 2 * 0.045 - 0.018;
          const rim = half(y) - abs(x);
          return max(abs(z - curve) - 0.0072, -rim - 0.006, rim - 0.02) * 0.75;
        },
        [0, 1.55, 0],
        0.36,
      ),
      intersect(halfSpace([0, -1, 0], -1.36), halfSpace([0, 1, 0], 1.79)),
    ),
  );
  // Earth that never comes off, and cloth where the hands go
  s.layer(vary(M.leather, { color: hex('#54422f'), rough: 1 }), {
    relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 3) * 0.008,
    reliefMax: 0.008,
  })
    .add(ellipsoid([0.07, 1.22, 0.012], [0.05, 0.045, 0.02]))
    .add(ellipsoid([-0.09, 1.19, 0.018], [0.04, 0.03, 0.017]))
    .add(ellipsoid([-0.02, 1.54, -0.004], [0.035, 0.055, 0.017]));
  s.layer(SHROUD, { relief: (_x, y) => abs(sin(y * 130)) * 0.0035, reliefMax: 0.0035 })
    .add(capsule([0, -0.3, 0], [0, 0.11, 0], 0.0265))
    .add(capsule([0.02, 0.1, 0.01], [0.055, -0.02, 0.03], 0.012, 0.007), undefined, 0.006);
  return {
    name: 'last-word',
    layers: s.layers,
    min: [-0.22, -0.52, -0.09],
    max: [0.22, 1.82, 0.12],
    cell: 0.006,
    vertices: 5200,
  };
}

export const MODELS: Record<string, () => Sculpt> = {
  tombGravedigger: gravedigger,
  tombDiggerCoffin: coffin,
  tombDiggerLamp: lamp,
  tombHeap: heap,
  tombRowStone: rowStone,
  'last-word': lastWord,
};
