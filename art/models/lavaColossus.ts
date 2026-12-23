import { fbm } from '../../src/shared/noise.ts';
import { COLOSSUS_ARM, COLOSSUS_BODY, RIGS, type V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  inflate,
  intersect,
  place,
  type Shape,
  shape,
  sphere,
  stretch,
  torus,
} from '../../src/shared/sdf.ts';
import { add, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { BASALT, CRUST, column, cracks, FIREBRICK, HOT, MELT, SCALED_IRON, under } from '../parts/lava.ts';

const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;

const HEAD = 1.32;
const FIRE = vary(HOT, { glow: 0.62 });
/** Iron that lay in the lake: thick, dull, with bright edges. */
const PLATE = vary(SCALED_IRON, { wear: 0.8, vary: 0.5 });

/** A broken gear out of some machine. The axle runs along y. */
function cog(r: number, half: number, teeth: number): Shape {
  return shape(
    (x, y, z) => {
      const d = hypot(x, z);
      const a = atan2(x, z);
      const tooth = cos(a * teeth) > 0.1 ? r : r * 0.84;
      const spoke = abs(((a / (PI * 2)) * 5 + 10) % 1) - 0.5;
      const hole = max(r * 0.26 - d, d - r * 0.64, 0.07 - abs(spoke) * d * 1.25);
      return max((d - tooth) * 0.7, abs(y) - half, -hole * 0.7);
    },
    [0, 0, 0],
    hypot(r, half),
  );
}

/** Links of a chain that hangs between two points. */
function chain(
  layer: { add: (s: Shape, b?: string, k?: number) => unknown },
  a: V3,
  b: V3,
  sag: number,
  r: number,
  bone: string,
): void {
  const long = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(2, Math.round((long * (1 + sag * 0.35)) / (r * 2.5)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = mix(a, b, t);
    const drop = sin(t * PI) * sag;
    const slope = atan2(b[1] - a[1] - cos(t * PI) * PI * sag, hypot(b[0] - a[0], b[2] - a[2]) + 1e-3);
    const yaw = atan2(b[0] - a[0], b[2] - a[2]);
    layer.add(
      place(
        stretch(torus([0, 0, 0], r, r * 0.3), [0.72, 1, 1.25]),
        [p[0], p[1] - drop, p[2]],
        [-slope, yaw, i % 2 ? PI / 2 : 0],
      ),
      bone,
      0,
    );
  }
}

/** What the smelters poured out of everything that was left: rock, slag, gears, rails and chains. */
function lavaColossus(): Sculpt {
  const s = new Sculptor();
  const B = COLOSSUS_BODY;
  const crust = s.layer(CRUST, { ...cracks(0.62, 0.13, 0.13, 4), soften: 0.16 });
  const melt = s.layer(HOT, { soften: 0.16 });
  const lump = (shape: Shape, bone: string, k = 0.2): void => {
    crust.add(shape, bone, k);
    melt.add(under(shape, 0.085), bone, k);
  };
  const chest = ellipsoid([0, 3.05, 0.08], [1.92, 1.25, 1.22]);
  const hump = ellipsoid([0, 3.72, -0.42], [1.85, 0.98, 1.08]);
  lump(ellipsoid([0, 1.55, -0.05], [1.35, 1.05, 1.08]), 'belly');
  lump(chest, 'chest');
  lump(hump, 'chest', 0.28);
  // ---- Where it leaves the lake, everything runs down and becomes one with it
  lump(ellipsoid([0, 0.45, -0.1], [1.62, 0.75, 1.32]), 'root', 0.3);
  lump(ellipsoid([0, -0.45, -0.1], [2.15, 0.75, 1.75]), 'root', 0.35);
  const drips = s.layer(vary(MELT, { glow: 0.7 }), { soften: 0.1 });
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * PI * 2 + 0.3 + sin(i * 5.7) * 0.13;
    const top = 0.35 + sin(i * 4.1) * 0.45;
    // Half sunk into the rock, so only a narrow stream can be seen
    drips.add(
      capsule(
        [sin(a) * 1.5, top, cos(a) * 1.22 - 0.1],
        [sin(a) * 2.08, -0.5, cos(a) * 1.7 - 0.1],
        0.07,
        0.12 + (i % 3) * 0.05,
      ),
      'root',
      0.12,
    );
  }

  // ---- The furnace in its belly
  const door: V3 = [0, 1.62, 0.92];
  const arch = (r: number, deep: number): Shape =>
    shape(
      (x, y, z) => {
        const dx = x - door[0];
        const dy = y - door[1];
        const flat = dy > 0 ? hypot(dx, dy) - r : max(abs(dx) - r, -dy - r * 0.95);
        return max(flat, abs(z - door[2]) - deep);
      },
      door,
      hypot(r * 1.5, deep),
    );
  crust.cut(arch(0.6, 0.7));
  melt.cut(arch(0.6, 0.7));
  s.layer(FIREBRICK, {
    bone: 'belly',
    stiff: true,
    relief: (x, y) => {
      const a = atan2(x, y - door[1]);
      return max(0, 1 - abs(((a * 11) / (PI * 2) + 20) % 1) * 9) * 0.03 + fbm(x * 9, y * 9, 1, 2) * 0.02;
    },
    reliefMax: 0.05,
  }).add(
    shape(
      (x, y, z) => max(arch(0.78, 0.2).d(x, y, z - 0.08), -arch(0.58, 1).d(x, y, z)),
      add(door, [0, 0, 0.08]),
      1.3,
    ),
    'belly',
    0,
  );
  s.layer(FIRE, { bone: 'belly', stiff: true }).add(
    ellipsoid([0, 1.55, 0.35], [0.66, 0.66, 0.36]),
    'belly',
    0,
  );
  const bars = s.layer(PLATE, { bone: 'belly', stiff: true });
  for (let i = -2; i <= 2; i++)
    bars.add(
      capsule([i * 0.235, 1.02, 1.1], [i * 0.235 + (i === 1 ? 0.1 : 0), 2.2 - i * i * 0.07, 1.06], 0.045),
      'belly',
      0,
    );
  bars.add(capsule([-0.6, 1.4, 1.12], [0.6, 1.44, 1.12], 0.045), 'belly', 0);

  // ---- Plates that somebody riveted over the worst cracks
  const plates = s.layer(PLATE, { bone: 'chest', stiff: true });
  const rivets = s.layer(vary(M.iron, { wear: 0.9 }), { bone: 'chest', stiff: true });
  for (const [x, y, w, h, tilt] of [
    [-0.95, 3.12, 0.66, 0.5, 0.14],
    [0.98, 3.0, 0.6, 0.56, -0.2],
    [0.02, 2.52, 0.52, 0.32, 0.04],
  ]) {
    const region = place(box([0, 0, 0], [w, h, 1.2], 0.06), [x, y, 0.9], [0, x * 0.35, tilt]);
    plates.add(intersect(inflate(chest, 0.1), region), 'chest', 0);
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
      [0, 1],
      [0, -1],
    ]) {
      const px = x + i * w * 0.82 * cos(tilt) - j * h * 0.8 * sin(tilt);
      const py = y + j * h * 0.8 * cos(tilt) + i * w * 0.82 * sin(tilt);
      // On the surface of the breast at this place
      const inside = 1 - (px / 2.02) ** 2 - ((py - 3.05) / 1.35) ** 2;
      if (inside > 0) rivets.add(sphere([px, py, 0.08 + Math.sqrt(inside) * 1.32], 0.075), 'chest', 0);
    }
  }
  // A gear has grown into its side, and rails stick out of the back like spears
  s.layer(vary(PLATE, { color: M.rust.color }), { bone: 'chest', stiff: true }).add(
    place(cog(0.78, 0.09, 13), [-1.55, 2.42, 0.72], [0.95, 0.2, 0.85]),
    'chest',
    0,
  );
  const rails = s.layer(PLATE, { bone: 'chest', stiff: true });
  for (const [a, b] of [
    [
      [0.75, 3.7, -0.9],
      [1.3, 5.5, -2.0],
    ],
    [
      [-0.45, 3.9, -1.0],
      [-0.95, 5.3, -2.15],
    ],
  ] as [V3, V3][]) {
    rails.add(capsule(a, b, 0.075), 'chest', 0);
    rails.add(capsule(add(a, [0.1, 0.1, 0]), add(b, [0.1, 0.1, 0]), 0.045), 'chest', 0.05);
  }
  // ---- Pipes on its back. It breathes through them.
  const pipes = s.layer(BASALT, { bone: 'chest', stiff: true });
  const coals = s.layer(FIRE, { bone: 'chest', stiff: true });
  for (const [x, z, h, r, rx, rz] of [
    [0.55, -0.85, 1.75, 0.27, -0.42, -0.2],
    [-0.5, -0.95, 2.05, 0.3, -0.5, 0.16],
    [1.12, -0.72, 1.2, 0.23, -0.36, -0.42],
    [-1.15, -0.7, 1.35, 0.24, -0.4, 0.4],
    [0.05, -1.15, 1.45, 0.26, -0.72, 0],
  ]) {
    const from: V3 = [x, 3.95, z];
    const up: V3 = [-sin(rz) * cos(rx), cos(rz) * cos(rx), sin(rx)];
    pipes.add(place(column(r, h, x * 9 + 2), from, [rx, 0, rz]), 'chest', 0);
    pipes.cut(
      capsule(
        add(from, [up[0] * h * 0.55, up[1] * h * 0.55, up[2] * h * 0.55]),
        add(from, [up[0] * h * 1.4, up[1] * h * 1.4, up[2] * h * 1.4]),
        r * 0.58,
      ),
    );
    coals.add(
      sphere(add(from, [up[0] * h * 0.62, up[1] * h * 0.62, up[2] * h * 0.62]), r * 0.66),
      'chest',
      0,
    );
  }

  // ---- Shoulders: two crucibles full of fire. Each is a body of its own, because the arms lift them.
  for (const k of [1, -1]) {
    const bone = k > 0 ? 'shoulderL' : 'shoulderR';
    const piece = k > 0 ? 1 : 2;
    const c = side(k, B.shoulder);
    const pot = ellipsoid(add(c, [0.06 * k, 0.02, 0]), [0.98, 0.86, 0.98]);
    const well = place(cylinder([0, 0, 0], 0.55, 0.62, 0.05), add(c, [0.02 * k, 0.86, 0.06]), [
      0.16,
      0,
      -0.1 * k,
    ]);
    s.layer(CRUST, { ...cracks(0.5, 0.1, 0.13, 7 + k), piece, bone, stiff: true })
      .add(pot, bone, 0)
      .cut(well);
    s.layer(HOT, { piece, bone, stiff: true }).add(under(pot, 0.075), bone, 0).cut(well);
    s.layer(FIREBRICK, {
      piece,
      bone,
      stiff: true,
      relief: (x, y, z) => {
        const a = atan2(x - c[0], z - c[2]);
        return (
          max(0, 1 - abs(((a * 14) / (PI * 2) + 20) % 1) * 9) * 0.035 + fbm(x * 9, y * 9, z * 9, 2) * 0.02
        );
      },
      reliefMax: 0.05,
    }).add(
      place(stretch(torus([0, 0, 0], 0.68, 0.17), [1, 1.1, 1]), add(c, [0.0, 0.76, 0.05]), [
        0.16,
        0,
        -0.1 * k,
      ]),
      bone,
      0,
    );
    s.layer(FIRE, { piece, bone, stiff: true }).add(
      ellipsoid(add(c, [0.02 * k, 0.5, 0.04]), [0.6, 0.17, 0.6]),
      bone,
      0,
    );
    // An iron band holds it together
    s.layer(PLATE, { piece, bone, stiff: true }).add(
      intersect(inflate(pot, 0.07), box(add(c, [0, 0.16, 0]), [1.2, 0.13, 1.2], 0.02)),
      bone,
      0,
    );
    const spikes = s.layer(BASALT, { piece, bone, stiff: true });
    for (const [x, y, z, rx, rz, r, h] of [
      [0.66, 0.34, 0.1, 0.1, -1.0, 0.21, 0.92],
      [0.52, 0.42, -0.42, -0.5, -0.8, 0.19, 0.95],
      [0.5, 0.2, 0.55, 0.75, -0.95, 0.17, 0.68],
      [0.72, -0.1, -0.2, -0.2, -1.5, 0.17, 0.6],
    ])
      spikes.add(place(column(r, h, x * 9 + z * 5 + k), add(c, [x * k, y, z]), [rx, x * 8, rz * k]), bone, 0);
  }

  // ---- The head: a helmet for casting, with a grate for a mouth and an open crown
  const H = B.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  const skull = ellipsoid(at(0, 0.28, 0), [0.62, 0.72, 0.66]);
  const eyes = [-1, 1].map((k) =>
    place(box([0, 0, 0], [0.17, 0.062, 0.2], 0.03), at(0.25 * k, 0.28, 0.6), [0, 0.3 * k, 0.24 * k]),
  );
  const mouth = box(at(0, -0.2, 0.55), [0.34, 0.15, 0.3], 0.05);
  const crownHole = capsule(at(0, 0.8, -0.04), at(0, 1.5, -0.1), 0.4);
  const head = s.layer(CRUST, { piece: 3, bone: 'head', stiff: true, ...cracks(0.36, 0.05, 0.12, 3) });
  head.add(skull, 'head', 0).add(capsule(at(0, -0.15, -0.3), [0, 3.7, 0.1], 0.5, 0.62), 'head', 0.2);
  const mask = s.layer(PLATE, { piece: 3, bone: 'head', stiff: true });
  mask
    .add(intersect(inflate(skull, 0.085), box(at(0, 0.12, 0.62), [0.56, 0.62, 0.55], 0.08)), 'head', 0)
    // Heavy brows and a ridge over the nose
    .add(capsule(at(-0.5, 0.34, 0.5), at(-0.06, 0.38, 0.72), 0.1), 'head', 0.04)
    .add(capsule(at(0.5, 0.34, 0.5), at(0.06, 0.38, 0.72), 0.1), 'head', 0.04)
    .add(capsule(at(0, 0.86, 0.46), at(0, 0.02, 0.76), 0.075, 0.095), 'head', 0.04);
  for (const l of [head, mask]) l.cut(eyes[0]).cut(eyes[1]).cut(mouth).cut(crownHole);
  s.layer(FIRE, { piece: 3, bone: 'head', stiff: true })
    .add(ellipsoid(at(0, -0.12, 0.28), [0.42, 0.24, 0.24]), 'head', 0)
    .add(ellipsoid(at(0, 0.72, -0.04), [0.42, 0.18, 0.42]), 'head', 0);
  s.layer(M.curseEye, { piece: 3, bone: 'head', stiff: true })
    .add(ellipsoid(at(0.25, 0.28, 0.5), [0.17, 0.09, 0.1]), 'head', 0)
    .add(ellipsoid(at(-0.25, 0.28, 0.5), [0.17, 0.09, 0.1]), 'head', 0);
  // A crown of broken iron around the fire
  const crown = s.layer(PLATE, { piece: 3, bone: 'head', stiff: true });
  crown.add(
    place(stretch(torus([0, 0, 0], 0.5, 0.09), [1, 1.5, 1]), at(0, 0.8, -0.04), [-0.06, 0, 0]),
    'head',
    0,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + 0.35;
    const tall = 0.42 + 0.22 * sin(i * 5.3);
    crown.add(
      capsule(
        at(sin(a) * 0.5, 0.84, cos(a) * 0.5 - 0.04),
        at(sin(a) * 0.66, 0.84 + tall, cos(a) * 0.62 - 0.06),
        0.085,
        0.028,
      ),
      'head',
      0.03,
    );
  }
  // Horns like those of a bull, out of two hooks of a crane
  const horns = s.layer(BASALT, { piece: 3, bone: 'head', stiff: true });
  for (const k of [-1, 1]) {
    const line: [V3, number][] = [
      [at(0.52 * k, 0.42, 0.02), 0.2],
      [at(1.0 * k, 0.46, 0.1), 0.18],
      [at(1.36 * k, 0.72, 0.26), 0.145],
      [at(1.46 * k, 1.12, 0.42), 0.1],
      [at(1.36 * k, 1.52, 0.52), 0.035],
    ];
    for (let i = 0; i + 1 < line.length; i++)
      horns.add(capsule(line[i][0], line[i + 1][0], line[i][1], line[i + 1][1]), 'head', 0.05);
  }
  // ---- The lower jaw: a grate that falls open
  const jaw = s.layer(PLATE, { piece: 4, bone: 'jaw', stiff: true });
  jaw
    .add(
      intersect(
        inflate(ellipsoid(at(0, -0.24, 0.06), [0.54, 0.4, 0.62]), 0.05),
        box(at(0, -0.46, 0.4), [0.6, 0.17, 0.46], 0.05),
      ),
      'jaw',
      0,
    )
    .add(capsule(at(-0.42, -0.32, 0.5), at(0.42, -0.32, 0.5), 0.07), 'jaw', 0.04);
  for (let i = -3; i <= 3; i++)
    jaw.add(
      capsule(
        at(i * 0.115, -0.36, 0.72 - i * i * 0.018),
        at(i * 0.11, 0.0 - (abs(i) % 2) * 0.06, 0.74 - i * i * 0.02),
        0.038,
        0.024,
      ),
      'jaw',
      0,
    );
  s.layer(vary(HOT, { glow: 0.9 }), { piece: 4, bone: 'jaw', stiff: true }).add(
    ellipsoid(at(0, -0.36, 0.34), [0.36, 0.08, 0.26]),
    'jaw',
    0,
  );
  // The head is larger than it was planned: its face has to be read from far above.
  const large = (s: Shape): Shape =>
    place(stretch(s, [HEAD, HEAD, HEAD]), [0, H[1] * (1 - HEAD), H[2] * (1 - HEAD)]);
  for (const l of s.layers) {
    if (l.piece !== 3 && l.piece !== 4) continue;
    for (const p of l.parts) p.shape = large(p.shape);
    if (l.cuts) l.cuts = l.cuts.map(large);
  }
  // ---- Chains that were meant to hold it
  const links = s.layer(SCALED_IRON, { bone: 'chest', stiff: true });
  chain(links, [-1.35, 3.75, 0.95], [0.35, 2.35, 1.4], 0.35, 0.13, 'chest');
  chain(links, [1.4, 3.7, 0.9], [0.5, 2.3, 1.36], 0.2, 0.13, 'chest');
  chain(links, [1.2, 2.3, 0.95], [1.32, 0.7, 1.15], 0, 0.13, 'belly');
  return {
    name: 'lavaColossus',
    layers: s.layers,
    min: [-3.6, -0.9, -2.6],
    max: [3.6, 6.9, 2.5],
    cell: 0.043,
    vertices: 21000,
    rig: RIGS.lavaColossus,
  };
}

/** Its left hand, with the palm down, and an arm of single rocks on a string of lava. */
function lavaColossusArm(): Sculpt {
  const s = new Sculptor();
  const { segments, first, gap, fingers } = COLOSSUS_ARM;
  // ---- Palm
  const crust = s.layer(CRUST, { ...cracks(0.42, 0.085, 0.13, 9), bone: 'palm', stiff: true });
  const melt = s.layer(HOT, { bone: 'palm', stiff: true });
  for (const [shape, k] of [
    [ellipsoid([0.04, 0.0, 0.1], [0.98, 0.4, 0.92]), 0],
    [ellipsoid([-0.5, -0.06, -0.12], [0.5, 0.34, 0.62]), 0.14],
    [ellipsoid([0, 0.04, -0.62], [0.58, 0.42, 0.55]), 0.18],
  ] as [Shape, number][]) {
    crust.add(shape, 'palm', k);
    melt.add(under(shape, 0.062), 'palm', k);
  }
  // Its palm is a furnace door: whatever it touches burns
  crust.cut(ellipsoid([0.04, -0.42, 0.12], [0.46, 0.2, 0.46]));
  s.layer(FIRE, { bone: 'palm', stiff: true }).add(
    ellipsoid([0.04, -0.2, 0.12], [0.5, 0.15, 0.5]),
    'palm',
    0,
  );
  // Columns on the back of the hand
  const back = s.layer(BASALT, { bone: 'palm', stiff: true });
  for (const [x, z, r, h, rx, rz] of [
    [0.55, 0.45, 0.2, 0.44, 0.2, -0.35],
    [0.05, 0.52, 0.22, 0.5, 0.24, 0.02],
    [-0.42, 0.42, 0.19, 0.42, 0.2, 0.3],
    [0.35, -0.05, 0.19, 0.5, -0.12, -0.3],
    [-0.25, -0.08, 0.18, 0.42, -0.2, 0.3],
  ])
    back.add(place(column(r, h, x * 7 + z * 11), [x, 0.18, z], [rx, x * 5, rz]), 'palm', 0);
  // A plate, bolted through the bones
  s.layer(PLATE, { bone: 'palm', stiff: true })
    .add(place(box([0, 0, 0], [0.42, 0.05, 0.26], 0.03), [0.02, 0.46, -0.52], [-0.12, 0.1, 0.04]), 'palm', 0)
    .add(sphere([0.32, 0.52, -0.42], 0.06), 'palm', 0)
    .add(sphere([-0.28, 0.5, -0.4], 0.06), 'palm', 0)
    .add(sphere([0.3, 0.5, -0.66], 0.06), 'palm', 0)
    .add(sphere([-0.28, 0.47, -0.64], 0.06), 'palm', 0);

  // ---- Fingers: every phalanx is a body of its own with fire in the joint
  fingers.forEach((f, i) => {
    const thumb = i === 3;
    const root = f.root as V3;
    const joint = f.joint as V3;
    const tip: V3 = [
      joint[0] + (joint[0] - root[0]) * (thumb ? 0.65 : 0.5),
      joint[1] - 0.16,
      joint[2] + (joint[2] - root[2]) * (thumb ? 1.35 : 1.0),
    ];
    const r = thumb ? 0.27 : 0.25;
    for (const [bone, piece, a, b, r1, r2] of [
      [`finger${i}`, 10 + i, root, joint, r * 1.08, r * 0.95],
      [`tip${i}`, 20 + i, joint, tip, r * 1.02, r * 0.62],
    ] as [string, number, V3, V3, number, number][]) {
      const bone1 = capsule(mix(a, b, 0.06), mix(a, b, 0.84), r1, r2);
      s.layer(CRUST, { ...cracks(0.26, 0.045, 0.14, i + piece), bone, stiff: true, piece }).add(
        bone1,
        bone,
        0,
      );
      s.layer(HOT, { bone, stiff: true, piece })
        .add(under(bone1, 0.034), bone, 0)
        .add(sphere(a, r1 * 0.86), bone, 0.02);
      s.layer(BASALT, { bone, stiff: true, piece }).add(
        place(column(r1 * 0.72, r1 * 1.25, i * 3 + piece), mix(a, b, 0.42), [0.25, i, (i - 1) * -0.12]),
        bone,
        0,
      );
    }
    // The claw
    s.layer(BASALT, { bone: `tip${i}`, stiff: true, piece: 20 + i }).add(
      capsule(mix(joint, tip, 0.72), add(tip, [0, -0.18, thumb ? 0.1 : 0.22]), r * 0.62, 0.03),
      `tip${i}`,
      0,
    );
  });

  // ---- The arm
  const at = (i: number): V3 => [0, 0, first - i * gap];
  for (let i = 0; i < segments; i++) {
    const bone = `arm${i}`;
    const piece = 40 + i;
    const c = at(i);
    const r = 0.5 + i * 0.045 + (i % 2) * 0.04;
    const rock = ellipsoid(add(c, [sin(i * 2.7) * 0.05, cos(i * 1.9) * 0.04, 0]), [r, r * 0.93, 0.62]);
    s.layer(CRUST, { ...cracks(0.4, 0.09, 0.14, i * 3 + 1), bone, stiff: true, piece }).add(rock, bone, 0);
    s.layer(HOT, { bone, stiff: true, piece }).add(under(rock, 0.062), bone, 0);
    const spikes = s.layer(BASALT, { bone, stiff: true, piece });
    for (let n = 0; n < 3; n++) {
      const a = i * 2.1 + n * 2.0;
      spikes.add(
        place(
          column(0.17 + 0.03 * sin(i + n), 0.46 + 0.1 * cos(i * 3 + n), i * 5 + n),
          add(c, [sin(a) * r * 0.62, cos(a) * r * 0.6, sin(i + n * 2) * 0.22]),
          [0.35 - 0.3 * n, n, -a],
        ),
        bone,
        0,
      );
    }
    if (i === 0 || i === 5) {
      // A shackle, and what is left of its chain
      const iron = s.layer(PLATE, { bone, stiff: true, piece });
      iron.add(
        place(stretch(torus([0, 0, 0], r * 1.02, 0.12), [1, 1.6, 1]), add(c, [0, 0, 0.12]), [PI / 2, 0, 0]),
        bone,
        0,
      );
      chain(iron, add(c, [r * 0.8, r * 0.75, 0.1]), add(c, [r * 1.55, -0.1, 0.05]), 0.1, 0.12, bone);
    }
    if (i === 3)
      s.layer(vary(PLATE, { color: M.rust.color }), { bone, stiff: true, piece }).add(
        place(cog(0.72, 0.08, 12), add(c, [0.18, 0.2, 0]), [1.25, 0.2, 0.3]),
        bone,
        0,
      );
  }
  // The string of lava that holds all of them
  const end = first - (segments - 1) * gap;
  s.layer(vary(HOT, { glow: 1 }), {
    piece: 60,
    relief: (x, y, z) => fbm(x * 4, y * 4, z * 3, 2) * 0.09,
    reliefMax: 0.07,
    weights: (_x, _y, z) => {
      const t = max(0, min(segments - 1, (first - z) / gap));
      const i = Math.floor(t);
      const f = t - i;
      if (z > first) {
        const k = min(1, (z - first) / 1.1);
        return [
          ['palm', k],
          ['arm0', 1 - k],
        ];
      }
      return i + 1 < segments
        ? [
            [`arm${i}`, 1 - f],
            [`arm${i + 1}`, f],
          ]
        : [[`arm${i}`, 1]];
    },
  }).add(capsule([0, 0, -0.4], [0, 0, end - 0.2], 0.27, 0.36), 'palm', 0);
  return {
    name: 'lavaColossusArm',
    layers: s.layers,
    min: [-2.0, -1.35, end - 1.0],
    max: [1.75, 1.35, 3.0],
    cell: 0.036,
    vertices: 17000,
    rig: RIGS.lavaColossusArm,
  };
}

export const MODELS = { lavaColossus, lavaColossusArm };
