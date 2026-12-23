import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { MINER, RIGS } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  place,
  shape,
  shell,
  sphere,
  torus,
  type Vec3,
} from '../../src/shared/sdf.ts';
import { add, arms, legs, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  FROZEN_IRON,
  FROZEN_LEATHER,
  FROZEN_SKIN,
  facets,
  GREY_FUR,
  ICE,
  icicle,
  LIT_ICE,
  OLD_COAT,
  SNOW,
  strands,
} from '../parts/frost.ts';

const { abs, atan2, hypot, max, sin, PI } = Math;
const P = MINER;

/** Stood in the ice for a hundred years. Half of it still clings to him. */
function frostMiner(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number =>
    fbm(x * 16, y * 9, z * 16, 3) * 0.006 + abs(sin(y * 26 + x * 14)) * 0.002;
  arms(s, P, FROZEN_SKIN, 1.02, 1.34, sinew);
  legs(s, P, vary(OLD_COAT, { color: [0.15, 0.15, 0.17] }), FROZEN_LEATHER, M.black, 1.04, 1.18, sinew);

  // ---- Long padded coat, stiff with frost, torn open at one side
  const coat = shape(
    (x, y, z) => {
      const low = max(0, 1.0 - y);
      const rx = 0.205 + low * 0.17 + max(0, y - 1.1) * 0.05;
      const rz = 0.162 + low * 0.15;
      const a = atan2(x, z);
      const quilt = -max(0, 1 - abs(sin(y * 26)) * 6) * 0.009 + sin(a * 8 + y * 5) * 0.006;
      const d = (hypot(x / rx, (z - 0.015) / rz) - 1) * rz + quilt + max(0, y - 1.3) * 0.62;
      const hem = 0.56 + noise3(x * 8, 1, z * 8) * 0.07 + (x < -0.02 ? 0.09 : 0);
      const open = z > 0 && y < 0.92 ? 0.02 + (0.92 - y) * 0.3 - abs(x + 0.03) : -1;
      return max(abs(d) - 0.0125, y - 1.45, hem - y, open) * 0.74;
    },
    [0, 1.0, 0.02],
    0.6,
  );
  s.layer(OLD_COAT, {
    weights: (x, y) => {
      const up = smoothstep(1.05, 1.2, y);
      const down = smoothstep(0.98, 0.86, y);
      const mid = max(0, 1 - up - down);
      const out = smoothstep(0.17, 0.26, abs(x)) * 0.5;
      const leg = smoothstep(0, 0.12, abs(x)) * smoothstep(0.86, 0.6, y) * 0.65;
      return [
        ['chest', up * (1 - out)],
        [x > 0 ? 'armL' : 'armR', up * out],
        ['spine', mid],
        ['hips', down * (1 - leg)],
        [x > 0 ? 'legL' : 'legR', down * leg],
      ];
    },
  }).add(coat, 'chest', 0);
  const sleeve = s.layer(OLD_COAT, {
    relief: (x, y, z) =>
      -max(0, 1 - abs(sin(y * 30 + x * 6)) * 5) * 0.007 + noise3(x * 14, y * 14, z * 14) * 0.005,
    reliefMax: 0.01,
  });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    sleeve.add(shell(capsule(a, e, 0.098, 0.088), 0.012), `arm${tag}`, 0.02);
    if (k > 0) sleeve.add(shell(capsule(e, mix(e, h, 0.7), 0.086, 0.08), 0.012), `elbow${tag}`, 0.03);
    else sleeve.cut(sphere(add(e, [0.02 * k, -0.03, 0]), 0.085));
  }
  s.layer(FROZEN_LEATHER, { bone: 'hips', stiff: true }).add(
    shape(
      (x, y, z) =>
        max(abs((hypot(x / 0.222, z / 0.182) - 1) * 0.182) - 0.012, abs(y - 0.985 + x * 0.06) - 0.03),
      [0, 0.985, 0],
      0.25,
    ),
    'hips',
    0,
  );
  s.layer(FROZEN_IRON, { bone: 'hips', stiff: true })
    .add(box([0, 0.985, 0.19], [0.034, 0.03, 0.012], 0.006), 'hips', 0)
    .add(place(torus([0, 0, 0], 0.05, 0.011), [0.2, 0.88, 0.09], [PI / 2, 0.5, 0]), 'hips', 0)
    .add(place(torus([0, 0, 0], 0.04, 0.01), [0.205, 0.83, 0.1], [PI / 2, 1.2, 0]), 'hips', 0);

  // ---- Head: hollow face under a fur collar, beard frozen to one block
  s.layer(FROZEN_SKIN, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 3) * 0.005,
    reliefMax: 0.005,
  })
    .add(capsule([0, 1.36, 0.045], [0, 1.47, 0.1], 0.066, 0.056), 'chest', 0.05)
    .add(ellipsoid([0, 1.585, 0.115], [0.096, 0.112, 0.112]), 'head', 0.02)
    .add(ellipsoid([0, 1.5, 0.17], [0.06, 0.046, 0.057]), 'head', 0.035)
    .add(capsule([-0.052, 1.61, 0.198], [0.052, 1.61, 0.198], 0.021), 'head', 0.022)
    .add(capsule([0, 1.6, 0.212], [0, 1.562, 0.236], 0.012, 0.0165), 'head', 0.016)
    .cut(ellipsoid([0.041, 1.58, 0.216], [0.025, 0.02, 0.026]))
    .cut(ellipsoid([-0.041, 1.58, 0.216], [0.025, 0.02, 0.026]))
    .cut(ellipsoid([0, 1.507, 0.232], [0.036, 0.026, 0.034]));
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.041, 1.58, 0.202], 0.0155), 'head', 0)
    .add(sphere([-0.041, 1.58, 0.202], 0.0155), 'head', 0);
  const beard = s.layer(ICE, { bone: 'head', stiff: true });
  for (let i = -3; i <= 3; i++)
    beard.add(
      place(
        icicle(0.022, 0.15 - abs(i) * 0.022 + (i % 2) * 0.025, i + 4),
        [i * 0.021, 1.492 - abs(i) * -0.004, 0.196 - i * i * 0.004],
        [PI - 0.12, 0, i * 0.05],
      ),
      'head',
      0.012,
    );
  s.layer(SNOW, { bone: 'head', stiff: true, relief: strands(0.008, 80), reliefMax: 0.01 })
    .add(ellipsoid([0, 1.478, 0.176], [0.07, 0.034, 0.05]), 'head', 0.02)
    .add(capsule([-0.05, 1.532, 0.212], [-0.008, 1.54, 0.232], 0.012, 0.014), 'head', 0.01)
    .add(capsule([0.05, 1.532, 0.212], [0.008, 1.54, 0.232], 0.012, 0.014), 'head', 0.01);
  // Fur hat with ear flaps, one of them gone
  s.layer(GREY_FUR, { bone: 'head', stiff: true, relief: strands(0.014), reliefMax: 0.018 })
    .add(ellipsoid([0, 1.675, 0.095], [0.128, 0.078, 0.135]), 'head', 0.03)
    .add(place(torus([0, 0, 0], 0.112, 0.036), [0, 1.65, 0.1], [0.12, 0, 0]), 'head', 0.02)
    .add(capsule([0.118, 1.63, 0.08], [0.112, 1.51, 0.1], 0.036, 0.024), 'head', 0.02);
  // The collar
  s.layer(GREY_FUR, { bone: 'chest', stiff: true, relief: strands(0.018), reliefMax: 0.022 }).add(
    place(torus([0, 0, 0], 0.13, 0.058), [0, 1.4, 0.045], [0.22, 0, 0]),
    'chest',
    0.02,
  );

  // ---- The block he stood in, broken off at the right shoulder, the back and one leg
  const block = s.layer(ICE, { bone: 'chest', stiff: true });
  const lit = s.layer(LIT_ICE, { bone: 'chest', stiff: true });
  const spikes: [number, number, number, number, number, number, number, number][] = [
    [-0.1, 1.34, -0.13, -0.62, 0.3, 0.32, 0.085, 0.4],
    [0.06, 1.3, -0.15, -0.8, 0.8, -0.16, 0.078, 0.34],
    [-0.02, 1.18, -0.16, -1.1, 0.1, 0.1, 0.07, 0.27],
    [0.13, 1.2, -0.12, -1.0, 0.5, -0.7, 0.058, 0.24],
    [-0.16, 1.18, -0.1, -1.0, 0.9, 0.85, 0.06, 0.25],
  ];
  spikes.forEach(([x, y, z, rx, ry, rz, r, h], i) => {
    (i === 1 ? lit : block).add(place(facets(r, h, 6, i + 3), [x, y, z], [rx, ry, rz]), 'chest', 0);
  });
  const shoulder = s.layer(ICE, { bone: 'armR', stiff: true });
  const a = side(-1, P.arm);
  shoulder
    .add(place(facets(0.11, 0.2, 7, 5), add(a, [-0.02, 0.02, 0.0]), [0.1, 0.4, 0.75]), 'armR', 0)
    .add(place(facets(0.06, 0.24, 5, 8), add(a, [-0.05, 0.03, -0.05]), [-0.6, 0.4, 0.45]), 'armR', 0)
    .add(place(facets(0.05, 0.19, 5, 2), add(a, [-0.07, 0.0, 0.05]), [0.5, 0.2, 1.1]), 'armR', 0);
  s.layer(ICE, { bone: 'elbowR', stiff: true })
    .add(
      place(facets(0.074, 0.26, 6, 4), add(side(-1, P.elbow), [-0.02, 0.0, -0.02]), [0.15, 0, PI - 0.42]),
      'elbowR',
      0,
    )
    .add(
      place(facets(0.04, 0.17, 5, 6), add(side(-1, P.elbow), [-0.04, -0.02, -0.04]), [-0.9, 0, 0.9]),
      'elbowR',
      0,
    );
  s.layer(ICE, { bone: 'kneeL', stiff: true })
    .add(place(facets(0.105, 0.24, 6, 2), add(side(1, P.foot), [0.0, 0.02, 0.0]), [0, 0.3, 0.06]), 'kneeL', 0)
    .add(
      place(facets(0.05, 0.2, 5, 7), add(side(1, P.foot), [0.07, 0.05, 0.02]), [0.2, 0, -0.35]),
      'kneeL',
      0,
    );
  // Snow lies where it can: heaps with ragged edges that have begun to slide
  const heap = (d: Vec3): Vec3 => add(side(1, P.arm), d);
  s.layer(SNOW, {
    relief: (x, y, z) => fbm(x * 13, y * 13, z * 13, 3) * 0.02 + fbm(x * 40, y * 40, z * 40, 2) * 0.005,
    reliefMax: 0.024,
  })
    .add(ellipsoid(heap([-0.01, 0.078, 0.01]), [0.07, 0.03, 0.055]), 'armL', 0.03)
    .add(ellipsoid(heap([0.045, 0.058, -0.035]), [0.05, 0.028, 0.045]), 'armL', 0.03)
    .add(ellipsoid([0.02, 1.734, 0.1], [0.078, 0.032, 0.07]), 'head', 0.03)
    .add(ellipsoid([-0.05, 1.722, 0.04], [0.055, 0.03, 0.055]), 'head', 0.03)
    .add(ellipsoid([0.066, 1.712, 0.05], [0.042, 0.026, 0.05]), 'head', 0.03);
  return {
    name: 'frostMiner',
    layers: s.layers,
    min: [-0.78, -0.02, -0.52],
    max: [0.74, 1.86, 0.38],
    cell: 0.0088,
    vertices: 9500,
    crowd: 0.38,
    rig: RIGS.miner,
  };
}

/** His pickaxe never thawed. */
function frostPick(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.oldWood, { edge: [0.7, 0.8, 0.86], wear: 0.6 }), {
    relief: (x, y, z) => sin(atan2(z, x) * 5 + y * 9) * 0.0018,
    reliefMax: 0.002,
  }).add(capsule([0, -0.5, 0], [0, 0.44, 0], 0.025, 0.022));
  const head = s.layer(vary(FROZEN_IRON, { grain: 'x' }));
  head.add(box([0, 0.4, 0], [0.06, 0.05, 0.04], 0.012));
  for (const k of [-1, 1])
    head
      .add(capsule([k * 0.03, 0.405, 0], [k * 0.22, 0.385, 0], 0.033, 0.026), undefined, 0.02)
      .add(capsule([k * 0.22, 0.385, 0], [k * 0.4, 0.29, 0], 0.026, 0.004), undefined, 0.012);
  const ice = s.layer(ICE);
  ice
    .add(place(facets(0.062, 0.42, 6, 3), [-0.06, 0.41, 0], [0, 0.3, PI / 2 + 0.24]))
    .add(place(facets(0.045, 0.22, 5, 6), [-0.02, 0.44, 0.01], [0.2, 0, 0.5]))
    .add(place(facets(0.034, 0.17, 5, 2), [0.08, 0.42, -0.01], [-0.3, 0, -0.65]))
    .add(place(icicle(0.02, 0.17, 2), [-0.17, 0.37, 0], [PI, 0, 0]))
    .add(place(icicle(0.016, 0.12, 5), [-0.24, 0.35, 0.005], [PI, 0, 0]))
    .add(place(icicle(0.016, 0.13, 7), [0.14, 0.37, 0], [PI, 0, 0]));
  s.layer(SNOW).add(ellipsoid([0.0, 0.455, 0], [0.07, 0.018, 0.034]));
  return {
    name: 'frostPick',
    layers: s.layers,
    min: [-0.52, -0.55, -0.12],
    max: [0.46, 0.68, 0.12],
    cell: 0.0082,
    vertices: 3200,
    crowd: 0.4,
  };
}

export const MODELS = { frostMiner, frostPick };
