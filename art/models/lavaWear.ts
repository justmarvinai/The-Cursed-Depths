import type { V3 } from '../../src/shared/rigs.ts';
import { box, capsule, ellipsoid, halfSpace, intersect, place, shape, torus } from '../../src/shared/sdf.ts';
import { add, mix } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { band, beltRing, joints, onOval, SIDES, worn } from '../parts/armour.ts';
import { facets } from '../parts/frost.ts';
import { BASALT, COPPER, CRUST, column, cracks, HOT, SCALED_IRON } from '../parts/lava.ts';

const { abs, cos, PI, sin } = Math;

/** Volcanic glass: black, with an edge that catches every light. */
const OBSIDIAN = material('#1b171d', {
  rough: 0.14,
  metal: 0.35,
  edge: hex('#8f4a2c'),
  wear: 0.5,
  crease: 0.2,
  vary: 0.15,
});
/** Light behind a gap: strong enough to be seen from above, too small to look like a warning. */
const EMBER = vary(HOT, { glow: 0.62 });
// ---- What the smiths of the fire add to every ordinary piece

/** Two horns of volcanic glass, and a band of plates with embers behind it. */
function helmetTrim(): Sculpt {
  const s = new Sculptor();
  const horns = s.layer(OBSIDIAN, { bone: 'head', stiff: true });
  for (const k of SIDES) {
    let at: V3 = [k * 0.132, 1.79, 0.012];
    for (let i = 0; i < 6; i++) {
      const a = i * 0.27;
      const next = add(at, [k * cos(a) * 0.036, sin(a) * 0.046 + 0.004, -0.012 - i * 0.002]);
      horns.add(capsule(at, next, 0.027 - i * 0.0042, 0.0235 - i * 0.0042), undefined, 0.004);
      at = next;
    }
    // A ring around the root of each horn
    s.layer(COPPER, { bone: 'head', stiff: true }).add(
      place(torus([0, 0, 0], 0.028, 0.0085), [k * 0.142, 1.791, 0.011], [0, 0, PI / 2 - 0.2 * k]),
      undefined,
      0,
    );
  }
  const plates = s.layer(SCALED_IRON, { bone: 'head', stiff: true });
  const glow = s.layer(EMBER, { bone: 'head', stiff: true });
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.36;
    const [x, , z] = onOval(a, 0, 0.152, 0.17, 0.006);
    plates.add(
      place(
        intersect(
          facets(0.036, 0.075 - abs(i - 3) * 0.007, 4, i * 1.9),
          box([0, 0.03, 0], [0.027, 0.06, 0.011], 0.004),
        ),
        [x, 1.774, z],
        [-0.14, a, 0],
      ),
      undefined,
      0,
    );
  }
  glow.add(
    intersect(beltRing(1.783, 0.147, 0.166, 0.007, 0.0045, 0.006), halfSpace([0, 0, -1], 0.06)),
    undefined,
    0,
  );
  return worn('lavaTrim-helmet', s, [-0.36, 1.68, -0.16], [0.36, 2.06, 0.23], 2000);
}

/** Basalt grows on both shoulders, with fire between the columns. */
function chestTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const bone = `arm${k > 0 ? 'L' : 'R'}`;
    const rock = s.layer(BASALT, { bone, stiff: true });
    for (const [x, z, r, h, lean, tilt] of [
      [0.262, 0, 0.037, 0.185, 0.3, 0],
      [0.302, 0.056, 0.031, 0.13, 0.62, 0.34],
      [0.3, -0.058, 0.032, 0.145, 0.6, -0.36],
      [0.336, -0.002, 0.034, 0.12, 0.95, 0.04],
      [0.235, 0.062, 0.025, 0.105, 0.14, 0.46],
      [0.232, -0.064, 0.026, 0.115, 0.12, -0.46],
    ])
      rock.add(
        place(
          intersect(column(r, h, h * 40 + k), halfSpace([0, -1, 0], 0.03)),
          [x * k, 1.482, z],
          [tilt, 0, -lean * k],
        ),
        undefined,
        0,
      );
    s.layer(EMBER, { bone, stiff: true }).add(
      ellipsoid([0.284 * k, 1.512, 0], [0.076, 0.042, 0.088]),
      undefined,
      0,
    );
  }
  // A collar of overlapping plates, open in front where the red cloth lies
  const plates = s.layer(SCALED_IRON, { bone: 'chest', stiff: true });
  for (let i = 0; i < 9; i++) {
    const a = PI * 0.4 + (i / 8) * PI * 1.2;
    plates.add(
      place(
        intersect(facets(0.043, 0.105, 4, i * 1.7), box([0, 0.03, 0], [0.034, 0.08, 0.0105], 0.004)),
        [sin(a) * 0.158, 1.488, cos(a) * 0.132 - 0.012],
        [0.34 * cos(a), a, -0.34 * sin(a)],
      ),
      undefined,
      0,
    );
  }
  return worn('lavaTrim-chest', s, [-0.52, 1.36, -0.26], [0.52, 1.74, 0.26], 3000);
}

/** Three blades of glass along each arm, set into hot iron. */
function glovesTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand } = joints(k);
    const bone = `elbow${tag}`;
    s.layer(SCALED_IRON, { bone, stiff: true })
      .add(band(elbow, hand, 0.3, 0.079, 0.0125, 0.0085), undefined, 0)
      .add(band(elbow, hand, 0.44, 0.075, 0.0125, 0.0085), undefined, 0);
    s.layer(EMBER, { bone, stiff: true }).add(band(elbow, hand, 0.37, 0.073, 0.014, 0.006), undefined, 0);
    const glass = s.layer(OBSIDIAN, { bone, stiff: true });
    for (let i = 0; i < 3; i++)
      glass.add(
        place(
          facets(0.019, 0.135 - i * 0.026, 4, i * 3 + k),
          add(mix(elbow, hand, 0.33 + i * 0.17), [0.045 * k, 0.026, -0.006]),
          [-0.1, 0, -(0.62 + i * 0.1) * k],
        ),
        undefined,
        0,
      );
  }
  return worn('lavaTrim-gloves', s, [-0.74, 0.9, -0.16], [0.74, 1.4, 0.16], 2000);
}

/** Lames of scaled iron around the thighs, and splinters on the knees. */
function trousersTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, leg, knee } = joints(k);
    const iron = s.layer(SCALED_IRON, { bone: `leg${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      iron.add(band(leg, knee, 0.42 + i * 0.11, 0.134 - i * 0.004, 0.0165, 0.007), undefined, 0);
    s.layer(EMBER, { bone: `leg${tag}`, stiff: true }).add(
      band(leg, knee, 0.53, 0.1265, 0.05, 0.005),
      undefined,
      0,
    );
    const glass = s.layer(OBSIDIAN, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 3; i++)
      glass.add(
        place(
          facets(0.0185, 0.125 - i * 0.02, 4, i * 5 + k),
          add(knee, [0.045 * k, 0.02 - i * 0.032, 0.03 - i * 0.014]),
          [0.42 - i * 0.24, 0, -(0.62 + i * 0.34) * k],
        ),
        undefined,
        0,
      );
  }
  return worn('lavaTrim-trousers', s, [-0.4, 0.4, -0.2], [0.4, 0.96, 0.26], 2000);
}

/** The boots stood in the lava, and some of it stayed. */
function bootsTrim(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    s.layer(SCALED_IRON, { bone: `knee${tag}`, stiff: true }).add(
      band(knee, foot, 0.36, 0.109, 0.014, 0.0095),
      undefined,
      0,
    );
    const glass = s.layer(OBSIDIAN, { bone: `knee${tag}`, stiff: true });
    const from = mix(knee, foot, 0.36);
    for (let i = 0; i < 5; i++) {
      const a = (-0.5 + i * 0.6) * k;
      glass.add(
        place(
          facets(0.017, 0.105 - abs(i - 2) * 0.012, 4, i * 3 + k),
          [from[0] + sin(a) * 0.112, from[1], from[2] + cos(a) * 0.112],
          [cos(a) * 0.34, 0, -sin(a) * 0.34],
        ),
        undefined,
        0,
      );
    }
    const lump = ellipsoid([foot[0] + 0.012 * k, 0.045, foot[2] + 0.15], [0.083, 0.058, 0.115]);
    const over = halfSpace([0, -1, 0], -0.012);
    s.layer(EMBER, { bone: `foot${tag}`, stiff: true }).add(
      intersect(
        shape((x, y, z) => lump.d(x, y, z) + 0.011, lump.c, lump.r),
        over,
      ),
      undefined,
      0,
    );
    s.layer(CRUST, { bone: `foot${tag}`, stiff: true, ...cracks(0.052, 0.02, 0.16, k * 3) }).add(
      intersect(lump, over),
      undefined,
      0,
    );
  }
  return worn('lavaTrim-boots', s, [-0.34, 0, -0.2], [0.34, 0.5, 0.32], 2500);
}

// ---- Unique pieces

export const MODELS = {
  'lavaTrim-helmet': helmetTrim,
  'lavaTrim-chest': chestTrim,
  'lavaTrim-gloves': glovesTrim,
  'lavaTrim-trousers': trousersTrim,
  'lavaTrim-boots': bootsTrim,
};
