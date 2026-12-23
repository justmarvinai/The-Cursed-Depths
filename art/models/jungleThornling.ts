import { noise3 } from '../../src/shared/noise.ts';
import { RIGS, THORNLING, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, halfSpace, intersect, place, sphere } from '../../src/shared/sdf.ts';
import { add, mix } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { blade, DEEP_LEAF, EYE, knots, LEAF, ROOT, THORN, VINE } from '../parts/jungle.ts';

const { cos, PI, sin } = Math;
const P = THORNLING;

/** The inside of a mouth that nobody should see. */
const GUM = material('#a3204e', {
  rough: 0.35,
  glow: 0.35,
  edge: hex('#ff7aa8'),
  wear: 0.4,
  crease: 0.4,
  vary: 0.3,
});

/** Half bush, half mouth. While it sleeps, only the leaves look out of the ground. */
function jungleThornling(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(ROOT, knots(0.016));
  const bowl = intersect(ellipsoid([0, 0.33, 0], [0.25, 0.21, 0.23]), halfSpace([0, 1, 0], 0.34));
  wood.add(bowl, 'body', 0.02).cut(ellipsoid([0, 0.4, 0.02], [0.19, 0.15, 0.17]));
  s.layer(GUM).add(ellipsoid([0, 0.27, 0.02], [0.175, 0.045, 0.155]), 'body', 0);
  // Tongue
  s.layer(vary(GUM, { glow: 0.6 })).add(
    capsule([0, 0.31, -0.06], [0.02, 0.345, 0.14], 0.036, 0.022),
    'body',
    0.02,
  );
  // The lid is a body of its own, or both lips would be one skin.
  const lid = s.layer(ROOT, { ...knots(0.016), piece: 1, bone: 'lid', stiff: true });
  lid
    .add(intersect(ellipsoid([0, 0.36, 0], [0.265, 0.2, 0.245]), halfSpace([0, -1, 0], -0.362)), 'lid', 0.02)
    .cut(ellipsoid([0, 0.34, 0.02], [0.195, 0.13, 0.175]));
  s.layer(GUM, { piece: 1, bone: 'lid', stiff: true }).add(
    ellipsoid([0, 0.455, 0.0], [0.17, 0.04, 0.15]),
    'lid',
    0,
  );
  const teeth = s.layer(THORN, { stiff: true });
  const upper = s.layer(THORN, { stiff: true, piece: 1, bone: 'lid' });
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * PI * 1.15;
    const low: V3 = [sin(a) * 0.215, 0.33, cos(a) * 0.195 + 0.005];
    teeth.add(capsule(low, [low[0] * 0.94, 0.425, low[2] * 0.96], 0.02, 0.002), 'body', 0.004);
    if (i === 8) continue;
    const b = ((i + 0.5) / 8 - 0.5) * PI * 1.15;
    const high: V3 = [sin(b) * 0.222, 0.375, cos(b) * 0.202 + 0.005];
    upper.add(capsule(high, [high[0] * 0.96, 0.285, high[2] * 1.0], 0.02, 0.002), 'lid', 0.004);
  }
  // Eyes below a brow of bark
  const eyes = s.layer(vary(EYE, { glow: 2.4 }), { piece: 1, bone: 'lid', stiff: true });
  for (const k of [-1, 1]) {
    lid.add(capsule([0.045 * k, 0.5, 0.2], [0.17 * k, 0.53, 0.13], 0.03, 0.035), 'lid', 0.03);
    eyes.add(ellipsoid([0.095 * k, 0.478, 0.196], [0.03, 0.022, 0.02]), 'lid', 0);
    eyes.add(sphere([0.158 * k, 0.468, 0.158], 0.012), 'lid', 0);
  }
  // ---- Leaves on top, so that it looks like all the other plants
  const leaves = s.layer(LEAF, { piece: 1 });
  const deep = s.layer(DEEP_LEAF, { piece: 1 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.4;
    const far = i < 5;
    (i % 3 ? leaves : deep).add(
      place(
        blade(far ? 0.36 : 0.27, far ? 0.082 : 0.062, {
          rise: far ? 0.75 : 1.5,
          bend: far ? 1.05 : 0.9,
          teeth: 8,
          belly: 0.38,
          thick: 0.011,
        }),
        [sin(a) * 0.05, 0.53, cos(a) * 0.05 - 0.05],
        [0, a, 0],
      ),
      'crown',
      0.006,
    );
  }
  // Thorns out of the bark
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const h = noise3(i * 1.7, 2, 3) * 0.05;
    const top = i % 2 === 0;
    const y = top ? 0.44 + h : 0.24 + h;
    const q = top ? 0.235 : 0.215;
    const from: V3 = [sin(a) * q, y, cos(a) * q * 0.94];
    if (from[2] > 0.12 && Math.abs(from[0]) < 0.17) continue;
    (top ? upper : teeth).add(
      capsule(from, add(from, [sin(a) * 0.075, 0.05, cos(a) * 0.075]), 0.019, 0.002),
      top ? 'lid' : 'body',
      0.004,
    );
  }
  // ---- Four roots for legs
  const legs = s.layer(ROOT, knots(0.01));
  const claw = s.layer(THORN, { stiff: true });
  for (const tag of ['FR', 'FL', 'BR', 'BL']) {
    const hip = P[`leg${tag}`];
    const knee = P[`shin${tag}`];
    const foot: V3 = [knee[0] * 1.18, 0.015, knee[2] * 1.25];
    legs
      .add(capsule(mix(hip, [0, 0.24, 0], 0.3), knee, 0.058, 0.036), `leg${tag}`, 0.03)
      .add(capsule(knee, mix(knee, foot, 0.7), 0.036, 0.024), `shin${tag}`, 0.02);
    claw.add(capsule(mix(knee, foot, 0.62), foot, 0.024, 0.003), `shin${tag}`, 0.004);
    claw.add(
      capsule(knee, add(knee, [knee[0] * 0.2, 0.09, knee[2] * 0.2]), 0.02, 0.002),
      `shin${tag}`,
      0.004,
    );
    s.layer(VINE).add(capsule(add(hip, [0, 0.03, 0]), mix(hip, knee, 0.8), 0.022, 0.014), `leg${tag}`, 0.01);
  }
  return {
    name: 'jungleThornling',
    layers: s.layers,
    min: [-0.5, -0.02, -0.5],
    max: [0.5, 0.92, 0.5],
    cell: 0.0082,
    vertices: 5200,
    crowd: 0.36,
    rig: RIGS.jungleThornling,
  };
}

export const MODELS = { jungleThornling };
