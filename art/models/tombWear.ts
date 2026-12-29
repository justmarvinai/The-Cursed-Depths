import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import type { V3 } from '../../src/shared/rigs.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
} from '../../src/shared/sdf.ts';
import { add, cross, mix, mul, sub, unit } from '../lib/body.ts';
import { blend, hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Layer, type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { band, beltRing, joints, onOval, SIDES, worn } from '../parts/armour.ts';
import { cord, curve } from '../parts/jungle.ts';
import { flame } from '../parts/lava.ts';
import { DARK_SHROUD, OLD_BONE, SHROUD, skull, TARNISH, VIOLET, VOID_BLACK, wraps } from '../parts/tomb.ts';

const { abs, cos, hypot, max, PI, sin } = Math;

export const WAX = vary(M.bone, {
  color: [0.72, 0.62, 0.44],
  rough: 0.4,
  detail: 'none',
  crease: 0.35,
  vary: 0.1,
  glow: 0.02,
});
/** The only warm light down here. */
export const WICK = material(
  (_x, y, _z) => blend(hex('#ffb347'), hex('#fff1c4'), clamp((y % 0.05) * 14, 0, 1)),
  { rough: 0.5, glow: 0.95, wear: 0, crease: 0, vary: 0 },
);

/** A skull with dark seams, so that nobody takes it for an egg. */
const CRACKED = material(
  (x, y, z) => {
    const seam = smoothstep(0.075, 0.01, abs(noise3(abs(x) * 21 + 1, y * 21, z * 21)));
    const old = clamp(fbm(x * 9, y * 9, z * 9, 3) * 1.5 + 0.4, 0, 1);
    return blend(blend(hex('#c9bd9f'), hex('#75695c'), old), hex('#2a211f'), seam * 0.8);
  },
  { rough: 0.62, edge: hex('#efe6d2'), wear: 0.5, crease: 0.95, vary: 0.3 },
);

const hard = (bone: string): Partial<Layer> => ({ bone, stiff: true });
const grain: Partial<Layer> = {
  relief: (x, y, z) => fbm(x * 30, y * 30, z * 30, 2) * 0.0022,
  reliefMax: 0.003,
};

/** A long bone with two knobs at each end. */
function longBone(layer: ReturnType<Sculptor['layer']>, a: V3, b: V3, r: number, side: V3): void {
  layer.add(capsule(a, b, r, r), undefined, 0.004);
  const n = mul(unit(side), r * 0.95);
  for (const [p, q] of [
    [a, r * 1.45],
    [b, r * 1.3],
  ] as const)
    layer.add(sphere(add(p, n), q), undefined, 0.006).add(sphere(sub(p, n), q), undefined, 0.006);
}

/** A stump of a candle that stands on `at`, with wax that has run down. */
function candle(s: Sculptor, bone: string, at: V3, high: number, r: number, seed: number, lit = true): void {
  const [x, y, z] = at;
  const wax = s.layer(WAX, hard(bone));
  wax
    .add(cylinder([x, y + high / 2, z], r, high / 2, r * 0.3), undefined, 0.003)
    .add(ellipsoid([x, y + 0.003, z], [r * 1.75, r * 0.6, r * 1.65]), undefined, 0.008);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + seed;
    const [u, v] = [sin(a), cos(a)];
    const low = y - 0.012 - ((i * 7 + seed * 3) % 4) * 0.009;
    wax.add(
      capsule(
        [x + u * r * 0.9, y + high * 0.9, z + v * r * 0.9],
        [x + u * r * 1.4, low, z + v * r * 1.4],
        r * 0.24,
        r * 0.34,
      ),
      undefined,
      0.004,
    );
  }
  s.layer(M.black, hard(bone)).add(
    capsule([x, y + high, z], [x, y + high + r * 0.6, z], 0.0028, 0.0022),
    undefined,
    0,
  );
  if (lit)
    s.layer(WICK, hard(bone)).add(
      place(flame(r * 0.62, r * 3.1, seed), [x, y + high + r * 0.5, z]),
      undefined,
      0,
    );
}

/** A strip of a shroud that hangs down, torn at its end. */
function strip(at: V3, way: number, long: number, wide: number, seed: number, lean = 0.12): Shape {
  const flat = shape(
    (x, y, z) => {
      const t = clamp(-y / long, 0, 1);
      const w = wide * (1 - t * 0.28) + noise3(y * 26, seed, 1) * 0.008;
      const bend = sin(t * 4.2 + seed) * 0.012 * t + sin(x * 70 + seed) * 0.003;
      const torn = long * (0.9 + 0.1 * sin(x * 130 + seed * 5)) - noise3(x * 60, seed * 3, 0) * 0.03;
      return max(abs(z - bend - t * lean * long) - 0.0048, abs(x) - w, y, -y - torn) * 0.72;
    },
    [0, -long / 2, 0.02],
    hypot(long * 0.62, wide) + 0.03,
  );
  return place(flat, at, [0, way, 0]);
}

// ---- What the undertakers add to every ordinary piece

/** A crown of small bones. Three candles still burn on it. */
function helmetTrim(): Sculpt {
  const s = new Sculptor();
  const o = hard('head');
  s.layer(TARNISH, { ...o, ...grain }).add(
    beltRing(1.778, 0.146, 0.164, 0.0125, 0.0085, 0.006),
    undefined,
    0,
  );
  const bone = s.layer(OLD_BONE, { ...o, ...grain });
  // Fingers point upwards, all around except above the face
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * PI * 2;
    if (cos(a) > 0.8) continue;
    const at = onOval(a, 1.775, 0.15, 0.168, 0.006);
    const out: V3 = [sin(a), 0, cos(a)];
    const [p, q, r] = [
      add(at, [out[0] * 0.02, 0.05, out[2] * 0.02]),
      add(at, [out[0] * 0.028, 0.088 + (i % 3) * 0.012, out[2] * 0.028]),
      add(at, [out[0] * 0.016, 0.122 + (i % 3) * 0.016, out[2] * 0.016]),
    ];
    bone
      .add(capsule(at, p, 0.0115, 0.009), undefined, 0)
      .add(sphere(p, 0.0125), undefined, 0.003)
      .add(capsule(p, q, 0.0085, 0.0075), undefined, 0.003)
      .add(sphere(q, 0.0105), undefined, 0.003)
      .add(capsule(q, r, 0.0072, 0.0035), undefined, 0.003);
  }
  candle(s, 'head', [0.0, 1.792, 0.158], 0.05, 0.021, 1);
  candle(s, 'head', [0.062, 1.796, 0.142], 0.034, 0.0165, 3);
  candle(s, 'head', [-0.06, 1.796, 0.143], 0.041, 0.0175, 5);
  // A widow's veil in the back
  const veil = s.layer(DARK_SHROUD, { ...hard('head'), ...grain });
  for (let i = 0; i < 5; i++) {
    const a = PI + (i - 2) * 0.42;
    veil.add(
      strip(onOval(a, 1.772, 0.156, 0.174, 0.004), a, 0.21 + (i % 2) * 0.05, 0.038, i * 2.1, 0.34),
      undefined,
      0,
    );
  }
  return worn('tombTrim-helmet', s, [-0.27, 1.46, -0.36], [0.27, 1.95, 0.24], 3400, 0.0058);
}

/** A cage of ribs over the chest, a skull on each shoulder, and what is left of a shroud. */
function chestTrim(): Sculpt {
  const s = new Sculptor();
  const o = hard('chest');
  const bone = s.layer(OLD_BONE, { ...o, ...grain });
  // Breastbone, and four pairs of ribs that reach around the sides
  bone.add(capsule([0, 1.435, 0.176], [0, 1.255, 0.186], 0.0165, 0.012), undefined, 0.006);
  for (const k of SIDES)
    for (let i = 0; i < 4; i++) {
      const y = 1.42 - i * 0.05;
      const wide = 0.226 - i * 0.006;
      const way = curve(
        [
          [0.008 * k, y, 0.184 - i * 0.001],
          [0.085 * k, y + 0.006, 0.172],
          [0.17 * k, y - 0.012, 0.12],
          [wide * k, y - 0.03, 0.03],
          [(wide - 0.02) * k, y - 0.024, -0.07],
        ],
        4,
      );
      cord(bone, way, 0.0125 - i * 0.0008, 0.0065, 0.004);
    }
  // The spine lies on the back
  for (let i = 0; i < 6; i++) {
    const y = 1.47 - i * 0.05;
    bone
      .add(box([0, y, -0.172 + i * 0.003], [0.017, 0.0165, 0.017], 0.006), undefined, 0.004)
      .add(capsule([0, y, -0.18], [0, y - 0.016, -0.222], 0.0085, 0.004), undefined, 0.004);
    for (const k of SIDES)
      bone.add(capsule([0, y, -0.172], [0.046 * k, y + 0.007, -0.172], 0.0075, 0.004), undefined, 0.004);
  }
  for (const k of SIDES) {
    const arm = `arm${k > 0 ? 'L' : 'R'}`;
    const plate = s.layer(TARNISH, { ...hard(arm), ...grain });
    plate.add(
      intersect(
        shell(ellipsoid([0.262 * k, 1.478, 0], [0.125, 0.098, 0.132]), 0.0075),
        halfSpace([0, -1, 0], -1.487),
      ),
      undefined,
      0,
    );
    // It looks up at whoever looks down. Cracks run over the top of it.
    const [at, turn, tip, size]: [V3, number, number, number] = [
      [0.288 * k, 1.59, 0.0],
      0.42 * k,
      -0.62,
      0.8,
    ];
    const head = s.layer(CRACKED, {
      ...hard(arm),
      relief: (x, y, z) =>
        smoothstep(0.05, 0, abs(noise3(x * 21 + k, y * 21, z * 21))) * -0.004 +
        fbm(x * 16, y * 16, z * 16, 2) * 0.004,
      reliefMax: 0.006,
    });
    skull(head, at, turn, size, tip);
    const eyes = s.layer(VIOLET, hard(arm));
    const dark = s.layer(VOID_BLACK, hard(arm));
    for (const e of SIDES) {
      const put = (x: Shape): Shape => place(x, at, [tip, turn, 0]);
      dark.add(
        put(ellipsoid([e * 0.034 * size, -0.012 * size, 0.064 * size], [0.0205, 0.0205, 0.013])),
        undefined,
        0,
      );
      eyes.add(put(sphere([e * 0.034 * size, -0.012 * size, 0.0735 * size], 0.0088)), undefined, 0);
    }
    const cloth = s.layer(SHROUD, { ...hard(arm), ...grain });
    for (let i = 0; i < 3; i++) {
      const a = (0.72 + i * 0.75) * k;
      cloth.add(
        strip(
          [0.262 * k + sin(a) * 0.122, 1.492, cos(a) * 0.128],
          a,
          0.2 + ((i * 2) % 3) * 0.035,
          0.05,
          i * 1.7 + k,
        ),
        undefined,
        0,
      );
    }
  }
  return worn('tombTrim-chest', s, [-0.47, 1.18, -0.26], [0.47, 1.74, 0.25], 6000, 0.0062);
}

/** Both bones of a forearm lie on the hero's own, wound with bands. */
function glovesTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand } = joints(k);
    const o = hard(`elbow${tag}`);
    const d = unit(sub(hand, elbow));
    const out = unit(cross(d, [0, 0, 1]));
    const up: V3 = out[1] > 0 ? out : mul(out, -1);
    const bone = s.layer(OLD_BONE, { ...o, ...grain });
    for (const [z, r] of [
      [0.03, 0.0125],
      [-0.03, 0.0105],
    ] as const) {
      const shift = (t: number): V3 => add(mix(elbow, hand, t), add(mul(up, 0.088 - t * 0.012), [0, 0, z]));
      longBone(bone, shift(0.1), shift(0.86), r, [0, 0, 1]);
    }
    const cloth = s.layer(SHROUD, o);
    wraps(cloth, `elbow${tag}`, mix(elbow, hand, 0.22), mix(elbow, hand, 0.42), 0.099, 0.095, 3, k);
    wraps(cloth, `elbow${tag}`, mix(elbow, hand, 0.66), mix(elbow, hand, 0.8), 0.089, 0.086, 2, k + 2);
    cloth.add(
      strip(add(mix(elbow, hand, 0.3), [0.02 * k, -0.07, -0.05]), 2.5 * k, 0.14, 0.024, 2 + k, 0.3),
      undefined,
      0,
    );
    s.layer(VIOLET, o).add(
      ellipsoid(add(mix(elbow, hand, 0.52), mul(up, 0.09)), [0.013, 0.013, 0.017]),
      undefined,
      0,
    );
  }
  return worn('tombTrim-gloves', s, [-0.72, 0.86, -0.2], [0.72, 1.36, 0.2], 3400, 0.006);
}

/** A belt of small bones, and strips of a shroud over the hips. */
function trousersTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee } = joints(k);
    const o = hard(`leg${tag}`);
    const cloth = s.layer(SHROUD, { ...o, ...grain });
    const dark = s.layer(DARK_SHROUD, { ...o, ...grain });
    for (let i = 0; i < 4; i++) {
      const a = (0.2 + i * 0.66) * k;
      const at: V3 = [leg[0] + sin(a) * 0.112, 0.965, leg[2] + cos(a) * 0.136];
      (i % 2 ? dark : cloth).add(
        strip(at, a, 0.27 + ((i * 3) % 4) * 0.03, 0.058, i * 2.3 + k, 0.2),
        undefined,
        0,
      );
    }
    const bone = s.layer(OLD_BONE, { ...o, ...grain });
    const [p, q] = [mix(leg, knee, 0.3), mix(leg, knee, 0.9)];
    longBone(bone, add(p, [0.115 * k, 0, 0.045]), add(q, [0.098 * k, 0, 0.055]), 0.0155, [0, 0, 1]);
    wraps(
      s.layer(SHROUD, o),
      `leg${tag}`,
      mix(leg, knee, 0.62),
      mix(leg, knee, 0.76),
      0.121,
      0.117,
      2,
      k * 3,
    );
    // A knee cap that was somebody's
    s.layer(OLD_BONE, { ...hard(`knee${tag}`), ...grain }).add(
      ellipsoid(add(knee, [0.004 * k, 0.004, 0.092]), [0.05, 0.058, 0.026]),
      undefined,
      0,
    );
  }
  const belt = s.layer(OLD_BONE, { ...hard('hips'), ...grain });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    belt.add(
      place(capsule([-0.03, 0, 0], [0.03, 0, 0], 0.0105, 0.0095), onOval(a, 0.985, 0.192, 0.158), [0, a, 0]),
      undefined,
      0,
    );
  }
  skull(belt, [0, 0.965, 0.176], 0, 0.62, 0.06);
  return worn('tombTrim-trousers', s, [-0.42, 0.42, -0.3], [0.42, 1.05, 0.34], 4400, 0.0064);
}

/** Bands around the shafts, and toes of bone. */
function bootsTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const o = hard(`knee${tag}`);
    const cloth = s.layer(SHROUD, o);
    wraps(cloth, `knee${tag}`, mix(knee, foot, 0.28), mix(knee, foot, 0.62), 0.109, 0.098, 4, k * 2);
    cloth.add(
      strip(add(mix(knee, foot, 0.34), [0.09 * k, 0, -0.03]), 1.75 * k, 0.17, 0.028, 4 + k, 0.3),
      undefined,
      0,
    );
    const shin = s.layer(OLD_BONE, { ...o, ...grain });
    longBone(
      shin,
      add(mix(knee, foot, 0.1), [0.0, 0, 0.1]),
      add(mix(knee, foot, 0.84), [0.002 * k, 0, 0.094]),
      0.0135,
      [1, 0, 0],
    );
    const f = hard(`foot${tag}`);
    const toes = s.layer(OLD_BONE, { ...f, ...grain });
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) / 2;
      const x = foot[0] + 0.012 * k + u * 0.056;
      const p: V3[] = [
        [foot[0] + u * 0.03, 0.142 - abs(u) * 0.02, foot[2] + 0.03],
        [x, 0.125 - abs(u) * 0.028, foot[2] + 0.12],
        [x + u * 0.008, 0.1 - abs(u) * 0.022, foot[2] + 0.19],
        [x + u * 0.012, 0.05, foot[2] + 0.25 - abs(u) * 0.022],
        [x + u * 0.014, 0.014, foot[2] + 0.272 - abs(u) * 0.03],
      ];
      const r = 0.0125 - abs(u) * 0.002;
      for (let j = 1; j < p.length; j++)
        toes
          .add(capsule(p[j - 1], p[j], r * 0.8, j === p.length - 1 ? r * 0.35 : r * 0.72), undefined, 0.003)
          .add(sphere(p[j - 1], r * 1.12), undefined, 0.003);
    }
    s.layer(TARNISH, { ...o, ...grain }).add(
      band(foot, add(foot, [0, 0.16, 0]), 0.35, 0.082, 0.011, 0.009),
      undefined,
      0,
    );
  }
  return worn('tombTrim-boots', s, [-0.34, 0, -0.26], [0.34, 0.5, 0.29], 4000, 0.006);
}

// ---- Unique pieces

export const MODELS = {
  'tombTrim-helmet': helmetTrim,
  'tombTrim-chest': chestTrim,
  'tombTrim-gloves': glovesTrim,
  'tombTrim-trousers': trousersTrim,
  'tombTrim-boots': bootsTrim,
};
