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
  shape,
  shell,
  sphere,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix, mul } from '../lib/body.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  band,
  beltRing,
  faceOpening,
  frontPlate,
  joints,
  leatherGrain,
  legWeights,
  mailFolds,
  onOval,
  pauldron,
  SIDES,
  skirt,
  slab,
  torso,
  worn,
} from '../parts/armour.ts';
import { facets } from '../parts/frost.ts';
import {
  ASH,
  BASALT,
  CHARRED,
  COPPER,
  CRUST,
  column,
  cracks,
  flame,
  HOT,
  SCALED_IRON,
} from '../parts/lava.ts';

/** What the smiths of the Lava Chambers make: trims for every ordinary piece, and five unique ones. */
const { abs, atan2, cos, hypot, max, PI, sin } = Math;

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
/** A flame that belongs to the hero is paler than the fire of the depth. */
const FLAME = material((_x, y, _z) => blend(hex('#ffa838'), hex('#ff2e04'), clamp((y - 1.92) * 9, 0, 1)), {
  rough: 0.8,
  glow: 0.75,
  edge: hex('#ffe9b0'),
  wear: 0.2,
  crease: 0,
  vary: 0.1,
});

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

/** Hands of something that was never alive. They are still warm on the inside. */
function fists(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    const palm = `hand${tag}`;
    // Fire first, then a crust with gaps in it
    const inner = s.layer(EMBER, { bone, stiff: true });
    inner.add(capsule(mix(elbow, hand, 0.12), mix(elbow, hand, 0.92), 0.078, 0.082), undefined, 0);
    const crust = s.layer(CRUST, { bone, stiff: true, ...cracks(0.07, 0.024, 0.15, k * 5) });
    crust.add(capsule(mix(elbow, hand, 0.12), mix(elbow, hand, 0.92), 0.093, 0.099), undefined, 0);
    const rock = s.layer(BASALT, { bone, stiff: true });
    for (let i = 0; i < 5; i++) {
      const a = -1.1 + i * 0.55;
      const at = mix(elbow, hand, 0.3 + (i % 2) * 0.12);
      rock.add(
        place(
          intersect(column(0.031, 0.105 + (i % 2) * 0.035, i * 2.3 + k), halfSpace([0, -1, 0], 0.04)),
          add(at, [cos(a) * 0.076 * k, 0.02, sin(a) * 0.084]),
          [sin(a) * 0.5, 0, -cos(a) * 0.62 * k],
        ),
        undefined,
        0,
      );
    }
    const hot = s.layer(EMBER, { bone: palm, stiff: true });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.36, [k, 0, 0])) hot.add(f, undefined, 0.008);
    const stone = s.layer(CRUST, { bone: palm, stiff: true, ...cracks(0.036, 0.017, 0.17, k * 9) });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.36, [k, 0, 0]))
      stone.add(
        shape((x, y, z) => f.d(x, y, z) - 0.0115, f.c, f.r + 0.012),
        undefined,
        0.006,
      );
    // Knuckles like cobblestones
    const knuckles = s.layer(BASALT, { bone: palm, stiff: true });
    for (let i = 0; i < 4; i++) {
      const g = 0.06 - i * 0.039;
      const at = add(add(hand, mul(down, 0.102)), [0.036 * k, g * 0.28, g]);
      knuckles.add(
        place(box([0, 0, 0], [0.023, 0.022, 0.0175], 0.007), at, [i * 0.6, 0.3 * i, 0.4 * k]),
        undefined,
        0,
      );
    }
  }
  return worn('colossus-fists', s, [-0.78, 0.76, -0.2], [0.78, 1.36, 0.24], 8200);
}

/** Black, with spots like embers. The scales lie as they did on the beast. */
function hide(): Sculpt {
  const s = new Sculptor();
  const spots = (x: number, y: number, z: number): number =>
    smoothstep(0.27, 0.33, noise3(x * 11 + 3, y * 9, z * 11) + noise3(x * 25, y * 25, z * 25) * 0.14);
  const skin = material(
    (x: number, y: number, z: number): Rgb =>
      blend(blend(hex('#17131a'), hex('#2f2830'), clamp(y - 0.8, 0, 1)), hex('#f08a1e'), spots(x, y, z)),
    {
      rough: 0.32,
      metal: 0.05,
      detail: 'leather',
      edge: hex('#6d4a3c'),
      wear: 0.3,
      crease: 0.8,
      vary: 0.2,
      glow: 0.012,
    },
  );
  // Scales in rows, each row moved by half a scale
  const scales = (x: number, y: number, z: number): number => {
    const a = atan2(x, z) * 7;
    const row = y * 34;
    const n = Math.floor(row);
    const f = row - n;
    const g = (((a + (n % 2) * 0.5) % 1) + 1) % 1;
    const edge = hypot((g - 0.5) * 1.5, f - 0.95);
    return smoothstep(0.62, 0.92, edge) * 0.004 + (1 - f) * 0.0012;
  };
  const coat = s.layer(skin, { relief: scales, reliefMax: 0.01 });
  for (const t of torso(0.02)) coat.add(t.shape, t.bone, t.k);
  s.layer(skin, { weights: legWeights(0.82), relief: scales, reliefMax: 0.01 }).add(
    skirt(0.79, 1.08),
    undefined,
    0,
  );
  // The belly is pale and smooth
  const pale = vary(M.leather, { color: hex('#b0683a'), edge: hex('#f3c08a'), rough: 0.45 });
  const belly = s.layer(pale, { bone: 'spine', stiff: true });
  for (let i = 0; i < 6; i++) {
    const y = 1.07 + i * 0.047;
    belly.add(
      intersect(
        shell(ellipsoid([0, 1.22, 0.004], [0.2, 0.29, 0.172 + max(0, i - 2) * 0.004]), 0.0085),
        box([0, y, 0.2], [0.072 - abs(i - 2.5) * 0.006, 0.0205, 0.2], 0.006),
      ),
      undefined,
      0,
    );
  }
  // A crest of spines from the neck down the back
  const spines = s.layer(OBSIDIAN, { bone: 'chest', stiff: true });
  for (let i = 0; i < 6; i++) {
    const h = 0.135 - i * 0.014;
    spines.add(
      place(
        facets(0.021, h, 4, i * 2.1),
        [0, 1.5 - i * 0.052, -0.148 - (i < 2 ? -0.02 : 0)],
        [-1.05 - i * 0.07, 0, 0],
      ),
      undefined,
      0,
    );
  }
  // Its head sleeps on the left shoulder, its paw holds the right one.
  const cap = pauldron(-1, 0.98, 3, 1);
  s.layer(skin, { bone: 'armR', stiff: true, relief: leatherGrain, reliefMax: 0.004 }).add(
    cap.plate,
    undefined,
    0,
  );
  s.layer(COPPER, { bone: 'armR', stiff: true }).add(cap.rim, undefined, 0);
  const head = s.layer(skin, {
    bone: 'armL',
    stiff: true,
    relief: (x, y, z) => noise3(x * 42, y * 42, z * 42) * 0.004,
    reliefMax: 0.005,
  });
  head
    .add(ellipsoid([0.262, 1.535, 0], [0.1, 0.062, 0.1]), undefined, 0)
    .add(ellipsoid([0.325, 1.505, 0.05], [0.062, 0.042, 0.07]), undefined, 0.03)
    .add(ellipsoid([0.355, 1.485, 0.095], [0.045, 0.03, 0.045]), undefined, 0.02)
    .add(sphere([0.252, 1.578, 0.064], 0.026), undefined, 0.012)
    .add(sphere([0.34, 1.56, -0.004], 0.026), undefined, 0.012);
  s.layer(EMBER, { bone: 'armL', stiff: true })
    .add(ellipsoid([0.256, 1.587, 0.08], [0.017, 0.007, 0.012]), undefined, 0)
    .add(ellipsoid([0.357, 1.569, 0.008], [0.012, 0.007, 0.017]), undefined, 0);
  s.layer(COPPER, { bone: 'spine', stiff: true })
    .add(beltRing(1.035, 0.2, 0.163, 0.018, 0.0075, 0.003), undefined, 0)
    .add(slab([0, 1.035, 0.176], [0.036, 0.029, 0.008], [0, 0, 0], 0.008), undefined, 0);
  return worn('salamander-hide', s, [-0.46, 0.73, -0.36], [0.48, 1.68, 0.3], 8600);
}

/** The soles burned away. What is left is charred leather, bandages and something that still glows. */
function ashwalkers(): Sculpt {
  const s = new Sculptor();
  const charred = vary(CHARRED, { color: hex('#2a211d'), edge: hex('#8d6d58'), detail: 'leather' });
  const wraps = vary(M.rags, {
    color: hex('#6e655c'),
    edge: hex('#b9aa98'),
    wear: 0.5,
    crease: 0.85,
    vary: 0.45,
  });
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const b = boot(foot, k, 1.13);
    const upper = s.layer(charred, {
      relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 2) * 0.006 + leatherGrain(x, y, z),
      reliefMax: 0.009,
    });
    upper.add(capsule(mix(knee, foot, 0.4), add(foot, [0, 0.03, 0]), 0.094, 0.071), `knee${tag}`, 0.02);
    for (const u of b.upper) upper.add(u, `foot${tag}`, 0.03);
    // The front is burnt open. Toes of ember look out.
    upper.cut(
      shape(
        (x, y, z) => {
          const d = z - (foot[2] + 0.205) + noise3(x * 40, y * 40, z * 40) * 0.016 + (y - 0.05) * 0.5;
          return -d;
        },
        [foot[0], 0.05, foot[2] + 0.26],
        0.1,
      ),
    );
    const toes = s.layer(EMBER, { bone: `foot${tag}`, stiff: true });
    for (let i = 0; i < 4; i++)
      toes.add(
        capsule(
          [foot[0] + (0.044 - i * 0.026) * k + 0.014 * k, 0.034, foot[2] + 0.16],
          [foot[0] + (0.046 - i * 0.027) * k + 0.016 * k, 0.029, foot[2] + 0.23 - i * 0.008],
          0.0165,
          0.0135,
        ),
        undefined,
        0.003,
      );
    toes.add(intersect(b.sole[0], box([foot[0], 0.014, 0.05], [0.2, 0.0085, 0.4], 0.004)), undefined, 0);
    const wrap = s.layer(wraps, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 6; i++)
      wrap.add(
        place(
          band([0, 0.1, 0], [0, -0.1, 0], 0.5, 0.0975 - i * 0.0042, 0.0135, 0.0065),
          mix(knee, foot, 0.46 + i * 0.085),
          [0.12 - (i % 3) * 0.13, 0, (i % 2 ? 0.16 : -0.12) * k],
        ),
        undefined,
        0,
      );
    // Loose ends that smoulder
    for (let i = 0; i < 3; i++) {
      const a = (0.6 + i * 0.9) * k;
      const from: V3 = [
        knee[0] * 0.55 + foot[0] * 0.45 + sin(a) * 0.1,
        0.32 - i * 0.05,
        foot[2] + cos(a) * 0.1 - 0.01,
      ];
      const to = add(from, [sin(a) * 0.05, -0.1 - i * 0.014, cos(a) * 0.05 - 0.03]);
      wrap.add(capsule(from, to, 0.0105, 0.0055), undefined, 0);
      toes.add(sphere(to, 0.0085), `knee${tag}`, 0);
    }
    s.layer(SCALED_IRON, { bone: `knee${tag}`, stiff: true }).add(
      band(knee, foot, 0.38, 0.106, 0.015, 0.009),
      undefined,
      0,
    );
    s.layer(ASH, {
      bone: `foot${tag}`,
      stiff: true,
      relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 2) * 0.007,
      reliefMax: 0.009,
    }).add(ellipsoid([foot[0] + 0.012 * k, 0.103, foot[2] + 0.1], [0.044, 0.014, 0.056]), undefined, 0);
  }
  return worn('ashwalkers', s, [-0.34, -0.02, -0.18], [0.34, 0.48, 0.32], 6600);
}

/** Seven points of black iron, and a small flame on every one of them. */
function crown(): Sculpt {
  const s = new Sculptor();
  const coif = ellipsoid([0, 1.71, 0.008], [0.13, 0.17, 0.148]);
  s.layer(
    vary(M.darkSteel, {
      color: hex('#3d3835'),
      edge: hex('#a5836a'),
      rough: 0.5,
      detail: 'mail',
      crease: 0.9,
    }),
    {
      relief: mailFolds,
      reliefMax: 0.004,
      weights: (_x, y) => [
        ['head', smoothstep(1.55, 1.63, y)],
        ['chest', 1 - smoothstep(1.55, 1.63, y)],
      ],
    },
  )
    .add(shell(coif, 0.01), undefined, 0)
    .add(shell(capsule([0, 1.64, 0], [0, 1.54, -0.004], 0.118, 0.142), 0.01), undefined, 0.02)
    .cut(faceOpening)
    .cut(halfSpace([0, 1, 0], 1.54));
  const iron = vary(M.gold, { color: hex('#5a3a1c'), edge: hex('#f0b060'), rough: 0.38, wear: 0.8 });
  const ring = s.layer(iron, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) =>
      -max(0, 1 - abs(sin(atan2(x, z) * 14)) * 3) * 0.0025 * smoothstep(0.016, 0.01, abs(y - 1.79)),
    reliefMax: 0.004,
  });
  ring
    .add(beltRing(1.79, 0.152, 0.17, 0.023, 0.0095, 0.006), undefined, 0)
    .add(beltRing(1.766, 0.153, 0.171, 0.005, 0.013, 0.006), undefined, 0)
    .add(beltRing(1.814, 0.153, 0.171, 0.005, 0.013, 0.006), undefined, 0);
  const coals = s.layer(EMBER, { bone: 'head', stiff: true });
  const fire = s.layer(FLAME, { bone: 'head', stiff: true });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const h = i === 0 ? 0.15 : i === 1 || i === 6 ? 0.125 : 0.1;
    const [x, , z] = onOval(a, 0, 0.152, 0.17, 0.006);
    const out: V3 = [sin(a) * 0.022, h, cos(a) * 0.022];
    ring.add(
      place(
        intersect(facets(0.027, h, 4, i * 1.3), box([0, 0.06, 0], [0.03, 0.12, 0.012], 0.003)),
        [x, 1.8, z],
        [0.16 * cos(a), a, -0.16 * sin(a)],
      ),
      undefined,
      0,
    );
    coals.add(sphere([x * 1.06, 1.79, (z - 0.006) * 1.06 + 0.006], 0.0125), undefined, 0);
    fire.add(
      place(flame(0.0195, 0.115 + (i % 3) * 0.02, i * 2.1), add([x, 1.795, z], out), [
        0.06 * cos(a),
        i,
        -0.06 * sin(a),
      ]),
      undefined,
      0,
    );
  }
  return worn('crown-of-cinders', s, [-0.21, 1.52, -0.22], [0.21, 2.15, 0.23], 5600);
}

/** Slag ran down over the iron and set. Nobody ever got it off again. */
function greaves(): Sculpt {
  const s = new Sculptor();
  const slag = vary(CRUST, { rough: 0.38, metal: 0.25, edge: hex('#c98a5c') });
  for (const k of SIDES) {
    const { tag, leg, knee, foot } = joints(k);
    const cloth = vary(M.darkLeather, { color: hex('#241c19'), edge: hex('#7b5f4d') });
    const upper = s.layer(cloth, { relief: leatherGrain, reliefMax: 0.004 });
    for (const l of limb(leg, knee, 0.12, 0.114, 0.081, [0.008 * k, 0, 0.012]))
      upper.add(l, `leg${tag}`, 0.05);
    const lower = s.layer(cloth, { relief: leatherGrain, reliefMax: 0.004 });
    for (const l of limb(knee, foot, 0.08, 0.087, 0.061, [0, 0, -0.018])) lower.add(l, `knee${tag}`, 0.03);
    // Thigh: a plate with a thick crust, fire in its cracks, and drops along the lower edge
    const [top, low] = [mix(leg, knee, 0.24), mix(leg, knee, 0.76)];
    s.layer(EMBER, { bone: `leg${tag}`, stiff: true }).add(
      frontPlate(top, low, 0.131, 0.108, 0.008, 0.05),
      undefined,
      0,
    );
    s.layer(slag, { bone: `leg${tag}`, stiff: true, ...cracks(0.085, 0.022, 0.13, k * 7) }).add(
      frontPlate(top, low, 0.142, 0.119, 0.0135, 0.05),
      undefined,
      0,
    );
    const drops = s.layer(slag, { bone: `leg${tag}`, stiff: true });
    for (let i = 0; i < 6; i++) {
      const a = (-0.9 + i * 0.42) * 1.0;
      const from: V3 = [low[0] + sin(a) * 0.122, low[1] - 0.05, low[2] + cos(a) * 0.122];
      const long = 0.035 + ((i * 7) % 4) * 0.014;
      drops
        .add(capsule(from, add(from, [0, -long, 0.004]), 0.0145, 0.0085), undefined, 0.008)
        .add(sphere(add(from, [0, -long - 0.004, 0.004]), 0.0125), undefined, 0.006);
    }
    // Hip: a lump on the outside
    const lump = ellipsoid(add(leg, [0.098 * k, -0.03, 0.01]), [0.062, 0.1, 0.1]);
    s.layer(slag, {
      bone: `leg${tag}`,
      stiff: true,
      relief: (x, y, z) => fbm(x * 17, y * 17, z * 17, 3) * 0.02,
      reliefMax: 0.022,
    }).add(lump, undefined, 0);
    s.layer(SCALED_IRON, { bone: `knee${tag}`, stiff: true })
      .add(ellipsoid(add(knee, [0, 0.008, 0.045]), [0.078, 0.086, 0.06]), undefined, 0)
      .add(
        capsule(add(knee, [0, 0.058, 0.09]), add(knee, [0, -0.055, 0.096]), 0.015, 0.009),
        undefined,
        0.012,
      );
    const shin: [V3, V3] = [mix(knee, foot, 0.22), mix(knee, foot, 0.72)];
    s.layer(EMBER, { bone: `knee${tag}`, stiff: true }).add(
      frontPlate(...shin, 0.094, 0.078, 0.007, 0.03),
      undefined,
      0,
    );
    s.layer(slag, { bone: `knee${tag}`, stiff: true, ...cracks(0.066, 0.018, 0.14, k * 11) }).add(
      frontPlate(...shin, 0.104, 0.088, 0.012, 0.03),
      undefined,
      0,
    );
  }
  return worn('slag-greaves', s, [-0.36, 0.1, -0.18], [0.36, 1.06, 0.24], 8200);
}

export const MODELS = {
  'lavaTrim-helmet': helmetTrim,
  'lavaTrim-chest': chestTrim,
  'lavaTrim-gloves': glovesTrim,
  'lavaTrim-trousers': trousersTrim,
  'lavaTrim-boots': bootsTrim,
  'colossus-fists': fists,
  'salamander-hide': hide,
  ashwalkers,
  'crown-of-cinders': crown,
  'slag-greaves': greaves,
};
