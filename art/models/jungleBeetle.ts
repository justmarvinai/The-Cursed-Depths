import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { BEETLE, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { box, capsule, ellipsoid, halfSpace, intersect, place, shape, sphere } from '../../src/shared/sdf.ts';
import { add, mix } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { blade, CAP, cord, curve, dome, EYE, LEAF, LUMEN, MOSS, STALK, THORN } from '../parts/jungle.ts';

const { abs, max, sin } = Math;
const P = BEETLE;

/** Armour that shines like oil on water. */
const CARAPACE = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 3.4, y * 3.4, z * 3.4, 4) * 1.6 + 0.45, 0, 1);
    const shine = smoothstep(0.02, 0.45, fbm(x * 2 + 3, y * 2, z * 2 + 7, 3));
    return blend(blend(hex('#0a2b2f'), hex('#145e58'), t), hex('#5b1f52'), shine * 0.75);
  },
  { rough: 0.22, metal: 0.45, edge: hex('#8ff0d0'), wear: 0.75, crease: 0.9, vary: 0.3 },
);
const DARK = vary(CARAPACE, { color: hex('#16201f'), rough: 0.4, metal: 0.25, edge: hex('#5f8a80') });
const SOFT = material('#8a7a4c', {
  rough: 0.7,
  detail: 'skin',
  edge: hex('#d9cb92'),
  wear: 0.4,
  crease: 0.9,
  vary: 0.35,
});
const HORN = material((_x, _y, z) => blend(hex('#241d1a'), hex('#d8c79a'), clamp((z - 0.72) * 1.5, 0, 1)), {
  rough: 0.32,
  edge: hex('#fff3cf'),
  wear: 0.8,
  crease: 0.7,
  vary: 0.2,
});

/** As old as the forest on its back. It has never learned to turn around quickly, because nothing was ever left behind it. */
function jungleBeetle(): Sculpt {
  const s = new Sculptor();
  // ---- Belly: soft, with rings. Nobody sees it, as long as the beetle has luck.
  s.layer(SOFT, {
    relief: (x, y, z) => abs(sin((z + 0.1) * 19)) * 0.03 - 0.012 + fbm(x * 9, y * 9, z * 9, 2) * 0.012,
    reliefMax: 0.03,
    bone: 'body',
  }).add(ellipsoid([0, 0.42, -0.14], [0.46, 0.2, 0.64]), 'body', 0.05);
  // ---- Neck plate behind the head
  const plate = s.layer(CARAPACE, {
    relief: (x, y, z) => fbm(x * 7, y * 7, z * 7, 3) * 0.022,
    reliefMax: 0.02,
    soften: 0.03,
  });
  plate
    .add(intersect(ellipsoid([0, 0.46, 0.3], [0.54, 0.4, 0.27]), halfSpace([0, -1, 0], -0.36)), 'body', 0.05)
    .add(capsule([-0.36, 0.7, 0.34], [-0.4, 0.86, 0.5], 0.07, 0.012), 'body', 0.05)
    .add(capsule([0.36, 0.7, 0.34], [0.4, 0.86, 0.5], 0.07, 0.012), 'body', 0.05);
  // ---- Head with the horn. It holds it low, like a plough.
  const head = s.layer(CARAPACE, {
    bone: 'head',
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.02,
    reliefMax: 0.02,
  });
  head
    .add(ellipsoid([0, 0.46, 0.6], [0.29, 0.2, 0.22]), 'head', 0.05)
    .add(box([0, 0.38, 0.76], [0.23, 0.055, 0.1], 0.04), 'head', 0.06)
    .add(capsule([0.24, 0.48, 0.66], [0.32, 0.44, 0.84], 0.07, 0.035), 'head', 0.05)
    .add(capsule([-0.24, 0.48, 0.66], [-0.32, 0.44, 0.84], 0.07, 0.035), 'head', 0.05);
  const horn = s.layer(HORN, {
    bone: 'head',
    relief: (x, y, z) => abs(noise3(x * 14, y * 14, z * 5)) * 0.016,
    reliefMax: 0.014,
  });
  const way = curve(
    [
      [0, 0.5, 0.68],
      [0, 0.56, 0.92],
      [0, 0.74, 1.16],
      [0, 1.02, 1.3],
    ],
    4,
  );
  cord({ add: (sh, _b, k) => horn.add(sh, 'head', k) }, way, 0.115, 0.03, 0.04);
  for (const k of [-1, 1])
    horn
      .add(capsule([0, 0.88, 1.24], [0.17 * k, 1.12, 1.38], 0.05, 0.008), 'head', 0.03)
      .add(capsule([0.12 * k, 0.4, 0.82], [0.19 * k, 0.36, 1.02], 0.045, 0.028), 'head', 0.02)
      .add(capsule([0.19 * k, 0.36, 1.02], [0.08 * k, 0.36, 1.16], 0.028, 0.006), 'head', 0.01);
  const eyes = s.layer(EYE, { bone: 'head', stiff: true });
  for (const k of [-1, 1]) {
    eyes.add(ellipsoid([0.215 * k, 0.53, 0.74], [0.045, 0.034, 0.036]), 'head', 0);
    eyes.add(sphere([0.15 * k, 0.56, 0.77], 0.017), 'head', 0);
  }
  // ---- Two wing cases, each with a life of its own when it is angry
  for (const [k, tag] of [
    [-1, 'R'],
    [1, 'L'],
  ] as const) {
    const half = intersect(
      intersect(ellipsoid([0, 0.42, -0.18], [0.62, 0.58, 0.82]), halfSpace([0, -1, 0], -0.36)),
      halfSpace([-k, 0, 0], -0.006),
    );
    const shell = s.layer(CARAPACE, {
      bone: `case${tag}`,
      stiff: true,
      piece: k > 0 ? 1 : 2,
      relief: (x, y, z) =>
        abs(sin(x * 21 + fbm(x, y, z * 2, 2) * 1.4)) * -0.02 + fbm(x * 6, y * 6, z * 6, 3) * 0.03,
      reliefMax: 0.04,
    });
    shell.add(half, `case${tag}`, 0.02).cut(ellipsoid([0, 0.32, -0.18], [0.56, 0.5, 0.76]));
    // Spikes along the rim
    const spikes = s.layer(THORN, { bone: `case${tag}`, stiff: true, piece: k > 0 ? 1 : 2 });
    for (let i = 0; i < 5; i++) {
      const a = 0.55 + i * 0.5;
      const at: V3 = [sin(a) * 0.6 * k, 0.42, -0.18 + Math.cos(a) * 0.79];
      spikes.add(
        capsule(at, add(at, [sin(a) * 0.12 * k, 0.05, Math.cos(a) * 0.12]), 0.036, 0.003),
        `case${tag}`,
        0.006,
      );
    }
    // ---- A small forest grows on it
    const moss = s.layer(MOSS, {
      bone: `case${tag}`,
      stiff: true,
      piece: k > 0 ? 1 : 2,
      relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.035,
      reliefMax: 0.03,
    });
    moss.add(
      shape(
        (x, y, z) => {
          const on = ellipsoid([0, 0.42, -0.18], [0.635, 0.6, 0.84]).d(x, y, z);
          return max(on, 0.74 + fbm(x * 4, 2, z * 4, 2) * 0.3 - y, k > 0 ? 0.02 - x : x + 0.02);
        },
        [0.25 * k, 0.86, -0.2],
        0.6,
      ),
      `case${tag}`,
      0.02,
    );
    const cap = s.layer(CAP, { bone: `case${tag}`, stiff: true, piece: k > 0 ? 1 : 2 });
    const stalk = s.layer(STALK, { bone: `case${tag}`, stiff: true, piece: k > 0 ? 1 : 2 });
    const glow = s.layer(vary(LUMEN, { glow: 0.9 }), {
      bone: `case${tag}`,
      stiff: true,
      piece: k > 0 ? 1 : 2,
    });
    const spots: [number, number, number, number][] =
      k > 0
        ? [
            [0.16, 0.94, -0.1, 0.12],
            [0.3, 0.86, -0.3, 0.085],
            [0.12, 0.93, -0.38, 0.07],
          ]
        : [
            [-0.22, 0.93, -0.22, 0.1],
            [-0.34, 0.83, -0.02, 0.07],
          ];
    for (const [x, y, z, r] of spots) {
      const h = r * 1.5;
      stalk.add(capsule([x, y - 0.04, z], [x * 1.08, y + h, z], r * 0.26, r * 0.2), `case${tag}`, 0.02);
      glow.add(ellipsoid([x * 1.08, y + h, z], [r * 0.95, r * 0.3, r * 0.95]), `case${tag}`, 0);
      cap.add(dome([x * 1.08, y + h + r * 0.08, z], r * 1.05, r * 0.72), `case${tag}`, 0.004);
    }
    const leaf = s.layer(LEAF, { bone: `case${tag}`, stiff: true, piece: k > 0 ? 1 : 2 });
    for (let i = 0; i < 4; i++)
      leaf.add(
        place(
          blade(0.26, 0.055, { rise: 1.1, bend: 1, teeth: 7, belly: 0.36, thick: 0.012 }),
          [0.2 * k, 0.9, -0.52],
          [0, i * 1.6 + k, 0],
        ),
        `case${tag}`,
        0.005,
      );
  }
  // ---- Six legs like roots of iron
  const legs = s.layer(DARK, {});
  const claw = s.layer(THORN, { stiff: true });
  for (const tag of ['FR', 'FL', 'MR', 'ML', 'BR', 'BL']) {
    const hip = P[`leg${tag}`];
    const knee = P[`shin${tag}`];
    const foot: V3 = [knee[0] * 1.24, 0.02, knee[2] * 1.22];
    legs
      .add(capsule(mix(hip, [0, 0.4, hip[2]], 0.2), hip, 0.1, 0.085), `leg${tag}`, 0.04)
      .add(capsule(hip, knee, 0.085, 0.062), `leg${tag}`, 0.03)
      .add(capsule(knee, mix(knee, foot, 0.75), 0.064, 0.04), `shin${tag}`, 0.03);
    claw
      .add(
        capsule(mix(knee, foot, 0.7), add(foot, [knee[0] * 0.05, 0, 0.06]), 0.034, 0.005),
        `shin${tag}`,
        0.01,
      )
      .add(
        capsule(mix(knee, foot, 0.7), add(foot, [knee[0] * 0.12, 0, -0.05]), 0.032, 0.005),
        `shin${tag}`,
        0.01,
      )
      .add(capsule(knee, add(knee, [knee[0] * 0.16, 0.12, knee[2] * 0.1]), 0.036, 0.003), `shin${tag}`, 0.01);
  }
  return {
    name: 'jungleBeetle',
    layers: s.layers,
    min: [-1.02, -0.03, -1.08],
    max: [1.02, 1.36, 1.46],
    cell: 0.0128,
    vertices: 9000,
    rig: RIGS.jungleBeetle,
  };
}

export const MODELS = { jungleBeetle };
