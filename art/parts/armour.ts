import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { HERO, RIGS, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
} from '../../src/shared/sdf.ts';
import { cross, side, sub, unit } from '../lib/body.ts';
import type { Sculpt, Sculptor } from '../lib/sculpt.ts';

/** Shapes that several pieces of the hero's armour share. */
const { abs, atan2, hypot, max, min, sin, cos, sqrt } = Math;

export const SIDES = [1, -1] as const;
export const tagOf = (k: number): 'L' | 'R' => (k > 0 ? 'L' : 'R');

/** All joints of one side. */
export const joints = (k: number) => ({
  tag: tagOf(k),
  arm: side(k, HERO.arm),
  elbow: side(k, HERO.elbow),
  hand: side(k, HERO.hand),
  leg: side(k, HERO.leg),
  knee: side(k, HERO.knee),
  foot: side(k, HERO.foot),
  /** Along the forearm, from the elbow to the hand. */
  down: unit(sub(side(k, HERO.hand), side(k, HERO.elbow))),
});

type Box3 = [number, number, number];

/** Everything the hero wears shares one skeleton. */
export const worn = (
  name: string,
  s: Sculptor,
  min3: Box3,
  max3: Box3,
  vertices: number,
  cell = 0.0066,
): Sculpt => ({ name, layers: s.layers, min: min3, max: max3, cell, vertices, rig: RIGS.hero });

/** A skirt hangs from the hips and follows both legs a little. */
export const legWeights =
  (share: number, low = 0.68, middle = 0.1) =>
  (x: number, y: number): [string, number][] => {
    const leg = smoothstep(1.0, low, y) * share;
    const left = smoothstep(-middle, middle, x);
    return [
      ['hips', 1 - leg],
      ['legL', leg * left],
      ['legR', leg * (1 - left)],
    ];
  };

/** A band around an upright body. */
export const beltRing = (y: number, rx: number, rz: number, h: number, t: number, z0 = 0): Shape =>
  shape(
    (x, py, z) => max(abs((hypot(x / rx, (z - z0) / rz) - 1) * rz) - t, abs(py - y) - h),
    [0, y, z0],
    max(rx, rz) + t,
  );

/** A band around a limb, `t` of the way from a to b. */
export const band = (a: V3, b: V3, t: number, r: number, half: number, thick: number): Shape => {
  const d = sub(b, a);
  const long = hypot(...d);
  const n = unit(d);
  const c: V3 = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
  return shape(
    (x, y, z) => {
      const [px, py, pz] = [x - c[0], y - c[1], z - c[2]];
      const u = px * n[0] + py * n[1] + pz * n[2];
      const v = hypot(px - n[0] * u, py - n[1] * u, pz - n[2] * u);
      return max(abs(v - r) - thick, abs(u) - half);
    },
    c,
    r + thick + half + long * 0,
  );
};

/** Position around a limb: angle and way along it. Used to lay mail and seams on arms and legs. */
export const around = (a: V3, b: V3) => {
  const d = sub(b, a);
  const long = hypot(...d);
  const n = unit(d);
  const u = unit(cross(n, abs(n[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0]));
  const v = cross(n, u);
  return (x: number, y: number, z: number): [number, number] => {
    const p: V3 = [x - a[0], y - a[1], z - a[2]];
    return [
      atan2(p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * v[0] + p[1] * v[1] + p[2] * v[2]),
      p[0] * n[0] + p[1] * n[1] + p[2] * n[2] + long * 0,
    ];
  };
};

/** Mail hangs in soft folds. The rings themselves are drawn by the material. */
export const mailFolds = (x: number, y: number, z: number): number =>
  noise3(x * 11, y * 16, z * 11) * 0.004 + noise3(x * 27, y * 30, z * 27) * 0.0016;

/** The curved shape under every breastplate. */
export const plateShape = shape(
  (x, y, z) => {
    const w = 0.215 - max(0, 1.33 - y) * 0.27;
    const front =
      0.158 + 0.024 * (1 - min(1, abs(x) / 0.16)) - max(0, y - 1.42) * 0.35 - max(0, 1.22 - y) * 0.35;
    const depth = z > 0 ? front : 0.145;
    return (hypot(x / w, z / depth) - 1) * min(w, depth) * 0.85;
  },
  [0, 1.3, 0],
  0.34,
);

const sweep = (k: number, x: number, y: number): number => (atan2(k * x, y) + 0.75) / 2.3;
/** Shoulder armour: layered plates, each lapping over the next. */
export function pauldron(k: number, size: number, plates: number, flare: number) {
  const tilt = 0.3 * k;
  const at: V3 = [k * 0.262, 1.452, 0];
  // Every plate is a shape of its own. One formula for all of them would break off where they meet.
  const lame = (i: number, x: number, y: number, z: number): { skin: number; end: number; along: number } => {
    const along = sweep(k, x, y) * plates - i;
    const step = max(0, min(1, along));
    const ridge = max(0, 1 - abs(z) / 0.02) * 0.007;
    const r = 0.112 * size + (0.021 * step ** 1.5 - (along < 0 ? 0.006 : 0)) * flare + ridge;
    const skin = (hypot(x / 1.05, y / 0.98, z / 1.2) - r) * 0.72;
    // It begins a little under the one above.
    const end = (max(-0.16 * (i > 0 ? 1 : 0) - along, along - 1) * 0.24) / plates;
    return { skin, end: max(end, 0.035 - y - 0.07, abs(z) - 0.2), along };
  };
  const layered = (thick: number, from: number, r: number): Shape =>
    shape(
      (x, y, z) => {
        let d = 1;
        for (let i = 0; i < plates; i++) {
          const { skin, end, along } = lame(i, x, y, z);
          const low = from > 0 ? ((from - along) * 0.24) / plates : -1;
          d = min(d, max(abs(skin) - thick, end, low));
        }
        return d;
      },
      [0, 0, 0],
      r,
    );
  return {
    plate: place(layered(0.0085, 0, 0.2 * size), at, [0, 0, -tilt]),
    rim: place(layered(0.0115, 1 - 0.035 * plates, 0.22 * size), at, [0, 0, -tilt]),
  };
}

/** The padded body, wider by `more`. Shirts and jerkins lie on top of it. */
export const torso = (more: number): { shape: Shape; bone: string; k: number }[] => [
  { shape: ellipsoid([0, 1.02, 0], [0.165 + more, 0.13, 0.125 + more]), bone: 'hips', k: 0.06 },
  { shape: ellipsoid([0, 1.16, 0.004], [0.155 + more, 0.14, 0.118 + more]), bone: 'spine', k: 0.06 },
  {
    shape: ellipsoid([0, 1.35, 0.005], [0.205 + more, 0.165 + more, 0.138 + more]),
    bone: 'chest',
    k: 0.07,
  },
];

/** A short skirt of mail or leather below the belt, down to `hem`. */
export const skirt = (hem: number, wide = 1): Shape =>
  shape(
    (x, y, z) => {
      const drop = max(0, 1.0 - y);
      const r = 0.168 + drop * 0.24 * wide + sin(atan2(x, z) * 8) * 0.006 * min(1, drop * 6);
      const d = (hypot(x / 1.12, z / 0.93) - r) * 0.93;
      return max(abs(d) - 0.009, y - 1.0, hem + sin(atan2(x, z) * 9) * 0.012 - y);
    },
    [0, 0.88, 0],
    0.36,
  );

/** Opening of hoods and caps around the face. */
export const faceOpening = place(ellipsoid([0, 0, 0], [0.098, 0.132, 0.16]), [0, 1.692, 0.16], [0.12, 0, 0]);

/** A small buckle on a strap, facing along `n`. */
export const buckle = (at: V3, turn: V3, size = 1): Shape => {
  const frame = shape(
    (x, y, z) => {
      const e = max(abs(x) - 0.019 * size, abs(y) - 0.016 * size);
      return max(abs(e) - 0.004 * size, abs(z) - 0.005 * size);
    },
    [0, 0, 0],
    0.03 * size,
  );
  return place(frame, at, turn);
};

/** A round nail head. */
export const rivet = (at: V3, r = 0.007): Shape => sphere(at, r);

export const leatherGrain = (x: number, y: number, z: number): number =>
  fbm(x * 20, y * 20, z * 20, 2) * 0.0024 + noise3(x * 8, y * 8, z * 8) * 0.0015;

/** Point on an upright oval, used to set rivets and studs around the body. */
export const onOval = (angle: number, y: number, rx: number, rz: number, z0 = 0): V3 => [
  sin(angle) * rx,
  y,
  z0 + cos(angle) * rz,
];

/** Front half of a plate around a limb. */
export const frontPlate = (a: V3, b: V3, r1: number, r2: number, t: number, back = 0): Shape =>
  intersect(shell(capsule(a, b, r1, r2), t), halfSpace([0, 0, -1], back - (a[2] + b[2]) / 2));

export const slab = (at: V3, half: V3, turn: V3, round = 0.004): Shape =>
  place(box([0, 0, 0], half, round), at, turn);

/** Fur: pointed locks that lie over each other like tiles, and hair in them. `deep` is how far they stand out. */
export const furry =
  (deep: number, fine = 1) =>
  (x: number, y: number, z: number): number => {
    const where = noise3(x * 19 * fine, y * 5, z * 19 * fine);
    const v = y * 17 * fine + where * 2.6;
    const up = v - Math.floor(v);
    // Every row has its own locks.
    const lock = abs(noise3(x * 31 * fine, Math.floor(v) * 7.3, z * 31 * fine));
    const hair = 1 - abs(noise3(x * 62 * fine, y * 11, z * 62 * fine)) * 1.6;
    return ((1 - up) * (0.35 + 0.65 * (1 - min(1, lock * 2))) * 0.72 + hair * 0.28) * deep;
  };

/**
 * Overlapping scales: rows of rounded plates, each row half a plate further. `u` runs around, `v` upwards, both
 * counted in plates.
 */
export const scales = (u: number, v: number, deep: number): number => {
  const row = Math.floor(v);
  const up = v - row;
  const across = u + (row % 2 ? 0.5 : 0);
  const x = across - Math.floor(across) - 0.5;
  // The round lower edge of a plate lies on top of the row below.
  const edge = 0.5 - sqrt(max(0, 0.27 - x * x));
  const on = up > edge ? 1 - (up - edge) * 0.75 : 0.12 + up * 0.5;
  const ridge = max(0, 1 - abs(x) / 0.12) * 0.12;
  return -(on + ridge) * deep;
};
