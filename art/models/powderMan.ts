import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { POWDER, RIGS, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  type cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  torus,
} from '../../src/shared/sdf.ts';
import { arms, gem, legs } from '../lib/body.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;
const P = POWDER;

const paper = material('#8e1a14', {
  rough: 0.8,
  detail: 'cloth',
  edge: [0.6, 0.2, 0.14],
  wear: 0.4,
  crease: 0.8,
});
const cord = material('#a8916a', { rough: 0.95, detail: 'cloth', wear: 0.3, crease: 0.7 });
const sooty = vary(M.deadSkin, { color: [0.13, 0.135, 0.12], edge: [0.35, 0.37, 0.32], vary: 0.6 });

/** The mine's blaster: a barrel of a man with a barrel of powder on his back. */
function powderMan(): Sculpt {
  const s = new Sculptor();
  const folds = (x: number, y: number, z: number): number =>
    sin(y * 34 + z * 20 + x * 9) * 0.005 + noise3(x * 11, y * 11, z * 11) * 0.007;

  arms(s, P, sooty, 1.12, 1.4, (x, y, z) => fbm(x * 16, y * 9, z * 16, 3) * 0.008);
  legs(s, P, M.darkCloth, M.darkLeather, M.black, 1.08, 1.2, folds);

  // ---- Round belly in a shirt, leather apron in front
  const torso = (x: number, y: number): [string, number][] => {
    const up = smoothstep(0.98, 1.12, y);
    const down = smoothstep(0.92, 0.8, y);
    const out = smoothstep(0.2, 0.3, abs(x)) * up * 0.5;
    return [
      ['chest', up - out],
      [x > 0 ? 'armL' : 'armR', out],
      ['spine', max(0, 1 - up - down)],
      ['hips', down],
    ];
  };
  s.layer(M.rags, { weights: torso, relief: folds, reliefMax: 0.012 })
    .add(ellipsoid([0, 0.99, 0.035], [0.235, 0.225, 0.215]), 'spine', 0.05)
    .add(ellipsoid([0, 1.17, 0.005], [0.235, 0.16, 0.165]), 'chest', 0.06)
    .add(capsule([-0.22, 1.27, 0], [0.22, 1.27, 0], 0.085), 'chest', 0.05);
  const apron = shape(
    (x, y, z) => {
      const flare = max(0, 0.86 - y) * 0.42;
      const ry = 0.25 + flare;
      const d = (hypot(x / ry, (z - 0.03) / (0.235 + flare)) - 1) * 0.235;
      const width = y > 1.08 ? 0.125 + (1.32 - y) * 0.1 : 0.24;
      return (
        max(
          abs(d + max(0, y - 1.12) * 0.22) - 0.012,
          0.52 + noise3(x * 9, 1, 0) * 0.03 - y,
          y - 1.3,
          abs(x) - width,
          -z,
        ) * 0.8
      );
    },
    [0, 0.92, 0.2],
    0.5,
  );
  s.layer(vary(M.leather, { color: [0.12, 0.062, 0.035], vary: 0.7 }), {
    weights: (x, y) => {
      const low = smoothstep(0.82, 0.62, y);
      return [
        ...torso(0, y).map(([b, w]): [string, number] => [b, w * (1 - low)]),
        [x > 0 ? 'legL' : 'legR', low * smoothstep(0, 0.1, abs(x)) * 0.8],
        ['hips', low * (1 - smoothstep(0, 0.1, abs(x)) * 0.8)],
      ];
    },
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.01,
    reliefMax: 0.01,
  }).add(apron, 'spine', 0);
  const straps = s.layer(M.darkLeather, { bone: 'chest', stiff: true });
  for (const k of [1, -1])
    straps
      .add(capsule([0.1 * k, 1.29, 0.16], [0.13 * k, 1.36, 0.02], 0.018), 'chest', 0.01)
      .add(capsule([0.13 * k, 1.36, 0.02], [0.12 * k, 1.28, -0.15], 0.018), 'chest', 0.01);

  // ---- Bandolier: spare sticks across the chest
  const belt = s.layer(M.darkLeather, { bone: 'chest', stiff: true });
  const sticks = s.layer(paper, { bone: 'chest', stiff: true });
  const ties = s.layer(cord, { bone: 'chest', stiff: true });
  const across = (t: number): V3 => {
    const x = 0.2 - t * 0.4;
    const y = 1.27 - t * 0.27;
    return [x, y, 0.03 + 0.225 * Math.sqrt(max(0, 1 - (x / 0.262) ** 2)) + (y < 1.15 ? 0.022 : -0.012)];
  };
  for (let i = 0; i < 6; i++) belt.add(capsule(across(i / 6), across((i + 1) / 6), 0.026), 'chest', 0.01);
  for (let i = 0; i < 5; i++) {
    const [x, y, z] = across((i + 0.6) / 5.4);
    sticks.add(capsule([x - 0.022, y - 0.06, z + 0.03], [x + 0.022, y + 0.06, z + 0.028], 0.024), 'chest', 0);
    ties.add(
      capsule([x + 0.022, y + 0.075, z + 0.028], [x + 0.034, y + 0.115, z + 0.036], 0.006),
      'chest',
      0,
    );
  }

  // ---- The powder barrel on the back
  const lean = 0.12;
  const bar = (part: ReturnType<typeof cylinder>) => place(part, [0, 1.13, -0.31], [lean, 0, 0]);
  s.layer(M.wood, {
    bone: 'chest',
    stiff: true,
    relief: (x, _y, z) => max(0, 0.05 - abs((((atan2(x, z + 0.31) / (PI * 2)) * 12 + 24) % 1) - 0.5)) * 0.16,
    reliefMax: 0.01,
  }).add(
    bar(shape((x, y, z) => max(hypot(x, z) - 0.2 + y * y * 0.42, abs(y) - 0.27) * 0.9, [0, 0, 0], 0.35)),
    'chest',
    0,
  );
  const hoops = s.layer(M.rust, { bone: 'chest', stiff: true });
  for (const y of [-0.19, 0.19])
    hoops.add(
      bar(shape((x, py, z) => max(abs(hypot(x, z) - 0.19) - 0.013, abs(py - y) - 0.024), [0, y, 0], 0.24)),
      'chest',
      0,
    );
  s.layer(vary(paper, { color: [0.2, 0.014, 0.011] }), { bone: 'chest', stiff: true }).add(
    bar(
      shape((x, y, z) => max(abs(hypot(x, z) - 0.2 + y * y * 0.42) - 0.008, abs(y) - 0.075), [0, 0, 0], 0.24),
    ),
    'chest',
    0,
  );
  // Sticks poke out of the top
  const load = s.layer(paper, { bone: 'chest', stiff: true });
  const fuses = s.layer(cord, { bone: 'chest', stiff: true });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    const r = i % 2 ? 0.1 : 0.06;
    const x = sin(a) * r;
    const z = -0.345 + cos(a) * r;
    const top = 1.5 + noise3(i * 2.7, 3, 1) * 0.06;
    load.add(capsule([x, 1.36, z], [x * 1.35, top, z - 0.02], 0.033), 'chest', 0);
    fuses.add(
      capsule([x * 1.35, top + 0.02, z - 0.02], [x * 1.6, top + 0.085, z - 0.03], 0.0085, 0.006),
      'chest',
      0,
    );
  }

  // ---- Head: leather cap, brass goggles, burned beard
  s.layer(sooty, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 22, y * 22, z * 22, 3) * 0.006,
    reliefMax: 0.006,
  })
    .add(ellipsoid([0, 1.475, 0.075], [0.105, 0.112, 0.112]), 'head', 0.02)
    .add(ellipsoid([0, 1.44, 0.185], [0.026, 0.028, 0.03]), 'head', 0.02)
    .add(capsule([0, 1.33, 0.03], [0, 1.4, 0.06], 0.085, 0.08), 'head', 0.04);
  s.layer(vary(M.darkCloth, { color: [0.035, 0.03, 0.028], detail: 'wood', edge: [0.16, 0.12, 0.09] }), {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => abs(sin(x * 120 + noise3(x * 20, y * 9, z * 20) * 4)) * 0.01,
    reliefMax: 0.01,
  })
    .add(ellipsoid([0, 1.37, 0.135], [0.098, 0.07, 0.07]), 'head', 0.03)
    .add(capsule([-0.05, 1.35, 0.15], [-0.07, 1.26, 0.18], 0.045, 0.012), 'head', 0.03)
    .add(capsule([0.045, 1.35, 0.15], [0.055, 1.24, 0.18], 0.045, 0.012), 'head', 0.03)
    .add(capsule([0, 1.35, 0.16], [0, 1.215, 0.2], 0.045, 0.01), 'head', 0.03);
  const cap = shell(ellipsoid([0, 1.485, 0.07], [0.122, 0.132, 0.13]), 0.01);
  s.layer(M.leather, { bone: 'head', stiff: true })
    .add(intersect(cap, halfSpace([0, -1, 0.42], -1.33)), 'head', 0)
    .add(capsule([0.118, 1.46, 0.06], [0.108, 1.36, 0.08], 0.025, 0.018), 'head', 0.01)
    .add(capsule([-0.118, 1.46, 0.06], [-0.108, 1.36, 0.08], 0.025, 0.018), 'head', 0.01)
    .add(
      place(
        shape(
          (x, y, z) =>
            max(
              hypot(x, z) - 0.21 - 0.02 * sin(atan2(x, z) * 3),
              abs(y + x * x * 1.4) - 0.0085,
              0.11 - hypot(x, z),
            ),
          [0, 0, 0],
          0.24,
        ),
        [0, 1.535, 0.07],
        [0.16, 0, 0],
      ),
      'head',
      0,
    );
  const brass = s.layer(M.brass, { bone: 'head', stiff: true });
  const glass = s.layer(vary(M.curseEye, { glow: 3 }), { bone: 'head', stiff: true });
  for (const k of [1, -1]) {
    brass.add(
      place(torus([0, 0, 0], 0.036, 0.013), [0.046 * k, 1.485, 0.178], [PI / 2 - 0.08, 0, -0.22 * k]),
      'head',
      0,
    );
    glass.add(ellipsoid([0.046 * k, 1.485, 0.172], [0.032, 0.032, 0.016]), 'head', 0);
  }
  brass.add(capsule([-0.012, 1.485, 0.186], [0.012, 1.485, 0.186], 0.009), 'head', 0.006);

  // ---- Big gloves, belt with a pouch, crystals in one shoulder
  for (const k of [1, -1]) {
    const tag = k > 0 ? 'L' : 'R';
    const e: V3 = [P.elbow[0] * k, P.elbow[1], P.elbow[2]];
    const h: V3 = [P.hand[0] * k, P.hand[1], P.hand[2]];
    const m: V3 = [e[0] + (h[0] - e[0]) * 0.45, e[1] + (h[1] - e[1]) * 0.45, e[2] + (h[2] - e[2]) * 0.45];
    s.layer(M.darkLeather, { bone: `elbow${tag}`, stiff: true }).add(
      shell(capsule(m, h, 0.088, 0.058), 0.011),
      `elbow${tag}`,
      0,
    );
  }
  s.layer(M.darkLeather, { bone: 'hips', stiff: true })
    .add(
      shape(
        (x, y, z) =>
          max(abs((hypot(x / 0.262, (z - 0.03) / 0.246) - 1) * 0.24) - 0.012, abs(y - 0.86) - 0.03),
        [0, 0.86, 0],
        0.3,
      ),
      'hips',
      0,
    )
    .add(box([-0.22, 0.79, 0.1], [0.05, 0.07, 0.045], 0.02), 'hips', 0.01)
    .add(box([0.21, 0.8, 0.12], [0.06, 0.06, 0.045], 0.02), 'hips', 0.01);
  s.layer(M.brass, { bone: 'hips', stiff: true }).add(
    box([0, 0.86, 0.29], [0.042, 0.034, 0.012], 0.008),
    'hips',
    0,
  );
  const crystals = s.layer(M.crystal, { stiff: true });
  crystals
    .add(place(gem(0.032, 0.17), [0.27, 1.36, -0.03], [-0.3, 0, -0.55]), 'armL', 0)
    .add(place(gem(0.024, 0.12), [0.33, 1.32, -0.05], [-0.7, 0, -0.95]), 'armL', 0)
    .add(place(gem(0.021, 0.1), [0.21, 1.37, -0.06], [-0.9, 0, -0.1]), 'chest', 0);
  return {
    name: 'powderMan',
    layers: s.layers,
    min: [-0.68, -0.02, -0.58],
    max: [0.68, 1.69, 0.36],
    cell: 0.0088,
    vertices: 9500,
    crowd: 0.4,
    rig: RIGS.powderMan,
  };
}

export const MODELS = { powderMan };
