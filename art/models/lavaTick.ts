import { fbm } from '../../src/shared/noise.ts';
import { RIGS, SPIDER_LEGS, TICK, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, sphere } from '../../src/shared/sdf.ts';
import { mix } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { BASALT, CRUST, column, cracks, flame, HOT, MELT, under } from '../parts/lava.ts';

const { cos, PI, sin } = Math;

/** A bag of gas and melted rock. The skin has grown too small for it long ago. */
function lavaTick(): Sculpt {
  const s = new Sculptor();
  const B = TICK.body;
  const bag = [
    ellipsoid([0, B + 0.15, -0.16], [0.25, 0.225, 0.27]),
    ellipsoid([0, B + 0.2, -0.32], [0.16, 0.15, 0.16]),
  ];
  const skin = s.layer(CRUST, { bone: 'belly', stiff: true, ...cracks(0.13, 0.034, 0.17, 3) });
  const melt = s.layer(HOT, { bone: 'belly', stiff: true });
  for (const b of bag) {
    skin.add(b, 'belly', 0.07);
    melt.add(under(b, 0.02), 'belly', 0.07);
  }
  // Vents that hiss before it bursts
  const vents = s.layer(BASALT, { bone: 'belly', stiff: true });
  const glow = s.layer(HOT, { bone: 'belly', stiff: true });
  for (const [x, y, z, rx, rz, r, h] of [
    [0.0, 0.33, -0.2, -0.2, 0, 0.055, 0.13],
    [0.13, 0.28, -0.24, -0.35, -0.6, 0.045, 0.11],
    [-0.13, 0.28, -0.22, -0.3, 0.6, 0.042, 0.12],
    [0.05, 0.27, -0.38, -0.95, -0.2, 0.042, 0.1],
    [-0.07, 0.25, -0.4, -1.05, 0.3, 0.036, 0.09],
  ]) {
    vents.add(place(column(r, h, r * 90), [x, B + y - 0.05, z], [rx, x * 9, rz]), 'belly', 0.012);
    vents.cut(
      capsule(
        [x - sin(rz) * h * 0.4, B + y + h * 0.25, z + sin(rx) * h * 0.3],
        [x - sin(rz) * h * 1.2, B + y + h, z + sin(rx) * h * 1.2],
        r * 0.52,
      ),
    );
    glow.add(
      sphere([x - sin(rz) * h * 0.35, B + y + h * 0.22, z + sin(rx) * h * 0.35], r * 0.62),
      'belly',
      0,
    );
  }

  // ---- A small, hard front
  const shell = s.layer(CRUST, {
    relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.012,
    reliefMax: 0.012,
    soften: 0.02,
  });
  shell
    .add(ellipsoid([0, B + 0.03, 0.05], [0.14, 0.1, 0.12]), 'body', 0.04)
    .add(ellipsoid([0, B + 0.01, 0.16], [0.105, 0.075, 0.085]), 'head', 0.03)
    .add(ellipsoid([0, B + 0.07, 0.11], [0.115, 0.045, 0.09]), 'body', 0.02);
  const eyes = s.layer(vary(M.curseEye, { glow: 5 }), { bone: 'head', stiff: true });
  for (const k of [-1, 1])
    eyes
      .add(sphere([0.042 * k, B + 0.035, 0.232], 0.018), 'head', 0)
      .add(sphere([0.076 * k, B + 0.045, 0.2], 0.013), 'head', 0);

  // ---- Legs like chips of rock
  const legs = s.layer(BASALT, {
    relief: (x, y, z) => fbm(x * 22, y * 22, z * 22, 2) * 0.008,
    reliefMax: 0.008,
    soften: 0.015,
  });
  const joints = s.layer(MELT, { stiff: true });
  for (const k of [-1, 1])
    SPIDER_LEGS.forEach((deg, i) => {
      const a = (deg * PI) / 180;
      const at = (r: number, y: number): V3 => [sin(a) * k * r, y, cos(a) * r];
      const tag = `${k < 0 ? 'R' : 'L'}${i}`;
      const hip = at(TICK.hip, B - 0.01);
      const knee = at(TICK.knee[0], TICK.knee[1]);
      const foot = at(TICK.foot, 0.01);
      const thick = i === 0 ? 1.3 : 1;
      legs
        .add(capsule(hip, mix(hip, knee, 0.55), 0.03 * thick, 0.046 * thick), `leg${tag}`, 0.02)
        .add(
          capsule(mix(hip, knee, 0.55), mix(hip, knee, 0.94), 0.046 * thick, 0.024 * thick),
          `leg${tag}`,
          0.02,
        )
        .add(
          capsule(mix(knee, foot, 0.06), mix(knee, foot, 0.35), 0.03 * thick, 0.038 * thick),
          `shin${tag}`,
          0.02,
        )
        .add(capsule(mix(knee, foot, 0.35), foot, 0.038 * thick, 0.003), `shin${tag}`, 0.02);
      joints.add(sphere(knee, 0.029 * thick), `shin${tag}`, 0);
    });
  const jaws = s.layer(BASALT, { stiff: true });
  for (const k of [-1, 1]) {
    const bone = k < 0 ? 'jawR' : 'jawL';
    jaws
      .add(capsule([0.045 * k, B - 0.03, 0.21], [0.085 * k, B - 0.045, 0.29], 0.026, 0.021), bone, 0.01)
      .add(capsule([0.085 * k, B - 0.045, 0.29], [0.02 * k, B - 0.06, 0.37], 0.021, 0.003), bone, 0.01);
  }
  s.layer(MELT, { bone: 'belly', stiff: true }).add(
    place(flame(0.05, 0.16, 2), [0, B + 0.2, -0.47], [-1.9, 0, 0]),
    'belly',
    0.01,
  );
  return {
    name: 'lavaTick',
    layers: s.layers,
    min: [-0.62, -0.02, -0.68],
    max: [0.62, 0.78, 0.52],
    cell: 0.0072,
    vertices: 6800,
    crowd: 0.38,
    rig: RIGS.lavaTick,
  };
}

export const MODELS = { lavaTick };
