import { fbm } from '../../src/shared/noise.ts';
import { FROSTLING, RIGS } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, sphere } from '../../src/shared/sdf.ts';
import { add, limb, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets, ICE, icicle, LIT_ICE, SNOW } from '../parts/frost.ts';

const { abs } = Math;
const P = FROSTLING;

/** Snow that learned to be hungry. Nearly all of it is mouth. */
function frostling(): Sculpt {
  const s = new Sculptor();
  const crust = (x: number, y: number, z: number): number => fbm(x * 20, y * 20, z * 20, 3) * 0.012;

  // ---- Round body, thin limbs
  const snow = s.layer(SNOW, { relief: crust, reliefMax: 0.014, soften: 0.03 });
  snow
    .add(ellipsoid([0, 0.4, 0], [0.135, 0.12, 0.12]), 'hips', 0.06)
    .add(ellipsoid([0, 0.52, 0.01], [0.15, 0.125, 0.125]), 'chest', 0.07)
    .add(ellipsoid([0, 0.45, 0.045], [0.12, 0.1, 0.1]), 'spine', 0.05);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const [l, n, f] = [side(k, P.leg), side(k, P.knee), side(k, P.foot)];
    snow.add(sphere(a, 0.052), `arm${tag}`, 0.04);
    for (const c of limb(a, e, 0.042, 0.044, 0.032)) snow.add(c, `arm${tag}`, 0.02);
    for (const c of limb(e, h, 0.034, 0.048, 0.042)) snow.add(c, `elbow${tag}`, 0.02);
    snow.add(ellipsoid(add(h, [0, -0.02, 0.01]), [0.046, 0.05, 0.05]), `hand${tag}`, 0.02);
    for (const c of limb(l, n, 0.062, 0.06, 0.044)) snow.add(c, `leg${tag}`, 0.03);
    for (const c of limb(n, f, 0.044, 0.05, 0.05)) snow.add(c, `knee${tag}`, 0.02);
    snow.add(ellipsoid(add(f, [0.006 * k, -0.02, 0.04]), [0.06, 0.042, 0.092]), `foot${tag}`, 0.02);
    // Claws as long as the hand
    const claws = s.layer(ICE, { bone: `hand${tag}`, stiff: true });
    for (let i = -1; i <= 1; i++) {
      const from = add(h, [i * 0.014 * k, -0.045, 0.026 + i * 0.022]);
      claws.add(
        capsule(from, add(from, [0.02 * k + i * 0.01, -0.1, 0.05 + i * 0.022]), 0.015, 0.002),
        `hand${tag}`,
        0,
      );
    }
    const toes = s.layer(ICE, { bone: `foot${tag}`, stiff: true });
    for (let i = -1; i <= 1; i++) {
      const from = add(f, [i * 0.03, -0.03, 0.105]);
      toes.add(capsule(from, add(from, [i * 0.012, -0.014, 0.06]), 0.014, 0.002), `foot${tag}`, 0);
    }
    // Shoulder and knee are frozen over
    s.layer(ICE, { bone: `arm${tag}`, stiff: true }).add(
      place(facets(0.042, 0.15, 5, k + 3), add(a, [0.012 * k, 0.015, -0.02]), [-0.5, 0, -0.85 * k]),
      `arm${tag}`,
      0,
    );
  }

  // ---- Head: a snowball that opens
  const H = P.head;
  const head = s.layer(SNOW, { bone: 'head', stiff: true, relief: crust, reliefMax: 0.014 });
  head
    .add(ellipsoid([0, H[1] + 0.085, H[2] + 0.02], [0.175, 0.15, 0.165]), 'head', 0.03)
    .add(ellipsoid([0, H[1] + 0.0, H[2] + 0.055], [0.14, 0.075, 0.13]), 'head', 0.04)
    .add(capsule([-0.09, H[1] + 0.155, H[2] + 0.13], [-0.02, H[1] + 0.118, H[2] + 0.168], 0.03), 'head', 0.03)
    .add(capsule([0.09, H[1] + 0.155, H[2] + 0.13], [0.02, H[1] + 0.118, H[2] + 0.168], 0.03), 'head', 0.03)
    .cut(ellipsoid([0, H[1] + 0.022, H[2] + 0.17], [0.118, 0.05, 0.1]))
    .cut(ellipsoid([0.066, H[1] + 0.098, H[2] + 0.17], [0.036, 0.028, 0.034]))
    .cut(ellipsoid([-0.066, H[1] + 0.098, H[2] + 0.17], [0.036, 0.028, 0.034]));
  s.layer(vary(M.black, { color: [0.02, 0.05, 0.085] }), { bone: 'head', stiff: true }).add(
    ellipsoid([0, H[1] + 0.022, H[2] + 0.115], [0.106, 0.044, 0.08]),
    'head',
    0,
  );
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.064, H[1] + 0.096, H[2] + 0.153], 0.021), 'head', 0)
    .add(sphere([-0.064, H[1] + 0.096, H[2] + 0.153], 0.021), 'head', 0);
  const teeth = s.layer(vary(ICE, { glow: 0.06 }), { bone: 'head', stiff: true });
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.031;
    const z = H[2] + 0.196 - i * i * 0.0052;
    teeth
      .add(
        capsule([x, H[1] + 0.068, z - 0.01], [x * 0.95, H[1] + 0.022 - (i % 2) * 0.004, z], 0.012, 0.002),
        'head',
        0,
      )
      .add(
        capsule([x + 0.014, H[1] - 0.026, z - 0.008], [x + 0.014, H[1] + 0.016, z], 0.011, 0.002),
        'head',
        0,
      );
  }
  // ---- A crest of ice from the forehead down the back
  const crest = s.layer(LIT_ICE, { bone: 'head', stiff: true });
  const horns: [number, number, number, number, number, number, number][] = [
    [0, 0.2, 0.04, -0.35, 0, 0.038, 0.22],
    [0.07, 0.19, 0.01, -0.45, -0.42, 0.034, 0.18],
    [-0.07, 0.19, 0.01, -0.5, 0.46, 0.034, 0.2],
    [0.03, 0.18, -0.07, -0.95, -0.12, 0.036, 0.2],
    [-0.04, 0.16, -0.09, -1.15, 0.2, 0.032, 0.16],
    [0.12, 0.13, -0.02, -0.7, -0.95, 0.028, 0.14],
    [-0.12, 0.13, -0.02, -0.7, 0.98, 0.028, 0.13],
  ];
  horns.forEach(([x, y, z, rx, rz, r, h], i) => {
    crest.add(place(facets(r, h, 5, i + 2), [x, H[1] + y, H[2] + z], [rx, i, rz]), 'head', 0);
  });
  const back = s.layer(ICE, { bone: 'chest', stiff: true });
  for (let i = 0; i < 4; i++)
    back.add(
      place(
        facets(0.03 - i * 0.003, 0.14 - i * 0.02, 5, i + 9),
        [(i % 2) * 0.05 - 0.025, 0.62 - i * 0.055, -0.09],
        [-1.0 - i * 0.16, i, (i % 2) * 0.4 - 0.2],
      ),
      'chest',
      0,
    );
  // Icicles hang from the belly
  const drops = s.layer(ICE, { bone: 'hips', stiff: true });
  for (let i = -2; i <= 2; i++)
    drops.add(
      place(
        icicle(0.013, 0.07 + abs(i % 2) * 0.03, i),
        [i * 0.042, 0.33, 0.07 - i * i * 0.008],
        [Math.PI, 0, 0],
      ),
      'hips',
      0,
    );
  return {
    name: 'frostling',
    layers: s.layers,
    min: [-0.46, -0.02, -0.36],
    max: [0.46, 1.06, 0.34],
    cell: 0.0072,
    vertices: 5600,
    crowd: 0.35,
    rig: RIGS.frostling,
  };
}

export const MODELS = { frostling };
