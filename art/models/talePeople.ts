import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { MAGPIE, RIGS, RUNA } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, fist, legs, limb, mix, side, sub } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { face, folds, strands, wool } from './villagers.ts';

/** Those whom the hero meets below: a prospector with a broken leg, and a thief with a beak. */
const { abs, atan2, hypot, max, sin, PI } = Math;

const SKIN = vary(M.skin, { color: hex('#bf8a68'), crease: 0.75 });
const COPPER = material('#7f3d20', {
  rough: 0.75,
  detail: 'cloth',
  edge: hex('#c47a48'),
  wear: 0.6,
  crease: 0.9,
  vary: 0.3,
});
const TUNIC = wool('#4d5a34', '#8c9a62');
const SCARF = wool('#a23a22', '#e07a4e');
const BREECHES = wool('#3d3328', '#776650');
const BANDAGE = wool('#a99b80', '#d8cdb4');

/** Broad shoulders, rolled up sleeves, an apron of leather, and a splint around the left leg. */
function runa(): Sculpt {
  const s = new Sculptor();
  const p = RUNA;
  const cloth = (x: number, y: number, z: number): number => fbm(x * 9, y * 9, z * 9, 3) * 0.011;
  legs(s, p, BREECHES, M.leather, M.darkLeather, 0.92, 1, cloth);
  const top = s.layer(TUNIC, { relief: cloth, reliefMax: 0.013 });
  top
    .add(ellipsoid(add(p.spine, [0, 0.0, 0]), [0.142, 0.14, 0.112]), 'spine', 0.05)
    .add(ellipsoid(add(p.chest, [0, 0.05, 0.008]), [0.178, 0.165, 0.132]), 'chest', 0.07)
    .add(ellipsoid(add(p.hips, [0, 0.02, 0]), [0.152, 0.11, 0.12]), 'hips', 0.06)
    .add(capsule(add(p.chest, [0, 0.16, 0]), p.head, 0.06, 0.05), 'chest', 0.04);
  for (const d of [1, -1]) {
    const tag = d > 0 ? 'L' : 'R';
    const [a, e, h] = [side(d, p.arm), side(d, p.elbow), side(d, p.hand)];
    top.add(capsule(add(p.chest, [0.03 * d, 0.12, 0]), a, 0.08, 0.075), 'chest', 0.05);
    top.add(sphere(a, 0.076), `arm${tag}`, 0.05);
    for (const l of limb(a, mix(a, e, 0.82), 0.072, 0.074, 0.062)) top.add(l, `arm${tag}`, 0.03);
    // The rolled up sleeve
    s.layer(TUNIC, { bone: `arm${tag}`, stiff: true }).add(
      capsule(mix(a, e, 0.8), mix(a, e, 0.94), 0.07, 0.068),
      undefined,
      0.01,
    );
    const bare = s.layer(SKIN, { bone: `elbow${tag}` });
    bare.add(sphere(e, 0.05), `arm${tag}`, 0.02);
    for (const l of limb(e, mix(e, h, 0.7), 0.05, 0.054, 0.04)) bare.add(l, `elbow${tag}`, 0.03);
    const glove = s.layer(M.leather, { bone: `hand${tag}`, stiff: true });
    glove.add(capsule(mix(e, h, 0.66), mix(e, h, 0.9), 0.05, 0.043), `elbow${tag}`, 0.01);
    for (const f of fist(h, sub(h, e), [0, 0.28, 1], 0.92, [d, 0, 0])) glove.add(f, undefined, 0.008);
  }
  // The apron: from the chest to the knees, burnt and scratched
  const hide = vary(M.leather, { color: hex('#6d4426'), edge: hex('#b98556'), wear: 0.8 });
  s.layer(hide, {
    relief: (x, y, z) => folds(7, 0.007, 1)(x, y, z) + fbm(x * 16, y * 16, z * 16, 3) * 0.004,
    reliefMax: 0.016,
    weights: (x, y) => {
      const leg = smoothstep(0.94, 0.45, y) * 0.55;
      const up = smoothstep(0.98, 1.12, y);
      const left = smoothstep(-0.13, 0.13, x);
      return [
        ['hips', (1 - leg) * (1 - up)],
        ['chest', up],
        ['legL', leg * left],
        ['legR', leg * (1 - left)],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const low = max(0, 1.02 - y);
        const r = 0.158 + low * 0.17 + max(0, y - 1.02) * 0.05;
        const wide = y > 1.04 ? 0.1 - max(0, y - 1.24) * 0.3 : 0.15 + low * 0.08;
        return (
          max(
            (abs(hypot(x * 0.93, z) - r) - 0.013) * 0.92,
            y - 1.35,
            0.5 + abs(x) * 0.14 + noise3(x * 11, 4, 1) * 0.02 - y,
            abs(x) - wide,
            -z,
          ) * 0.9
        );
      },
      [0, 0.92, 0.14],
      0.5,
    ),
    undefined,
    0,
  );
  const strap = s.layer(M.darkLeather, { bone: 'hips', stiff: true });
  strap.add(
    shape(
      (x, y, z) => max(abs(hypot(x * 0.95, z) - 0.166) - 0.012, abs(y - 0.985) - 0.027),
      [0, 0.985, 0],
      0.2,
    ),
    undefined,
    0,
  );
  strap.add(box([0.165, 0.92, 0.055], [0.04, 0.055, 0.032], 0.02), undefined, 0.012);
  s.layer(M.brass, { bone: 'hips', stiff: true })
    .add(box([0, 0.985, 0.18], [0.034, 0.028, 0.008], 0.006), undefined, 0)
    .add(sphere([0.17, 0.925, 0.09], 0.012), undefined, 0);
  // Splint: three sticks and four bands
  const shin = (t: number): readonly [number, number, number] => mix(p.knee, p.foot, t);
  const sticks = s.layer(M.oldWood, { bone: 'kneeL', stiff: true });
  for (const [dx, dz] of [
    [0.075, 0.02],
    [-0.055, 0.05],
    [0.02, 0.082],
  ])
    sticks.add(
      capsule(add([...shin(-0.12)], [dx, 0, dz]), add([...shin(0.86)], [dx, 0, dz]), 0.014, 0.012),
      undefined,
      0,
    );
  const bands = s.layer(BANDAGE, { bone: 'kneeL', stiff: true });
  for (const t of [0.02, 0.24, 0.5, 0.74])
    bands.add(place(torus([0, 0, 0], 0.079, 0.017), [...shin(t)], [0.12, 0, t * 0.5 - 0.1]), undefined, 0.01);
  // A scarf around the neck, with one end over the shoulder
  s.layer(SCARF, { bone: 'chest', stiff: true, relief: folds(8, 0.008, 1.5), reliefMax: 0.016 })
    .add(place(torus([0, 0, 0], 0.082, 0.036), [0, 1.42, 0.02], [0.24, 0, 0]), undefined, 0.02)
    .add(capsule([0.06, 1.41, -0.06], [0.09, 1.2, -0.15], 0.032, 0.042), undefined, 0.03);
  const head = add(p.head, [0, 0.1, 0.026]);
  face(s, SKIN, head, 0.95, COPPER, 0.8);
  // Hair: pulled back, and one thick braid
  const hair = s.layer(COPPER, { bone: 'head', stiff: true, relief: strands, reliefMax: 0.014 });
  hair
    .add(shell(ellipsoid(add(head, [0, 0.026, -0.014]), [0.098, 0.116, 0.112]), 0.015), undefined, 0)
    .cut(ellipsoid(add(head, [0, -0.03, 0.105]), [0.082, 0.105, 0.09]))
    .cut(place(halfSpace([0, 1, 0], 0), add(head, [0, -0.075, 0]), [0, 0, 0]));
  const braid = s.layer(COPPER, { bone: 'head', stiff: true });
  const from = add(head, [0, -0.02, -0.12]);
  const to = add(head, [-0.13, -0.3, -0.11]);
  for (let i = 0; i <= 7; i++) braid.add(sphere(mix(from, to, i / 7), 0.038 - i * 0.0022), undefined, 0.008);
  braid.add(capsule(to, add(to, [-0.01, -0.06, 0.004]), 0.02, 0.008), undefined, 0.004);
  s.layer(SCARF, { bone: 'head', stiff: true }).add(sphere(to, 0.026), undefined, 0.004);
  // Goggles, pushed up
  const strapHead = s.layer(M.darkLeather, { bone: 'head', stiff: true });
  strapHead.add(
    place(
      intersect(
        shell(ellipsoid([0, 0, 0], [0.115, 0.135, 0.13]), 0.007),
        box([0, 0, 0], [0.2, 0.017, 0.2], 0),
      ),
      add(head, [0, 0.062, -0.012]),
      [-0.2, 0, 0],
    ),
    undefined,
    0,
  );
  for (const d of [1, -1]) {
    const at = add(head, [0.04 * d, 0.094, 0.098]);
    s.layer(M.brass, { bone: 'head', stiff: true }).add(
      place(torus([0, 0, 0], 0.03, 0.011), [...at], [PI / 2 - 0.35, 0, 0]),
      undefined,
      0,
    );
    s.layer(material('#3f8f8a', { rough: 0.12, glow: 0.2, wear: 0, crease: 0.2 }), {
      bone: 'head',
      stiff: true,
    }).add(place(cylinder([0, 0, 0], 0.028, 0.006, 0.004), [...at], [PI / 2 - 0.35, 0, 0]), undefined, 0);
  }
  return {
    name: 'runa',
    layers: s.layers,
    min: [-0.58, -0.02, -0.4],
    max: [0.58, 1.74, 0.42],
    cell: 0.0092,
    vertices: 9500,
    rig: RIGS.runa,
  };
}

/** A hood with a long beak, a cape of feathers, and a sack that was never his. */
function magpie(): Sculpt {
  const s = new Sculptor();
  const p = MAGPIE;
  const black = wool('#22232b', '#5d6070');
  const white = wool('#b9b7b0', '#f2efe6');
  const cloth = (x: number, y: number, z: number): number => fbm(x * 10, y * 10, z * 10, 3) * 0.009;
  legs(s, p, black, M.darkLeather, M.darkLeather, 0.7, 0.92, cloth);
  const top = s.layer(black, { relief: cloth, reliefMax: 0.011 });
  top
    .add(ellipsoid(p.spine, [0.115, 0.14, 0.095]), 'spine', 0.05)
    .add(ellipsoid(add(p.chest, [0, 0.03, 0.0]), [0.145, 0.15, 0.115]), 'chest', 0.07)
    .add(ellipsoid(p.hips, [0.12, 0.09, 0.1]), 'hips', 0.05)
    .add(capsule(add(p.chest, [0, 0.13, 0]), p.head, 0.055, 0.045), 'chest', 0.04);
  s.layer(white, { bone: 'chest', stiff: true, relief: cloth, reliefMax: 0.011 }).add(
    ellipsoid(add(p.chest, [0, -0.02, 0.05]), [0.1, 0.15, 0.085]),
    undefined,
    0.02,
  );
  for (const d of [1, -1]) {
    const tag = d > 0 ? 'L' : 'R';
    const [a, e, h] = [side(d, p.arm), side(d, p.elbow), side(d, p.hand)];
    top.add(capsule(add(p.chest, [0.03 * d, 0.1, 0]), a, 0.064, 0.056), 'chest', 0.05);
    for (const l of limb(a, e, 0.055, 0.054, 0.045)) top.add(l, `arm${tag}`, 0.03);
    for (const l of limb(e, mix(e, h, 0.92), 0.045, 0.046, 0.036)) top.add(l, `elbow${tag}`, 0.03);
    const glove = s.layer(white, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(h, sub(h, e), [0, 0.28, 1], 0.86, [d, 0, 0])) glove.add(f, undefined, 0.008);
  }
  // Feathers: the hem of the cape is cut into long points.
  s.layer(black, {
    relief: folds(11, 0.012, 1.3),
    reliefMax: 0.022,
    weights: (x, y) => {
      const low = smoothstep(1.12, 0.9, y);
      const out = smoothstep(0.12, 0.25, abs(x)) * 0.75 * (1 - low);
      return [
        ['chest', (1 - low) * (1 - out)],
        ['hips', low],
        [x > 0 ? 'armL' : 'armR', out],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.36 - y);
        const r = 0.075 + Math.sqrt(t) * 0.24;
        const point = abs(((atan2(x, z) * 9) / PI) % 1) * 0.2;
        const front = z > 0.05 ? 0.05 + t * 0.32 - abs(x) : -1;
        return (
          max((abs(hypot(x / 1.35, z - 0.05) - r) - 0.013) * 0.6, y - 1.37, 0.5 + point - y, front) * 0.85
        );
      },
      [0, 0.94, 0.04],
      0.62,
    ),
    undefined,
    0,
  );
  const head = add(p.head, [0, 0.085, 0.035]);
  s.layer(black, { bone: 'head', stiff: true, relief: cloth, reliefMax: 0.011 })
    .add(shell(ellipsoid(add(head, [0, 0.01, -0.02]), [0.108, 0.132, 0.128]), 0.01), undefined, 0)
    .add(capsule(add(head, [0, 0.1, -0.09]), add(head, [0, 0.12, -0.22]), 0.05, 0.012), undefined, 0.05)
    .cut(ellipsoid(add(head, [0, -0.02, 0.12]), [0.082, 0.1, 0.09]));
  // The beak points a little down, as if he had found something.
  s.layer(vary(M.bone, { color: hex('#d8cdb0') }), { bone: 'head', stiff: true })
    .add(ellipsoid(add(head, [0, 0.0, 0.03]), [0.08, 0.1, 0.08]), undefined, 0.02)
    .add(capsule(add(head, [0, -0.015, 0.09]), add(head, [0, -0.045, 0.22]), 0.05, 0.028), undefined, 0.03)
    .add(capsule(add(head, [0, -0.045, 0.22]), add(head, [0, -0.1, 0.33]), 0.028, 0.006), undefined, 0.02);
  for (const d of [1, -1]) {
    s.layer(M.brass, { bone: 'head', stiff: true }).add(
      place(torus([0, 0, 0], 0.026, 0.009), add(head, [0.044 * d, 0.03, 0.094]), [PI / 2, 0, -0.5 * d]),
      undefined,
      0,
    );
    s.layer(M.black, { bone: 'head', stiff: true }).add(
      sphere(add(head, [0.043 * d, 0.03, 0.088]), 0.024),
      undefined,
      0,
    );
  }
  // The sack on his back, with something round, something square and something long in it
  s.layer(M.sackcloth, {
    bone: 'chest',
    stiff: true,
    relief: (x, y, z) => fbm(x * 8, y * 8, z * 8, 3) * 0.02 + sin(y * 60) * 0.001,
    reliefMax: 0.024,
  })
    .add(ellipsoid([0.06, 1.04, -0.27], [0.21, 0.24, 0.18]), undefined, 0.03)
    .add(sphere([-0.06, 0.95, -0.37], 0.1), undefined, 0.05)
    .add(box([0.16, 1.0, -0.36], [0.07, 0.07, 0.06], 0.02), undefined, 0.05)
    .add(capsule([0.04, 1.24, -0.18], [0.1, 1.38, -0.03], 0.075, 0.05), undefined, 0.05);
  s.layer(M.darkLeather, { bone: 'chest', stiff: true }).add(
    place(torus([0, 0, 0], 0.068, 0.014), [0.065, 1.3, -0.12], [0.9, 0, -0.3]),
    undefined,
    0,
  );
  return {
    name: 'magpie',
    layers: s.layers,
    min: [-0.58, -0.02, -0.56],
    max: [0.58, 1.66, 0.6],
    cell: 0.0092,
    vertices: 7500,
    rig: RIGS.magpie,
  };
}

export const MODELS = { runa, magpie };
