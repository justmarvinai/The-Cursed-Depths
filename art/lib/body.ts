import type { HumanProportions, V3 } from '../../src/shared/rigs.ts';
import { box, capsule, ellipsoid, extrude, intersect, type Shape, sphere } from '../../src/shared/sdf.ts';
import type { Material } from './materials.ts';
import type { Sculptor } from './sculpt.ts';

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
    sole: [capsule(p(0, 0.016, -0.02), p(0.012, 0.016, 0.15), 0.062 * size, 0.064 * size)],
  };
}

type Relief = (x: number, y: number, z: number) => number;

/** Bare arms with fists. `thick` 1 is a grown man. */
export function arms(
  s: Sculptor,
  p: HumanProportions,
  m: Material,
  thick: number,
  hand: number,
  relief: Relief,
): void {
  const flesh = s.layer(m, { relief, reliefMax: 0.012 });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, p.arm), side(k, p.elbow), side(k, p.hand)];
    flesh.add(sphere(a, 0.085 * thick), `arm${tag}`, 0.05);
    for (const l of limb(a, e, 0.072 * thick, 0.08 * thick, 0.054 * thick)) flesh.add(l, `arm${tag}`, 0.03);
    for (const l of limb(e, h, 0.054 * thick, 0.071 * thick, 0.044 * thick))
      flesh.add(l, `elbow${tag}`, 0.03);
    flesh.add(sphere(add(e, [0.01 * k, 0, -0.026]), 0.037 * thick), `elbow${tag}`, 0.03);
    for (const f of fist(h, sub(h, e), [0, 0.28, 1], hand, [k, 0, 0])) flesh.add(f, `hand${tag}`, 0.012);
  }
}

/** Trousers and boots. */
export function legs(
  s: Sculptor,
  p: HumanProportions,
  cloth: Material,
  leather: Material,
  sole: Material,
  thick: number,
  shoe: number,
  relief: Relief,
): void {
  const pants = s.layer(cloth, { relief, reliefMax: 0.012 });
  pants.add(ellipsoid(add(p.hips, [0, 0.02, 0]), [0.165 * thick, 0.12 * thick, 0.135 * thick]), 'hips', 0.06);
  const upper = s.layer(leather, {
    relief: (x, y, z) => relief(x * 0.6, y * 0.6, z * 0.6) * 0.6,
    reliefMax: 0.008,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [l, n, f] = [side(k, p.leg), side(k, p.knee), side(k, p.foot)];
    for (const c of limb(l, n, 0.105 * thick, 0.106 * thick, 0.078 * thick)) pants.add(c, `leg${tag}`, 0.05);
    for (const c of limb(n, f, 0.076 * thick, 0.085 * thick, 0.07 * thick, [0, 0, -0.014]))
      pants.add(c, `knee${tag}`, 0.03);
    const b = boot(f, k, shoe);
    upper.add(
      capsule(mix(n, f, 0.6), add(f, [0, 0.03, 0]), 0.092 * thick, 0.076 * thick),
      // The shaft leans with the shin. Only what is below the ankle belongs to the foot.
      `knee${tag}`,
      0.02,
    );
    for (const u of b.upper) upper.add(u, `foot${tag}`, 0.03);
    s.layer(sole, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([f[0], 0.02, 0.05], [0.24, 0.02, 0.45], 0.004)),
      `foot${tag}`,
      0,
    );
  }
}

/** One crystal of the curse, growing along +y. */
export const gem = (r: number, h: number): Shape =>
  extrude(
    [
      [-r, -h * 0.4],
      [r, -h * 0.4],
      [r * 0.86, h * 0.62],
      [0, h],
      [-r * 0.86, h * 0.62],
    ],
    r * 0.8,
    r * 0.7,
  );
