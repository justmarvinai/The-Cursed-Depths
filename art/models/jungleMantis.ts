import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { MANTIS, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, shape, sphere } from '../../src/shared/sdf.ts';
import { add, mix } from '../lib/body.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { blade, EYE, LEAF, THORN } from '../parts/jungle.ts';

const { abs, max, PI, sin } = Math;
const P = MANTIS;

/** A shell that looks like leaves: green, with blue in the folds. */
const CHITIN = material(
  (x, y, z) => {
    const t = clamp(fbm(x * 7, y * 7, z * 7, 4) * 1.5 + 0.45, 0, 1);
    return blend(
      blend(hex('#123226'), hex('#3f7a35'), t),
      hex('#0d5a5c'),
      smoothstep(0.05, 0.4, fbm(x * 4 + 5, y * 4, z * 4, 2)) * 0.6,
    );
  },
  { rough: 0.34, edge: hex('#b9e07a'), wear: 0.55, crease: 0.85, vary: 0.3 },
);
const PALE = vary(CHITIN, { color: hex('#7f9a52'), edge: hex('#dcebaa') });
/** The blades: horn that is sharp enough for armour. */
const SCYTHE = material(
  (_x, _y, z): Rgb => blend(hex('#8a7a52'), hex('#f1e6c2'), clamp((z - 0.4) * 1.6, 0, 1)),
  { rough: 0.24, metal: 0.1, edge: hex('#ffffff'), wear: 0.9, crease: 0.6, vary: 0.15 },
);

/** Hunts alone, and nobody has ever seen one twice. */
function jungleMantis(): Sculpt {
  const s = new Sculptor();
  const rings = (k: number) => ({
    relief: (x: number, y: number, z: number): number =>
      abs(sin(z * 30)) * k - k * 0.5 + fbm(x * 12, y * 12, z * 12, 2) * 0.008,
    reliefMax: k,
  });
  const shell = s.layer(CHITIN, { ...rings(0.012), soften: 0.06 });
  shell
    .add(ellipsoid(P.hips, [0.12, 0.115, 0.17]), 'hips', 0.05)
    .add(ellipsoid([0, 0.67, -0.36], [0.135, 0.12, 0.2]), 'belly', 0.05)
    .add(ellipsoid([0, 0.71, -0.62], [0.105, 0.09, 0.22]), 'tail', 0.06)
    .add(capsule([0, 0.72, -0.78], [0, 0.78, -0.95], 0.05, 0.012), 'tail', 0.04)
    // The long neck of an insect, upright
    .add(capsule([0, 0.68, 0.02], [0, 0.98, 0.14], 0.085, 0.064), 'chest', 0.06)
    .add(capsule([0, 0.98, 0.14], [0, 1.2, 0.19], 0.07, 0.05), 'chest', 0.04)
    .add(ellipsoid([0, 1.1, 0.17], [0.125, 0.095, 0.08]), 'chest', 0.05);
  s.layer(PALE, { ...rings(0.012), soften: 0.06 })
    .add(ellipsoid([0, 0.62, -0.36], [0.115, 0.1, 0.19]), 'belly', 0.03)
    .add(ellipsoid([0, 0.665, -0.62], [0.085, 0.07, 0.19]), 'tail', 0.03);
  // Collar like a leaf
  const leaf = s.layer(LEAF, { soften: 0.02 });
  for (const k of [-1, 1])
    leaf.add(
      place(
        blade(0.3, 0.09, { rise: 0.35, bend: 0.5, fold: 0.3, thick: 0.013 }),
        [0.05 * k, 1.12, 0.12],
        [0, PI + 0.75 * k, 0],
      ),
      'chest',
      0.005,
    );
  // ---- Head: a wide triangle
  const head = s.layer(CHITIN, { bone: 'head', stiff: true });
  head
    .add(ellipsoid([0, 1.29, 0.24], [0.115, 0.06, 0.07]), 'head', 0.03)
    .add(capsule([0, 1.28, 0.27], [0, 1.17, 0.36], 0.05, 0.02), 'head', 0.04)
    .add(sphere([0.115, 1.31, 0.23], 0.055), 'head', 0.03)
    .add(sphere([-0.115, 1.31, 0.23], 0.055), 'head', 0.03);
  const eyes = s.layer(EYE, { bone: 'head', stiff: true });
  const horn = s.layer(THORN, { bone: 'head', stiff: true });
  for (const k of [-1, 1]) {
    eyes.add(ellipsoid([0.125 * k, 1.315, 0.25], [0.045, 0.05, 0.05]), 'head', 0);
    horn
      .add(capsule([0.02 * k, 1.17, 0.35], [0.035 * k, 1.12, 0.41], 0.016, 0.004), 'head', 0.005)
      .add(capsule([0.04 * k, 1.34, 0.26], [0.1 * k, 1.5, 0.34], 0.012, 0.008), 'head', 0.004)
      .add(capsule([0.1 * k, 1.5, 0.34], [0.2 * k, 1.6, 0.2], 0.008, 0.003), 'head', 0.004);
  }
  // ---- Two arms: thick shoulder, forearm with teeth, and the blade that folds down
  const blades = s.layer(SCYTHE, { stiff: true });
  const arms = s.layer(CHITIN, {
    relief: (x, y, z) => fbm(x * 16, y * 16, z * 16, 2) * 0.008,
    reliefMax: 0.008,
  });
  for (const [k, tag] of [
    [-1, 'R'],
    [1, 'L'],
  ] as const) {
    const [a, f, b] = [P[`arm${tag}`], P[`fore${tag}`], P[`blade${tag}`]];
    arms
      .add(sphere(a, 0.066), `arm${tag}`, 0.03)
      .add(capsule(a, mix(a, f, 0.5), 0.05, 0.062), `arm${tag}`, 0.03)
      .add(capsule(mix(a, f, 0.5), f, 0.062, 0.042), `arm${tag}`, 0.03)
      .add(capsule(f, mix(f, b, 0.4), 0.044, 0.068), `fore${tag}`, 0.03)
      .add(capsule(mix(f, b, 0.4), b, 0.068, 0.036), `fore${tag}`, 0.03);
    for (let i = 0; i < 5; i++) {
      const at = mix(f, b, 0.2 + i * 0.15);
      blades.add(
        capsule(at, add(at, [-0.01 * k, -0.035, 0.1 - i * 0.008]), 0.017, 0.002),
        `fore${tag}`,
        0.004,
      );
    }
    // The scythe: flat, bent, with one sharp side
    const scythe = shape(
      (x, y, z) => {
        const u = (b[1] + 0.05 - y) / 0.72;
        const t = clamp(u, 0, 1);
        const bow = sin(t * PI * 0.85) * 0.2;
        const px = x - b[0] - k * -0.03 * t;
        const pz = z - b[2] - bow - t * 0.02;
        const w = 0.075 * (1 - t ** 2.2) + 0.004;
        const thick = 0.02 * (1 - clamp((pz + w) / (2 * w), 0, 1) * 0.85);
        return max(abs(pz) - w, abs(px) - max(0.003, thick), y - b[1] - 0.05, b[1] - 0.67 - y) * 0.7;
      },
      [b[0], b[1] - 0.3, b[2] + 0.12],
      0.52,
    );
    blades.add(scythe, `blade${tag}`, 0.006);
    arms.add(sphere(b, 0.044), `blade${tag}`, 0.02);
  }
  // ---- Four thin legs
  const legs = s.layer(CHITIN, {});
  const claw = s.layer(THORN, { stiff: true });
  for (const tag of ['FR', 'FL', 'BR', 'BL']) {
    const hip = P[`leg${tag}`];
    const knee = P[`shin${tag}`];
    const foot: V3 = [knee[0] * 1.42, 0.012, knee[2] * 1.55];
    legs
      .add(sphere(hip, 0.05), `leg${tag}`, 0.03)
      .add(capsule(hip, mix(hip, knee, 0.4), 0.036, 0.042), `leg${tag}`, 0.02)
      .add(capsule(mix(hip, knee, 0.4), knee, 0.042, 0.024), `leg${tag}`, 0.02)
      .add(capsule(knee, mix(knee, foot, 0.8), 0.024, 0.014), `shin${tag}`, 0.02);
    claw
      .add(capsule(mix(knee, foot, 0.74), foot, 0.016, 0.003), `shin${tag}`, 0.004)
      .add(
        capsule(knee, add(knee, [knee[0] * 0.12, 0.08, knee[2] * 0.12]), 0.017, 0.002),
        `shin${tag}`,
        0.004,
      )
      .add(
        capsule(
          mix(knee, foot, 0.35),
          add(mix(knee, foot, 0.35), [knee[0] * 0.14, 0.03, knee[2] * 0.14]),
          0.013,
          0.002,
        ),
        `shin${tag}`,
        0.004,
      );
  }
  // ---- Wings, folded over the back like two long leaves
  const wings = s.layer(vary(LEAF, { rough: 0.45, edge: hex('#c2e58a') }), {
    relief: (x, y, z) => abs(noise3(x * 18, y * 4, z * 7)) * 0.006,
    reliefMax: 0.006,
    stiff: true,
    piece: 1,
  });
  for (const [k, tag] of [
    [-1, 'R'],
    [1, 'L'],
  ] as const)
    wings.add(
      place(
        blade(0.92, 0.125, { rise: 0.05, bend: 0.12, fold: -0.5, belly: 0.6, thick: 0.013 }),
        [0.05 * k, 0.84, -0.02],
        [0, PI - 0.1 * k, 0],
      ),
      `wing${tag}`,
      0.005,
    );
  return {
    name: 'jungleMantis',
    layers: s.layers,
    min: [-0.68, -0.02, -1.06],
    max: [0.68, 1.66, 0.92],
    cell: 0.0104,
    vertices: 7200,
    rig: RIGS.jungleMantis,
  };
}

export const MODELS = { jungleMantis };
