import { fbm, noise3 } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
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
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { boulder } from '../parts/frost.ts';
import { bark, blade, cord, curve, DEEP_LEAF, LEAF, ROOT, VINE } from '../parts/jungle.ts';
import { BASALT, CRUST, SCALED_IRON } from '../parts/lava.ts';
import { DUST, hewn, ONYX, PALE, skull, TARNISH, VIOLET, worn } from '../parts/tomb.ts';

/** What only one stage has: a canary in its cage, blood blossoms, a basin of white-hot iron, a black mirror. */
const { abs, atan2, cos, hypot, max, PI, sin } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  ...{ name, layers: s.layers, min: lo, max: hi, cell, vertices },
});
const rough = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 3) * k,
  reliefMax: k,
});

// ---- The Old Mine: a bird that knows more about the air than anybody else

/** Where the ring of the cage hangs. The view puts the bird on its perch below. */
const HOOK: V = [0.02, 2.12, 0.46];

function workCanary(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(vary(M.oldWood, { wear: 0.85 }), {
    relief: (x, y, z) => fbm(x * 20, y * 2.4, z * 20, 3) * 0.013,
    reliefMax: 0.013,
  });
  wood
    .add(place(box([0, 0, 0], [0.075, 1.2, 0.075], 0.02), [0, 1.18, 0], [0.02, 0.2, 0.03]), undefined, 0)
    .add(capsule([0, 2.2, -0.12], [0.02, 2.27, 0.52], 0.05, 0.038), undefined, 0.01)
    .add(capsule([0, 1.74, 0.02], [0.01, 2.2, 0.34], 0.036), undefined, 0.01);
  s.layer(vary(M.stone, { color: hex('#5e564e') }), rough(8, 0.03))
    .add(place(boulder([0.22, 0.13, 0.18], 3, 0.85, 12), [0.16, 0.05, 0.1]), undefined, 0)
    .add(place(boulder([0.19, 0.12, 0.2], 6, 0.85, 12), [-0.17, 0.04, 0.06]), undefined, 0)
    .add(place(boulder([0.17, 0.11, 0.15], 9, 0.85, 12), [0.02, 0.04, -0.2]), undefined, 0);
  const [hx, hy, hz] = HOOK;
  const iron = s.layer(vary(M.brass, { color: hex('#8a6a36'), edge: hex('#e8c583'), wear: 0.9 }));
  iron
    .add(capsule([hx, 2.24, hz], [hx, hy, hz], 0.012), undefined, 0)
    .add(place(torus([0, 0, 0], 0.04, 0.01), [hx, hy - 0.03, hz], [PI / 2, 0, 0]), undefined, 0)
    .add(cylinder([hx, hy - 0.62, hz], 0.205, 0.018, 0.006), undefined, 0)
    .add(torus([hx, hy - 0.26, hz], 0.2, 0.0105), undefined, 0)
    .add(torus([hx, hy - 0.44, hz], 0.202, 0.0095), undefined, 0)
    .add(sphere([hx, hy - 0.07, hz], 0.032), undefined, 0)
    .add(capsule([hx - 0.15, hy - 0.46, hz], [hx + 0.15, hy - 0.46, hz], 0.009), undefined, 0);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    const [x, z] = [sin(a), cos(a)];
    const at = (r: number, y: number): V => [hx + x * r, hy + y, hz + z * r];
    iron
      .add(capsule(at(0.198, -0.61), at(0.2, -0.26), 0.0082), undefined, 0)
      .add(capsule(at(0.2, -0.26), at(0.13, -0.13), 0.0082), undefined, 0)
      .add(capsule(at(0.13, -0.13), at(0.02, -0.07), 0.0082), undefined, 0);
  }
  // A strip of cloth, so that nobody walks past the pole
  s.layer(vary(M.rags, { color: hex('#a3302a') }), rough(16, 0.012))
    .add(torus([0.02, 1.52, 0], 0.098, 0.022), undefined, 0.01)
    .add(
      place(box([0, 0, 0], [0.045, 0.17, 0.012], 0.01), [0.06, 1.36, 0.105], [0.1, 0.2, 0.12]),
      undefined,
      0.01,
    );
  return done('workCanary', s, [-0.42, -0.05, -0.42], [0.42, 2.36, 0.72], 0.0105, 4200);
}

/** The bird. Its feet stand on zero, it looks along z. */
function workCanaryBird(): Sculpt {
  const s = new Sculptor();
  const down = {
    relief: (x: number, y: number, z: number): number => fbm(x * 60, y * 60, z * 34, 3) * 0.004,
    reliefMax: 0.004,
  };
  const yellow = material('#f0b81c', {
    rough: 0.75,
    glow: 0.35,
    edge: hex('#ffe58a'),
    wear: 0.6,
    crease: 0.3,
    vary: 0.2,
  });
  s.layer(yellow, down)
    .add(place(ellipsoid([0, 0, 0], [0.05, 0.053, 0.078]), [0, 0.072, 0], [-0.5, 0, 0]))
    .add(ellipsoid([0, 0.138, 0.044], [0.038, 0.037, 0.04]), undefined, 0.02)
    .add(capsule([0, 0.05, -0.05], [0, 0.0, -0.142], 0.02, 0.012), undefined, 0.02);
  const wing = s.layer(vary(yellow, { color: hex('#c78a12'), glow: 0.18 }), down);
  for (const k of [-1, 1])
    wing.add(
      place(ellipsoid([0, 0, 0], [0.014, 0.034, 0.066]), [k * 0.045, 0.074, -0.014], [-0.55, k * 0.1, 0]),
      undefined,
      0.004,
    );
  s.layer(material('#e88a3a', { rough: 0.5 }))
    .add(capsule([0, 0.134, 0.078], [0, 0.128, 0.104], 0.011, 0.003), undefined, 0)
    .add(capsule([-0.016, 0.03, 0.004], [-0.018, 0, 0.012], 0.005), undefined, 0)
    .add(capsule([0.016, 0.03, 0.004], [0.018, 0, 0.012], 0.005), undefined, 0);
  s.layer(material('#120c08', { rough: 0.25 }))
    .add(sphere([0.031, 0.147, 0.061], 0.0065), undefined, 0)
    .add(sphere([-0.031, 0.147, 0.061], 0.0065), undefined, 0);
  return done('workCanaryBird', s, [-0.075, -0.01, -0.165], [0.075, 0.19, 0.115], 0.0052, 900);
}

// ---- The Enchanted Jungle: flowers that drink

const PETALS = {
  thorns: material('#8e1426', {
    rough: 0.5,
    glow: 0.2,
    edge: hex('#ff5a52'),
    wear: 0.7,
    crease: 0.7,
    vary: 0.35,
  }),
  nectar: material('#d98a1c', {
    rough: 0.45,
    glow: 0.3,
    edge: hex('#ffe08a'),
    wear: 0.7,
    crease: 0.6,
    vary: 0.3,
  }),
  sleep: material('#7a6ab8', {
    rough: 0.5,
    glow: 0.28,
    edge: hex('#d9d0ff'),
    wear: 0.7,
    crease: 0.6,
    vary: 0.3,
  }),
} as const;
type BudId = keyof typeof PETALS;
const NAMES: Readonly<Record<BudId, string>> = { thorns: 'Thorns', nectar: 'Nectar', sleep: 'Sleep' };

/** Roots and leaves around the foot. The same for both, so that only the flower seems to move. */
function foot(s: Sculptor, seed: number): void {
  const r = new Rng(seed, 5);
  const root = s.layer(ROOT, bark(0.014));
  for (let i = 0; i < 6; i++) {
    const a = ((i + r.range(-0.2, 0.2)) / 6) * PI * 2;
    const far = r.range(0.44, 0.62);
    cord(
      root,
      curve(
        [
          [sin(a) * 0.05, 0.17, cos(a) * 0.05],
          [sin(a) * far * 0.5, 0.1, cos(a) * far * 0.5],
          [sin(a + 0.25) * far, -0.03, cos(a + 0.25) * far],
        ],
        4,
      ),
      0.07,
      0.022,
      0.03,
    );
  }
  const leaf = s.layer(LEAF);
  const deep = s.layer(DEEP_LEAF);
  for (let i = 0; i < 8; i++) {
    const a = ((i + r.range(-0.2, 0.2)) / 8) * PI * 2;
    (i % 2 ? leaf : deep).add(
      place(
        blade(r.range(0.46, 0.6), r.range(0.1, 0.14), {
          rise: 0.5,
          bend: 0.66,
          fold: 0.3,
          belly: 0.42,
          thick: 0.013,
        }),
        [0, 0.06, 0],
        [0, a, 0],
      ),
      undefined,
      0.006,
    );
  }
}

/** Veins under the skin, thicker at the bottom. */
const veined = (n: number): { relief: (x: number, y: number, z: number) => number; reliefMax: number } => ({
  relief: (x, y, z) => {
    const a = atan2(x, z) * n + noise3(x * 6, y * 5, z * 6) * 1.6;
    return max(0, abs(cos(a / 2)) - 0.82) * 0.1 + fbm(x * 18, y * 9, z * 18, 3) * 0.006;
  },
  reliefMax: 0.024,
});

function closed(id: BudId, seed: number): Sculpt {
  const s = new Sculptor();
  foot(s, seed);
  const petals = s.layer(PETALS[id], veined(6));
  // Petals wound around each other like a fist
  petals.add(
    shape(
      (x, y, z) => {
        const t = (y - 0.16) / 0.62;
        const twist = atan2(x, z) + t * 2.3;
        const belly =
          0.235 * Math.sin(PI * Math.min(1, max(0.02, t * 0.86 + 0.13))) ** 0.75 * (1 + 0.1 * cos(twist * 5));
        return max(hypot(x, z) - belly, y - 0.8, 0.14 - y) * 0.6;
      },
      [0, 0.46, 0],
      0.46,
    ),
    undefined,
    0.03,
  );
  petals.add(capsule([0, 0.72, 0], [0.03, 0.9, 0.03], 0.06, 0.012), undefined, 0.05);
  const cup = s.layer(vary(VINE, { color: hex('#3c5a2a') }), bark(0.01));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.3;
    cup.add(
      place(
        blade(0.4, 0.09, { rise: 2.2, bend: 0.75, fold: 0.2, belly: 0.4, thick: 0.02 }),
        [sin(a) * 0.12, 0.13, cos(a) * 0.12],
        [0, a, 0],
      ),
      undefined,
      0.02,
    );
  }
  cup.add(ellipsoid([0, 0.17, 0], [0.17, 0.09, 0.17]), undefined, 0.03);
  if (id === 'thorns')
    // What waits inside shows already.
    for (let i = 0; i < 7; i++) {
      const [a, y] = [i * 2.4, 0.34 + i * 0.055];
      const w = 0.2 - i * 0.012;
      s.layer(vary(M.bone, { color: hex('#d8b9a0') })).add(
        capsule(
          [sin(a) * w, y, cos(a) * w],
          [sin(a) * (w + 0.13), y + 0.05, cos(a) * (w + 0.13)],
          0.018,
          0.003,
        ),
        undefined,
        0,
      );
    }
  return done(`jungleBud${NAMES[id]}`, s, [-0.68, -0.05, -0.68], [0.68, 0.96, 0.68], 0.0135, 2600);
}

function open(id: BudId, seed: number): Sculpt {
  const s = new Sculptor();
  foot(s, seed);
  const petals = s.layer(PETALS[id], rough(14, 0.008));
  const ring = (
    n: number,
    len: number,
    wide: number,
    rise: number,
    bend: number,
    turn: number,
    y = 0.24,
  ): void => {
    for (let i = 0; i < n; i++)
      petals.add(
        place(
          blade(len, wide, { rise, bend, fold: 0.26, belly: 0.56, thick: 0.02 }),
          [0, y, 0],
          [0, ((i + turn) / n) * PI * 2, 0],
        ),
        undefined,
        0.008,
      );
  };
  s.layer(vary(VINE, { color: hex('#3c5a2a') }), bark(0.01)).add(ellipsoid([0, 0.16, 0], [0.19, 0.13, 0.19]));
  if (id === 'thorns') {
    ring(7, 0.68, 0.17, 0.5, 0.62, 0);
    ring(6, 0.46, 0.13, 1.2, 0.86, 0.5);
    // A nest of spikes. They look in all directions.
    const spike = s.layer(vary(M.bone, { color: hex('#e2c4a8'), edge: hex('#fff2dc'), wear: 0.8 }));
    const r = new Rng(9, 3);
    for (let i = 0; i < 26; i++) {
      const up = 0.12 + (i / 26) * 1.35;
      const a = i * 2.4;
      const [dx, dy, dz] = [sin(a) * cos(up), sin(up), cos(a) * cos(up)];
      const long = r.range(0.3, 0.4);
      spike.add(
        capsule(
          [dx * 0.08, 0.38 + dy * 0.08, dz * 0.08],
          [dx * long, 0.38 + dy * long, dz * long],
          0.023,
          0.003,
        ),
        undefined,
        0,
      );
    }
    s.layer(material('#e0342a', { rough: 0.4, glow: 1.2 })).add(sphere([0, 0.38, 0], 0.125));
  } else if (id === 'nectar') {
    ring(6, 0.6, 0.2, 1.05, 0.72, 0);
    ring(6, 0.44, 0.16, 1.7, 0.9, 0.5);
    // A cup full of gold
    s.layer(PETALS.nectar, veined(8)).add(
      subtract(ellipsoid([0, 0.4, 0], [0.25, 0.2, 0.25]), ellipsoid([0, 0.5, 0], [0.21, 0.22, 0.21])),
    );
    s.layer(material('#ffd257', { rough: 0.2, glow: 2.2 })).add(
      ellipsoid([0, 0.43, 0], [0.205, 0.035, 0.205]),
    );
    const dots = s.layer(material('#fff0b0', { glow: 2.6 }));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      dots
        .add(
          capsule([sin(a) * 0.1, 0.42, cos(a) * 0.1], [sin(a) * 0.17, 0.74, cos(a) * 0.17], 0.011, 0.008),
          undefined,
          0,
        )
        .add(sphere([sin(a) * 0.175, 0.76, cos(a) * 0.175], 0.03), undefined, 0);
    }
  } else {
    // A wide bell that breathes out
    ring(9, 0.62, 0.15, 0.34, 0.5, 0);
    ring(8, 0.42, 0.12, 0.85, 0.7, 0.5);
    s.layer(PETALS.sleep, veined(10)).add(
      intersect(
        shell(
          shape((x, y, z) => (hypot(x, z) - (0.13 + max(0, y - 0.3) ** 2 * 1.5)) * 0.66, [0, 0.5, 0], 0.5),
          0.014,
        ),
        box([0, 0.5, 0], [0.4, 0.23, 0.4], 0.01),
      ),
    );
    const dust = s.layer(material('#efe6ff', { glow: 1.9, rough: 0.6 }));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const w = 0.05 + (i / 9) * 0.1;
      dust
        .add(
          capsule([sin(a) * 0.04, 0.3, cos(a) * 0.04], [sin(a) * w, 0.7 + (i % 3) * 0.05, cos(a) * w], 0.009),
          undefined,
          0,
        )
        .add(sphere([sin(a) * w, 0.72 + (i % 3) * 0.05, cos(a) * w], 0.036), undefined, 0);
    }
  }
  return done(`jungleBloom${NAMES[id]}`, s, [-0.8, -0.05, -0.8], [0.8, 0.96, 0.8], 0.0145, 3000);
}

// ---- The Lava Chambers

function lavaBasin(): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(BASALT, {
    relief: (x, y, z) => fbm(x * 7, y * 7, z * 7, 4) * 0.03 + max(0, abs(cos(atan2(x, z) * 4)) - 0.94) * 0.3,
    reliefMax: 0.04,
  });
  stone
    .add(
      subtract(
        intersect(ellipsoid([0, 0.86, 0], [0.76, 0.6, 0.76]), halfSpace([0, 1, 0], 0.94)),
        ellipsoid([0, 1.02, 0], [0.6, 0.34, 0.6]),
      ),
      undefined,
      0,
    )
    .add(capsule([0, 0.08, 0], [0, 0.5, 0], 0.32, 0.2), undefined, 0.08)
    .add(cylinder([0, 0.05, 0], 0.5, 0.07, 0.03), undefined, 0.04);
  const iron = s.layer(SCALED_IRON, rough(9, 0.01));
  iron.add(torus([0, 0.93, 0], 0.655, 0.055), undefined, 0.01);
  // Four claws hold the rim, each with a horn that shows where to lay a blade.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    const [x, z] = [sin(a), cos(a)];
    iron
      .add(capsule([x * 0.4, 0.42, z * 0.4], [x * 0.76, 0.76, z * 0.76], 0.05, 0.045), undefined, 0.02)
      .add(capsule([x * 0.76, 0.76, z * 0.76], [x * 0.7, 1.02, z * 0.7], 0.045, 0.036), undefined, 0.02)
      .add(capsule([x * 0.7, 1.02, z * 0.7], [x * 0.8, 1.2, z * 0.8], 0.034, 0.008), undefined, 0.02);
  }
  s.layer(CRUST, rough(9, 0.03))
    .add(place(boulder([0.24, 0.12, 0.2], 3, 0.85, 14), [0.52, 0.04, 0.34]), undefined, 0)
    .add(place(boulder([0.19, 0.1, 0.22], 6, 0.85, 14), [-0.5, 0.04, 0.4]), undefined, 0)
    .add(place(boulder([0.2, 0.12, 0.17], 9, 0.85, 14), [-0.36, 0.04, -0.54]), undefined, 0);
  // Tongs that somebody has left
  s.layer(vary(M.iron, { wear: 0.8 }))
    .add(capsule([0.72, 0.02, 0.7], [0.5, 0.98, 0.42], 0.02), undefined, 0)
    .add(capsule([0.8, 0.02, 0.62], [0.52, 0.98, 0.36], 0.02), undefined, 0);
  return done('lavaBasin', s, [-0.92, -0.06, -0.92], [0.98, 1.26, 0.98], 0.0195, 3600);
}

// ---- The Forgotten Tombs

/** The shape of the glass: a pointed window. The view fills it. */
const pane = (grow: number): Shape =>
  shape(
    (x, y, z) => {
      const arch = max(hypot(abs(x) + 0.42, y - 1.55) - 0.98 - grow, 1.55 - y);
      const low = max(abs(x) - 0.56 - grow, y - 1.55, 0.46 - grow - y);
      return max(Math.min(arch, low), abs(z) - 0.4) * 0.8;
    },
    [0, 1.3, 0],
    1.5,
  );

function tombMirror(): Sculpt {
  const s = new Sculptor();
  const frame = s.layer(vary(ONYX, { rough: 0.38, edge: hex('#8d86a8'), wear: 0.8 }), worn(12, 0.008));
  frame
    .add(intersect(subtract(pane(0.15), pane(0.0)), box([0, 1.4, 0], [1, 1.5, 0.11], 0.02)), undefined, 0.01)
    .add(box([0, 0.24, 0], [0.74, 0.17, 0.2], 0.03), undefined, 0.01)
    .add(box([0, 0.06, 0], [0.88, 0.08, 0.29], 0.03), undefined, 0.01);
  // Behind the glass there is only stone.
  s.layer(vary(ONYX, { color: [0.012, 0.012, 0.02] })).add(
    intersect(pane(0.02), box([0, 1.4, -0.06], [0.8, 1.4, 0.03], 0)),
    undefined,
    0,
  );
  const metal = s.layer(vary(TARNISH, { wear: 0.9 }));
  for (const k of [-1, 1]) {
    // Two rows of ribs that hold the glass
    for (let i = 0; i < 5; i++)
      metal.add(
        capsule(
          [k * 0.74, 0.62 + i * 0.22, 0.02],
          [k * (0.52 - i * 0.012), 0.7 + i * 0.22, 0.13],
          0.026,
          0.01,
        ),
        undefined,
        0.01,
      );
    metal.add(capsule([k * 0.72, 0.5, 0.06], [k * 0.72, 1.56, 0.06], 0.034), undefined, 0.01);
  }
  skull(s.layer(PALE, worn(20, 0.004)), [0, 2.4, 0.1], 0, 1.9, 0.12);
  s.layer(vary(VIOLET, { glow: 1.4 }))
    .add(sphere([-0.064, 2.38, 0.235], 0.018), undefined, 0)
    .add(sphere([0.064, 2.38, 0.235], 0.018), undefined, 0);
  s.layer(DUST, worn(9, 0.014))
    .add(place(hewn([0.2, 0.13, 0.16], 4), [0.84, 0.09, 0.3], [0.2, 0.5, 0.2]), undefined, 0)
    .add(place(hewn([0.15, 0.1, 0.13], 6), [-0.8, 0.07, 0.34], [0.1, 1.2, 0.2]), undefined, 0);
  return done('tombMirror', s, [-1.06, -0.04, -0.4], [1.06, 2.66, 0.52], 0.0175, 4200);
}

export const MODELS = {
  ...{ workCanary, workCanaryBird, lavaBasin, tombMirror },
  ...Object.fromEntries(
    (Object.keys(PETALS) as BudId[]).flatMap((id, i) => [
      [`jungleBud${NAMES[id]}`, () => closed(id, 11 + i)],
      [`jungleBloom${NAMES[id]}`, () => open(id, 11 + i)],
    ]),
  ),
};
