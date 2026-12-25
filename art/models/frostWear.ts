import { smoothstep } from '../../src/shared/math.ts';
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
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { add, boot, fist, limb, mix, mul } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import {
  around,
  band,
  buckle,
  frontPlate,
  joints,
  leatherGrain,
  pauldron,
  plateShape,
  SIDES,
  slab,
  worn,
} from '../parts/armour.ts';
import { DARK_ICE, facets, ICE, icicle, LIT_ICE, SNOW, strands, WHITE_FUR } from '../parts/frost.ts';

/** Unique pieces of the Frost Caverns that the hero wears. */
const { abs, cos, hypot, max, PI, sin } = Math;

const SEAL = vary(M.leather, { color: hex('#3d4854'), edge: hex('#a9bccb') });
const ROPE = vary(M.sackcloth, { color: hex('#a48f66') });
const COLD_STEEL = vary(M.steel, { color: hex('#93a7b5'), edge: hex('#f2fbff') });

/** Lund's boots: sealskin, white fur and iron teeth under the sole. */
function cleats(): Sculpt {
  const s = new Sculptor();
  for (const k of SIDES) {
    const { tag, knee, foot } = joints(k);
    const b = boot(foot, k, 1.14);
    const upper = s.layer(SEAL, {
      relief: (x, y, z) => sin(y * 88 + z * 24) * 0.0022 * smoothstep(0.04, 0.12, y) + leatherGrain(x, y, z),
      reliefMax: 0.006,
    });
    upper.add(capsule(mix(knee, foot, 0.4), add(foot, [0, 0.03, 0]), 0.097, 0.074), `knee${tag}`, 0.02);
    for (const u of b.upper) upper.add(u, `foot${tag}`, 0.03);
    // A thick roll of fur below the knee
    const fur = strands(0.024, 70);
    s.layer(WHITE_FUR, { bone: `knee${tag}`, stiff: true, relief: fur, reliefMax: 0.03 }).add(
      band(knee, foot, 0.4, 0.106, 0.036, 0.022),
      undefined,
      0,
    );
    // Rope, wound around the shin again and again
    const rope = s.layer(ROPE, { bone: `knee${tag}`, stiff: true });
    for (let i = 0; i < 5; i++)
      rope.add(
        place(torus([0, 0, 0], 0.088 - i * 0.0025, 0.0085), mix(knee, foot, 0.6 + i * 0.062), [
          0.1 - i * 0.05,
          0,
          0.12 * k * (i % 2 ? 1 : -1),
        ]),
        undefined,
        0,
      );
    s.layer(M.darkLeather, { bone: `foot${tag}`, stiff: true }).add(
      intersect(b.sole[0], box([foot[0], 0.024, 0.05], [0.2, 0.02, 0.4], 0.004)),
      undefined,
      0,
    );
    // The iron frame and its teeth. Two of them point forwards, for walls of ice.
    const iron = s.layer(COLD_STEEL, { bone: `foot${tag}`, stiff: true });
    const teeth: V3[] = [];
    for (const [x, z] of [
      [0.058, -0.03],
      [0.062, 0.05],
      [0.062, 0.12],
      [0.05, 0.185],
    ])
      for (const side of SIDES) teeth.push([foot[0] + x * side + 0.012 * k, 0.03, foot[2] + z]);
    for (const at of teeth)
      iron
        .add(capsule(at, add(at, [0, -0.045, 0]), 0.0115, 0.002), undefined, 0)
        .add(capsule(at, add(at, [0, 0.035, 0]), 0.009, 0.007), undefined, 0.004);
    for (const side of SIDES)
      iron
        .add(
          capsule(
            [foot[0] + 0.03 * side + 0.014 * k, 0.034, foot[2] + 0.215],
            [foot[0] + 0.038 * side + 0.016 * k, 0.022, foot[2] + 0.305],
            0.0135,
            0.002,
          ),
          undefined,
          0,
        )
        .add(
          capsule(
            [foot[0] + 0.062 * side + 0.006 * k, 0.036, foot[2] - 0.05],
            [foot[0] + 0.056 * side + 0.014 * k, 0.036, foot[2] + 0.2],
            0.0085,
          ),
          undefined,
          0,
        );
    s.layer(M.leather, { bone: `foot${tag}`, stiff: true })
      .add(
        place(torus([0, 0, 0], 0.074, 0.0095), add(foot, [0.008 * k, -0.012, 0.075]), [1.15, 0, 0]),
        undefined,
        0,
      )
      .add(
        place(torus([0, 0, 0], 0.069, 0.0095), add(foot, [0.012 * k, -0.034, 0.142]), [1.35, 0, 0]),
        undefined,
        0,
      );
    iron
      .add(buckle(add(foot, [0.074 * k, 0.02, 0.066]), [0, 1.2 * k, 0], 1.15), undefined, 0)
      .add(buckle(add(foot, [0.068 * k, -0.012, 0.132]), [0, 1.2 * k, 0], 1.05), undefined, 0);
    s.layer(SNOW, {
      bone: `foot${tag}`,
      stiff: true,
      relief: (x, y, z) => fbm(x * 24, y * 24, z * 24, 2) * 0.008,
      reliefMax: 0.01,
    }).add(ellipsoid([foot[0] + 0.016 * k, 0.092, foot[2] + 0.19], [0.042, 0.014, 0.04]), undefined, 0);
  }
  return worn('lunds-cleats', s, [-0.33, -0.03, -0.18], [0.33, 0.48, 0.34], 6600);
}

/** Skin that belonged to somebody else. Ice grows out of the knuckles. */
function gloves(): Sculpt {
  const s = new Sculptor();
  const pale = vary(M.leather, { color: hex('#a9a6a0'), edge: hex('#eceae2'), rough: 0.62 });
  const thread = vary(M.black, { color: hex('#231d26'), rough: 0.8 });
  for (const k of SIDES) {
    const { tag, elbow, hand, down } = joints(k);
    const bone = `elbow${tag}`;
    const glove = s.layer(pale, { bone: `hand${tag}`, stiff: true, relief: leatherGrain, reliefMax: 0.004 });
    for (const f of fist(hand, down, [0, 0.28, 1], 1.13, [k, 0, 0])) glove.add(f, undefined, 0.008);
    s.layer(pale, {
      bone,
      stiff: true,
      relief: (x, y, z) => leatherGrain(x, y, z) + noise3(x * 30, y * 9, z * 30) * 0.004,
      reliefMax: 0.009,
    })
      .add(
        shell(capsule(mix(elbow, hand, 0.14), mix(elbow, hand, 0.97), 0.069, 0.0585), 0.0085),
        undefined,
        0,
      )
      // The upper edge was torn, not cut
      .cut(
        shape(
          (x, y, z) => {
            const [angle, along] = around(elbow, hand)(x, y, z);
            return along - 0.045 - sin(angle * 5) * 0.012 - sin(angle * 11 + 1) * 0.007;
          },
          elbow,
          0.14,
        ),
      );
    // One long seam with crossed stitches
    const at = around(elbow, hand);
    s.layer(thread, { bone, stiff: true }).add(
      shape(
        (x, y, z) => {
          const [angle, along] = at(x, y, z);
          const ring = capsule(mix(elbow, hand, 0.14), mix(elbow, hand, 0.97), 0.079, 0.0685).d(x, y, z);
          const step = ((along * 42) % 1) - 0.5;
          const stitch = abs(angle - k * 0.7 - step * 0.5) * 0.06 - 0.003;
          const seam = abs(angle - k * 0.7) * 0.06 - 0.0025;
          const cross = max(stitch, abs(angle - k * 0.7) * 0.06 - 0.016);
          return max(abs(ring) - 0.0045, Math.min(seam, cross), abs(along - 0.16) - 0.09);
        },
        mix(elbow, hand, 0.55),
        0.2,
      ),
      undefined,
      0,
    );
    s.layer(thread, { bone, stiff: true })
      .add(band(elbow, hand, 0.9, 0.066, 0.006, 0.005), undefined, 0)
      .add(band(elbow, hand, 0.84, 0.067, 0.004, 0.004), undefined, 0);
    const ice = s.layer(LIT_ICE, { bone: `hand${tag}`, stiff: true });
    for (let i = 0; i < 4; i++) {
      const g = 0.05 - i * 0.031;
      const root = add(add(hand, mul(down, 0.08)), [0.026 * k, g * 0.28, g]);
      const long = 0.062 - abs(i - 1.4) * 0.012;
      ice
        .add(
          place(facets(0.0135, long, 5, i * 2 + k), root, [0.15 * (i - 1.5), 0, k > 0 ? -2.2 : 2.2]),
          undefined,
          0,
        )
        .add(
          place(facets(0.009, long * 0.62, 5, i * 3 + k), add(root, [0.004 * k, 0.012, 0.008]), [
            0.2 * (i - 1.5),
            0,
            k > 0 ? -1.5 : 1.5,
          ]),
          undefined,
          0,
        );
    }
    // Frost creeps up from the fingers.
    const rime = s.layer(ICE, { bone, stiff: true });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      const from = mix(elbow, hand, 0.93);
      const side: V3 = [cos(a) * 0.062, sin(a) * 0.024, sin(a) * 0.06];
      rime.add(
        capsule(add(from, side), add(mix(elbow, hand, 0.66 + (i % 3) * 0.06), mul(side, 1.12)), 0.008, 0.002),
        undefined,
        0,
      );
    }
  }
  return worn('pale-gloves', s, [-0.72, 0.8, -0.16], [0.72, 1.28, 0.2], 6400);
}

/** Layers of silk, tougher than leather, and plates from the legs of the spider that wove it. */
function silkwalkers(): Sculpt {
  const s = new Sculptor();
  const silk = vary(M.rags, {
    color: hex('#aebbc6'),
    edge: hex('#f3f9ff'),
    wear: 0.6,
    crease: 0.8,
    vary: 0.3,
  });
  const shellHide = vary(M.darkLeather, { color: hex('#28303e'), edge: hex('#8fb2cc'), rough: 0.3 });
  for (const k of SIDES) {
    const { tag, leg, knee, foot } = joints(k);
    // Bands of silk that were wound around the leg
    const wound = (from: V3, to: V3, turns: number) => {
      const at = around(from, to);
      return (x: number, y: number, z: number): number => {
        const [angle, along] = at(x, y, z);
        const t = (((along * turns + (angle / (PI * 2)) * k) % 1) + 1) % 1;
        return (t ** 0.6 - 0.5) * 0.013 + noise3(x * 40, y * 12, z * 40) * 0.0025;
      };
    };
    const upper = s.layer(silk, { relief: wound(leg, knee, 15), reliefMax: 0.011 });
    for (const l of limb(leg, knee, 0.121, 0.116, 0.082, [0.008 * k, 0, 0.012]))
      upper.add(l, `leg${tag}`, 0.05);
    const lower = s.layer(silk, { relief: wound(knee, foot, 17), reliefMax: 0.011 });
    for (const l of limb(knee, foot, 0.08, 0.088, 0.061, [0, 0, -0.018])) lower.add(l, `knee${tag}`, 0.03);
    // Plates of chitin on the outside of the thigh, one below the other
    const plates = s.layer(shellHide, { bone: `leg${tag}`, stiff: true });
    for (let i = 0; i < 3; i++) {
      const c = mix(leg, knee, 0.26 + i * 0.2);
      plates.add(
        intersect(
          shell(ellipsoid(add(c, [0.022 * k, 0, 0.004]), [0.122 - i * 0.008, 0.1, 0.13 - i * 0.008]), 0.0085),
          intersect(
            halfSpace([-k, 0.35, -0.2], -abs(c[0]) - 0.035 + 0.35 * c[1] - i * 0.002),
            box(add(c, [0.1 * k, 0, 0]), [0.12, 0.055, 0.12], 0.02),
          ),
        ),
        undefined,
        0,
      );
      plates.add(
        capsule(
          add(c, [0.138 * k, 0.03, 0.01]),
          add(c, [(0.186 - i * 0.008) * k, -0.03, 0.006]),
          0.0125,
          0.0015,
        ),
        undefined,
        0.006,
      );
    }
    s.layer(shellHide, { bone: `knee${tag}`, stiff: true })
      .add(ellipsoid(add(knee, [0, 0.008, 0.044]), [0.072, 0.083, 0.054]), undefined, 0)
      .add(capsule(add(knee, [0, 0.03, 0.09]), add(knee, [0, 0.074, 0.142]), 0.017, 0.0015), undefined, 0.014)
      .add(frontPlate(mix(knee, foot, 0.2), mix(knee, foot, 0.62), 0.1, 0.086, 0.008, 0.03), undefined, 0);
    // Eight eyes watch from the knee plates.
    const eyes = s.layer(vary(M.curseEye, { color: hex('#7fd8ff') }), { bone: `knee${tag}`, stiff: true });
    for (const [x, y, r] of [
      [0.02, 0.02, 0.0105],
      [-0.02, 0.02, 0.0105],
      [0.042, 0.032, 0.0065],
      [-0.042, 0.032, 0.0065],
    ])
      eyes.add(
        sphere(
          add(knee, [
            x,
            y,
            0.044 + 0.054 * Math.sqrt(max(0, 1 - (x / 0.072) ** 2 - ((y - 0.008) / 0.083) ** 2)),
          ]),
          r,
        ),
        undefined,
        0,
      );
    // Loose threads
    const threads = s.layer(silk, { bone: `leg${tag}`, stiff: true });
    for (let i = 0; i < 4; i++) {
      const a = (0.5 + i * 0.7) * k;
      const c = mix(leg, knee, 0.42 + (i % 2) * 0.2);
      const from: V3 = [c[0] + sin(a) * 0.122, c[1], c[2] + cos(a) * 0.12];
      threads.add(
        capsule(from, add(from, [sin(a) * 0.03, -0.1 - i * 0.012, cos(a) * 0.024]), 0.006, 0.002),
        undefined,
        0,
      );
    }
  }
  return worn('silkwalkers', s, [-0.4, 0.1, -0.19], [0.4, 1.1, 0.27], 7600);
}

/** Stone and ice from the chest of a colossus. A person can carry it, but not for long. */
function plate(): Sculpt {
  const s = new Sculptor();
  const area = subtract(
    subtract(
      intersect(box([0, 1.29, 0], [0.32, 0.22, 0.32]), box([0, 1.32, 0], [0.27, 0.26, 0.32], 0.08)),
      sphere([0.215, 1.53, 0.02], 0.1),
    ),
    sphere([-0.215, 1.53, 0.02], 0.1),
  );
  // Broken slabs instead of one smooth plate
  const broken = (x: number, y: number, z: number): number => {
    const a = noise3(x * 8, y * 8, z * 8 + 4);
    return (
      -max(0, 1 - abs(a) / 0.05) * 0.0075 + Math.sign(a) * 0.003 + noise3(x * 30, y * 30, z * 30) * 0.002
    );
  };
  s.layer(DARK_ICE, { bone: 'chest', stiff: true, relief: broken, reliefMax: 0.013 }).add(
    intersect(
      shell(
        shape((x, y, z) => plateShape.d(x, y, z) - 0.016, plateShape.c, plateShape.r),
        0.018,
      ),
      area,
    ),
    undefined,
    0,
  );
  const belly = s.layer(COLD_STEEL, { bone: 'spine', stiff: true });
  for (let i = 0; i < 3; i++)
    belly.add(
      intersect(
        shell(ellipsoid([0, 1.1 - i * 0.043, 0.004], [0.18 + i * 0.008, 0.14, 0.15 + i * 0.006]), 0.01),
        box([0, 1.09 - i * 0.043, 0], [0.3, 0.026, 0.3], 0.004),
      ),
      undefined,
      0,
    );
  // The core: a cold star behind iron claws
  const core = s.layer(vary(M.crystal, { color: hex('#7fdcff'), edge: hex('#ffffff'), glow: 1.5 }), {
    bone: 'chest',
    stiff: true,
  });
  core.add(place(facets(0.04, 0.05, 6, 3), [0, 1.33, 0.206], [PI / 2 - 0.1, 0, 0]), undefined, 0);
  for (const [x1, y1, x2, y2] of [
    [0.05, 1.35, 0.13, 1.41],
    [-0.05, 1.35, -0.14, 1.39],
    [0.035, 1.29, 0.085, 1.21],
    [-0.03, 1.285, -0.07, 1.2],
  ])
    core.add(
      capsule([x1, y1, 0.226 - abs(x1) * 0.22], [x2, y2, 0.222 - abs(x2) * 0.4], 0.0068, 0.002),
      undefined,
      0,
    );
  const claws = s.layer(COLD_STEEL, { bone: 'chest', stiff: true });
  claws.add(place(torus([0, 0, 0], 0.052, 0.0095), [0, 1.33, 0.218], [PI / 2 - 0.1, 0, 0]), undefined, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.5;
    claws.add(
      capsule(
        [sin(a) * 0.054, 1.33 + cos(a) * 0.054, 0.22],
        [sin(a) * 0.026, 1.33 + cos(a) * 0.026, 0.262],
        0.009,
        0.003,
      ),
      undefined,
      0,
    );
  }
  claws.add(slab([0, 1.135, 0.158], [0.12, 0.012, 0.012], [0.1, 0, 0]), undefined, 0);
  // A collar of ice splinters
  const collar = s.layer(ICE, { bone: 'chest', stiff: true });
  for (let i = 0; i < 11; i++) {
    const a = PI * 0.42 + (i / 10) * PI * 1.16;
    const [x, z] = [sin(a) * 0.165, cos(a) * 0.14 - 0.012];
    const back = 1 - abs(i - 5) / 5;
    collar.add(
      place(
        facets(0.027, 0.11 + back * 0.055, 5, i * 2.3),
        [x, 1.475 + back * 0.02, z],
        [cos(a) * 0.32, 0, -sin(a) * 0.34],
      ),
      undefined,
      0,
    );
  }
  for (const k of SIDES) {
    const bone = `arm${k > 0 ? 'L' : 'R'}`;
    const big = pauldron(k, 1.3, 2, 1.5);
    s.layer(DARK_ICE, { bone, stiff: true, relief: broken, reliefMax: 0.013 }).add(
      shape((x, y, z) => big.plate.d(x, y, z) - 0.009, big.plate.c, big.plate.r + 0.01),
      undefined,
      0,
    );
    s.layer(COLD_STEEL, { bone, stiff: true }).add(big.rim, undefined, 0);
    const spikes = s.layer(LIT_ICE, { bone, stiff: true });
    for (const [x, y, z, h, lean, tilt] of [
      [0.27, 1.57, 0, 0.21, 0.34, 0],
      [0.33, 1.55, 0.045, 0.15, 0.72, 0.3],
      [0.325, 1.55, -0.05, 0.16, 0.7, -0.36],
      [0.225, 1.57, 0.045, 0.12, 0.1, 0.4],
      [0.23, 1.57, -0.05, 0.13, 0.12, -0.4],
    ])
      spikes.add(place(facets(0.034, h, 5, h * 60 + k), [x * k, y, z], [tilt, 0, -lean * k]), undefined, 0);
    const drops = s.layer(ICE, { bone, stiff: true });
    for (let i = 0; i < 4; i++)
      drops.add(
        place(
          icicle(0.0125, 0.07 + (i % 2) * 0.035, i * 3 + k),
          [k * (0.385 + (i % 2) * 0.012), 1.4, -0.07 + i * 0.045],
          [PI, 0, 0],
        ),
        undefined,
        0,
      );
    s.layer(SNOW, {
      bone,
      stiff: true,
      relief: (x, y, z) => fbm(x * 22, y * 22, z * 22, 2) * 0.01,
      reliefMax: 0.013,
    }).add(ellipsoid([0.275 * k, 1.592, 0], [0.085, 0.018, 0.09]), undefined, 0);
  }
  return worn('colossus-plate', s, [-0.56, 0.93, -0.31], [0.56, 1.83, 0.31], 9800);
}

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
  'lunds-cleats': cleats,
  'pale-gloves': gloves,
  silkwalkers,
  'colossus-plate': plate,
};
