import { fbm, noise3 } from '../../src/shared/noise.ts';
import { FINGERTIPS, HAND, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { box, capsule, ellipsoid, halfSpace, intersect, place, torus } from '../../src/shared/sdf.ts';
import { add, mix } from '../lib/body.ts';
import { vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets } from '../parts/frost.ts';
import { PALE, POLISHED, TARNISH, thornCross, VIOLET } from '../parts/tomb.ts';

const { abs, cos, PI, sin } = Math;

/** Somebody carved it folded in prayer. It has let go. */
function tombHand(): Sculpt {
  const s = new Sculptor();
  const chipped = (x: number, y: number, z: number): number => {
    const crack = Math.max(0, 1 - abs(noise3(x * 7, y * 7, z * 7)) * 22);
    return fbm(x * 16, y * 16, z * 16, 3) * 0.008 + crack * 0.009;
  };
  const stone = s.layer(PALE, { relief: chipped, reliefMax: 0.018 });
  // The back of the hand: a wedge with four sinews
  stone
    .add(place(ellipsoid([0, 0, 0], [0.142, 0.068, 0.17]), [0, 0.242, 0.005], [-0.1, 0, 0]), 'palm', 0.03)
    .add(ellipsoid([-0.085, 0.215, 0.0], [0.075, 0.06, 0.1]), 'palm', 0.04)
    .add(ellipsoid([0.075, 0.215, -0.01], [0.06, 0.055, 0.11]), 'palm', 0.04)
    .add(capsule([0, 0.225, -0.1], [0, 0.17, -0.24], 0.082, 0.088), 'stump', 0.05);
  // Below the wrist it is broken off, and the break shines.
  const arm = s.layer(PALE, { relief: chipped, reliefMax: 0.018, stiff: true, bone: 'stump' });
  arm.add(
    intersect(
      intersect(
        capsule([0, 0.18, -0.22], [0, 0.085, -0.5], 0.09, 0.098),
        halfSpace([0.3, -0.2, -0.93], 0.42),
      ),
      halfSpace([-0.5, 0.3, -0.81], 0.41),
    ),
    'stump',
    0.02,
  );
  const inside = s.layer(vary(VIOLET, { glow: 1.1 }), { bone: 'stump', stiff: true });
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    const r = i === 0 ? 0 : 0.052;
    inside.add(
      place(
        facets(0.024 + (i % 3) * 0.006, 0.1 + ((i * 5) % 3) * 0.035, 5, i),
        [sin(a) * r, 0.115 + cos(a) * r, -0.4],
        [-PI / 2 - 0.3 + cos(a) * 0.3, 0, sin(a) * 0.3],
      ),
      'stump',
      0,
    );
  }
  // Two rings around the wrist, once of silver
  const silver = s.layer(TARNISH, { bone: 'stump', stiff: true });
  silver
    .add(place(torus([0, 0, 0], 0.092, 0.0165), [0, 0.182, -0.215], [PI / 2 - 0.34, 0, 0]), 'stump', 0)
    .add(place(torus([0, 0, 0], 0.092, 0.011), [0, 0.17, -0.262], [PI / 2 - 0.34, 0, 0]), 'stump', 0);
  // The sign on its back
  s.layer(vary(VIOLET, { glow: 1.4 }), { bone: 'palm', stiff: true }).add(
    place(thornCross(0.066, 0.0095), [0, 0.309, -0.015], [-PI / 2 - 0.1, 0, 0]),
    'palm',
    0,
  );
  // ---- Fingers. The third one is broken.
  const nails = s.layer(vary(POLISHED, { rough: 0.35 }), { stiff: true });
  FINGERTIPS.forEach((tip, i) => {
    const root = HAND[`leg${i}`];
    const knee = HAND[`shin${i}`];
    const thick = i === 0 ? 1.12 : i === 4 ? 0.84 : 1;
    const [r1, r2, r3] = [0.043 * thick, 0.038 * thick, 0.026 * thick];
    const from: V3 = mix(root, [0, 0.245, 0], 0.35);
    stone
      .add(capsule(from, root, 0.046 * thick, r1), 'palm', 0.03)
      .add(capsule(root, knee, r1, r2), `leg${i}`, 0.025)
      .add(
        ellipsoid(add(knee, [0, 0.004, 0]), [0.045 * thick, 0.043 * thick, 0.045 * thick]),
        `shin${i}`,
        0.02,
      );
    const joint = mix(knee, tip, 0.52);
    const end = i === 3 ? mix(knee, tip, 0.74) : tip;
    stone.add(capsule(knee, joint, r2 * 0.94, r3 * 1.12), `shin${i}`, 0.02);
    stone.add(capsule(joint, end, r3 * 1.16, r3 * 0.8), `shin${i}`, 0.018);
    if (i === 3) {
      inside.add(place(facets(0.02, 0.07, 5, 9), end, [PI - 0.4, 0, 0]), `shin${i}`, 0);
      return;
    }
    const out = mix(joint, tip, 0.7);
    nails.add(
      place(
        box([0, 0, 0], [0.017 * thick, 0.0055, 0.026 * thick], 0.005),
        add(out, [tip[0] * 0.05, 0.012, 0.024]),
        [1.05, tip[0] * 0.9, 0],
      ),
      `shin${i}`,
      0,
    );
  });
  // A ring that somebody was buried with
  s.layer(vary(TARNISH, { color: [0.55, 0.42, 0.2], edge: [1, 0.86, 0.5] }), {
    bone: 'leg2',
    stiff: true,
  }).add(
    place(torus([0, 0, 0], 0.044, 0.0105), mix(HAND.leg2, HAND.shin2, 0.55), [PI / 2 + 0.55, 0, 0]),
    'leg2',
    0,
  );
  return {
    name: 'tombHand',
    layers: s.layers,
    min: [-0.42, -0.02, -0.6],
    max: [0.34, 0.48, 0.52],
    cell: 0.0078,
    vertices: 4600,
    crowd: 0.36,
    rig: RIGS.tombHand,
  };
}

export const MODELS = { tombHand };
