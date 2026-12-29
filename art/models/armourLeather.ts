import { smoothstep } from '../../src/shared/math.ts';
import { noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  ellipsoid,
  extrude,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Layer, type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  around,
  band,
  buckle,
  frontPlate,
  joints,
  leatherGrain,
  pauldron,
  SIDES,
  skirt,
  slab,
  torso,
  worn,
} from '../parts/armour.ts';

const { abs, atan2, hypot, max, min, sin } = Math;

const HIDE = vary(M.leather, { color: hex('#6b4527'), edge: hex('#b0824f') });
const FUR = vary(M.rags, { color: hex('#4c443d'), edge: hex('#a89a86'), wear: 0.55, crease: 0.9, vary: 0.7 });

/** A hood that hides everything but the eyes, and a scarf over the mouth. */
function helmet(): Sculpt {
  const s = new Sculptor();
  const cloth = vary(M.darkCloth, { color: hex('#2d2433'), edge: hex('#7f6f92'), wear: 0.4 });
  const up: Partial<Layer> = {
    weights: (_x, y, z) => {
      const t = smoothstep(1.52, 1.66, y - z * 0.1);
      return [
        ['head', t],
        ['chest', 1 - t],
      ];
    },
  };
  const hood = s.layer(cloth, {
    ...up,
    relief: (x, y, z) => sin(atan2(x, z + 0.05) * 7 + y * 16) * 0.0045 + noise3(x * 9, y * 7, z * 9) * 0.008,
    reliefMax: 0.012,
  });
  hood
    .add(shell(ellipsoid([0, 1.722, 0.006], [0.132, 0.152, 0.158]), 0.011), undefined, 0)
    // The point falls back.
    .add(shell(capsule([0, 1.79, -0.05], [0, 1.755, -0.185], 0.082, 0.018), 0.011), undefined, 0.06)
    .add(shell(capsule([0, 1.62, -0.012], [0, 1.545, -0.012], 0.116, 0.142), 0.0105), undefined, 0.03)
    .cut(
      shape(
        (x, y, z) => {
          // A long opening, pointed above and below
          const v = (y - 1.672) / 0.13;
          const w = 0.083 * (1 - min(1, abs(v)) ** 2.4);
          return max((abs(x) - w) * 0.8, 0.035 - z);
        },
        [0, 1.68, 0.14],
        0.2,
      ),
    )
    .cut(ellipsoid([0, 1.715, 0.0], [0.109, 0.128, 0.128]));
  // The seam of the opening, and leather over the forehead
  s.layer(vary(M.leather, { color: hex('#4a2f1f'), edge: hex('#a87850') }), {
    ...up,
    relief: leatherGrain,
    reliefMax: 0.003,
  }).add(
    intersect(
      shell(ellipsoid([0, 1.722, 0.006], [0.136, 0.156, 0.162]), 0.0085),
      shape(
        (x, y, z) => {
          const v = (y - 1.672) / 0.13;
          const w = 0.09 * (1 - min(1, abs(v)) ** 2.4);
          return max(abs(abs(x) - w) * 0.8 - 0.0085, 0.03 - z, 1.565 - y);
        },
        [0, 1.68, 0.12],
        0.2,
      ),
    ),
    undefined,
    0,
  );
  // The scarf lies over the nose and goes down to the throat.
  s.layer(vary(M.darkCloth, { color: hex('#3b2a44'), edge: hex('#9a85ad'), wear: 0.35 }), {
    ...up,
    relief: (x, y, z) =>
      sin(y * 175 + abs(x) * 60 + noise3(x * 14, y * 14, z * 14) * 2.4) * 0.0024 +
      noise3(x * 30, y * 30, z * 30) * 0.001,
    reliefMax: 0.004,
  })
    .add(
      intersect(
        shape(
          (x, y, z) => {
            const nose = max(0, 1 - hypot(x / 0.03, (y - 1.672) / 0.05)) * 0.026;
            const chin = smoothstep(1.64, 1.58, y) * 0.012;
            return (hypot(x / 0.087, (z - 0.004) / (0.101 + nose - chin * 0.4)) - 1) * 0.088;
          },
          [0, 1.62, 0.03],
          0.16,
        ),
        shape((x, y, z) => max(y - 1.682 - abs(x) * 0.1 + max(0, -z) * 0.2, 1.53 - y), [0, 1.61, 0], 0.2),
      ),
      undefined,
      0,
    )
    .cut(ellipsoid([0, 1.7, -0.02], [0.074, 0.1, 0.09]));
  // Two small blades hold it together behind the ear.
  const pin = s.layer(M.steel, { bone: 'head', stiff: true });
  pin
    .add(capsule([-0.128, 1.7, 0.045], [-0.119, 1.655, 0.074], 0.0052, 0.0012), undefined, 0)
    .add(sphere([-0.129, 1.707, 0.041], 0.0082), undefined, 0.002);
  return worn('leather-helmet', s, [-0.18, 1.48, -0.24], [0.18, 1.91, 0.2], 5200, 0.006);
}

/** A stitched jerkin with lacing in front, crossed belts and a fur collar. */
function chest(): Sculpt {
  const s = new Sculptor();
  const jerkin = s.layer(HIDE, {
    relief: (x, y, z) => {
      const panel = max(0, 1 - abs(abs(x) - 0.1 - (y - 1.2) * 0.08) / 0.005) * 0.005;
      const open = z > 0 ? max(0, 1 - abs(x) / 0.009) * 0.011 : 0;
      return leatherGrain(x, y, z) + panel + open;
    },
    reliefMax: 0.012,
  });
  for (const t of torso(0.017)) jerkin.add(t.shape, t.bone, t.k);
  s.layer(vary(HIDE, { color: hex('#573620') }), {
    weights: (x, y) => {
      const leg = smoothstep(1, 0.7, y) * 0.8;
      const left = smoothstep(-0.1, 0.1, x);
      return [
        ['hips', 1 - leg],
        ['legL', leg * left],
        ['legR', leg * (1 - left)],
      ];
    },
    relief: (x, y, z) => leatherGrain(x, y, z) + max(0, 1 - abs(sin(atan2(x, z) * 5)) / 0.12) * 0.012,
    reliefMax: 0.014,
  }).add(skirt(0.82, 1.05), undefined, 0);
  const lace = s.layer(vary(M.rags, { color: hex('#b59b6d') }), { bone: 'spine', stiff: true });
  for (let i = 0; i < 6; i++) {
    const y = 1.1 + i * 0.044;
    const z = 0.146 + (y > 1.2 ? (y - 1.2) * 0.12 : 0);
    lace
      .add(capsule([-0.024, y, z], [0.024, y + 0.03, z + 0.006], 0.0052), undefined, 0)
      .add(capsule([0.024, y, z], [-0.024, y + 0.03, z + 0.006], 0.0052), undefined, 0);
  }
  // Crossed belts with buckles and small vials
  const strap = (tilt: number, more: number) =>
    shape(
      (x, y, z) => {
        const r = 0.188 + more + max(0, y - 1.15) * 0.14 - max(0, y - 1.42) * 0.8;
        const d = abs(hypot(x, z * 1.36) - r) - 0.006;
        return max(d, abs(y - 1.27 - x * tilt) * 0.8 - 0.019, y - 1.5, 1.02 - y) * 0.85;
      },
      [0, 1.27, 0],
      0.34,
    );
  s.layer(M.darkLeather, { bone: 'chest', stiff: true })
    .add(strap(0.85, 0.018), undefined, 0)
    .add(strap(-0.85, 0.026), undefined, 0)
    .add(slab([0.105, 1.18, 0.152], [0.034, 0.036, 0.022], [0, 0.35, -0.5], 0.012), undefined, 0);
  const vials = s.layer(M.brass, { bone: 'chest', stiff: true });
  for (let i = 0; i < 3; i++)
    vials.add(
      place(
        capsule([0, -0.02, 0], [0, 0.02, 0], 0.0115),
        [-0.05 - i * 0.033, 1.225 - i * 0.028, 0.165 - i * 0.012],
        [0, 0, 0.7],
      ),
      undefined,
      0,
    );
  vials.add(buckle([0.05, 1.31, 0.178], [-0.1, 0.2, 0.7], 1.25), undefined, 0);
  // A leather cap on the right shoulder, and grey fur around the neck
  const shoulder = pauldron(-1, 0.94, 3, 0.9);
  s.layer(HIDE, { bone: 'armR', stiff: true }).add(shoulder.plate, undefined, 0);
  s.layer(M.darkLeather, { bone: 'armR', stiff: true }).add(shoulder.rim, undefined, 0);
  s.layer(FUR, {
    bone: 'chest',
    stiff: true,
    relief: (x, y, z) => {
      const a = atan2(x, z);
      return (
        (noise3(a * 19 + y * 9, y * 24, 3) * 0.6 + noise3(a * 44 + y * 30, y * 46, z * 20) * 0.55) * 0.026
      );
    },
    reliefMax: 0.03,
  }).add(
    shape(
      (x, y, z) => {
        const r = hypot(x / 1.32, (z + 0.012) / 1.02);
        const fall = 1.545 - max(0, r - 0.12) * 0.9 + (z < 0 ? 0.012 : -0.02);
        return hypot(max(abs(r - 0.142) - 0.036, 0), y - fall) - 0.031;
      },
      [0, 1.53, 0],
      0.3,
    ),
    undefined,
    0,
  );
  return worn('leather-chest', s, [-0.46, 0.76, -0.3], [0.32, 1.66, 0.3], 7000);
}

/** Soft gloves with a folded cuff, and laced arm guards. */
function gloves(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    const glove = s.layer(M.darkLeather, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.13, [k, 0, 0])) glove.add(f, undefined, 0.008);
    s.layer(HIDE, { bone, stiff: true, relief: leatherGrain, reliefMax: 0.004 })
      .add(shell(capsule(mix(elbow, hand, 0.24), mix(elbow, hand, 0.8), 0.066, 0.055), 0.0085), undefined, 0)
      .add(shell(capsule(mix(elbow, hand, 0.8), mix(elbow, hand, 0.95), 0.058, 0.063), 0.0075), undefined, 0);
    const strap = s.layer(M.darkLeather, { bone, stiff: true });
    strap.add(band(elbow, hand, 0.34, 0.074, 0.011, 0.005), undefined, 0);
    strap.add(band(elbow, hand, 0.66, 0.067, 0.011, 0.005), undefined, 0);
    const at = around(elbow, hand);
    s.layer(vary(M.rags, { color: hex('#b59b6d') }), { bone, stiff: true }).add(
      shape(
        (x, y, z) => {
          const [angle, along] = at(x, y, z);
          const ring = capsule(elbow, hand, 0.074, 0.06).d(x, y, z);
          const zig = abs(((along * 26 + 10) % 1) - 0.5) * 0.36 - 0.09;
          return max(
            abs(ring) - 0.0055,
            (abs(angle - k * 1.2 - zig) - 0.07) * 0.06,
            abs(along - 0.155) - 0.055,
          );
        },
        mix(elbow, hand, 0.5),
        0.17,
      ),
      undefined,
      0,
    );
    s.layer(M.brass, { bone, stiff: true })
      .add(buckle(add(mix(elbow, hand, 0.34), [0.03 * k, 0.012, 0.072]), [0, 0.4 * k, 0.5 * k]), undefined, 0)
      .add(
        buckle(add(mix(elbow, hand, 0.66), [0.028 * k, 0.012, 0.066]), [0, 0.4 * k, 0.5 * k]),
        undefined,
        0,
      );
  }
  return worn('leather-gloves', s, [-0.68, 0.82, -0.14], [0.68, 1.27, 0.2], 5200);
}

/** Riding trousers with thicker leather in front and padded knees. */
function trousers(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee, foot } = joints(k);
    const at = around(leg, knee);
    const cloth = s.layer(vary(HIDE, { color: hex('#4b3323') }), {
      relief: (x, y, z) => {
        const [angle] = at(x, y, z);
        return leatherGrain(x, y, z) + sin(y * 48 + sin(angle * 2) * 2) * 0.0022 * smoothstep(0.7, 0.45, y);
      },
      reliefMax: 0.006,
    });
    for (const l of limb(leg, knee, 0.12, 0.114, 0.08, [0.008 * k, 0, 0.012]))
      cloth.add(l, `leg${tag}`, 0.05);
    for (const l of limb(knee, foot, 0.078, 0.087, 0.06, [0, 0, -0.018])) cloth.add(l, `knee${tag}`, 0.03);
    s.layer(HIDE, { bone: `leg${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 }).add(
      frontPlate(mix(leg, knee, 0.24), mix(leg, knee, 0.76), 0.128, 0.103, 0.0085, 0.02),
      undefined,
      0,
    );
    s.layer(M.darkLeather, { bone: `leg${tag}`, stiff: true })
      .add(band(leg, knee, 0.34, 0.135, 0.012, 0.0055), undefined, 0)
      .add(band(leg, knee, 0.62, 0.124, 0.012, 0.0055), undefined, 0);
    s.layer(M.brass, { bone: `leg${tag}`, stiff: true })
      .add(buckle(add(mix(leg, knee, 0.34), [0.07 * k, 0, 0.118]), [0, 0.55 * k, 0], 1.15), undefined, 0)
      .add(buckle(add(mix(leg, knee, 0.62), [0.065 * k, 0, 0.11]), [0, 0.55 * k, 0], 1.15), undefined, 0);
    s.layer(HIDE, {
      bone: `knee${tag}`,
      stiff: true,
      relief: (x, y) =>
        max(0, 1 - abs(sin((x - y) * 95)) / 0.14) * 0.003 + max(0, 1 - abs(sin((x + y) * 95)) / 0.14) * 0.003,
      reliefMax: 0.006,
    }).add(ellipsoid(add(knee, [0, 0.004, 0.044]), [0.07, 0.083, 0.052]), undefined, 0);
  }
  return worn('leather-trousers', s, [-0.31, 0.12, -0.17], [0.31, 1.09, 0.21], 5200);
}

/** Tall boots with a turned-down cuff. The Boots of the Wind are pale and carry silver wings. */
function boots(wind: boolean): Sculpt {
  const s = new Sculptor();
  const hide = wind ? vary(M.leather, { color: hex('#6f7f8c'), edge: hex('#c9d6df') }) : M.leather;
  const cuff = wind ? vary(M.leather, { color: hex('#a9b4ba'), edge: hex('#eef3f5') }) : HIDE;
  const metal = wind ? M.steel : M.brass;
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const b = boot(foot, k, 1.12);
    const upper = s.layer(hide, {
      relief: (x, y, z) => sin(y * 95 + z * 20) * 0.0018 * smoothstep(0.04, 0.12, y) + leatherGrain(x, y, z),
      reliefMax: 0.005,
    });
    upper.add(capsule(mix(knee, foot, 0.42), add(foot, [0, 0.03, 0]), 0.094, 0.071), `knee${tag}`, 0.02);
    for (const u of b.upper) upper.add(u, `foot${tag}`, 0.03);
    s.layer(cuff, { bone: `knee${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 })
      .add(shell(capsule(mix(knee, foot, 0.36), mix(knee, foot, 0.48), 0.108, 0.102), 0.01), undefined, 0)
      .cut(halfSpace([0, 0.95, -0.25], 0.95 * mix(knee, foot, 0.22)[1]));
    s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true })
      .add(intersect(b.sole[0], box([foot[0], 0.02, 0.05], [0.2, 0.02, 0.4], 0.004)), undefined, 0)
      .add(
        place(torus([0, 0, 0], 0.07, 0.009), add(foot, [0.008 * k, -0.012, 0.075]), [1.15, 0, 0]),
        undefined,
        0,
      );
    s.layer(M.darkLeather, { bone: `knee${tag}`, stiff: true })
      .add(band(knee, foot, 0.68, 0.09, 0.011, 0.006), undefined, 0)
      .add(place(torus([0, 0, 0], 0.078, 0.009), add(foot, [0, 0.055, 0.004]), [0.12, 0, 0]), undefined, 0);
    s.layer(metal, { bone: `knee${tag}`, stiff: true })
      .add(buckle(add(foot, [0.07 * k, 0.055, 0.04]), [0, 1.1 * k, 0], 1.1), undefined, 0)
      .add(buckle(add(mix(knee, foot, 0.68), [0.078 * k, 0, 0.05]), [0, 1.0 * k, 0], 1.1), undefined, 0);
    if (!wind) continue;
    const wing = s.layer(vary(M.steel, { color: hex('#c8d5de'), glow: 0.12 }), {
      bone: `knee${tag}`,
      stiff: true,
    });
    for (let i = 0; i < 4; i++) {
      const long = 0.21 - i * 0.034;
      const feather = extrude(
        [
          [-0.012, 0],
          [0.013, 0.004],
          [0.021, long * 0.6],
          [0.003, long],
          [-0.014, long * 0.66],
        ],
        0.006,
        0.013,
      );
      wing.add(
        place(
          place(feather, [0, 0, 0], [0, Math.PI / 2, 0]),
          [foot[0] + k * (0.082 + i * 0.003), foot[1] + 0.09 - i * 0.012, foot[2] - 0.012 - i * 0.01],
          [-0.5 - i * 0.33, 0, -0.26 * k],
        ),
        undefined,
        0,
      );
    }
    wing.add(sphere([foot[0] + k * 0.085, foot[1] + 0.085, foot[2] - 0.01], 0.019), undefined, 0.006);
  }
  return wind
    ? worn('boots-of-the-wind', s, [-0.37, -0.02, -0.29], [0.37, 0.47, 0.3], 5600)
    : worn('leather-boots', s, [-0.31, -0.02, -0.16], [0.31, 0.46, 0.3], 4600);
}

export const MODELS = {
  'leather-helmet': helmet,
  'leather-chest': chest,
  'leather-gloves': gloves,
  'leather-trousers': trousers,
  'leather-boots': () => boots(false),
  'boots-of-the-wind': () => boots(true),
};
