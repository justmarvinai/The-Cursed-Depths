import { fbm } from '../../src/shared/noise.ts';
import { RIGS, SLAGGER, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, type Shape, shape, sphere } from '../../src/shared/sdf.ts';
import { add, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { BASALT, CRUST, column, cracks, FIREBRICK, HOT, MELT, SCALED_IRON, under } from '../parts/lava.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
const P = SLAGGER;

/** Slag on the outside, a furnace on the inside. The smiths built the door, the rest grew by itself. */
function lavaGolem(): Sculpt {
  const s = new Sculptor();
  const crust = s.layer(CRUST, { ...cracks(0.2, 0.045, 0.15, 2), soften: 0.04 });
  const melt = s.layer(HOT, { soften: 0.04 });
  // Arms are closed bodies of their own. Skin between arm and breast would stretch like cloth.
  const limbs = [1, -1].map((k) => ({
    crust: s.layer(CRUST, { ...cracks(0.2, 0.045, 0.15, 2 + k), soften: 0.02, piece: 2 + k }),
    melt: s.layer(HOT, { soften: 0.02, piece: 2 + k }),
  }));
  const lump = (shape: Shape, bone: string, k = 0.05, side = 0): void => {
    const skin = side === 0 ? { crust, melt } : limbs[side > 0 ? 0 : 1];
    skin.crust.add(shape, bone, k);
    skin.melt.add(under(shape, 0.028), bone, k);
  };
  // ---- A hump like a hill, carried in front of it
  lump(ellipsoid([0.0, 1.28, 0.02], [0.47, 0.36, 0.36]), 'chest', 0.08);
  lump(ellipsoid([0.0, 1.46, -0.12], [0.35, 0.27, 0.29]), 'chest', 0.1);
  lump(ellipsoid([0.0, 0.99, 0.06], [0.33, 0.25, 0.27]), 'spine', 0.08);
  lump(ellipsoid([0.0, 0.78, 0.0], [0.31, 0.19, 0.23]), 'hips', 0.06);
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const [a, e, h] = [side(k, P.arm), side(k, P.elbow), side(k, P.hand)];
    const [l, n, f] = [side(k, P.leg), side(k, P.knee), side(k, P.foot)];
    lump(ellipsoid(add(a, [0.03 * k, 0, 0]), [0.2, 0.2, 0.21]), `arm${tag}`, 0.06, k);
    lump(capsule(mix(a, e, 0.2), mix(a, e, 0.9), 0.15, 0.12), `arm${tag}`, 0.05, k);
    lump(capsule(mix(e, h, 0.05), mix(e, h, 0.8), 0.13, 0.17), `elbow${tag}`, 0.04, k);
    lump(ellipsoid(add(h, [0.01 * k, -0.08, 0.02]), [0.205, 0.215, 0.23]), `hand${tag}`, 0.03, k);
    lump(capsule(l, mix(l, n, 0.8), 0.18, 0.15), `leg${tag}`, 0.05);
    lump(capsule(n, add(f, [0, 0.06, 0]), 0.14, 0.17), `knee${tag}`, 0.04);
    lump(ellipsoid(add(f, [0.01 * k, 0.0, 0.07]), [0.2, 0.125, 0.27]), `foot${tag}`, 0.03);
    // Knuckles of basalt
    const knuckles = s.layer(BASALT, { bone: `hand${tag}`, stiff: true, piece: 2 + k });
    for (let i = 0; i < 4; i++)
      knuckles.add(
        place(column(0.062, 0.14, i + k * 2), add(h, [0.05 * k, -0.17, -0.1 + i * 0.082]), [
          0.24 - i * 0.14,
          i,
          k * 2.5,
        ]),
        `hand${tag}`,
        0,
      );
    // Columns grow out of the shoulders
    const crown = s.layer(BASALT, { bone: `arm${tag}`, stiff: true, piece: 2 + k });
    for (const [x, y, z, rx, rz, r, height] of [
      [0.03, 0.1, 0.0, 0.05, -0.5, 0.1, 0.3],
      [0.12, 0.05, -0.05, -0.2, -0.9, 0.085, 0.27],
      [-0.03, 0.1, -0.1, -0.45, -0.25, 0.085, 0.25],
      [0.08, 0.06, 0.1, 0.55, -0.65, 0.07, 0.2],
    ])
      crown.add(
        place(column(r, height, x * 40 + z * 13 + k), add(a, [x * k, y, z]), [rx, x * 30, rz * k]),
        `arm${tag}`,
        0,
      );
    // An iron shackle, eaten into the forearm
    s.layer(SCALED_IRON, { bone: `elbow${tag}`, stiff: true, piece: 2 + k }).add(
      capsule(mix(e, h, 0.42), mix(e, h, 0.58), 0.178, 0.186),
      `elbow${tag}`,
      0,
    );
    s.layer(BASALT, { bone: `knee${tag}`, stiff: true }).add(
      place(column(0.1, 0.2, k + 5), add(n, [0, -0.06, 0.08]), [0.5, 0.4, 0]),
      `knee${tag}`,
      0,
    );
  }

  // ---- The furnace in its back: a ring of brick, an iron rim, white fire
  const door: V3 = [0, 1.24, -0.31];
  const mouth = place(
    shape((x, y, z) => max(hypot(x, y) - 0.215, abs(z) - 0.3), [0, 0, 0], 0.4),
    door,
    [0.12, 0, 0],
  );
  crust.cut(mouth);
  melt.cut(mouth);
  s.layer(FIREBRICK, {
    bone: 'chest',
    stiff: true,
    relief: (x, y) => {
      const a = atan2(x, y - door[1]);
      return max(0, 1 - abs(((a * 14) / (PI * 2)) % 1) * 9) * 0.012 + fbm(x * 20, y * 20, 1, 2) * 0.006;
    },
    reliefMax: 0.016,
  }).add(
    place(
      shape((x, y, z) => max(abs(hypot(x, y) - 0.236) - 0.05, abs(z) - 0.1) * 0.9, [0, 0, 0], 0.32),
      add(door, [0, 0.0, -0.06]),
      [0.12, 0, 0],
    ),
    'chest',
    0,
  );
  s.layer(vary(HOT, { glow: 1.25 }), { bone: 'chest', stiff: true }).add(
    ellipsoid([0, 1.24, -0.15], [0.2, 0.2, 0.16]),
    'chest',
    0,
  );
  const grate = s.layer(SCALED_IRON, { bone: 'chest', stiff: true });
  for (let i = -1; i <= 1; i++)
    grate.add(
      capsule(
        [i * 0.105, 1.24 + 0.2 - abs(i) * 0.03, -0.395],
        [i * 0.105, 1.24 - 0.2 + abs(i) * 0.03, -0.42],
        0.017,
      ),
      'chest',
      0,
    );
  grate.add(
    place(
      shape((x, y, z) => max(abs(hypot(x, y) - 0.212) - 0.022, abs(z) - 0.022) * 0.9, [0, 0, 0], 0.25),
      add(door, [0, 0, -0.165]),
      [0.12, 0, 0],
    ),
    'chest',
    0,
  );
  // Broken hinges, and what is left of the door
  grate
    .add(capsule([0.23, 1.34, -0.42], [0.3, 1.35, -0.4], 0.026), 'chest', 0)
    .add(capsule([0.23, 1.14, -0.44], [0.3, 1.13, -0.41], 0.026), 'chest', 0);
  // ---- Two chimneys on the hump
  const pipes = s.layer(BASALT, { bone: 'chest', stiff: true });
  const smoke = s.layer(HOT, { bone: 'chest', stiff: true });
  for (const [x, z, h, r, rx, rz] of [
    [0.16, -0.12, 0.34, 0.095, -0.3, -0.26],
    [-0.15, -0.16, 0.42, 0.105, -0.36, 0.2],
    [0.02, 0.05, 0.22, 0.08, 0.1, 0.02],
  ]) {
    const from: V3 = [x, 1.62, z];
    const up: V3 = [-sin(rz) * cos(rx), cos(rz) * cos(rx), sin(rx)];
    pipes.add(place(column(r, h, x * 20 + 2), from, [rx, 0, rz]), 'chest', 0);
    pipes.cut(
      capsule(
        add(from, [up[0] * h * 0.6, up[1] * h * 0.6, up[2] * h * 0.6]),
        add(from, [up[0] * h * 1.3, up[1] * h * 1.3, up[2] * h * 1.3]),
        r * 0.56,
      ),
    );
    smoke.add(
      sphere(add(from, [up[0] * h * 0.66, up[1] * h * 0.66, up[2] * h * 0.66]), r * 0.62),
      'chest',
      0,
    );
  }
  // ---- The head hangs below the hump: a cracked mask with a mouth like a stove
  const H = P.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  const head = s.layer(CRUST, { bone: 'head', stiff: true, ...cracks(0.12, 0.014, 0.12, 5) });
  head
    .add(ellipsoid(at(0, 0.03, 0.02), [0.155, 0.15, 0.15]), 'head', 0.03)
    .add(ellipsoid(at(0, -0.085, 0.06), [0.135, 0.075, 0.12]), 'head', 0.04)
    .add(capsule(at(-0.115, 0.075, 0.125), at(0.115, 0.075, 0.125), 0.042), 'head', 0.03)
    .cut(ellipsoid(at(0.06, 0.028, 0.155), [0.038, 0.024, 0.04]))
    .cut(ellipsoid(at(-0.06, 0.028, 0.155), [0.038, 0.024, 0.04]))
    .cut(ellipsoid(at(0, -0.072, 0.16), [0.092, 0.028, 0.08]));
  s.layer(HOT, { bone: 'head', stiff: true }).add(
    ellipsoid(at(0, -0.066, 0.085), [0.1, 0.04, 0.07]),
    'head',
    0,
  );
  const teeth = s.layer(BASALT, { bone: 'head', stiff: true });
  for (let i = -2; i <= 2; i++)
    teeth.add(
      capsule(
        at(i * 0.035, -0.045, 0.165 - i * i * 0.005),
        at(i * 0.035, -0.09 - (i % 2) * 0.01, 0.168 - i * i * 0.005),
        0.014,
        0.007,
      ),
      'head',
      0,
    );
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere(at(0.06, 0.028, 0.13), 0.026), 'head', 0)
    .add(sphere(at(-0.06, 0.028, 0.13), 0.026), 'head', 0);
  const horns = s.layer(BASALT, { bone: 'head', stiff: true });
  for (const k of [-1, 1])
    horns.add(place(column(0.05, 0.2, k + 3), at(0.11 * k, 0.1, 0.02), [0.35, 0.3, -0.75 * k]), 'head', 0);

  // Drops of slag that cooled down while they fell
  for (const [x, y, z, h, bone] of [
    [0.2, 0.83, 0.23, 0.16, 'spine'],
    [-0.12, 0.8, 0.26, 0.2, 'spine'],
    [0.03, 0.77, 0.24, 0.13, 'spine'],
    [0.62, 0.86, 0.09, 0.14, 'elbowL'],
    [-0.6, 0.88, 0.08, 0.16, 'elbowR'],
  ] as [number, number, number, number, string][])
    s.layer(vary(MELT, { glow: 0.55 }), { piece: bone === 'elbowL' ? 3 : bone === 'elbowR' ? 1 : 0 }).add(
      capsule([x, y + 0.05, z], [x, y - h, z], 0.034, 0.012),
      bone,
      0.01,
    );
  return {
    name: 'lavaGolem',
    layers: s.layers,
    min: [-1.14, -0.02, -0.68],
    max: [1.14, 2.14, 0.68],
    cell: 0.0122,
    vertices: 11500,
    crowd: 0.42,
    rig: RIGS.lavaGolem,
  };
}

export const MODELS = { lavaGolem };
