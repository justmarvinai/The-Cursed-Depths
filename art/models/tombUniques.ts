import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { box, capsule, place, shape, torus } from '../../src/shared/sdf.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { cord, curve } from '../parts/jungle.ts';

import { hewn, OLD_BONE, SHROUD, skull, TARNISH, thornCross, VIOLET, worn } from '../parts/tomb.ts';

const { abs, hypot, max, PI, sin } = Math;

const pitted = worn(34, 0.0022);

/** The pick of whoever dug all of these graves. One notch for each of them, and there is still room. */
function pick(): Sculpt {
  const s = new Sculptor();
  const head = 0.93;
  const iron = s.layer(
    material(
      (x, y, z): Rgb => {
        const rust = clamp(fbm(x * 12, y * 12, z * 12, 4) * 1.7 + 0.3, 0, 1);
        return blend(hex('#4d4a56'), hex('#5e3d33'), rust * 0.7);
      },
      { rough: 0.46, metal: 0.55, detail: 'metal', edge: hex('#dcd7e4'), wear: 0.9, crease: 0.85, vary: 0.3 },
    ),
    worn(22, 0.004),
  );
  // On one side a point that has gone into stone ten thousand times
  const beak = curve(
    [
      [0.03, head + 0.012, 0],
      [0.13, head + 0.036, 0],
      [0.235, head + 0.012, 0],
      [0.335, head - 0.075, 0],
    ],
    5,
  );
  cord(iron, beak, 0.0435, 0.0055, 0.012);
  // On the other a gravestone, broken off and bound to the iron
  iron
    .add(box([0, head, 0], [0.058, 0.052, 0.046], 0.012), undefined, 0.012)
    .add(capsule([0, head + 0.04, 0], [0, head + 0.092, 0], 0.03, 0.012), undefined, 0.01);
  s.layer(
    vary(OLD_BONE, { color: hex('#8d8794'), edge: hex('#e8e3ea'), detail: 'stone', rough: 0.85 }),
    worn(17, 0.007),
  ).add(place(hewn([0.082, 0.094, 0.074], 3.4, 5), [-0.128, head, 0], [0, 0, 0.05]), undefined, 0);
  for (const k of [1, -1])
    s.layer(VIOLET).add(
      place(thornCross(0.034, 0.0062), [-0.128, head + 0.004, 0.0735 * k], [0, k > 0 ? 0 : PI, 0]),
      undefined,
      0,
    );
  // Two iron bands hold the stone
  for (const x of [-0.078, -0.176])
    iron
      .add(box([x, head + 0.093, 0], [0.012, 0.006, 0.079], 0.003), undefined, 0.002)
      .add(box([x, head - 0.093, 0], [0.012, 0.006, 0.079], 0.003), undefined, 0.002)
      .add(box([x, head, 0.075], [0.012, 0.096, 0.006], 0.003), undefined, 0.002)
      .add(box([x, head, -0.075], [0.012, 0.096, 0.006], 0.003), undefined, 0.002);
  iron.add(box([-0.09, head + 0.03, 0], [0.09, 0.016, 0.022], 0.004), undefined, 0.004);
  // The haft with a notch for every grave
  const notches = (_x: number, y: number, z: number): number => {
    const i = y * 34;
    return z > 0 && y > 0.16 && y < 0.72 ? smoothstep(0.24, 0.1, abs(i - Math.round(i))) * -0.0052 : 0;
  };
  s.layer(vary(M.wood, { color: hex('#4a3a34'), edge: hex('#a18a74') }), {
    relief: (x, y, z) => notches(x, y, z) + noise3(x * 50, y * 7, z * 50) * 0.002,
    reliefMax: 0.007,
  }).add(
    shape(
      (x, y, z) =>
        hypot(x - sin(y * 4.4) * 0.006, z) -
        0.0215 -
        smoothstep(0.1, -0.3, y) * 0.004 +
        max(0, abs(y - 0.3) - 0.62),
      [0, 0.3, 0],
      0.66,
    ),
  );
  s.layer(SHROUD, worn(40, 0.002))
    .add(capsule([0, -0.21, 0], [0, 0.07, 0], 0.0265, 0.0265))
    .add(capsule([0, 0.75, 0], [0, 0.83, 0], 0.028, 0.0275))
    .add(
      place(box([0, -0.06, 0], [0.0135, 0.062, 0.0032], 0.002), [0.022, 0.76, 0.012], [0.1, 0.3, 0.22]),
      undefined,
      0,
    )
    .add(
      place(box([0, -0.045, 0], [0.012, 0.046, 0.0032], 0.002), [0.0, 0.76, 0.026], [-0.18, 0, -0.12]),
      undefined,
      0,
    );
  skull(s.layer(OLD_BONE, pitted), [0, -0.33, 0.004], 0, 0.42, 0.1);
  s.layer(TARNISH)
    .add(torus([0, -0.278, 0], 0.023, 0.0075))
    .add(torus([0, 0.86, 0], 0.028, 0.008));
  return {
    name: 'gravediggers-pick',
    layers: s.layers,
    min: [-0.25, -0.4, -0.13],
    max: [0.38, 1.07, 0.13],
    cell: 0.0064,
    vertices: 6200,
  };
}

export const MODELS = {
  'gravediggers-pick': pick,
};
