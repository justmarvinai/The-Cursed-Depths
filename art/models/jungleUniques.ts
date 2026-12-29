import { smoothstep } from '../../src/shared/math.ts';
import { fbm } from '../../src/shared/noise.ts';
import { capsule, ellipsoid, torus } from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { bark, cord, curve, ROOT } from '../parts/jungle.ts';

const { abs, atan2, hypot, sin } = Math;

type P = [number, number, number];

const wound = (x: number, y: number, z: number): number => sin(y * 200 + atan2(z, x)) * 0.0016;

/** Half of the horn of a great beetle on a haft of root wood. Something still jumps between its ends. */
function thunderhorn(): Sculpt {
  const s = new Sculptor();
  const head = 0.62;
  const shell = vary(M.black, {
    color: hex('#1b2632'),
    edge: hex('#8fb6d4'),
    rough: 0.24,
    metal: 0.35,
    wear: 0.6,
    crease: 0.7,
  });
  s.layer(ROOT, { ...bark(0.0035) }).add(capsule([0, -0.165, 0], [0, head, 0], 0.0205, 0.0215));
  const rings = (x: number, y: number, z: number): number =>
    sin(hypot(x, y - head) * 130) * 0.0016 * smoothstep(0.05, 0.1, abs(x)) +
    fbm(x * 30, y * 30, z * 30, 2) * 0.002;
  const horn = s.layer(shell, { relief: rings, reliefMax: 0.004 });
  // A heavy knob in front, and two ends that bend towards each other
  horn
    .add(ellipsoid([0.01, head, 0], [0.082, 0.062, 0.058]))
    .add(ellipsoid([0.1, head, 0], [0.044, 0.074, 0.07]), undefined, 0.03);
  const upper = curve(
    [
      [-0.03, head + 0.02, 0],
      [-0.075, head + 0.095, 0],
      [-0.045, head + 0.18, 0],
      [0.025, head + 0.225, 0],
    ],
    4,
  ) as P[];
  const lower = curve(
    [
      [-0.04, head - 0.005, 0],
      [-0.125, head + 0.012, 0],
      [-0.17, head + 0.075, 0],
      [-0.155, head + 0.14, 0],
    ],
    4,
  ) as P[];
  cord(horn, upper, 0.04, 0.007, 0.022);
  cord(horn, lower, 0.036, 0.007, 0.022);
  // Cracks in which the storm can be seen
  const spark = material('#5cc4ff', {
    rough: 0.3,
    glow: 0.7,
    edge: hex('#ffffff'),
    wear: 0.3,
    crease: 0,
    vary: 0.1,
  });
  const storm = s.layer(spark);
  for (const k of [1, -1]) {
    cord(
      storm,
      [
        [0.132, head + 0.03, 0.045 * k],
        [0.1, head + 0.012, 0.066 * k],
        [0.075, head + 0.028, 0.056 * k],
        [0.03, head, 0.057 * k],
        [-0.012, head + 0.018, 0.054 * k],
      ],
      0.0062,
      0.0045,
      0.002,
    );
    cord(
      storm,
      [
        [0.075, head + 0.028, 0.056 * k],
        [0.062, head + 0.048, 0.043 * k],
      ],
      0.0045,
      0.003,
      0.002,
    );
    cord(
      storm,
      [
        [0.03, head, 0.057 * k],
        [0.012, head - 0.03, 0.05 * k],
      ],
      0.0045,
      0.003,
      0.002,
    );
  }
  // It jumps from one end to the other.
  const [a, b] = [upper[upper.length - 1], lower[lower.length - 1]];
  cord(
    storm,
    Array.from({ length: 7 }, (_, i): P => {
      const t = i / 6;
      const off = i % 6 ? (i % 2 ? 0.02 : -0.016) : 0;
      return [a[0] + (b[0] - a[0]) * t + off * 0.5, a[1] + (b[1] - a[1]) * t + off, (i % 3) * 0.006 - 0.006];
    }),
    0.0052,
    0.0052,
    0.001,
  );
  storm.add(ellipsoid([0.143, head, 0], [0.0095, 0.03, 0.028]));
  s.layer(M.brass)
    .add(torus([0, head - 0.068, 0], 0.0255, 0.009))
    .add(torus([0, 0.095, 0], 0.0235, 0.007))
    .add(ellipsoid([0, -0.18, 0], [0.03, 0.026, 0.03]));
  s.layer(vary(M.darkLeather, { color: hex('#26313a'), edge: hex('#7f99aa') }), {
    relief: wound,
    reliefMax: 0.002,
  }).add(capsule([0, -0.14, 0], [0, 0.085, 0], 0.025, 0.024));
  return {
    name: 'thunderhorn',
    layers: s.layers,
    min: [-0.23, -0.23, -0.1],
    max: [0.18, 0.89, 0.1],
    cell: 0.0048,
    vertices: 4400,
  };
}

export const MODELS = {
  thunderhorn,
};
