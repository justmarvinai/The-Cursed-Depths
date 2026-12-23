import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { HUNTER, RIGS } from '../../src/shared/rigs.ts';
import { box, capsule, ellipsoid, place, shape, shell, sphere, torus } from '../../src/shared/sdf.ts';
import { add, arms, legs, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  EXPEDITION,
  FROZEN_IRON,
  FROZEN_LEATHER,
  FROZEN_SKIN,
  facets,
  GREY_FUR,
  ICE,
  icicle,
  LIT_ICE,
  SNOW,
  strands,
  WHITE_FUR,
} from '../parts/frost.ts';

const { abs, atan2, hypot, max, sin, PI } = Math;
const P = HUNTER;

/** Came with the expedition to bring home meat. There was nothing here to hunt but the others. */
function frostHunter(): Sculpt {
  const s = new Sculptor();
  const sinew = (x: number, y: number, z: number): number => fbm(x * 18, y * 9, z * 18, 3) * 0.005;
  arms(s, P, FROZEN_LEATHER, 0.86, 1.22, sinew);
  legs(s, P, vary(EXPEDITION, { color: [0.16, 0.17, 0.19] }), FROZEN_LEATHER, M.black, 0.92, 1.08, sinew);
  // Fur boots, bound with straps
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [n, f] = [side(k, P.knee), side(k, P.foot)];
    s.layer(GREY_FUR, { bone: `knee${tag}`, stiff: true, relief: strands(0.014), reliefMax: 0.018 }).add(
      capsule(mix(n, f, 0.35), mix(n, f, 0.82), 0.09, 0.085),
      `knee${tag}`,
      0.02,
    );
    const straps = s.layer(FROZEN_LEATHER, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      straps.add(
        place(torus([0, 0, 0], 0.092, 0.011), mix(n, f, 0.42 + i * 0.16), [(i % 2) * 0.3 - 0.15, 0, 0.12]),
        `knee${tag}`,
        0,
      );
  }

  // ---- A coat of pelts, short at the front, long at the back
  const coat = shape(
    (x, y, z) => {
      const low = max(0, 1.06 - y);
      const rx = 0.175 + low * 0.24 + max(0, y - 1.1) * 0.06;
      const rz = 0.135 + low * 0.24;
      const a = atan2(x, z);
      const d =
        (hypot(x / rx, (z - 0.01) / rz) - 1) * rz +
        sin(a * 7 + y * 3) * 0.01 * smoothstep(1.1, 0.6, y) +
        strands(0.012, 70)(x, y, z) +
        max(0, y - 1.42) * 0.7;
      const hem = (z > 0.03 ? 0.72 : 0.42) + noise3(x * 9, 1, z * 9) * 0.07 + abs(sin(a * 9)) * 0.03;
      return max(abs(d) - 0.018, y - 1.56, hem - y) * 0.52;
    },
    [0, 1.0, 0],
    0.68,
  );
  s.layer(WHITE_FUR, {
    weights: (x, y, z) => {
      const up = smoothstep(1.12, 1.28, y);
      const mid = smoothstep(0.98, 1.1, y) * (1 - up);
      const out = smoothstep(0.15, 0.24, abs(x)) * up * 0.5;
      const w = smoothstep(0, 0.12, abs(x)) * smoothstep(0.98, 0.6, y) * (z > 0 ? 0.75 : 0.45);
      const t = x > 0 ? 'L' : 'R';
      return [
        ['chest', up - out],
        [`arm${t}`, out],
        ['spine', mid],
        ['hips', max(0, 1 - up - mid - w)],
        [`leg${t}`, w],
      ];
    },
  }).add(coat, 'chest', 0);
  const sleeve = s.layer(WHITE_FUR, { relief: strands(0.014, 70), reliefMax: 0.018 });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    sleeve
      .add(capsule(a, e, 0.09, 0.078), `arm${tag}`, 0.03)
      .add(capsule(e, mix(e, h, 0.42), 0.076, 0.08), `elbow${tag}`, 0.03);
    s.layer(FROZEN_LEATHER, { bone: `elbow${tag}`, stiff: true })
      .add(shell(capsule(mix(e, h, 0.5), mix(e, h, 0.86), 0.056, 0.05), 0.009), `elbow${tag}`, 0)
      .add(place(torus([0, 0, 0], 0.062, 0.01), mix(e, h, 0.62), [0, 0, k * 0.5]), `elbow${tag}`, 0);
  }
  // Belts, a quiver of icicles across the back
  const belt = s.layer(FROZEN_LEATHER, { bone: 'hips', stiff: true });
  belt.add(
    shape(
      (x, y, z) => max(abs((hypot(x / 0.21, z / 0.168) - 1) * 0.168) - 0.014, abs(y - 1.03) - 0.026),
      [0, 1.03, 0],
      0.24,
    ),
    'hips',
    0,
  );
  belt.add(box([-0.19, 0.95, 0.08], [0.045, 0.06, 0.036], 0.014), 'hips', 0);
  s.layer(FROZEN_LEATHER, { bone: 'chest', stiff: true })
    .add(
      place(
        shape((x, y, z) => max(abs(hypot(x, z) - 0.062 - y * 0.03) - 0.009, abs(y) - 0.2), [0, 0, 0], 0.24),
        [-0.06, 1.3, -0.2],
        [-0.12, 0, 0.5],
      ),
      'chest',
      0,
    )
    .add(capsule([0.17, 1.44, 0.1], [-0.16, 1.14, 0.155], 0.016), 'chest', 0.01)
    .add(capsule([0.17, 1.44, 0.1], [0.12, 1.5, -0.1], 0.016), 'chest', 0.01);
  const quiver = s.layer(LIT_ICE, { bone: 'chest', stiff: true });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    quiver.add(
      place(
        facets(0.017, 0.24 + (i % 3) * 0.04, 5, i),
        [-0.155 + sin(a) * 0.036, 1.47, -0.22 + Math.cos(a) * 0.036],
        [-0.14 + sin(a) * 0.1, 0, 0.5 + Math.cos(a) * 0.1],
      ),
      'chest',
      0,
    );
  }

  // ---- Deep hood with the head of a wolf, a scarf of ice over the mouth
  const hood = shape(
    (x, y, z) => {
      const d = hypot(x / 0.138, (y - 1.665) / 0.165, (z - 0.035) / 0.155) - 1;
      const point = max(0, -z) * 0.25;
      const face = hypot(x / 0.086, (y - 1.645) / 0.118) - 1;
      return (
        max((abs(d) - 0.1) * 0.135 - point, z > 0.05 ? -face * 0.09 : -1, 1.5 - y) +
        strands(0.01, 80)(x, y, z) * 0.8
      );
    },
    [0, 1.66, 0.03],
    0.24,
  );
  s.layer(GREY_FUR, { bone: 'head', stiff: true })
    .add(hood, 'head', 0)
    .add(capsule([0, 1.8, 0.12], [0, 1.778, 0.232], 0.05, 0.032), 'head', 0.03)
    .add(capsule([0.07, 1.8, 0.03], [0.105, 1.895, 0.0], 0.034, 0.006), 'head', 0.02)
    .add(capsule([-0.07, 1.8, 0.03], [-0.105, 1.895, 0.0], 0.034, 0.006), 'head', 0.02);
  s.layer(WHITE_FUR, { bone: 'chest', stiff: true, relief: strands(0.02, 60), reliefMax: 0.026 })
    .add(ellipsoid(add(side(1, P.arm), [0.01, 0.05, 0]), [0.125, 0.075, 0.12]), 'chest', 0.04)
    .add(ellipsoid(add(side(-1, P.arm), [-0.01, 0.05, 0]), [0.125, 0.075, 0.12]), 'chest', 0.04);
  // The one warm thing: a red scarf somebody knitted for him
  s.layer(vary(M.redCloth, { edge: [0.8, 0.62, 0.64], wear: 0.5 }), {
    bone: 'chest',
    stiff: true,
    relief: (x, y, z) => sin(y * 90 + x * 24) * 0.004 + noise3(x * 12, y * 12, z * 12) * 0.006,
    reliefMax: 0.01,
  })
    .add(place(torus([0, 0, 0], 0.112, 0.042), [0, 1.53, 0.025], [0.2, 0, 0.08]), 'chest', 0.02)
    .add(place(torus([0, 0, 0], 0.122, 0.034), [0, 1.485, 0.02], [0.1, 0, -0.12]), 'chest', 0.02)
    .add(
      place(box([0, -0.17, 0], [0.05, 0.18, 0.012], 0.01), [0.085, 1.48, 0.14], [-0.1, 0.2, 0.12]),
      'chest',
      0.02,
    );
  s.layer(FROZEN_SKIN, { bone: 'head', stiff: true }).add(
    ellipsoid([0, 1.645, 0.075], [0.084, 0.108, 0.088]),
    'head',
    0,
  );
  s.layer(M.black, { bone: 'head', stiff: true })
    .add(ellipsoid([0.034, 1.665, 0.146], [0.026, 0.018, 0.02]), 'head', 0)
    .add(ellipsoid([-0.034, 1.665, 0.146], [0.026, 0.018, 0.02]), 'head', 0);
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.034, 1.665, 0.157], 0.0125), 'head', 0)
    .add(sphere([-0.034, 1.665, 0.157], 0.0125), 'head', 0);
  s.layer(ICE, { bone: 'head', stiff: true })
    .add(ellipsoid([0, 1.578, 0.108], [0.078, 0.052, 0.078]), 'head', 0.01)
    .add(place(icicle(0.02, 0.12, 2), [0.02, 1.55, 0.165], [PI - 0.1, 0, 0]), 'head', 0.015)
    .add(place(icicle(0.017, 0.1, 4), [-0.022, 1.552, 0.163], [PI - 0.1, 0, 0]), 'head', 0.015)
    .add(place(icicle(0.014, 0.07, 6), [0.052, 1.556, 0.145], [PI - 0.1, 0, 0]), 'head', 0.012)
    .add(place(icicle(0.014, 0.08, 7), [-0.052, 1.556, 0.145], [PI - 0.1, 0, 0]), 'head', 0.012);
  s.layer(M.bone, { bone: 'head', stiff: true })
    .add(capsule([0.02, 1.758, 0.24], [0.022, 1.725, 0.246], 0.008, 0.002), 'head', 0)
    .add(capsule([-0.02, 1.758, 0.24], [-0.022, 1.725, 0.246], 0.008, 0.002), 'head', 0);
  s.layer(ICE, { bone: 'chest', stiff: true })
    .add(
      place(facets(0.034, 0.2, 5, 3), add(side(1, P.arm), [0.03, 0.08, -0.03]), [-0.5, 0, -0.5]),
      'chest',
      0,
    )
    .add(
      place(facets(0.028, 0.15, 5, 6), add(side(1, P.arm), [0.07, 0.06, 0.02]), [0.1, 0, -0.95]),
      'chest',
      0,
    );
  return {
    name: 'frostHunter',
    layers: s.layers,
    min: [-0.72, -0.02, -0.42],
    max: [0.72, 2.0, 0.36],
    cell: 0.0088,
    vertices: 9500,
    crowd: 0.38,
    rig: RIGS.frostHunter,
  };
}

/** A harpoon gun for things that do not live in water. The right hand holds it at y = 0, the front points along +y. */
function frostCrossbow(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.oldWood, { edge: [0.7, 0.8, 0.86], wear: 0.6 }), {
    relief: (x, y, z) => sin((x + z) * 60 + y * 7) * 0.0015,
    reliefMax: 0.0015,
  })
    .add(box([0, 0.2, 0.01], [0.026, 0.36, 0.034], 0.012))
    .add(capsule([0, -0.14, 0.0], [0, -0.3, -0.045], 0.034, 0.042), undefined, 0.03)
    .add(capsule([0, 0, -0.01], [0, -0.05, -0.1], 0.021, 0.019), undefined, 0.02);
  // The bow: a rib of dark ice bound with iron
  const bow = s.layer(ICE);
  for (const k of [-1, 1]) {
    bow
      .add(capsule([0, 0.54, 0.02], [k * 0.2, 0.56, 0.02], 0.034, 0.03), undefined, 0.02)
      .add(capsule([k * 0.2, 0.56, 0.02], [k * 0.4, 0.44, 0.02], 0.03, 0.014), undefined, 0.02)
      .add(place(facets(0.02, 0.13, 5, k + 4), [k * 0.21, 0.57, 0.02], [0, 0, -k * 0.35]))
      .add(place(facets(0.016, 0.1, 5, k + 7), [k * 0.31, 0.52, 0.02], [0, 0, -k * 0.7]));
  }
  s.layer(vary(FROZEN_IRON, { grain: 'x' }))
    .add(box([0, 0.54, 0.015], [0.048, 0.034, 0.045], 0.01))
    .add(torus([0, 0.28, 0.01], 0.046, 0.009))
    .add(box([0, 0.06, 0.05], [0.018, 0.05, 0.016], 0.006))
    .add(capsule([0.4, 0.44, 0.02], [0.02, 0.1, 0.06], 0.006))
    .add(capsule([-0.4, 0.44, 0.02], [-0.02, 0.1, 0.06], 0.006));
  s.layer(SNOW)
    .add(ellipsoid([0, 0.54, 0.062], [0.05, 0.03, 0.014]))
    .add(ellipsoid([0.14, 0.575, 0.045], [0.06, 0.02, 0.014]));
  return {
    name: 'frostCrossbow',
    layers: s.layers,
    min: [-0.46, -0.38, -0.16],
    max: [0.46, 0.74, 0.12],
    cell: 0.0082,
    vertices: 3200,
    crowd: 0.4,
  };
}

/** What it shoots. The point lies at +y, the middle at the origin. */
function frostBolt(): Sculpt {
  const s = new Sculptor();
  s.layer(LIT_ICE)
    .add(place(facets(0.045, 0.6, 6, 2), [0, -0.12, 0], [0, 0, 0]))
    .add(place(facets(0.026, 0.3, 5, 5), [0.03, -0.14, 0.01], [0, 0, -0.16]))
    .add(place(facets(0.024, 0.26, 5, 7), [-0.03, -0.16, -0.01], [0, 0, 0.18]))
    .add(place(facets(0.022, 0.24, 5, 3), [0, -0.18, 0.034], [0.18, 0, 0]));
  return {
    name: 'frostBolt',
    layers: s.layers,
    min: [-0.11, -0.32, -0.11],
    max: [0.11, 0.52, 0.11],
    cell: 0.0075,
    vertices: 1100,
  };
}

export const MODELS = { frostHunter, frostCrossbow, frostBolt };
