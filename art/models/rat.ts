import { fbm, noise3 } from '../../src/shared/noise.ts';
import { RIGS } from '../../src/shared/rigs.ts';
import { capsule, cylinder, ellipsoid, extrude, place, shape, sphere } from '../../src/shared/sdf.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, sin } = Math;

/** Size of a cat, half bald, driven mad by the crystals growing in its back. */
const rat = (): Sculpt => body(false);
/** Singed black, with three sticks of dynamite tied to its back. */
const fuseRat = (): Sculpt => body(true);

function body(fused: boolean): Sculpt {
  const s = new Sculptor();
  const fur = vary(M.darkCloth, {
    color: (x, y, z) => {
      const belly = Math.max(0, 0.15 - y) * 1.1;
      const t = fbm(x * 9, y * 9, z * 9, 3) * 0.05;
      if (fused)
        return [0.034 + belly * 0.5 + t, 0.028 + belly * 0.36 + t * 0.7, 0.026 + belly * 0.3 + t * 0.6];
      return [0.085 + belly + t, 0.066 + belly * 0.8 + t * 0.8, 0.055 + belly * 0.7 + t * 0.7];
    },
    edge: [0.3, 0.25, 0.21],
    wear: 0.5,
    detail: 'wood',
    grain: 'z',
    rough: 0.88,
  });
  const strands = (x: number, y: number, z: number): number =>
    abs(sin(x * 95 + noise3(x * 14, y * 14, z * 14) * 5 + z * 30)) * 0.004 +
    abs(sin(y * 130 + z * 40 + x * 9)) * 0.003 +
    fbm(x * 12, y * 12, z * 12, 2) * 0.012;
  s.layer(fur, { relief: strands, reliefMax: 0.018, soften: 0.03 })
    .add(ellipsoid([0, 0.17, -0.12], [0.108, 0.108, 0.145]), 'hips', 0.05)
    .add(ellipsoid([0, 0.215, -0.07], [0.082, 0.09, 0.13]), 'hips', 0.06)
    .add(ellipsoid([0, 0.17, 0.06], [0.088, 0.092, 0.125]), 'chest', 0.06)
    .add(capsule([0, 0.18, 0.13], [0, 0.182, 0.2], 0.068, 0.062), 'head', 0.05)
    .add(ellipsoid([0, 0.186, 0.225], [0.06, 0.055, 0.078]), 'head', 0.03)
    .add(ellipsoid([-0.085, 0.13, -0.14], [0.045, 0.078, 0.082]), 'legBR', 0.03)
    .add(ellipsoid([0.085, 0.13, -0.14], [0.045, 0.078, 0.082]), 'legBL', 0.03)
    .add(capsule([-0.075, 0.14, 0.09], [-0.08, 0.075, 0.1], 0.04, 0.027), 'legFR', 0.03)
    .add(capsule([0.075, 0.14, 0.09], [0.08, 0.075, 0.1], 0.04, 0.027), 'legFL', 0.03);
  const pink = vary(M.skin, {
    color: [0.36, 0.17, 0.15],
    edge: [0.62, 0.38, 0.34],
    rough: 0.5,
    vary: 0.4,
    crease: 0.8,
  });
  const bare = s.layer(pink, {
    relief: (_x, _y, z) => sin(z * 190) * 0.0018,
    reliefMax: 0.002,
    soften: 0.025,
  });
  bare
    .add(capsule([0, 0.178, 0.27], [0, 0.166, 0.325], 0.036, 0.021), 'head', 0.03)
    .add(sphere([0, 0.172, 0.34], 0.015), 'head', 0.012)
    .add(capsule([0, 0.16, -0.24], [0, 0.12, -0.38], 0.032, 0.024), 'tail1', 0.03)
    .add(capsule([0, 0.12, -0.38], [0, 0.085, -0.5], 0.024, 0.017), 'tail2', 0.02)
    .add(capsule([0, 0.085, -0.5], [0, 0.06, -0.62], 0.017, 0.011), 'tail3', 0.02)
    .add(capsule([0, 0.06, -0.62], [0, 0.05, -0.75], 0.011, 0.004), 'tail4', 0.02);
  for (const k of [-1, 1]) {
    const front = k > 0 ? 'legFL' : 'legFR';
    const back = k > 0 ? 'legBL' : 'legBR';
    bare
      .add(capsule([0.08 * k, 0.08, 0.1], [0.082 * k, 0.026, 0.108], 0.022, 0.016), front, 0.02)
      .add(capsule([0.082 * k, 0.019, 0.108], [0.086 * k, 0.014, 0.146], 0.018, 0.013), front, 0.015)
      .add(capsule([0.1 * k, 0.085, -0.17], [0.1 * k, 0.03, -0.19], 0.026, 0.017), back, 0.02)
      .add(capsule([0.1 * k, 0.019, -0.19], [0.104 * k, 0.014, -0.112], 0.019, 0.014), back, 0.015)
      .add(
        place(
          ellipsoid([0, 0, 0], [0.037, 0.046, 0.0095]),
          [0.054 * k, 0.243, 0.195],
          [-0.25, 0.5 * k, -0.5 * k],
        ),
        'head',
        0.012,
      )
      .add(capsule([0.02 * k, 0.186, 0.27], [0.034 * k, 0.2, 0.25], 0.013), 'head', 0.012);
    const claws = s.layer(M.bone, { stiff: true });
    for (let i = -1; i <= 1; i++) {
      bare.add(
        capsule([0.086 * k + i * 0.011, 0.012, 0.14], [0.087 * k + i * 0.017, 0.009, 0.165], 0.0075, 0.005),
        front,
        0.008,
      );
      bare.add(
        capsule([0.104 * k + i * 0.012, 0.012, -0.118], [0.105 * k + i * 0.018, 0.009, -0.09], 0.008, 0.005),
        back,
        0.008,
      );
      claws.add(
        capsule([0.087 * k + i * 0.017, 0.01, 0.165], [0.087 * k + i * 0.019, 0.003, 0.183], 0.0045, 0.001),
        front,
        0,
      );
      claws.add(
        capsule([0.105 * k + i * 0.018, 0.01, -0.09], [0.105 * k + i * 0.02, 0.003, -0.07], 0.0045, 0.001),
        back,
        0,
      );
    }
  }
  s.layer(pink, { bone: 'jaw', stiff: true }).add(
    capsule([0, 0.148, 0.235], [0, 0.138, 0.305], 0.027, 0.015),
    'jaw',
    0,
  );
  s.layer(M.bone, { stiff: true })
    .add(capsule([0.0065, 0.156, 0.324], [0.005, 0.124, 0.33], 0.0062, 0.0032), 'head', 0)
    .add(capsule([-0.0065, 0.156, 0.324], [-0.005, 0.124, 0.33], 0.0062, 0.0032), 'head', 0)
    .add(capsule([0.0055, 0.14, 0.3], [0.0045, 0.162, 0.308], 0.0052, 0.0026), 'jaw', 0)
    .add(capsule([-0.0055, 0.14, 0.3], [-0.0045, 0.162, 0.308], 0.0052, 0.0026), 'jaw', 0);
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.044, 0.203, 0.27], 0.0145), 'head', 0)
    .add(sphere([-0.044, 0.203, 0.27], 0.0145), 'head', 0);
  if (fused) bundle(s);
  else {
    const gem = (r: number, h: number) =>
      extrude(
        [
          [-r, -h * 0.4],
          [r, -h * 0.4],
          [r * 0.86, h * 0.6],
          [0, h],
          [-r * 0.86, h * 0.6],
        ],
        r * 0.8,
        r * 0.7,
      );
    s.layer(M.crystal, { stiff: true })
      .add(place(gem(0.02, 0.1), [0.012, 0.285, -0.075], [-0.55, 0, -0.15]), 'hips', 0)
      .add(place(gem(0.0165, 0.075), [-0.03, 0.268, -0.03], [-0.2, 0, 0.45]), 'hips', 0)
      .add(place(gem(0.015, 0.07), [0.04, 0.262, -0.13], [-0.9, 0, -0.5]), 'hips', 0)
      .add(place(gem(0.013, 0.055), [-0.02, 0.265, -0.15], [-1.1, 0, 0.2]), 'hips', 0)
      .add(place(gem(0.012, 0.05), [0.02, 0.255, 0.04], [-0.1, 0, -0.35]), 'chest', 0);
  }
  return {
    name: fused ? 'fuseRat' : 'rat',
    layers: s.layers,
    min: [-0.19, -0.01, -0.78],
    max: [0.19, fused ? 0.52 : 0.42, 0.38],
    cell: 0.0056,
    vertices: 5000,
    crowd: 0.4,
    rig: RIGS.rat,
  };
}

/** Where the fuse burns is written down in ratActor.ts. */
function bundle(s: Sculptor): void {
  const red = s.layer(
    vary(M.redCloth, { color: [0.42, 0.055, 0.035], edge: [0.75, 0.3, 0.2], detail: 'none' }),
    {
      bone: 'chest',
      stiff: true,
    },
  );
  const ends = s.layer(vary(M.sackcloth, { color: [0.62, 0.5, 0.33] }), { bone: 'chest', stiff: true });
  const at: [number, number][] = [
    [-0.046, 0.296],
    [0.046, 0.296],
    [0, 0.348],
  ];
  for (const [x, y] of at) {
    red.add(place(cylinder([0, 0, 0], 0.037, 0.12, 0.008), [x, y, 0.0], [Math.PI / 2, 0, 0]), 'chest', 0);
    for (const z of [-0.124, 0.124])
      ends.add(place(cylinder([0, 0, 0], 0.03, 0.006, 0.003), [x, y, z], [Math.PI / 2, 0, 0]), 'chest', 0);
  }
  const rope = s.layer(M.sackcloth, {
    bone: 'chest',
    stiff: true,
    relief: (x, y, z) => sin((x + y) * 210 + z * 90) * 0.0018,
    reliefMax: 0.002,
  });
  for (const z of [-0.06, 0.055])
    rope.add(
      shape(
        (x, y, pz) => Math.hypot(Math.hypot(x / 0.115, (y - 0.255) / 0.14) * 0.125 - 0.125, pz - z) - 0.011,
        [0, 0.255, z],
        0.17,
      ),
      'chest',
      0,
    );
  s.layer(vary(M.bone, { color: [0.5, 0.44, 0.34] }), { bone: 'chest', stiff: true })
    .add(capsule([0, 0.352, -0.12], [0.004, 0.4, -0.165], 0.0085), 'chest', 0.004)
    .add(capsule([0.004, 0.4, -0.165], [0.016, 0.462, -0.158], 0.0085, 0.006), 'chest', 0.004);
  s.layer(M.flame, { bone: 'chest', stiff: true }).add(sphere([0.0165, 0.472, -0.157], 0.0135), 'chest', 0);
}

export const MODELS = { rat, fuseRat };
