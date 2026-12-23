import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, type V3, WALKER } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, shape, sphere } from '../../src/shared/sdf.ts';
import { add, mix, side } from '../lib/body.ts';
import { vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { blade, cord, curve, DEEP_LEAF, EYE, knots, LEAF, MOSS, ROOT, THORN, VINE } from '../parts/jungle.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
const P = WALKER;

/** Grooves of old bark, along the body. */
const groove = (x: number, y: number, z: number): number =>
  abs(noise3(x * 13, y * 2.6, z * 13)) * 0.045 + fbm(x * 22, y * 7, z * 22, 2) * 0.012 - 0.012;

/** A stump that got up one day. It still does everything slowly. */
function jungleRootwalker(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, { relief: groove, reliefMax: 0.035, soften: 0.07 });
  wood
    .add(ellipsoid([0, 1.02, 0], [0.19, 0.15, 0.16]), 'hips', 0.07)
    .add(capsule([0, 1.1, 0], [0, 1.26, 0.01], 0.15, 0.19), 'spine', 0.08)
    .add(ellipsoid([0, 1.44, 0.01], [0.32, 0.23, 0.22]), 'chest', 0.09)
    // Shoulders like the stubs of two great branches
    .add(capsule([0.2, 1.52, -0.02], [0.4, 1.68, -0.04], 0.15, 0.1), 'chest', 0.08)
    .add(capsule([-0.2, 1.52, -0.02], [-0.38, 1.62, -0.04], 0.15, 0.11), 'chest', 0.08)
    // Broken trunk behind the head
    .add(
      shape(
        (x, y, z) => {
          const top = 1.92 + sin(atan2(x, z) * 3 + 1) * 0.07 + noise3(x * 16, 2, z * 16) * 0.09;
          return max((hypot(x, z + 0.06) - 0.17 - max(0, 1.75 - y) * 0.25) * 0.8, (y - top) * 0.8, 1.4 - y);
        },
        [0, 1.7, -0.05],
        0.42,
      ),
      'chest',
      0.06,
    );
  // The splintered wood inside is lighter.
  s.layer(vary(VINE, { color: [0.24, 0.16, 0.08], glow: 0 }), { bone: 'chest', stiff: true }).add(
    ellipsoid([0, 1.84, -0.06], [0.12, 0.035, 0.12]),
    'chest',
    0,
  );
  // ---- The face sits low in front of the chest: a hollow with two lights
  const face = s.layer(ROOT, { relief: groove, reliefMax: 0.03, bone: 'head' });
  face
    .add(ellipsoid([0, 1.6, 0.2], [0.16, 0.19, 0.12]), 'head', 0.05)
    .add(capsule([-0.13, 1.7, 0.27], [0.13, 1.7, 0.27], 0.042), 'head', 0.03)
    .add(capsule([0, 1.68, 0.3], [0, 1.54, 0.35], 0.032, 0.042), 'head', 0.03)
    .add(capsule([0.08, 1.46, 0.27], [0.03, 1.3, 0.31], 0.036, 0.008), 'head', 0.03)
    .add(capsule([-0.03, 1.46, 0.29], [-0.07, 1.24, 0.32], 0.04, 0.008), 'head', 0.03)
    .add(capsule([-0.1, 1.48, 0.25], [-0.14, 1.34, 0.28], 0.03, 0.008), 'head', 0.03)
    .cut(ellipsoid([0.07, 1.635, 0.32], [0.045, 0.034, 0.07]))
    .cut(ellipsoid([-0.07, 1.635, 0.32], [0.045, 0.034, 0.07]))
    .cut(ellipsoid([0, 1.475, 0.35], [0.085, 0.026, 0.08]));
  s.layer(EYE, { bone: 'head', stiff: true })
    .add(ellipsoid([0.07, 1.635, 0.265], [0.03, 0.024, 0.024]), 'head', 0)
    .add(ellipsoid([-0.07, 1.635, 0.265], [0.03, 0.024, 0.024]), 'head', 0);
  // ---- Arms: bundles of roots. They end in long fingers that nearly touch the ground.
  const twist = s.layer(VINE, { ...knots(0.008), soften: 0.05 });
  const claws = s.layer(THORN, { stiff: true });
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const [l, n, f] = [side(k, P.leg), side(k, P.knee), side(k, P.foot)];
    wood
      .add(capsule(a, mix(a, e, 0.5), 0.12, 0.085), `arm${tag}`, 0.06)
      .add(capsule(mix(a, e, 0.5), e, 0.085, 0.095), `arm${tag}`, 0.05)
      .add(capsule(e, mix(e, h, 0.55), 0.095, 0.115), `elbow${tag}`, 0.05)
      .add(capsule(mix(e, h, 0.55), h, 0.115, 0.085), `elbow${tag}`, 0.05);
    for (let i = 0; i < 2; i++)
      cord(
        { add: (sh, _b, soft) => twist.add(sh, i === 0 ? `arm${tag}` : `elbow${tag}`, soft) },
        curve(
          Array.from({ length: 6 }, (_, j): V3 => {
            const [from, to] = i === 0 ? [a, e] : [e, h];
            const p = mix(from, to, j / 5);
            const w = j * 1.35 + i * 2;
            return [p[0] + cos(w) * 0.1, p[1], p[2] + sin(w) * 0.105];
          }),
          3,
        ),
        0.024,
        0.018,
        0.01,
      );
    for (let i = 0; i < 4; i++) {
      const w = (i - 1.5) * 0.42;
      const from = add(h, [sin(w) * 0.05 * k, -0.05, 0.03 + cos(w) * 0.03]);
      const middle = add(from, [(0.03 + sin(w) * 0.09) * k, -0.17, sin(w * 1.5) * 0.06]);
      const tip = add(middle, [sin(w) * 0.06 * k, -0.2, 0.05]);
      wood
        .add(capsule(from, middle, 0.044, 0.03), `hand${tag}`, 0.02)
        .add(capsule(middle, mix(middle, tip, 0.6), 0.03, 0.02), `hand${tag}`, 0.02);
      claws.add(capsule(mix(middle, tip, 0.5), tip, 0.021, 0.003), `hand${tag}`, 0.004);
    }
    // ---- Legs: trunks that split into toes
    wood
      .add(capsule(l, n, 0.125, 0.095), `leg${tag}`, 0.06)
      .add(capsule(n, add(f, [0, 0.06, 0]), 0.095, 0.11), `knee${tag}`, 0.05)
      .add(sphere(add(n, [0, 0, 0.05]), 0.075), `knee${tag}`, 0.04);
    for (let i = 0; i < 5; i++) {
      const w = -1.1 + i * 0.75 + (i > 3 ? 0.9 : 0);
      const toe = add(f, [sin(w) * 0.23 * (k > 0 ? 1 : 1), -0.085, cos(w) * 0.25 + 0.03]);
      wood.add(capsule(add(f, [0, 0.02, 0.01]), toe, 0.075, 0.03), `foot${tag}`, 0.05);
    }
    // Thorns on shoulder and forearm
    for (let i = 0; i < 3; i++) {
      const at = mix(e, h, 0.15 + i * 0.28);
      claws.add(
        capsule(add(at, [0.06 * k, 0.02, -0.05]), add(at, [0.17 * k, 0.09, -0.12]), 0.028, 0.003),
        `elbow${tag}`,
        0.006,
      );
    }
  }
  // ---- What has grown on it since then
  const moss = s.layer(MOSS, {
    relief: (x, y, z) => fbm(x * 17, y * 17, z * 17, 3) * 0.04,
    reliefMax: 0.035,
    soften: 0.05,
  });
  moss
    .add(ellipsoid([0.29, 1.68, -0.03], [0.17, 0.075, 0.13]), 'chest', 0.05)
    .add(ellipsoid([-0.28, 1.65, -0.03], [0.17, 0.075, 0.13]), 'chest', 0.05)
    .add(ellipsoid([0, 1.58, -0.17], [0.22, 0.17, 0.08]), 'chest', 0.05);
  const leaf = s.layer(LEAF, { bone: 'chest', stiff: true });
  const deep = s.layer(DEEP_LEAF, { bone: 'chest', stiff: true });
  const twig = s.layer(ROOT, { bone: 'chest', stiff: true });
  const branches: V3[][] = [
    [
      [0.38, 1.66, -0.05],
      [0.5, 1.86, -0.12],
      [0.48, 2.06, -0.1],
    ],
    [
      [-0.36, 1.62, -0.05],
      [-0.5, 1.78, -0.16],
      [-0.6, 1.98, -0.14],
    ],
    [
      [0.1, 1.86, -0.14],
      [0.18, 2.05, -0.24],
      [0.12, 2.22, -0.26],
    ],
  ];
  branches.forEach((way, j) => {
    const line = curve(way, 3);
    cord({ add: (sh, _b, soft) => twig.add(sh, 'chest', soft) }, line, 0.048, 0.016, 0.02);
    line.forEach((p, i) => {
      if (i < 2) return;
      for (const w of [0.4, 2.6])
        (i % 2 ? leaf : deep).add(
          place(blade(0.24, 0.068, { rise: 0.4, bend: 0.8, fold: 0.35, thick: 0.012 }), p, [
            0,
            w + i * 1.3 + j,
            0,
          ]),
          'chest',
          0.005,
        );
    });
  });
  for (let i = 0; i < 4; i++)
    leaf.add(
      place(
        blade(0.34, 0.07, { rise: 0.2, bend: 0.9, teeth: 8, belly: 0.36, thick: 0.012 }),
        [(i - 1.5) * 0.16, 1.62, -0.2],
        [0, PI + (i - 1.5) * 0.5, 0],
      ),
      'chest',
      0.005,
    );
  return {
    name: 'jungleRootwalker',
    layers: s.layers,
    min: [-1.02, -0.03, -0.62],
    max: [1.02, 2.36, 0.52],
    cell: 0.0122,
    vertices: 8600,
    crowd: 0.42,
    rig: RIGS.jungleRootwalker,
  };
}

/** The whip that grows out of its hand before it strikes. Along +y, one metre long. The game makes it longer. */
function jungleLash(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, knots(0.012));
  const way = curve(
    [
      [0, 0, 0],
      [0.03, 0.25, 0.02],
      [-0.03, 0.5, -0.02],
      [0.02, 0.76, 0.02],
      [0, 1, 0],
    ],
    5,
  );
  cord(wood, way, 0.075, 0.014, 0.02);
  cord(
    s.layer(VINE),
    way.slice(0, 17).map((p, i): V3 => [p[0] + sin(i * 1.1) * 0.06, p[1], p[2] + cos(i * 1.1) * 0.06]),
    0.022,
    0.01,
    0.01,
  );
  const thorn = s.layer(THORN);
  for (let i = 2; i < way.length - 1; i++) {
    const a = i * 2.2;
    thorn.add(
      capsule(way[i], add(way[i], [sin(a) * 0.12, 0.035, cos(a) * 0.12]), 0.018, 0.002),
      undefined,
      0.004,
    );
  }
  return {
    name: 'jungleLash',
    layers: s.layers,
    min: [-0.17, -0.06, -0.17],
    max: [0.17, 1.03, 0.17],
    cell: 0.0095,
    vertices: 1100,
  };
}

export const MODELS = { jungleRootwalker, jungleLash };
