import { fbm, noise3 } from '../../src/shared/noise.ts';
import { CRAWLER, RIGS, SPIDER_LEGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, sphere } from '../../src/shared/sdf.ts';
import { gem, mix } from '../lib/body.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, cos, max, sin } = Math;

const shellMaterial = material(
  (x, y, z) => {
    const t = fbm(x * 9, y * 9, z * 9, 3);
    const low = max(0, 0.3 - y) * 0.25;
    return [0.052 + t * 0.03 + low, 0.043 + t * 0.022 + low * 0.7, 0.06 + t * 0.03 + low * 0.5];
  },
  { rough: 0.48, detail: 'stone', edge: [0.36, 0.3, 0.42], wear: 0.75, crease: 0.9, vary: 0.35 },
);

/** Something that lived in the rock before anybody dug here. Its back has become a garden of crystals. */
function crawler(): Sculpt {
  const s = new Sculptor();
  const B = CRAWLER.body;
  const plates = (x: number, y: number, z: number): number =>
    -max(0, 1 - abs(sin(z * 34 + abs(x) * 5)) * 5) * 0.008 + fbm(x * 16, y * 16, z * 16, 3) * 0.012;
  s.layer(shellMaterial, { relief: plates, reliefMax: 0.018, soften: 0.03 })
    .add(ellipsoid([0, B + 0.01, 0.02], [0.135, 0.085, 0.15]), 'body', 0.04)
    .add(ellipsoid([0, B + 0.06, -0.24], [0.19, 0.145, 0.22]), 'belly', 0.05)
    .add(ellipsoid([0, B - 0.005, 0.155], [0.095, 0.07, 0.085]), 'head', 0.03)
    .add(capsule([-0.07, B + 0.05, 0.16], [0.07, B + 0.05, 0.16], 0.026), 'head', 0.025);
  const legs = s.layer(shellMaterial, {
    relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 2) * 0.007,
    reliefMax: 0.007,
    soften: 0.02,
  });
  const claws = s.layer(vary(M.bone, { color: [0.16, 0.13, 0.15], edge: [0.6, 0.5, 0.66], wear: 0.9 }), {
    stiff: true,
  });
  for (const k of [-1, 1])
    SPIDER_LEGS.forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      const at = (r: number, y: number): V3 => [sin(a) * k * r, y, cos(a) * r];
      const tag = `${k < 0 ? 'R' : 'L'}${i}`;
      const hip = at(CRAWLER.hip, B - 0.01);
      const knee = at(CRAWLER.knee[0], CRAWLER.knee[1]);
      const foot = at(CRAWLER.foot, 0.015);
      const thick = i === 0 ? 1.2 : 1;
      legs
        .add(sphere(hip, 0.05 * thick), `leg${tag}`, 0.03)
        .add(capsule(hip, mix(hip, knee, 0.55), 0.036 * thick, 0.044 * thick), `leg${tag}`, 0.02)
        .add(capsule(mix(hip, knee, 0.55), knee, 0.044 * thick, 0.03 * thick), `leg${tag}`, 0.02)
        .add(sphere(knee, 0.036 * thick), `shin${tag}`, 0.015)
        .add(capsule(knee, mix(knee, foot, 0.55), 0.031 * thick, 0.026 * thick), `shin${tag}`, 0.02);
      claws
        .add(capsule(mix(knee, foot, 0.5), foot, 0.026 * thick, 0.003), `shin${tag}`, 0)
        .add(
          capsule(
            mix(knee, foot, 0.02),
            [knee[0] * 1.14, knee[1] + 0.075, knee[2] * 1.14],
            0.022 * thick,
            0.003,
          ),
          `shin${tag}`,
          0,
        );
    });
  // Jaws like two sickles
  for (const k of [-1, 1]) {
    const bone = k < 0 ? 'jawR' : 'jawL';
    claws
      .add(capsule([0.045 * k, B - 0.025, 0.205], [0.072 * k, B - 0.05, 0.28], 0.024, 0.017), bone, 0.01)
      .add(capsule([0.072 * k, B - 0.05, 0.28], [0.02 * k, B - 0.095, 0.325], 0.017, 0.003), bone, 0.01);
  }
  const eyes = s.layer(vary(M.curseEye, { glow: 5 }), { bone: 'head', stiff: true });
  for (const [x, y, z, r] of [
    [0.03, 0.028, 0.232, 0.0155],
    [0.062, 0.036, 0.206, 0.012],
    [0.016, 0.052, 0.214, 0.0105],
    [0.047, 0.06, 0.19, 0.009],
  ])
    for (const k of [-1, 1]) eyes.add(sphere([x * k, B + y, z], r), 'head', 0);

  // ---- The garden: a crown of crystals, the tallest in the middle
  const crystals = s.layer(M.crystal, { stiff: true });
  const spikes: [number, number, number, number, number, number, number][] = [
    [0, 0.17, -0.26, -0.35, 0.05, 0.052, 0.3],
    [0.075, 0.15, -0.2, -0.05, -0.45, 0.04, 0.22],
    [-0.08, 0.15, -0.22, -0.15, 0.5, 0.042, 0.24],
    [0.05, 0.15, -0.35, -0.85, -0.3, 0.038, 0.2],
    [-0.055, 0.14, -0.37, -0.95, 0.3, 0.036, 0.19],
    [0.13, 0.1, -0.29, -0.4, -0.95, 0.032, 0.15],
    [-0.135, 0.1, -0.29, -0.4, 0.98, 0.032, 0.16],
    [0, 0.12, -0.13, 0.25, 0, 0.03, 0.14],
  ];
  for (const [x, y, z, rx, rz, r, h] of spikes)
    crystals.add(place(gem(r, h), [x, B + y - 0.02, z], [rx, noise3(x * 9, z * 9, 1) * 2, rz]), 'belly', 0);
  crystals
    .add(place(gem(0.024, 0.1), [0.05, B + 0.08, 0.0], [0.1, 0.3, -0.4]), 'body', 0)
    .add(place(gem(0.021, 0.085), [-0.055, B + 0.08, 0.03], [0.2, 0.2, 0.5]), 'body', 0);

  return {
    name: 'crawler',
    layers: s.layers,
    min: [-0.74, -0.02, -0.62],
    max: [0.74, 0.86, 0.62],
    cell: 0.0082,
    vertices: 8000,
    crowd: 0.4,
    rig: RIGS.crawler,
  };
}

export const MODELS = { crawler };
