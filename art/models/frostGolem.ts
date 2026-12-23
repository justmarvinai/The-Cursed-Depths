import { fbm, noise3 } from '../../src/shared/noise.ts';
import { GOLEM, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, sphere } from '../../src/shared/sdf.ts';
import { add, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { boulder, DARK_ICE, facets, ICE, icicle, LIT_ICE, SNOW } from '../parts/frost.ts';

const { abs, max, PI } = Math;
const P = GOLEM;

/** The heart of a glacier on two legs. Under the armour it is dark, and light runs through the cracks. */
function frostGolem(): Sculpt {
  const s = new Sculptor();
  const rough = (x: number, y: number, z: number): number => fbm(x * 7, y * 7, z * 7, 3) * 0.016;
  const rock = s.layer(DARK_ICE, { relief: rough, reliefMax: 0.018, soften: 0.05 });
  const block = (c: V3, r: V3, bone: string, seed: number, turn: V3 = [0, 0, 0], k = 0.015): void => {
    rock.add(place(boulder(r, seed, 0.78), c, turn), bone, k);
  };
  block([0.13, 1.26, 0.06], [0.25, 0.27, 0.24], 'chest', 1, [0.1, 0.2, -0.1]);
  block([-0.14, 1.24, 0.06], [0.25, 0.28, 0.24], 'chest', 2, [0.1, -0.2, 0.12]);
  block([0, 1.44, -0.07], [0.42, 0.21, 0.26], 'chest', 3, [0.2, 0, 0]);
  block([0.02, 1.0, 0.03], [0.23, 0.18, 0.2], 'spine', 4);
  block([0, 0.82, 0], [0.3, 0.18, 0.22], 'hips', 5);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const [l, n, f] = [side(k, P.leg), side(k, P.knee), side(k, P.foot)];
    const o = k > 0 ? 10 : 30;
    block(a, [0.21, 0.2, 0.21], `arm${tag}`, o, [0, 0.4 * k, 0]);
    block(mix(a, e, 0.52), [0.15, 0.21, 0.16], `arm${tag}`, o + 1, [0, 0, 0.42 * k]);
    block(e, [0.15, 0.14, 0.15], `elbow${tag}`, o + 2);
    block(mix(e, h, 0.5), [0.17, 0.22, 0.18], `elbow${tag}`, o + 3, [0, 0, 0.24 * k]);
    // Fists like boulders
    block(add(h, [0.02 * k, -0.08, 0.02]), [0.2, 0.21, 0.23], `hand${tag}`, o + 4, [0, 0.3, 0]);
    block(mix(l, n, 0.35), [0.18, 0.21, 0.19], `leg${tag}`, o + 5);
    block(add(n, [0, 0.0, 0.02]), [0.16, 0.14, 0.17], `knee${tag}`, o + 6);
    block(mix(n, f, 0.6), [0.17, 0.19, 0.18], `knee${tag}`, o + 7);
    block(add(f, [0.01 * k, -0.01, 0.07]), [0.2, 0.13, 0.27], `foot${tag}`, o + 8);
    const knuckles = s.layer(ICE, { bone: `hand${tag}`, stiff: true });
    for (let i = 0; i < 4; i++)
      knuckles.add(
        place(facets(0.058, 0.17, 5, i + k * 3), add(h, [0.03 * k, -0.17, -0.09 + i * 0.075]), [
          0.2 - i * 0.12,
          i,
          k * 2.6,
        ]),
        `hand${tag}`,
        0,
      );
    // Forearms carry a comb of icicles
    const comb = s.layer(ICE, { bone: `elbow${tag}`, stiff: true });
    for (let i = 0; i < 4; i++)
      comb.add(
        place(
          facets(0.05 - i * 0.004, 0.25 - i * 0.03, 5, i + 5),
          add(mix(e, h, 0.06 + i * 0.24), [0.09 * k, 0, -0.03]),
          [-0.5, i, -k * (0.95 - i * 0.1)],
        ),
        `elbow${tag}`,
        0,
      );
    s.layer(ICE, { bone: `knee${tag}`, stiff: true })
      .add(place(facets(0.1, 0.2, 6, k + 6), add(n, [0, -0.02, 0.1]), [0.5, 0.4, 0]), `knee${tag}`, 0)
      .add(
        place(facets(0.06, 0.17, 5, k + 3), add(n, [0.09 * k, -0.06, 0.05]), [0.2, 0, -0.6 * k]),
        `knee${tag}`,
        0,
      );
  }

  // ---- Light in the breast and in the cracks
  s.layer(vary(LIT_ICE, { glow: 0.5 }), { bone: 'chest', stiff: true })
    .add(place(facets(0.075, 0.2, 6, 2), [0.02, 1.18, 0.265], [0.2, 0.3, 0.15]), 'chest', 0)
    .add(place(facets(0.045, 0.15, 5, 4), [-0.075, 1.24, 0.262], [0.3, 0, 0.7]), 'chest', 0)
    .add(place(facets(0.04, 0.13, 5, 6), [0.1, 1.3, 0.255], [0.2, 0, -0.8]), 'chest', 0);
  // ---- A small head, set low between the shoulders
  const H = P.head;
  const head = s.layer(DARK_ICE, { bone: 'head', stiff: true, relief: rough, reliefMax: 0.018 });
  head
    .add(place(boulder([0.165, 0.165, 0.16], 6, 0.8), [0, H[1] + 0.05, H[2] + 0.02]), 'head', 0.01)
    .add(place(boulder([0.13, 0.075, 0.12], 8, 0.8), [0, H[1] - 0.06, H[2] + 0.075]), 'head', 0.01)
    .add(capsule([-0.1, H[1] + 0.095, H[2] + 0.14], [0.1, H[1] + 0.095, H[2] + 0.14], 0.04), 'head', 0.03)
    .cut(ellipsoid([0.055, H[1] + 0.045, H[2] + 0.165], [0.036, 0.024, 0.04]))
    .cut(ellipsoid([-0.055, H[1] + 0.045, H[2] + 0.165], [0.036, 0.024, 0.04]));
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere([0.055, H[1] + 0.045, H[2] + 0.142], 0.025), 'head', 0)
    .add(sphere([-0.055, H[1] + 0.045, H[2] + 0.142], 0.025), 'head', 0);
  const beard = s.layer(ICE, { bone: 'head', stiff: true });
  for (let i = -3; i <= 3; i++)
    beard.add(
      place(
        icicle(0.026, 0.2 - abs(i) * 0.03, i + 3),
        [i * 0.03, H[1] - 0.075, H[2] + 0.14 - i * i * 0.004],
        [PI - 0.2, 0, 0],
      ),
      'head',
      0.01,
    );
  beard
    .add(place(facets(0.04, 0.16, 5, 3), [0.09, H[1] + 0.14, H[2] + 0.0], [-0.3, 0, -0.4]), 'head', 0)
    .add(place(facets(0.045, 0.2, 5, 5), [-0.08, H[1] + 0.14, H[2] - 0.01], [-0.35, 0, 0.35]), 'head', 0)
    .add(place(facets(0.034, 0.13, 5, 7), [0.0, H[1] + 0.16, H[2] - 0.02], [-0.5, 0, 0]), 'head', 0);
  // What the armour leaves behind: stumps on back and shoulders
  const stumps = s.layer(ICE, { bone: 'chest', stiff: true });
  for (let i = 0; i < 6; i++)
    stumps.add(
      place(
        facets(0.075, 0.16 + (i % 2) * 0.09, 6, i + 1),
        [-0.26 + i * 0.105, 1.42 + (i % 2) * 0.06, -0.2],
        [-0.75, i, (2.5 - i) * 0.17],
      ),
      'chest',
      0,
    );
  s.layer(SNOW, { relief: (x, y, z) => fbm(x * 12, y * 12, z * 12, 3) * 0.02, reliefMax: 0.02 })
    .add(ellipsoid([0.05, 1.61, -0.08], [0.26, 0.05, 0.15]), 'chest', 0.04)
    .add(ellipsoid(add(side(1, P.foot), [0, 0.06, 0.12]), [0.13, 0.05, 0.13]), 'footL', 0.03)
    .add(ellipsoid(add(side(-1, P.foot), [0, 0.06, 0.12]), [0.13, 0.05, 0.13]), 'footR', 0.03);
  return {
    name: 'frostGolem',
    layers: s.layers,
    min: [-1.08, -0.02, -0.54],
    max: [1.08, 1.98, 0.56],
    cell: 0.0118,
    vertices: 9500,
    crowd: 0.4,
    rig: RIGS.frostGolem,
  };
}

/** One half of its armour, seen from the breast bone. `k` 1 is the left side with the back, -1 the right with the front. */
function plate(name: string, k: number): Sculpt {
  const s = new Sculptor();
  const C = P.chest;
  const cracked = (x: number, y: number, z: number): number =>
    -max(0, 1 - abs(noise3(x * 5, y * 5, z * 5)) * 24) * 0.01;
  const slab = s.layer(ICE, { relief: cracked, reliefMax: 0.012 });
  const at = (x: number, y: number, z: number): [number, number, number] => [x, y - C[1], z - C[2]];
  // The shoulder: a block with facets, larger than the head
  slab
    .add(
      place(boulder([0.29, 0.22, 0.29], k + 14, 0.76), at(0.46 * k, 1.58, 0.0), [0.05, 0.5, -0.34 * k]),
      undefined,
      0,
    )
    .add(place(facets(0.15, 0.42, 6, k + 8), at(0.42 * k, 1.62, -0.12), [-0.55, 0.2, -0.2 * k]), undefined, 0)
    .add(place(facets(0.12, 0.42, 6, k + 2), at(0.6 * k, 1.58, 0.03), [0.12, 0.8, -0.85 * k]), undefined, 0)
    .add(place(facets(0.09, 0.32, 5, k + 5), at(0.5 * k, 1.6, 0.12), [0.6, 0.2, -0.35 * k]), undefined, 0);
  if (k < 0)
    slab
      .add(place(boulder([0.24, 0.22, 0.09], 3, 0.8), at(-0.15, 1.2, 0.3), [-0.1, -0.35, 0.12]))
      .add(place(boulder([0.2, 0.19, 0.085], 5, 0.8), at(0.16, 1.28, 0.3), [-0.05, 0.4, -0.2]))
      .add(place(boulder([0.19, 0.15, 0.08], 7, 0.8), at(0.05, 1.03, 0.27), [0.12, 0.12, 0.3]));
  else
    slab
      .add(place(facets(0.15, 0.52, 6, 3), at(0.1, 1.32, -0.24), [-0.75, 0.3, -0.12]))
      .add(place(facets(0.13, 0.42, 6, 5), at(-0.14, 1.3, -0.24), [-0.85, 0.7, 0.26]))
      .add(place(facets(0.12, 0.36, 6, 7), at(0.0, 1.12, -0.24), [-1.15, 0.2, 0.05]));
  const drops = s.layer(ICE);
  for (let i = 0; i < 4; i++)
    drops.add(
      place(icicle(0.028, 0.2 - i * 0.02, i), at((0.36 + i * 0.09) * k, 1.42, 0.17 - i * 0.02), [PI, 0, 0]),
      undefined,
      0.01,
    );
  s.layer(SNOW, { relief: (x, y, z) => fbm(x * 12, y * 12, z * 12, 3) * 0.016, reliefMax: 0.018 }).add(
    ellipsoid(at(0.42 * k, 1.78, 0.0), [0.15, 0.04, 0.14]),
    undefined,
    0.03,
  );
  return {
    name,
    layers: s.layers,
    min: k < 0 ? [-1.02, -0.36, -0.5] : [-0.42, -0.4, -0.86],
    max: k < 0 ? [0.36, 0.86, 0.52] : [1.02, 0.86, 0.4],
    cell: 0.0118,
    vertices: 2600,
    crowd: 0.45,
  };
}

export const MODELS = {
  frostGolem,
  frostPlateR: () => plate('frostPlateR', -1),
  frostPlateL: () => plate('frostPlateL', 1),
};
