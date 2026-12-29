import { fbm } from '../../src/shared/noise.ts';
import type { V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, halfSpace, intersect, place, type Shape, sphere } from '../../src/shared/sdf.ts';
import { add, cross, mix, mul, sub, unit } from '../lib/body.ts';
import { vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { band, beltRing, joints, onOval, SIDES, worn } from '../parts/armour.ts';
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
  ROOT,
  STALK,
  THORN,
  VINE,
} from '../parts/jungle.ts';

const { abs, atan2, cos, max, PI, sin } = Math;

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

export const MODELS = {
  'jungleTrim-helmet': helmetTrim,
  'jungleTrim-chest': chestTrim,
  'jungleTrim-gloves': glovesTrim,
  'jungleTrim-trousers': trousersTrim,
  'jungleTrim-boots': bootsTrim,
};
