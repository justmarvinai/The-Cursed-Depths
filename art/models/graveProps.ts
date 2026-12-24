import { fbm } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { cos, sin } = Math;
type V = [number, number, number];

const rough = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 3) * k,
  reliefMax: k,
});
const EARTH = material('#4a3524', {
  rough: 0.98,
  detail: 'stone',
  edge: hex('#7d6146'),
  wear: 0.3,
  crease: 0.9,
  vary: 0.4,
});

/** Two boards from a broken crate, tied with a rope, and the helmet of whoever lies here. */
function cross(s: Sculptor, at: V, turn: V): void {
  const grain = {
    relief: (x: number, y: number, z: number): number => fbm(x * 26, y * 4, z * 26, 3) * 0.014,
    reliefMax: 0.016,
  };
  s.layer(M.oldWood, grain)
    .add(place(box([0, 0.5, 0], [0.07, 0.62, 0.028], 0.012), at, turn), undefined, 0)
    .add(place(place(box([0, 0, 0], [0.3, 0.062, 0.026], 0.012), [0, 0.74, 0.05], [0, 0, 0.07]), at, turn));
  s.layer(vary(M.sackcloth, { color: hex('#8a744c') }))
    .add(place(place(torus([0, 0, 0], 0.095, 0.014), [0, 0.74, 0.02], [0.7, 0, 0.6]), at, turn), undefined, 0)
    .add(
      place(place(torus([0, 0, 0], 0.095, 0.014), [0, 0.74, 0.02], [0.7, 0, -0.6]), at, turn),
      undefined,
      0,
    );
}

function helmet(s: Sculptor, at: V, turn: V): void {
  s.layer(M.leather, rough(16, 0.008))
    .add(
      place(intersect(ellipsoid([0, 0, 0], [0.14, 0.13, 0.16]), halfSpace([0, -1, 0], 0.012)), at, turn),
      undefined,
      0,
    )
    .add(place(cylinder([0, 0, 0.01], 0.19, 0.014, 0.008), at, turn), undefined, 0.012);
  s.layer(M.brass).add(place(cylinder([0, 0.05, 0.145], 0.035, 0.03, 0.008), at, turn), undefined, 0.004);
}

/** A grave that miners dug for one of their own, in a hurry and with what was there. */
function grave(open: boolean): Sculpt {
  const s = new Sculptor();
  const r = new Rng(open ? 62 : 61, 5);
  const stones = s.layer(M.stone, rough(9, 0.04));
  // A ring of stones, as far as they have not been thrown aside
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * 6.283;
    if (open && i % 5 === 1) continue;
    const away = open ? r.range(1, 1.2) : 1;
    stones.add(
      place(
        ellipsoid([0, 0, 0], [r.range(0.1, 0.15), r.range(0.07, 0.11), r.range(0.09, 0.13)]),
        [sin(a) * 0.46 * away, r.range(0.03, 0.06), cos(a) * 0.84 * away + 0.04],
        [r.range(-0.3, 0.3), r.range(0, 3), r.range(-0.3, 0.3)],
      ),
      undefined,
      0.012,
    );
  }
  const earth = s.layer(EARTH, rough(7, 0.045));
  if (open) {
    s.layer(M.black).add(box([0, 0.012, 0.06], [0.33, 0.016, 0.7], 0.005), undefined, 0);
    earth
      .add(ellipsoid([0.6, 0, 0.24], [0.27, 0.22, 0.6]), undefined, 0.05)
      .add(ellipsoid([-0.56, 0, 0.5], [0.22, 0.15, 0.4]), undefined, 0.05)
      .add(ellipsoid([-0.5, 0, -0.3], [0.16, 0.1, 0.24]), undefined, 0.05)
      // The edge has broken where hands pulled.
      .add(ellipsoid([0.02, 0, 0.86], [0.26, 0.07, 0.14]), undefined, 0.05);
    cross(s, [-0.16, 0.02, -0.92], [-0.32, 0.4, 0.42]);
    helmet(s, [0.42, 0.09, 0.98], [0.5, 2.4, 0.9]);
  } else {
    earth.add(ellipsoid([0, 0.02, 0.06], [0.4, 0.25, 0.8]), undefined, 0.02);
    for (let i = 0; i < 7; i++)
      stones.add(
        ellipsoid(
          [r.range(-0.24, 0.24), r.range(0.2, 0.25), r.range(-0.5, 0.6)],
          [r.range(0.06, 0.1), 0.05, r.range(0.06, 0.09)],
        ),
        undefined,
        0.01,
      );
    cross(s, [0, 0.02, -0.86], [-0.07, 0, 0.03]);
    helmet(s, [0.04, 1.16, -0.93], [-0.05, 0.2, 0.06]);
  }
  // A candle that went out long ago
  s.layer(vary(M.bone, { color: hex('#b8a988') })).add(
    capsule([-0.32, 0.05, 1.0], [-0.31, open ? 0.08 : 0.17, 1.0], 0.034, 0.028),
    undefined,
    0,
  );
  return {
    name: open ? 'mineGraveOpen' : 'mineGrave',
    layers: s.layers,
    min: [-0.86, -0.04, -1.28],
    max: [0.94, open ? 1.14 : 1.36, 1.2],
    cell: 0.0155,
    vertices: 2600,
  };
}

export const MODELS = { mineGrave: () => grave(false), mineGraveOpen: () => grave(true) };
