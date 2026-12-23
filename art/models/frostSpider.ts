import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS, SPIDER_LEGS, type V3, WEAVER } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, sphere } from '../../src/shared/sdf.ts';
import { mix } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { DARK_ICE, facets, ICE, icicle, LIT_ICE, strands, WHITE_FUR } from '../parts/frost.ts';

const { cos, PI, sin } = Math;

/** Tall and thin. Its belly is a lamp of ice, and in the lamp something moves. */
function frostSpider(): Sculpt {
  const s = new Sculptor();
  const B = WEAVER.body;
  s.layer(WHITE_FUR, { relief: strands(0.016, 90), reliefMax: 0.022, soften: 0.03 })
    .add(ellipsoid([0, B + 0.02, 0.0], [0.12, 0.09, 0.15]), 'body', 0.04)
    .add(ellipsoid([0, B + 0.05, 0.05], [0.09, 0.075, 0.1]), 'body', 0.04)
    .add(ellipsoid([0, B, 0.155], [0.085, 0.066, 0.075]), 'head', 0.03)
    .add(ellipsoid([0, B + 0.03, -0.13], [0.075, 0.06, 0.07]), 'belly', 0.03);
  // ---- The belly: a pointed drop of clear ice in a cage of dark ribs
  s.layer(LIT_ICE, {
    bone: 'belly',
    stiff: true,
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 2) * 0.012,
    reliefMax: 0.012,
  })
    .add(ellipsoid([0, B + 0.12, -0.33], [0.17, 0.155, 0.21]), 'belly', 0.05)
    .add(ellipsoid([0, B + 0.17, -0.47], [0.09, 0.09, 0.13]), 'belly', 0.09);
  const cage = s.layer(DARK_ICE, { bone: 'belly', stiff: true });
  for (let i = 0; i < 5; i++) {
    const a = -1.25 + i * 0.62;
    let from: V3 = [sin(a) * 0.08, B + 0.09 + cos(a) * 0.07, -0.13];
    for (let j = 1; j <= 5; j++) {
      const t = j / 5;
      const r = 0.182 * sin(PI * (0.17 + t * 0.78)) + 0.012;
      const to: V3 = [sin(a) * r, B + 0.115 + cos(a) * r * 0.92 + t * 0.055, -0.13 - t * 0.46];
      cage.add(capsule(from, to, 0.0165 - t * 0.006, 0.0165 - t * 0.008), 'belly', 0.008);
      from = to;
    }
  }
  const crown = s.layer(ICE, { bone: 'belly', stiff: true });
  const spikes: [number, number, number, number, number, number, number][] = [
    [0, 0.26, -0.3, -0.35, 0, 0.034, 0.22],
    [0.07, 0.24, -0.38, -0.7, -0.4, 0.028, 0.17],
    [-0.07, 0.24, -0.38, -0.7, 0.42, 0.028, 0.18],
    [0, 0.22, -0.52, -1.25, 0, 0.032, 0.2],
    [0.05, 0.25, -0.24, 0.0, -0.36, 0.022, 0.12],
    [-0.05, 0.25, -0.24, 0.0, 0.36, 0.022, 0.13],
  ];
  spikes.forEach(([x, y, z, rx, rz, r, h], i) => {
    crown.add(place(facets(r, h, 5, i + 1), [x, B + y, z], [rx, noise3(x * 9, z * 9, 1), rz]), 'belly', 0);
  });

  // ---- Legs like splinters, with a cuff of fur at the knee
  const legs = s.layer(DARK_ICE, {
    relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 2) * 0.005,
    reliefMax: 0.005,
    soften: 0.02,
  });
  const cuffs = s.layer(WHITE_FUR, { relief: strands(0.012, 90), reliefMax: 0.016, stiff: true });
  const claws = s.layer(ICE, { stiff: true });
  for (const k of [-1, 1])
    SPIDER_LEGS.forEach((deg, i) => {
      const a = (deg * PI) / 180;
      const at = (r: number, y: number): V3 => [sin(a) * k * r, y, cos(a) * r];
      const tag = `${k < 0 ? 'R' : 'L'}${i}`;
      const hip = at(WEAVER.hip, B - 0.01);
      const knee = at(WEAVER.knee[0], WEAVER.knee[1]);
      const foot = at(WEAVER.foot, 0.012);
      const thick = i === 0 ? 1.25 : 1;
      legs
        .add(sphere(hip, 0.042 * thick), `leg${tag}`, 0.03)
        .add(capsule(hip, mix(hip, knee, 0.5), 0.028 * thick, 0.034 * thick), `leg${tag}`, 0.02)
        .add(capsule(mix(hip, knee, 0.5), knee, 0.034 * thick, 0.024 * thick), `leg${tag}`, 0.02)
        .add(capsule(knee, mix(knee, foot, 0.5), 0.027 * thick, 0.021 * thick), `shin${tag}`, 0.02);
      cuffs
        .add(
          capsule(mix(hip, knee, 0.16), mix(hip, knee, 0.44), 0.036 * thick, 0.044 * thick),
          `leg${tag}`,
          0.01,
        )
        .add(sphere(mix(knee, foot, 0.2), 0.036 * thick), `shin${tag}`, 0.02);
      claws
        .add(capsule(mix(knee, foot, 0.42), foot, 0.023 * thick, 0.002), `shin${tag}`, 0)
        .add(
          capsule(
            mix(knee, foot, 0.01),
            [knee[0] * 1.13, knee[1] + 0.1, knee[2] * 1.13],
            0.019 * thick,
            0.002,
          ),
          `shin${tag}`,
          0,
        )
        .add(capsule(mix(knee, foot, 0.5), at(WEAVER.foot * 0.94, 0.42), 0.012, 0.002), `shin${tag}`, 0);
    });
  // Fangs
  for (const k of [-1, 1]) {
    const bone = k < 0 ? 'jawR' : 'jawL';
    claws
      .add(capsule([0.036 * k, B - 0.02, 0.205], [0.058 * k, B - 0.04, 0.27], 0.022, 0.016), bone, 0.01)
      .add(capsule([0.058 * k, B - 0.04, 0.27], [0.024 * k, B - 0.155, 0.29], 0.016, 0.002), bone, 0.01)
      .add(place(icicle(0.009, 0.05, k), [0.04 * k, B - 0.04, 0.22], [PI, 0, 0]), bone, 0);
  }
  const eyes = s.layer(vary(M.curseEye, { glow: 5 }), { bone: 'head', stiff: true });
  for (const [x, y, z, r] of [
    [0.026, 0.02, 0.228, 0.017],
    [0.056, 0.03, 0.2, 0.0125],
    [0.015, 0.054, 0.206, 0.011],
    [0.044, 0.06, 0.178, 0.0095],
  ])
    for (const k of [-1, 1]) eyes.add(sphere([x * k, B + y, z], r), 'head', 0);
  return {
    name: 'frostSpider',
    layers: s.layers,
    min: [-0.9, -0.02, -0.74],
    max: [0.9, 1.0, 0.74],
    cell: 0.0082,
    vertices: 8000,
    crowd: 0.38,
    rig: RIGS.frostSpider,
  };
}

export const MODELS = { frostSpider };
