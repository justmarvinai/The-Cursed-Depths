/**
 * Signed distance shapes: each one answers "how far is this point from my surface?",
 * negative inside. Everything we sculpt is built from these.
 */
export type Vec3 = readonly [number, number, number];
export type DistanceFn = (x: number, y: number, z: number) => number;

export interface Shape {
  d: DistanceFn;
  /** Bounding sphere, used to skip shapes that are far away. */
  c: Vec3;
  r: number;
}

const { abs, cos, hypot, max, min, sin, sqrt } = Math;

export const shape = (d: DistanceFn, c: Vec3, r: number): Shape => ({ d, c, r });

export const sphere = (c: Vec3, r: number): Shape =>
  shape((x, y, z) => sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r, c, r);

export const ellipsoid = (c: Vec3, r: Vec3): Shape => {
  const lo = min(...r);
  return shape(
    (px, py, pz) => {
      const x = px - c[0];
      const y = py - c[1];
      const z = pz - c[2];
      const k0 = sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2);
      const k1 = sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2);
      return k1 < 1e-6 ? -lo : (k0 * (k0 - 1)) / k1;
    },
    c,
    max(...r),
  );
};

/** A rod with round ends. Different radii make a cone. */
export const capsule = (a: Vec3, b: Vec3, r1: number, r2 = r1): Shape => {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const bb = bx * bx + by * by + bz * bz || 1e-9;
  return shape(
    (px, py, pz) => {
      const x = px - a[0];
      const y = py - a[1];
      const z = pz - a[2];
      const h = max(0, min(1, (x * bx + y * by + z * bz) / bb));
      return sqrt((x - bx * h) ** 2 + (y - by * h) ** 2 + (z - bz * h) ** 2) - (r1 + (r2 - r1) * h);
    },
    [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    sqrt(bb) / 2 + max(r1, r2),
  );
};

/** Box with rounded edges. `h` holds half sizes. */
export const box = (c: Vec3, h: Vec3, round = 0.01): Shape =>
  shape(
    (px, py, pz) => {
      const x = abs(px - c[0]) - h[0] + round;
      const y = abs(py - c[1]) - h[1] + round;
      const z = abs(pz - c[2]) - h[2] + round;
      return sqrt(max(x, 0) ** 2 + max(y, 0) ** 2 + max(z, 0) ** 2) + min(max(x, y, z), 0) - round;
    },
    c,
    hypot(...h),
  );

/** Upright cylinder with rounded rims. */
export const cylinder = (c: Vec3, r: number, h: number, round = 0.01): Shape =>
  shape(
    (px, py, pz) => {
      const x = sqrt((px - c[0]) ** 2 + (pz - c[2]) ** 2) - r + round;
      const y = abs(py - c[1]) - h + round;
      return sqrt(max(x, 0) ** 2 + max(y, 0) ** 2) + min(max(x, y), 0) - round;
    },
    c,
    hypot(r, h),
  );

/** Flat ring around the y axis. */
export const torus = (c: Vec3, big: number, small: number): Shape =>
  shape(
    (px, py, pz) => {
      const q = sqrt((px - c[0]) ** 2 + (pz - c[2]) ** 2) - big;
      return sqrt(q * q + (py - c[1]) ** 2) - small;
    },
    c,
    big + small,
  );

/** Moves and turns a shape. Angles in radians, applied in the order x, y, z. */
export const place = (s: Shape, pos: Vec3, rot: Vec3 = [0, 0, 0]): Shape => {
  const [cx, cy, cz] = [cos(rot[0]), cos(rot[1]), cos(rot[2])];
  const [sx, sy, sz] = [sin(rot[0]), sin(rot[1]), sin(rot[2])];
  // Columns of Rz * Ry * Rx
  const m = [
    cy * cz,
    cy * sz,
    -sy,
    sx * sy * cz - cx * sz,
    sx * sy * sz + cx * cz,
    sx * cy,
    cx * sy * cz + sx * sz,
    cx * sy * sz - sx * cz,
    cx * cy,
  ];
  const at = (v: Vec3): Vec3 => [
    m[0] * v[0] + m[3] * v[1] + m[6] * v[2] + pos[0],
    m[1] * v[0] + m[4] * v[1] + m[7] * v[2] + pos[1],
    m[2] * v[0] + m[5] * v[1] + m[8] * v[2] + pos[2],
  ];
  const d = s.d;
  return shape(
    (px, py, pz) => {
      const x = px - pos[0];
      const y = py - pos[1];
      const z = pz - pos[2];
      return d(
        m[0] * x + m[1] * y + m[2] * z,
        m[3] * x + m[4] * y + m[5] * z,
        m[6] * x + m[7] * y + m[8] * z,
      );
    },
    at(s.c),
    s.r,
  );
};

/** Stretches a shape along the axes. Distances stay safe but become less exact. */
export const stretch = (s: Shape, f: Vec3): Shape => {
  const k = min(...f);
  return shape(
    (x, y, z) => s.d(x / f[0], y / f[1], z / f[2]) * k,
    [s.c[0] * f[0], s.c[1] * f[1], s.c[2] * f[2]],
    s.r * max(...f),
  );
};

export const mirrorX = (s: Shape): Shape => shape((x, y, z) => s.d(-x, y, z), [-s.c[0], s.c[1], s.c[2]], s.r);
export const subtract = (a: Shape, b: Shape): Shape =>
  shape((x, y, z) => max(a.d(x, y, z), -b.d(x, y, z)), a.c, a.r);
export const intersect = (a: Shape, b: Shape): Shape =>
  shape((x, y, z) => max(a.d(x, y, z), b.d(x, y, z)), a.r < b.r ? a.c : b.c, min(a.r, b.r));
/** Turns a solid into a skin of the given half thickness. */
export const shell = (a: Shape, t: number): Shape =>
  shape((x, y, z) => abs(a.d(x, y, z)) - t, a.c, a.r + t);
export const inflate = (a: Shape, t: number): Shape => shape((x, y, z) => a.d(x, y, z) - t, a.c, a.r + t);

/** Everything on one side of a plane. `n` points out of the kept side. */
export const halfSpace = (n: Vec3, offset: number): Shape => {
  const l = hypot(...n);
  return shape((x, y, z) => (x * n[0] + y * n[1] + z * n[2]) / l - offset, [0, 0, 0], 1e3);
};

/** A flat outline (x, y) given thickness along z. */
export const extrude = (points: readonly (readonly [number, number])[], half: number, bevel = 0): Shape => {
  const n = points.length;
  let r = 0;
  for (const p of points) r = max(r, hypot(p[0], p[1]));
  return shape(
    (px, py, pz) => {
      let d = 1e9;
      let s = 1;
      for (let i = 0, j = n - 1; i < n; j = i, i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[j];
        const ex = bx - ax;
        const ey = by - ay;
        const wx = px - ax;
        const wy = py - ay;
        const t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
        d = min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
        const c1 = py >= ay;
        const c2 = py < by;
        const c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      const flat = s * sqrt(d);
      // A bevel thins the plate towards its edge, like a ground blade.
      const thick = bevel > 0 ? half * (0.15 + 0.85 * max(0, min(1, -flat / bevel))) : half;
      const w = abs(pz) - thick;
      return sqrt(max(flat, 0) ** 2 + max(w, 0) ** 2) + min(max(flat, w), 0);
    },
    [0, 0, 0],
    hypot(r, half),
  );
};

/** Soft minimum: shapes closer than `k` melt together. */
export const smoothMin = (a: number, b: number, k: number): number => {
  if (k <= 0) return min(a, b);
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
export const smoothMax = (a: number, b: number, k: number): number => -smoothMin(-a, -b, k);
