import { smoothstep } from '../../src/shared/math.ts';
import { cells3 } from '../../src/shared/noise.ts';
import { NEWT, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, type Shape, sphere } from '../../src/shared/sdf.ts';
import { add, mix, side } from '../lib/body.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { BASALT, CRUST, cracks, flame, HOT, MELT, under } from '../parts/lava.ts';

const { abs, max, PI, sin } = Math;
const P = NEWT;

/** Half lizard, half coal. Its back has cooled down, its belly never did. */
function lavaNewt(): Sculpt {
  const s = new Sculptor();
  const c = { d1: 0, d2: 0, id: 0 };
  // Scales on top, open cracks further down
  const scales = (x: number, y: number, z: number): number => {
    cells3(x * 15, y * 15, z * 12, c);
    const gap = max(0, 1 - (c.d2 - c.d1) / 0.22);
    return gap * 0.009 + (c.id - 0.5) * 0.007;
  };
  const parts: [Shape, string, number][] = [
    [ellipsoid([0, 0.235, -0.36], [0.155, 0.12, 0.2]), 'hips', 0.06],
    [ellipsoid([0, 0.25, -0.1], [0.175, 0.135, 0.26]), 'hips', 0.07],
    [ellipsoid([0, 0.255, 0.18], [0.17, 0.13, 0.2]), 'chest', 0.07],
    [capsule([0, 0.265, 0.3], [0, 0.275, 0.46], 0.115, 0.11), 'neck', 0.06],
    [capsule(P.tail[0], P.tail[1], 0.1, 0.082), 'tail1', 0.05],
    [capsule(P.tail[1], P.tail[2], 0.082, 0.062), 'tail2', 0.04],
    [capsule(P.tail[2], P.tail[3], 0.062, 0.052), 'tail3', 0.04],
  ];
  const hide = s.layer(CRUST, { relief: scales, reliefMax: 0.014, soften: 0.06 });
  const belly = s.layer(MELT, { soften: 0.06 });
  for (const [shape, bone, k] of parts) {
    hide.add(shape, bone, k);
    const lower = under(shape, 0.004);
    belly.add(
      { ...lower, d: (x, y, z) => lower.d(x, y + 0.022, z) + smoothstep(0.17, 0.3, y) * 0.05 },
      bone,
      k,
    );
  }
  // ---- Legs: thick, turned out, with claws
  for (const [tag, leg] of [
    ['F', P.front],
    ['B', P.back],
  ] as const)
    for (const k of [-1, 1]) {
      const n = k < 0 ? 'R' : 'L';
      const [l, m, f] = [side(k, leg.leg), side(k, leg.shin), side(k, leg.foot)];
      hide
        .add(capsule(l, mix(l, m, 0.5), 0.082, 0.076), `leg${tag}${n}`, 0.05)
        .add(capsule(mix(l, m, 0.5), m, 0.076, 0.056), `leg${tag}${n}`, 0.03)
        .add(capsule(m, add(f, [0, 0.045, 0]), 0.056, 0.05), `shin${tag}${n}`, 0.03)
        .add(ellipsoid(add(f, [0.006 * k, 0.02, 0.03]), [0.066, 0.034, 0.07]), `shin${tag}${n}`, 0.02);
      const claws = s.layer(BASALT, { bone: `shin${tag}${n}`, stiff: true });
      for (let i = -1; i <= 2; i++) {
        const a = (i - 0.4) * 0.5 + 0.35 * k;
        const from: V3 = add(f, [sin(a) * 0.05, 0.02, 0.06]);
        const tip = add(from, [sin(a) * 0.085, -0.012, 0.075]);
        hide.add(capsule(from, mix(from, tip, 0.5), 0.02, 0.017), `shin${tag}${n}`, 0.01);
        claws.add(capsule(mix(from, tip, 0.42), tip, 0.015, 0.002), `shin${tag}${n}`, 0);
      }
      s.layer(HOT, { bone: `leg${tag}${n}`, stiff: true }).add(
        sphere(add(mix(l, m, 0.96), [0, 0.004, 0]), 0.053),
        `leg${tag}${n}`,
        0,
      );
    }

  // ---- A wide, flat head with a burning mouth
  const H = P.head;
  const plates = cracks(0.12, 0.014, 0.12, 1);
  const head = s.layer(CRUST, { bone: 'head', stiff: true, ...plates });
  head
    .add(ellipsoid([0, H[1] + 0.025, H[2] + 0.02], [0.15, 0.088, 0.14]), 'head', 0.03)
    .add(ellipsoid([0, H[1] + 0.01, H[2] + 0.17], [0.112, 0.06, 0.13]), 'head', 0.05)
    .add(
      capsule([0.1, H[1] + 0.075, H[2] + 0.02], [0.062, H[1] + 0.066, H[2] + 0.13], 0.036, 0.026),
      'head',
      0.02,
    )
    .add(
      capsule([-0.1, H[1] + 0.075, H[2] + 0.02], [-0.062, H[1] + 0.066, H[2] + 0.13], 0.036, 0.026),
      'head',
      0.02,
    )
    .cut(ellipsoid([0, H[1] - 0.045, H[2] + 0.19], [0.1, 0.026, 0.14]));
  s.layer(HOT, { bone: 'head', stiff: true }).add(
    ellipsoid([0, H[1] - 0.012, H[2] + 0.14], [0.096, 0.03, 0.13]),
    'head',
    0,
  );
  s.layer(CRUST, { bone: 'jaw', stiff: true, ...plates })
    .add(ellipsoid([0, H[1] - 0.075, H[2] + 0.11], [0.118, 0.04, 0.17]), 'jaw', 0.03)
    .cut(ellipsoid([0, H[1] - 0.045, H[2] + 0.13], [0.088, 0.022, 0.13]));
  s.layer(HOT, { bone: 'jaw', stiff: true }).add(
    ellipsoid([0, H[1] - 0.07, H[2] + 0.12], [0.09, 0.024, 0.13]),
    'jaw',
    0,
  );
  const teeth = s.layer(vary(M.bone, { color: [0.42, 0.33, 0.24] }), { stiff: true });
  for (let i = 0; i < 6; i++)
    for (const k of [-1, 1]) {
      const a = i * 0.24;
      const x = k * 0.1 * Math.cos(a * 0.9);
      const z = H[2] + 0.16 + sin(a) * 0.125;
      teeth
        .add(capsule([x, H[1] - 0.012, z], [x * 0.96, H[1] - 0.058, z + 0.004], 0.0105, 0.002), 'head', 0)
        .add(
          capsule([x * 0.93, H[1] - 0.075, z - 0.014], [x * 0.93, H[1] - 0.036, z - 0.01], 0.0095, 0.002),
          'jaw',
          0,
        );
    }
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(ellipsoid([0.088, H[1] + 0.062, H[2] + 0.1], [0.02, 0.019, 0.027]), 'head', 0)
    .add(ellipsoid([-0.088, H[1] + 0.062, H[2] + 0.1], [0.02, 0.019, 0.027]), 'head', 0);
  // Horns that lie back
  const horns = s.layer(BASALT, { bone: 'head', stiff: true });
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++)
      horns.add(
        capsule(
          [(0.085 + i * 0.03) * k, H[1] + 0.07 - i * 0.03, H[2] - 0.04],
          [(0.12 + i * 0.075) * k, H[1] + 0.13 - i * 0.05, H[2] - 0.21 + i * 0.03],
          0.026 - i * 0.004,
          0.003,
        ),
        'head',
        0.01,
      );

  // ---- A comb of flames from the neck to the end of the tail
  const comb: [number, number, number, string][] = [
    [0.36, 0.36, 0.15, 'neck'],
    [0.24, 0.365, 0.19, 'chest'],
    [0.11, 0.37, 0.22, 'chest'],
    [-0.03, 0.37, 0.22, 'hips'],
    [-0.17, 0.355, 0.2, 'hips'],
    [-0.31, 0.34, 0.18, 'hips'],
    [-0.45, 0.31, 0.16, 'hips'],
    [-0.6, 0.28, 0.14, 'tail1'],
    [-0.74, 0.25, 0.125, 'tail1'],
    [-0.88, 0.225, 0.115, 'tail2'],
    [-1.02, 0.195, 0.105, 'tail2'],
    [-1.14, 0.17, 0.1, 'tail3'],
  ];
  comb.forEach(([z, y, h, bone], i) => {
    s.layer(HOT, { bone, stiff: true }).add(
      place(flame(0.036 + h * 0.07, h, i * 1.7), [0, y - 0.045, z], [-0.65, 0, (i % 2) * 0.24 - 0.12]),
      bone,
      0,
    );
    // Dark spines hold it on both sides
    const spines = s.layer(BASALT, { bone, stiff: true });
    for (const k of [-1, 1])
      spines.add(
        place(
          capsule([0, -0.02, 0], [0, h * 0.62, 0], 0.017 + h * 0.04, 0.002),
          [k * (0.05 + h * 0.12), y - 0.04 - abs(k) * 0.01, z + 0.05],
          [-0.75, 0, -0.5 * k],
        ),
        bone,
        0,
      );
  });
  // The end of the tail is a club of slag
  const end = P.tail[3];
  const club = [
    ellipsoid(add(end, [0, 0.01, -0.06]), [0.088, 0.078, 0.12]),
    ellipsoid(add(end, [0, 0.01, -0.16]), [0.06, 0.055, 0.08]),
  ];
  const slag = s.layer(CRUST, { bone: 'tail4', stiff: true, ...cracks(0.075, 0.022, 0.18, 6) });
  const hot = s.layer(HOT, { bone: 'tail4', stiff: true });
  for (const b of club) {
    slag.add(b, 'tail4', 0.03);
    hot.add(under(b, 0.012), 'tail4', 0.03);
  }
  const thorns = s.layer(BASALT, { bone: 'tail4', stiff: true });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    thorns.add(
      place(capsule([0, 0.05, 0], [0, 0.15, 0], 0.022, 0.002), add(end, [0, 0.01, -0.04 - (i % 2) * 0.08]), [
        -0.4,
        0,
        a,
      ]),
      'tail4',
      0,
    );
  }
  return {
    name: 'lavaNewt',
    layers: s.layers,
    min: [-0.68, -0.02, -1.56],
    max: [0.68, 0.66, 0.86],
    cell: 0.0092,
    vertices: 9000,
    crowd: 0.4,
    rig: RIGS.lavaNewt,
  };
}

export const MODELS = { lavaNewt };
