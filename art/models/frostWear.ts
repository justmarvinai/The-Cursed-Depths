import { fbm, noise3 } from '../../src/shared/noise.ts';

import { ellipsoid, place, shape } from '../../src/shared/sdf.ts';
import { add, mix } from '../lib/body.ts';

import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { band, joints, SIDES, worn } from '../parts/armour.ts';
import { facets, icicle, LIT_ICE, SNOW, WHITE_FUR } from '../parts/frost.ts';

/** Unique pieces of the Frost Caverns that the hero wears. */
const { abs, cos, hypot, max, PI, sin } = Math;

// ---- What the craftsmen of the ice add to every ordinary piece. It fits over leather, chain and plate.

/** Long thick locks: thin ones would get lost on a piece this small. */
const FUR = (x: number, y: number, z: number): number => {
  const lock = abs(sin((x * 1.1 + z) * 46 + noise3(x * 9, y * 9, z * 9) * 3.4));
  return (lock ** 0.6 - 0.5) * 0.013 + noise3(x * 17, y * 8, z * 17) * 0.009;
};
const fur = (s: Sculptor, bone: string) =>
  s.layer(WHITE_FUR, { bone, stiff: true, relief: FUR, reliefMax: 0.017 });

/** A band of fur around the brow and a crest of small crystals. */
function helmetTrim(): Sculpt {
  const s = new Sculptor();
  fur(s, 'head').add(
    shape(
      (x, y, z) => {
        // Lower at the back, where it keeps the neck warm
        const level = 1.79 - max(0, -z) * 0.42;
        const r = (hypot(x / 0.157, (z - 0.006) / 0.177) - 1) * 0.155;
        return hypot(max(abs(r) - 0.008, 0), max(abs(y - level) - 0.014, 0)) - 0.017;
      },
      [0, 1.75, 0],
      0.26,
    ),
    undefined,
    0,
  );
  const ice = s.layer(LIT_ICE, { bone: 'head', stiff: true });
  for (let i = 0; i < 6; i++) {
    const a = -0.5 + i * 0.34;
    const h = 0.12 - abs(i - 2) * 0.016;
    ice.add(
      place(
        facets(0.017, h, 5, i * 2.7),
        [i % 2 ? 0.012 : -0.012, 1.735 + cos(a) * 0.13, -sin(a) * 0.13],
        [-a, 0, i % 2 ? -0.16 : 0.16],
      ),
      undefined,
      0,
    );
  }
  return worn('frostTrim-helmet', s, [-0.2, 1.6, -0.24], [0.2, 2.02, 0.22], 1900);
}

/** A collar of white fur, and ice on both shoulders. */
function chestTrim(): Sculpt {
  const s = new Sculptor();
  fur(s, 'chest').add(
    shape(
      (x, y, z) => {
        const r = hypot(x / 1.36, (z + 0.012) / 1.04);
        const fall = 1.532 - max(0, r - 0.13) * 0.95 + (z < 0 ? 0.014 : -0.05 * Math.min(1, z / 0.1));
        // Open in front, where the red cloth lies
        return max(
          hypot(max(abs(r - 0.156) - 0.03, 0), y - fall) - 0.034,
          z - 0.045 - max(0, abs(x) - 0.15) * 1.4,
        );
      },
      [0, 1.5, 0],
      0.34,
    ),
    undefined,
    0,
  );
  for (const k of SIDES) {
    const bone = `arm${k > 0 ? 'L' : 'R'}`;
    const ice = s.layer(LIT_ICE, { bone, stiff: true });
    for (const [x, y, z, h, lean, tilt] of [
      [0.272, 1.5, 0, 0.21, 0.42, 0],
      [0.31, 1.49, 0.05, 0.165, 0.78, 0.36],
      [0.305, 1.49, -0.055, 0.175, 0.74, -0.42],
      [0.345, 1.46, 0, 0.145, 1.16, 0.06],
    ])
      ice.add(place(facets(0.028, h, 5, h * 80 + k), [x * k, y, z], [tilt, 0, -lean * k]), undefined, 0);
  }
  return worn('frostTrim-chest', s, [-0.5, 1.34, -0.3], [0.5, 1.74, 0.28], 3000);
}

/** Cuffs of fur and a row of splinters along the arm. */
function glovesTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand } = joints(k);
    const bone = `elbow${tag}`;
    fur(s, bone).add(band(elbow, hand, 0.3, 0.08, 0.026, 0.017), undefined, 0);
    const ice = s.layer(LIT_ICE, { bone, stiff: true });
    for (let i = 0; i < 3; i++)
      ice.add(
        place(
          facets(0.0155, 0.115 - i * 0.02, 5, i * 3 + k),
          add(mix(elbow, hand, 0.42 + i * 0.17), [0.03 * k, 0.02, 0]),
          [0.12 * (i - 1), 0, -(1.05 + i * 0.08) * k],
        ),
        undefined,
        0,
      );
  }
  return worn('frostTrim-gloves', s, [-0.72, 0.9, -0.16], [0.72, 1.36, 0.16], 2000);
}

/** Fur around the thighs. */
function trousersTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee } = joints(k);
    fur(s, `leg${tag}`).add(band(leg, knee, 0.6, 0.128, 0.026, 0.018), undefined, 0);
    const ice = s.layer(LIT_ICE, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      ice.add(
        place(
          facets(0.0165, 0.12 - i * 0.018, 5, i * 5 + k),
          add(knee, [0.05 * k, 0.012 - i * 0.03, 0.022 - i * 0.012]),
          [0.3 - i * 0.2, 0, -(0.8 + i * 0.32) * k],
        ),
        undefined,
        0,
      );
  }
  return worn('frostTrim-trousers', s, [-0.4, 0.4, -0.2], [0.4, 0.94, 0.24], 2000);
}

/** A roll of fur above the boot, icicles and snow. */
function bootsTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    fur(s, `knee${tag}`).add(band(knee, foot, 0.36, 0.114, 0.032, 0.019), undefined, 0);
    const ice = s.layer(LIT_ICE, { bone: `knee${tag}`, stiff: true });
    const from = mix(knee, foot, 0.44);
    for (let i = 0; i < 5; i++) {
      const a = (-0.4 + i * 0.55) * k;
      ice.add(
        place(
          icicle(0.0125, 0.1 + (i % 2) * 0.045, i * 3 + k),
          [from[0] + sin(a) * 0.112, from[1], from[2] + cos(a) * 0.112],
          [PI, 0, 0],
        ),
        undefined,
        0,
      );
    }
    s.layer(SNOW, {
      bone: `foot${tag}`,
      stiff: true,
      relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 2) * 0.008,
      reliefMax: 0.01,
    }).add(ellipsoid([foot[0] + 0.012 * k, 0.092, foot[2] + 0.17], [0.05, 0.015, 0.055]), undefined, 0);
  }
  return worn('frostTrim-boots', s, [-0.33, 0, -0.2], [0.33, 0.46, 0.32], 2300);
}

export const MODELS = {
  'frostTrim-helmet': helmetTrim,
  'frostTrim-chest': chestTrim,
  'frostTrim-gloves': glovesTrim,
  'frostTrim-trousers': trousersTrim,
  'frostTrim-boots': bootsTrim,
};
