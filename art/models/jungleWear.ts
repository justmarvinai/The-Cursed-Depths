import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import type { V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, cross, mix, mul, sub, unit } from '../lib/body.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  band,
  beltRing,
  faceOpening,
  joints,
  leatherGrain,
  legWeights,
  onOval,
  SIDES,
  skirt,
  torso,
  worn,
} from '../parts/armour.ts';
import {
  type BladeLook,
  bark,
  blade,
  CAP,
  cord,
  curve,
  DEEP_LEAF,
  dome,
  LEAF,
  LUMEN,
  MOSS,
  NECTAR,
  PETAL,
  ROOT,
  STALK,
  THORN,
  VINE,
} from '../parts/jungle.ts';

/** What grows on the armour of the Enchanted Jungle: trims for every ordinary piece, and three unique ones. */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;

/** Light that is small enough not to look like a lamp. */
const SPORE = vary(LUMEN, { glow: 0.6 });

/** A leaf at a point. `yaw` 0 looks forward, `up` above 0 rises. */
const leaf = (at: V3, yaw: number, up: number, len: number, wide: number, look: BladeLook = {}): Shape =>
  place(blade(len, wide, { rise: 0.35, bend: 0.75, thick: 0.0065, ...look }), at, [-up, yaw, 0]);

/** Points that wind around a limb. */
function winding(a: V3, b: V3, r: (t: number) => number, turns: number, n: number, start = 0): V3[] {
  const d = unit(sub(b, a));
  const u = unit(cross(d, [0, 0, 1]));
  const v = cross(d, u);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const w = start + t * turns * PI * 2;
    return add(mix(a, b, t), add(mul(u, cos(w) * r(t)), mul(v, sin(w) * r(t))));
  });
}

/** A small mushroom that stands on `at` and leans towards `out`. */
function mushroom(s: Sculptor, bone: string, at: V3, out: V3, size: number): void {
  const n = unit(out);
  const top = add(at, mul(n, size * 1.15));
  const o = { bone, stiff: true };
  s.layer(STALK, o).add(capsule(add(at, mul(n, -size * 0.4)), top, size * 0.24, size * 0.17), undefined, 0);
  s.layer(vary(CAP, { glow: 0.05 }), o).add(dome(top, size, size * 0.72, n), undefined, 0);
  // Light below the head, and three spots on it
  const light = s.layer(SPORE, o);
  light.add(dome(add(top, mul(n, -size * 0.09)), size * 0.84, size * 0.24, n), undefined, 0);
  const side = unit(cross(n, abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const other = cross(n, side);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.75 + at[1] * 40;
    const lean = i === 0 ? 0.12 : 0.58;
    const p = add(mul(side, cos(a) * lean), mul(other, sin(a) * lean));
    const h = Math.sqrt(max(0, 1 - lean * lean)) * 0.72;
    light.add(sphere(add(top, mul(add(p, mul(n, h)), size)), size * (0.15 - i * 0.018)), undefined, 0);
  }
}

// ---- What the gardeners of the jungle add to every ordinary piece

/** Antlers of root wood, and a wreath of leaves. */
function helmetTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const horn = s.layer(ROOT, { bone: 'head', stiff: true, ...bark(0.004) });
    const main = curve(
      [
        [k * 0.112, 1.8, 0.02],
        [k * 0.19, 1.862, 0.0],
        [k * 0.226, 1.95, -0.035],
        [k * 0.2, 2.045, -0.03],
      ],
      4,
    );
    cord(horn, main, 0.0225, 0.0055, 0.006);
    // Two more ends on each side
    cord(
      horn,
      [main[5], add(main[5], [k * 0.055, 0.03, 0.035]), add(main[5], [k * 0.076, 0.085, 0.052])],
      0.0145,
      0.005,
      0.01,
    );
    cord(
      horn,
      [main[8], add(main[8], [k * 0.05, 0.036, -0.012]), add(main[8], [k * 0.062, 0.085, -0.02])],
      0.0125,
      0.0045,
      0.01,
    );
    const green = s.layer(LEAF, { bone: 'head', stiff: true });
    green
      .add(leaf(main[4], 1.9 * k, 0.1, 0.075, 0.024), undefined, 0)
      .add(leaf(main[9], 2.4 * k, 0.2, 0.066, 0.022), undefined, 0)
      .add(leaf(main[10], 0.6 * k, 0.4, 0.06, 0.02), undefined, 0);
  }
  const wreath = s.layer(DEEP_LEAF, { bone: 'head', stiff: true });
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * 0.44;
    const at = onOval(a, 1.782 + (i % 2) * 0.012, 0.146, 0.162, 0.006);
    // They lie along the head and point backwards.
    const way = a === 0 ? 0 : Math.sign(a) * (abs(a) + 1.05);
    wreath.add(leaf(at, way, 0.34 + (i % 2) * 0.18, 0.105, 0.03), undefined, 0);
  }
  s.layer(VINE, { bone: 'head', stiff: true }).add(
    beltRing(1.774, 0.15, 0.169, 0.0085, 0.0075, 0.006),
    undefined,
    0,
  );
  mushroom(s, 'head', [0.123, 1.8, 0.085], [0.5, 0.9, 0.4], 0.03);
  mushroom(s, 'head', [0.092, 1.813, 0.122], [0.35, 0.85, 0.6], 0.021);
  return worn('jungleTrim-helmet', s, [-0.36, 1.7, -0.26], [0.36, 2.09, 0.27], 2600);
}

/** Mushrooms on both shoulders, and a collar of leaves. */
function chestTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const bone = `arm${k > 0 ? 'L' : 'R'}`;
    s.layer(MOSS, {
      bone,
      stiff: true,
      relief: (x, y, z) => fbm(x * 34, y * 34, z * 34, 2) * 0.012,
      reliefMax: 0.013,
    }).add(ellipsoid([0.27 * k, 1.535, 0], [0.088, 0.034, 0.1]), undefined, 0);
    mushroom(s, bone, [0.262 * k, 1.555, 0.012], [0.25 * k, 1, 0.1], 0.07);
    mushroom(s, bone, [0.325 * k, 1.535, 0.058], [0.75 * k, 0.9, 0.5], 0.045);
    mushroom(s, bone, [0.322 * k, 1.538, -0.05], [0.7 * k, 0.9, -0.5], 0.05);
    mushroom(s, bone, [0.238 * k, 1.552, -0.076], [0.1 * k, 1, -0.7], 0.034);
    const hang = s.layer(LEAF, { bone, stiff: true });
    for (let i = 0; i < 4; i++) {
      const a = (0.75 + i * 0.52) * k;
      hang.add(
        leaf([0.29 * k + sin(a) * 0.045, 1.525, cos(a) * 0.085], a, -0.55, 0.15 - (i % 2) * 0.02, 0.042),
        undefined,
        0,
      );
    }
  }
  const collar = s.layer(DEEP_LEAF, { bone: 'chest', stiff: true });
  for (let i = 0; i < 9; i++) {
    const a = PI * 0.42 + (i / 8) * PI * 1.16;
    collar.add(
      leaf(
        [sin(a) * 0.135, 1.492, cos(a) * 0.112 - 0.012],
        a,
        0.72 - (i % 2) * 0.2,
        0.15 + (i % 2) * 0.03,
        0.046,
      ),
      undefined,
      0,
    );
  }
  return worn('jungleTrim-chest', s, [-0.48, 1.34, -0.34], [0.48, 1.72, 0.26], 4200);
}

/** A vine that grew around each arm, with thorns and leaves. */
function glovesTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand } = joints(k);
    const o = { bone: `elbow${tag}`, stiff: true };
    const [a, b] = [mix(elbow, hand, 0.16), mix(elbow, hand, 0.9)];
    const way = winding(a, b, (t) => 0.087 - t * 0.012, 2.3 * k, 26, 0.6);
    cord(s.layer(VINE, { ...o, ...bark(0.003) }), way, 0.0125, 0.0085, 0.004);
    const thorns = s.layer(THORN, o);
    const green = s.layer(LEAF, o);
    for (let i = 2; i < way.length - 1; i += 3) {
      const out = unit(sub(way[i], mix(a, b, i / 26)));
      if (i % 2) thorns.add(capsule(way[i], add(way[i], mul(out, 0.042)), 0.0085, 0.0012), undefined, 0);
      else green.add(leaf(way[i], atan2(out[0], out[2]), out[1] * 0.9 + 0.2, 0.088, 0.028), undefined, 0);
    }
    mushroom(s, o.bone, add(way[4], [0.004 * k, 0.012, 0]), [0.6 * k, 0.8, 0.2], 0.024);
  }
  return worn('jungleTrim-gloves', s, [-0.72, 0.92, -0.2], [0.72, 1.36, 0.2], 3000);
}

/** Large leaves hang over the hips. */
function trousersTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee } = joints(k);
    const o = { bone: `leg${tag}`, stiff: true };
    const hang = s.layer(LEAF, o);
    const under = s.layer(DEEP_LEAF, o);
    for (let i = 0; i < 4; i++) {
      const a = (0.25 + i * 0.62) * k;
      const at: V3 = [leg[0] + sin(a) * 0.088, 0.955, leg[2] + cos(a) * 0.112];
      (i % 2 ? under : hang).add(
        leaf(at, a, -0.92, 0.265 - abs(i - 1.5) * 0.02, 0.066, { bend: 0.5, thick: 0.0075 }),
        undefined,
        0,
      );
    }
    const [a, b] = [mix(leg, knee, 0.42), mix(leg, knee, 0.86)];
    const way = winding(a, b, (t) => 0.127 - t * 0.022, 1.5 * k, 20, 1.2);
    cord(s.layer(VINE, { ...o, ...bark(0.003) }), way, 0.0125, 0.009, 0.004);
    const thorns = s.layer(THORN, o);
    for (let i = 1; i < way.length; i += 4) {
      const out = unit(sub(way[i], mix(a, b, i / 20)));
      thorns.add(capsule(way[i], add(way[i], mul(out, 0.04)), 0.0085, 0.0012), undefined, 0);
    }
    mushroom(s, o.bone, [leg[0] + 0.112 * k, 0.925, 0.05], [0.9 * k, 0.6, 0.3], 0.03);
  }
  return worn('jungleTrim-trousers', s, [-0.44, 0.5, -0.32], [0.44, 1.02, 0.36], 2800);
}

/** Moss on the toes, and leaves around the shafts. */
function bootsTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const o = { bone: `knee${tag}`, stiff: true };
    s.layer(VINE, { ...o, ...bark(0.003) }).add(band(knee, foot, 0.3, 0.106, 0.0125, 0.0095), undefined, 0);
    const from = mix(knee, foot, 0.31);
    const green = s.layer(LEAF, o);
    for (let i = 0; i < 6; i++) {
      const a = (-0.9 + i * 0.72) * k;
      green.add(
        leaf(
          [from[0] + sin(a) * 0.1, from[1] + 0.006, from[2] + cos(a) * 0.1],
          a,
          0.85 - (i % 2) * 0.3,
          0.125,
          0.042,
        ),
        undefined,
        0,
      );
    }
    const f = { bone: `foot${tag}`, stiff: true };
    const lump = ellipsoid([foot[0] + 0.012 * k, 0.05, foot[2] + 0.145], [0.081, 0.058, 0.115]);
    s.layer(MOSS, {
      ...f,
      relief: (x, y, z) => fbm(x * 30, y * 30, z * 30, 2) * 0.012,
      reliefMax: 0.013,
    }).add(intersect(lump, halfSpace([0, -1, 0], -0.03)), undefined, 0);
    const roots = s.layer(ROOT, { ...f, ...bark(0.003, 'z') });
    for (let i = 0; i < 3; i++) {
      const x = foot[0] + 0.012 * k + (i - 1) * 0.05;
      cord(
        roots,
        [
          [x * 0.98, 0.108, foot[2] + 0.02],
          [x + (i - 1) * 0.012, 0.106 - abs(i - 1) * 0.022, foot[2] + 0.12],
          [x + (i - 1) * 0.02, 0.05, foot[2] + 0.235],
          [x + (i - 1) * 0.03, 0.013, foot[2] + 0.285],
        ],
        0.0155,
        0.0065,
        0.012,
      );
    }
    mushroom(s, f.bone, [foot[0] + 0.07 * k, 0.09, foot[2] + 0.06], [0.9 * k, 0.8, 0], 0.034);
    mushroom(s, f.bone, [foot[0] + 0.076 * k, 0.07, foot[2] + 0.125], [1 * k, 0.6, 0.3], 0.024);
  }
  return worn('jungleTrim-boots', s, [-0.34, 0, -0.26], [0.34, 0.52, 0.33], 3400);
}

// ---- Unique pieces

/** The mushroom was there first. A hood of moss hangs below it. */
function hood(): Sculpt {
  const s = new Sculptor();
  const cap = ellipsoid([0, 1.72, 0.008], [0.132, 0.16, 0.15]);
  const cloth = vary(M.rags, {
    color: hex('#34452c'),
    edge: hex('#93a566'),
    rough: 0.95,
    crease: 0.9,
    vary: 0.4,
  });
  s.layer(cloth, {
    relief: (x, y, z) => leatherGrain(x, y, z) + noise3(x * 13, y * 20, z * 13) * 0.007,
    reliefMax: 0.009,
    weights: (_x, y) => [
      ['head', smoothstep(1.55, 1.63, y)],
      ['chest', 1 - smoothstep(1.55, 1.63, y)],
    ],
  })
    .add(shell(cap, 0.011), undefined, 0)
    .add(shell(capsule([0, 1.64, 0], [0, 1.53, -0.004], 0.122, 0.158), 0.011), undefined, 0.02)
    .cut(faceOpening)
    .cut(halfSpace([0, 1, 0], 1.525));
  // The great head: dark, wavy along its rim, with moons on it
  const o = { bone: 'head', stiff: true };
  const top: V3 = [0, 1.8, -0.012];
  const [R, H] = [0.285, 0.185];
  const wave = (x: number, z: number): number => sin(atan2(x, z) * 5 + 0.8) * 0.014 * hypot(x, z) * 3.4;
  const skin = shape(
    (x, y, z) => {
      const [px, py, pz] = [x - top[0], y - top[1] - wave(x, z), z - top[2]];
      const u = hypot(px, pz) / R;
      const h = H * Math.sqrt(max(0, 1 - min(1, u) ** 2.4));
      return max((py - h) * 0.62, -0.016 - py + smoothstep(0.7, 1, u) * -0.012, (u - 1) * R * 0.8);
    },
    [0, 1.87, -0.012],
    0.34,
  );
  const blue = vary(CAP, {
    color: (x: number, y: number, z: number): Rgb =>
      blend(
        hex('#122a4a'),
        hex('#4c86a8'),
        clamp(fbm(x * 9, y * 9, z * 9, 3) * 1.3 + 0.35 + (y - 1.86) * 2, 0, 1),
      ),
    edge: hex('#c4ecff'),
    glow: 0.03,
  });
  s.layer(blue, { ...o, relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 2) * 0.004, reliefMax: 0.005 }).add(
    skin,
    undefined,
    0,
  );
  // Folds below it, full of cold light
  s.layer(vary(SPORE, { glow: 0.34 }), {
    ...o,
    relief: (x, _y, z) => (0.5 - 0.5 * cos(atan2(x, z) * 34)) * 0.011 * min(1, hypot(x, z) * 6),
    reliefMax: 0.012,
  }).add(
    shape(
      (x, y, z) => {
        const u = hypot(x, z + 0.012);
        return max(abs(y - 1.779 - wave(x, z)) - 0.011, u - R * 0.93, 0.13 - u) * 0.8;
      },
      [0, 1.78, -0.012],
      0.3,
    ),
    undefined,
    0,
  );
  const moons = s.layer(vary(SPORE, { color: hex('#c9fff2'), glow: 0.5 }), o);
  const heavy = (x: number, z: number): number =>
    top[1] + H * Math.sqrt(max(0, 1 - (hypot(x, z) / R) ** 2.4)) + wave(x, z);
  for (const [x, z, r] of [
    [0.02, 0.06, 0.05],
    [-0.12, 0.02, 0.034],
    [0.13, -0.05, 0.038],
    [0.1, 0.13, 0.024],
    [-0.07, 0.16, 0.028],
    [-0.09, -0.14, 0.036],
    [0.05, -0.17, 0.026],
    [-0.2, -0.06, 0.022],
    [0.2, 0.06, 0.02],
  ])
    moons.add(ellipsoid([x, heavy(x, z) - 0.002, z - 0.012], [r, 0.013, r]), undefined, 0);
  // A cord with a leaf holds it
  s.layer(VINE, o).add(beltRing(1.752, 0.148, 0.166, 0.009, 0.008, 0.008), undefined, 0);
  s.layer(LEAF, o)
    .add(leaf([0.148, 1.75, 0.02], 1.3, -0.9, 0.12, 0.034), undefined, 0)
    .add(leaf([0.142, 1.75, -0.02], 1.8, -1.1, 0.1, 0.03), undefined, 0);
  return worn('mooncap-hood', s, [-0.32, 1.51, -0.33], [0.32, 2.02, 0.31], 6200);
}

/** Boots that want to grow where they stand. */
function rootBoots(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const f = `foot${tag}`;
    const b = boot(foot, k, 1.1);
    const inner = s.layer(vary(M.darkLeather, { color: hex('#2b2a1c'), edge: hex('#7d7a4c') }), {
      relief: leatherGrain,
      reliefMax: 0.004,
    });
    inner.add(capsule(mix(knee, foot, 0.3), add(foot, [0, 0.02, 0]), 0.086, 0.068), `knee${tag}`, 0.02);
    for (const u of b.upper) inner.add(u, f, 0.03);
    inner.add(intersect(b.sole[0], box([foot[0], 0.018, 0.06], [0.2, 0.018, 0.4], 0.004)), f, 0.004);
    // Roots run down the shaft
    const shaft = s.layer(ROOT, { bone: `knee${tag}`, stiff: true, ...bark(0.005) });
    const [a, c] = [mix(knee, foot, 0.2), mix(knee, foot, 0.98)];
    for (let i = 0; i < 6; i++)
      cord(
        shaft,
        winding(
          a,
          c,
          (t) => 0.104 - t * 0.022 + sin(t * 9 + i) * 0.006,
          (0.28 + (i % 3) * 0.12) * k,
          9,
          i * 1.05,
        ),
        0.021 - (i % 2) * 0.004,
        0.0175,
        0.012,
      );
    shaft.add(band(knee, foot, 0.22, 0.106, 0.013, 0.011), undefined, 0.014);
    // Over the foot, and into the ground in front of it
    const toes = s.layer(ROOT, { bone: f, stiff: true, ...bark(0.004, 'z') });
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) / 2;
      const x = foot[0] + 0.012 * k + u * 0.066;
      cord(
        toes,
        [
          [foot[0] + u * 0.05, 0.135 - abs(u) * 0.028, foot[2] + 0.012],
          [x, 0.108 - abs(u) * 0.034, foot[2] + 0.095],
          [x + u * 0.01, 0.076 - abs(u) * 0.022, foot[2] + 0.19],
          [x + u * 0.022, 0.03, foot[2] + 0.255 - abs(u) * 0.03],
          [x + u * 0.04, 0.006, foot[2] + 0.31 - abs(u) * 0.045],
        ],
        0.0235 - abs(u) * 0.004,
        0.007,
        0.016,
      );
    }
    for (const [x, z] of [
      [0.07, -0.05],
      [-0.06, -0.06],
      [0.01, -0.09],
    ])
      cord(
        toes,
        [
          [foot[0] + x * 0.8, 0.11, foot[2] + z * 0.6],
          [foot[0] + x * 1.15, 0.05, foot[2] + z * 1.1],
          [foot[0] + x * 1.7, 0.006, foot[2] + z * 1.75],
        ],
        0.021,
        0.007,
        0.014,
      );
    s.layer(MOSS, {
      bone: f,
      stiff: true,
      relief: (x, y, z) => fbm(x * 34, y * 34, z * 34, 2) * 0.01,
      reliefMax: 0.011,
    })
      .add(ellipsoid([foot[0] + 0.004 * k, 0.128, foot[2] + 0.05], [0.05, 0.02, 0.05]), undefined, 0)
      .add(ellipsoid([foot[0] + 0.03 * k, 0.096, foot[2] + 0.15], [0.034, 0.015, 0.03]), undefined, 0);
    const o = { bone: `knee${tag}`, stiff: true };
    const green = s.layer(LEAF, o);
    const from = mix(knee, foot, 0.21);
    for (let i = 0; i < 4; i++) {
      const q = (0.4 + i * 0.75) * k;
      green.add(
        leaf([from[0] + sin(q) * 0.1, from[1], from[2] + cos(q) * 0.1], q, 1 - (i % 2) * 0.35, 0.12, 0.036),
        undefined,
        0,
      );
    }
    // Light runs in the wood when they hold on to the ground
    const light = s.layer(SPORE, o);
    for (let i = 0; i < 4; i++)
      light.add(
        sphere(
          add(mix(knee, foot, 0.36 + i * 0.13), [0.028 * k * (i % 2 ? 1 : -0.6), 0, 0.093 - i * 0.004]),
          0.0105,
        ),
        undefined,
        0,
      );
  }
  return worn('rootwalkers-boots', s, [-0.36, -0.015, -0.24], [0.36, 0.52, 0.34], 8600);
}

/** Briar, woven like mail. One blossom was left where the heart is. */
function thornmail(): Sculpt {
  const s = new Sculptor();
  const weave = (x: number, y: number, z: number): number => {
    // Two sets of vines that cross each other
    const a = atan2(x, z);
    const [p, q] = [sin((a * 3.2 + y * 22) * 1.0), sin(a * 3.2 - y * 22)];
    return (min(1 - abs(p), 1 - abs(q)) * -1 + 0.5) * -0.011;
  };
  const briar = material(
    (x: number, y: number, z: number): Rgb =>
      blend(
        blend(hex('#1d2414'), hex('#55602c'), clamp(fbm(x * 15, y * 15, z * 15, 3) * 1.4 + 0.42, 0, 1)),
        hex('#5b2a2e'),
        smoothstep(0.12, 0.45, noise3(x * 9, y * 9, z * 9)) * 0.55,
      ),
    { rough: 0.62, detail: 'wood', edge: hex('#b3b466'), wear: 0.5, crease: 0.95, vary: 0.35 },
  );
  const shirt = s.layer(briar, { relief: weave, reliefMax: 0.012 });
  for (const t of torso(0.02)) shirt.add(t.shape, t.bone, t.k);
  const thorns = s.layer(THORN, {
    weights: (x, y) => [
      ['hips', 1 - smoothstep(1.02, 1.1, y)],
      ['spine', smoothstep(1.02, 1.1, y) * (1 - smoothstep(1.18, 1.28, y))],
      ['chest', smoothstep(1.18, 1.28, y) + x * 0],
    ],
  });
  for (let row = 0; row < 6; row++)
    for (let i = 0; i < 9; i++) {
      const a = ((i + (row % 2) * 0.5) / 9) * PI * 2;
      if (abs(sin(a)) > 0.8 && row > 3) continue;
      const y = 1.03 + row * 0.082;
      const wide = 0.172 + smoothstep(1.05, 1.35, y) * 0.044;
      const deep = 0.134 + smoothstep(1.05, 1.35, y) * 0.018;
      const at = onOval(a, y, wide, deep, 0.004);
      const long = 0.05 + ((i * 5 + row * 3) % 4) * 0.009;
      thorns.add(capsule(at, add(at, [sin(a) * long, 0.012, cos(a) * long]), 0.0105, 0.0012), undefined, 0);
    }
  for (const k of SIDES) {
    const { tag, arm, elbow } = joints(k);
    const o = { bone: `arm${tag}`, stiff: true };
    // Sleeves of vines, larger thorns, and leaves on the shoulders
    const sleeve = s.layer(briar, { relief: weave, reliefMax: 0.012 });
    sleeve.add(sphere(add(arm, [0, 0.005, 0]), 0.104), `arm${tag}`, 0.05);
    sleeve.add(capsule(arm, mix(arm, elbow, 0.62), 0.09, 0.084), `arm${tag}`, 0.03);
    const vine = s.layer(VINE, { ...o, ...bark(0.004) });
    cord(
      vine,
      winding(add(arm, [0.02 * k, 0.03, 0]), mix(arm, elbow, 0.7), () => 0.112, 1.6 * k, 18, 0.4),
      0.0165,
      0.012,
      0.006,
    );
    const spikes = s.layer(THORN, o);
    for (let i = 0; i < 7; i++) {
      const a = -1.35 + i * 0.45;
      const from: V3 = [0.268 * k + cos(a) * 0.06 * k, 1.53 - abs(a) * 0.022, sin(a) * 0.1];
      spikes.add(
        capsule(from, add(from, [cos(a) * 0.075 * k, 0.062 - abs(a) * 0.016, sin(a) * 0.07]), 0.0175, 0.0015),
        undefined,
        0,
      );
    }
    const green = s.layer(LEAF, o);
    for (let i = 0; i < 5; i++) {
      const a = (0.45 + i * 0.56) * k;
      green.add(
        leaf([0.262 * k + sin(a) * 0.05, 1.54, cos(a) * 0.066], a, 0.05 - (i % 2) * 0.35, 0.17, 0.052),
        undefined,
        0,
      );
    }
  }
  s.layer(briar, { weights: legWeights(0.85), relief: weave, reliefMax: 0.012 }).add(
    skirt(0.8, 1.05),
    undefined,
    0,
  );
  const hem = s.layer(LEAF, { weights: legWeights(0.85) });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2 + 0.2;
    const at = onOval(a, 0.99, 0.2, 0.166);
    hem.add(leaf(at, a, -0.98, 0.2 + (i % 2) * 0.045, 0.052, { bend: 0.45 }), undefined, 0);
  }
  cord(
    s.layer(VINE, { bone: 'spine', stiff: true, ...bark(0.004) }),
    Array.from({ length: 25 }, (_, i) =>
      onOval((i / 24) * PI * 2, 1.03 + sin(i * 1.3) * 0.008, 0.204, 0.17, 0.003),
    ),
    0.016,
    0.016,
    0.006,
  );
  const flower = s.layer(PETAL, { bone: 'chest', stiff: true });
  const centre: V3 = [0.075, 1.37, 0.172];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    // The blossom looks forward: petals lie in its plane.
    flower.add(
      place(ellipsoid([0, 0.034, 0], [0.021, 0.034, 0.007]), centre, [0.35 * cos(a), 0.35 * sin(a), a]),
      undefined,
      0,
    );
  }
  s.layer(vary(NECTAR, { color: hex('#ffd9a0'), glow: 0.5 }), { bone: 'chest', stiff: true }).add(
    sphere(add(centre, [0, 0, 0.006]), 0.0145),
    undefined,
    0,
  );
  s.layer(LEAF, { bone: 'chest', stiff: true })
    .add(leaf(add(centre, [0.03, 0.02, -0.01]), 1.1, 0.3, 0.075, 0.024), undefined, 0)
    .add(leaf(add(centre, [-0.03, -0.02, -0.01]), -1.0, -0.4, 0.075, 0.024), undefined, 0);
  s.layer(ROOT, { bone: 'chest', stiff: true, ...bark(0.004, 'x') }).add(
    place(torus([0, 0, 0], 0.118, 0.019), [0, 1.502, -0.008], [0.12, 0, 0]),
    undefined,
    0,
  );
  return worn('thornmail', s, [-0.5, 0.7, -0.36], [0.5, 1.68, 0.38], 9800);
}

export const MODELS = {
  'jungleTrim-helmet': helmetTrim,
  'jungleTrim-chest': chestTrim,
  'jungleTrim-gloves': glovesTrim,
  'jungleTrim-trousers': trousersTrim,
  'jungleTrim-boots': bootsTrim,
  'mooncap-hood': hood,
  'rootwalkers-boots': rootBoots,
  thornmail,
};
