import type { V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, type Shape, sphere } from '../../src/shared/sdf.ts';

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mix = (a: V3, b: V3, t: number): V3 => add(a, mul(sub(b, a), t));
export const unit = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** Puts a left-side point on the wanted side: +1 left, -1 right. */
export const side = (s: number, v: V3): V3 => [v[0] * s, v[1], v[2]];

/**
 * A closed fist around a grip. `palm` is the wrist, `down` points from the wrist to the knuckles,
 * `grip` runs along the handle. Returns the fingers, each made of three segments.
 */
export function fist(wrist: V3, down: V3, grip: V3, size: number, outward: V3): Shape[] {
  const d = unit(down);
  const g = unit(grip);
  const o = unit(outward);
  const at = (a: number, b: number, c: number): V3 =>
    add(wrist, add(mul(d, a * size), add(mul(g, b * size), mul(o, c * size))));
  const shapes: Shape[] = [
    // Back of the hand and palm
    capsule(at(0.01, 0, 0.008), at(0.06, 0.012, 0.02), 0.034 * size, 0.036 * size),
    capsule(at(0.02, -0.022, 0.01), at(0.065, -0.03, 0.018), 0.026 * size, 0.026 * size),
  ];
  for (let i = 0; i < 4; i++) {
    const b = 0.043 - i * 0.027;
    const long = i === 1 || i === 2 ? 1.06 : i === 3 ? 0.86 : 1;
    const r = (0.0155 - i * 0.0009) * size;
    const knuckle = at(0.072 * long, b, 0.026);
    const middle = at(0.108 * long, b, -0.004);
    const tip = at(0.084, b, -0.036);
    const end = at(0.054, b, -0.034);
    shapes.push(sphere(knuckle, r * 1.22), capsule(knuckle, middle, r * 1.1, r));
    shapes.push(capsule(middle, tip, r), capsule(tip, end, r, r * 0.9));
  }
  shapes.push(
    capsule(at(0.018, 0.034, -0.004), at(0.05, 0.056, -0.028), 0.019 * size, 0.0165 * size),
    capsule(at(0.05, 0.056, -0.028), at(0.082, 0.032, -0.052), 0.0165 * size, 0.0145 * size),
  );
  return shapes;
}

/** A leg or arm segment with a muscle belly instead of a plain tube. */
export function limb(a: V3, b: V3, r1: number, belly: number, r2: number, bulge: V3 = [0, 0, 0]): Shape[] {
  const m = add(mix(a, b, 0.38), bulge);
  return [capsule(a, m, r1, belly), capsule(m, b, belly, r2)];
}

/** A boot: heel, arch, ball, toe cap and a flat sole. */
export function boot(ankle: V3, s: number, size: number): { upper: Shape[]; sole: Shape[] } {
  const p = (x: number, y: number, z: number): V3 => [ankle[0] + x * s * size, y * size, ankle[2] + z * size];
  return {
    upper: [
      capsule(p(0, 0.13, 0), p(0, 0.06, -0.012), 0.062 * size, 0.056 * size),
      capsule(p(0, 0.075, 0.02), p(0.012, 0.058, 0.14), 0.058 * size, 0.05 * size),
      ellipsoid(p(0.014, 0.05, 0.165), [0.058 * size, 0.042 * size, 0.066 * size]),
    ],
    sole: [
      capsule(p(0, 0.016, -0.02), p(0.012, 0.016, 0.15), 0.062 * size, 0.064 * size),
    ],
  };
}
