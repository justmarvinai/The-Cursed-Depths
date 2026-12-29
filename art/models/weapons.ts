import { smoothstep } from '../../src/shared/math.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  extrude,
  halfSpace,
  place,
  type Shape,
  shape,
  sphere,
  stretch,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** Weapons stand upright: grip at the origin, blade along +y, cutting edges along x. */
function longsword(): Sculpt {
  const s = new Sculptor();
  const from = 0.13;
  const tip = 1.2;
  const width = (y: number): number => {
    const t = (y - from) / (tip - from);
    return (0.052 - 0.014 * t) * (1 - smoothstep(0.86, 1.0, t) * 0.96);
  };
  s.layer(vary(M.blade, { grain: 'y' })).add(
    shape(
      (x, y, z) => {
        const w = Math.max(0.002, width(y));
        const u = Math.abs(x) / w;
        // Diamond cross-section with a groove down the middle.
        const groove = y < 0.78 ? 0.0055 * (1 - smoothstep(0.012, 0.018, Math.abs(x))) : 0;
        const thick = 0.014 * (1 - Math.min(1, u) * 0.72) - groove;
        return Math.max((Math.abs(z) - thick) * 0.85, (Math.abs(x) - w) * 0.9, y - tip, from - 0.03 - y);
      },
      [0, 0.66, 0],
      0.58,
    ),
  );
  s.layer(M.gold)
    .add(box([0, 0.115, 0], [0.05, 0.022, 0.028], 0.01))
    .add(capsule([0, 0.115, 0], [0.165, 0.135, 0], 0.017, 0.013), undefined, 0.02)
    .add(capsule([0, 0.115, 0], [-0.165, 0.135, 0], 0.017, 0.013), undefined, 0.02)
    .add(sphere([0.175, 0.138, 0], 0.022), undefined, 0.012)
    .add(sphere([-0.175, 0.138, 0], 0.022), undefined, 0.012)
    .add(ellipsoid([0, -0.185, 0], [0.038, 0.034, 0.024]))
    .add(torus([0, -0.147, 0], 0.017, 0.007));
  s.layer(vary(M.redCloth, { glow: 0.4 }))
    .add(sphere([0, -0.185, 0.018], 0.014))
    .add(sphere([0, -0.185, -0.018], 0.014));
  s.layer(M.darkLeather, {
    relief: (x, y, z) => Math.sin(y * 210 + Math.atan2(z, x) * 1) * 0.0016,
    reliefMax: 0.002,
  }).add(capsule([0, -0.14, 0], [0, 0.09, 0], 0.0185, 0.0205));
  return {
    name: 'longsword',
    layers: s.layers,
    min: [-0.21, -0.235, -0.05],
    max: [0.21, 1.22, 0.05],
    cell: 0.0045,
    vertices: 5000,
  };
}

/** Leather or cord wound around a grip. */
const wound = (x: number, y: number, z: number): number => Math.sin(y * 210 + Math.atan2(z, x)) * 0.0016;

/** A flat blade with a diamond cross-section. `width` gives half the width at every height. */
export const blade = (
  from: number,
  tip: number,
  width: (t: number) => number,
  thick: number,
  bend: (t: number) => number = () => 0,
  groove = 0,
): Shape =>
  shape(
    (x, y, z) => {
      const t = Math.max(0, Math.min(1, (y - from) / (tip - from)));
      const w = Math.max(0.0016, width(t));
      const px = x - bend(t);
      const u = Math.abs(px) / w;
      const cut = t < groove ? thick * 0.42 * (1 - smoothstep(0.24, 0.34, u)) : 0;
      const half = thick * (1 - Math.min(1, u) * 0.74) - cut;
      return Math.max((Math.abs(z) - half) * 0.85, (Math.abs(px) - w) * 0.85, y - tip, from - 0.03 - y);
    },
    [0, (from + tip) / 2, 0],
    (tip - from) / 2 + 0.12,
  );
export const pointed = (t: number, from: number): number => 1 - smoothstep(from, 1, t) * 0.97;

/** Short and broad, for quick work in narrow tunnels. */
function shortsword(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.blade, { grain: 'y' })).add(
    blade(0.1, 0.8, (t) => (0.044 + Math.sin(t * 3.1) * 0.012) * pointed(t, 0.72), 0.013, undefined, 0.6),
  );
  s.layer(M.brass)
    .add(box([0, 0.088, 0], [0.052, 0.021, 0.027], 0.009))
    .add(capsule([-0.105, 0.082, 0], [0.105, 0.082, 0], 0.0165), undefined, 0.015)
    .add(sphere([0.112, 0.082, 0], 0.02), undefined, 0.01)
    .add(sphere([-0.112, 0.082, 0], 0.02), undefined, 0.01)
    .add(ellipsoid([0, -0.15, 0], [0.034, 0.024, 0.027]))
    .add(torus([0, -0.122, 0], 0.017, 0.007));
  s.layer(M.leather, { relief: wound, reliefMax: 0.002 }).add(
    capsule([0, -0.115, 0], [0, 0.065, 0], 0.0195, 0.0185),
  );
  return {
    name: 'shortsword',
    layers: s.layers,
    min: [-0.16, -0.19, -0.05],
    max: [0.16, 0.83, 0.05],
    cell: 0.0042,
    vertices: 3800,
  };
}

/** Two metres of steel. */
function greatsword(): Sculpt {
  const s = new Sculptor();
  const from = 0.17;
  const tip = 1.66;
  s.layer(vary(M.blade, { grain: 'y' }))
    .add(blade(from, tip, (t) => (0.068 - 0.018 * t) * pointed(t, 0.88), 0.0165, undefined, 0.62))
    // Two hooks above the grip catch other blades
    .add(
      extrude(
        [
          [-0.118, 0.47],
          [-0.05, 0.36],
          [0.05, 0.36],
          [0.118, 0.47],
          [0.05, 0.42],
          [-0.05, 0.42],
        ],
        0.012,
        0.02,
      ),
    );
  s.layer(M.darkLeather, { relief: wound, reliefMax: 0.002 })
    .add(box([0, 0.26, 0], [0.046, 0.075, 0.0185], 0.012))
    .add(capsule([0, -0.4, 0], [0, 0.1, 0], 0.0205, 0.0225));
  const gold = s.layer(M.gold);
  gold
    .add(box([0, 0.145, 0], [0.06, 0.027, 0.034], 0.012))
    .add(ellipsoid([0, -0.455, 0], [0.042, 0.046, 0.03]))
    .add(torus([0, -0.405, 0], 0.019, 0.0085))
    .add(torus([0, -0.15, 0], 0.0215, 0.0065));
  for (const k of [1, -1])
    gold
      .add(capsule([0, 0.145, 0], [0.17 * k, 0.15, 0], 0.02, 0.016), undefined, 0.02)
      .add(capsule([0.17 * k, 0.15, 0], [0.235 * k, 0.185, 0], 0.016, 0.013), undefined, 0.014)
      .add(sphere([0.242 * k, 0.19, 0], 0.024), undefined, 0.01);
  s.layer(vary(M.redCloth, { glow: 0.4 }))
    .add(sphere([0, 0.145, 0.033], 0.016))
    .add(sphere([0, 0.145, -0.033], 0.016));
  return {
    name: 'greatsword',
    layers: s.layers,
    min: [-0.29, -0.52, -0.06],
    max: [0.29, 1.69, 0.06],
    cell: 0.0056,
    vertices: 6000,
  };
}

/** One of a pair: bent, light and very sharp. */
function dagger(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.blade, { grain: 'y' })).add(
    blade(
      0.07,
      0.52,
      (t) => (0.034 - 0.006 * t) * pointed(t, 0.5),
      0.0105,
      (t) => t * t * 0.065,
    ),
  );
  s.layer(M.darkSteel)
    .add(box([0, 0.062, 0], [0.036, 0.016, 0.022], 0.007))
    .add(capsule([0.02, 0.062, 0], [0.078, 0.04, 0], 0.0125, 0.007), undefined, 0.01)
    .add(capsule([-0.02, 0.062, 0], [-0.07, 0.092, 0], 0.0125, 0.007), undefined, 0.01)
    .add(torus([0, -0.128, 0], 0.012, 0.007))
    .add(place(torus([0, 0, 0], 0.024, 0.0075), [0, -0.152, 0], [Math.PI / 2, 0, 0]));
  s.layer(M.redCloth, { relief: wound, reliefMax: 0.002 }).add(
    capsule([0, -0.115, 0], [0, 0.045, 0], 0.0175, 0.0165),
  );
  return {
    name: 'daggers',
    layers: s.layers,
    min: [-0.11, -0.2, -0.05],
    max: [0.13, 0.55, 0.05],
    cell: 0.0036,
    vertices: 3000,
  };
}

const shaft = (s: Sculptor, from: number, to: number, r: number): void => {
  s.layer(M.wood, {
    relief: (x, y, z) => Math.sin(Math.atan2(z, x) * 5 + y * 9) * 0.0016,
    reliefMax: 0.002,
  }).add(capsule([0, from, 0], [0, to, 0], r, r * 0.94));
};

/** A long war hammer with a spike on top. */
function hammer(): Sculpt {
  const s = new Sculptor();
  shaft(s, -0.52, 1.0, 0.0225);
  const head = 1.02;
  s.layer(M.darkSteel)
    .add(box([0.03, head, 0], [0.125, 0.075, 0.07], 0.012))
    .add(box([0.155, head, 0], [0.032, 0.092, 0.086], 0.012))
    .add(capsule([-0.09, head, 0], [-0.24, head - 0.035, 0], 0.052, 0.006), undefined, 0.03)
    .add(capsule([0, head + 0.06, 0], [0, head + 0.21, 0], 0.03, 0.004), undefined, 0.02);
  s.layer(M.steel).add(box([0.188, head, 0], [0.008, 0.076, 0.07], 0.004));
  const gold = s
    .layer(M.gold)
    .add(box([0.1, head, 0], [0.011, 0.081, 0.076], 0.006))
    .add(box([-0.04, head, 0], [0.012, 0.081, 0.076], 0.006))
    .add(box([0.03, head, 0], [0.034, 0.03, 0.0745], 0.012));
  gold
    .add(torus([0, head - 0.1, 0], 0.025, 0.0095))
    .add(torus([0, -0.5, 0], 0.024, 0.0095))
    .add(sphere([0, -0.535, 0], 0.03));
  const langets = s.layer(M.steel);
  for (const k of [1, -1]) langets.add(box([0, head - 0.2, 0.023 * k], [0.013, 0.12, 0.005], 0.003));
  s.layer(M.darkLeather, { relief: wound, reliefMax: 0.002 })
    .add(capsule([0, -0.4, 0], [0, -0.2, 0], 0.0265))
    .add(capsule([0, -0.09, 0], [0, 0.11, 0], 0.0265));
  return {
    name: 'hammer',
    layers: s.layers,
    min: [-0.28, -0.6, -0.11],
    max: [0.24, 1.26, 0.11],
    cell: 0.0062,
    vertices: 5200,
  };
}

/** One of a pair: a short haft, a square head and a beak behind it. Both faces are worn bright. */
function twinHammer(): Sculpt {
  const s = new Sculptor();
  const head = 0.64;
  s.layer(M.wood, {
    relief: (x, y, z) => Math.sin(Math.atan2(z, x) * 5 + y * 9) * 0.0016,
    reliefMax: 0.002,
  }).add(capsule([0, -0.16, 0], [0, head, 0], 0.0215, 0.0195));
  s.layer(M.darkSteel)
    .add(box([0.012, head, 0], [0.075, 0.058, 0.055], 0.012))
    .add(box([0.104, head, 0], [0.03, 0.078, 0.074], 0.014), undefined, 0.012)
    .add(box([-0.088, head, 0], [0.022, 0.066, 0.063], 0.012), undefined, 0.012)
    .add(capsule([0, head + 0.05, 0], [0, head + 0.108, 0], 0.026, 0.01), undefined, 0.016);
  const bright = s.layer(M.steel);
  bright
    .add(box([0.135, head, 0], [0.007, 0.066, 0.062], 0.004))
    .add(box([-0.111, head, 0], [0.006, 0.055, 0.052], 0.004));
  for (const k of [1, -1]) bright.add(box([0, head - 0.14, 0.021 * k], [0.011, 0.09, 0.0045], 0.003));
  s.layer(M.gold)
    .add(box([0.062, head, 0], [0.0095, 0.0635, 0.0605], 0.005))
    .add(box([-0.052, head, 0], [0.0095, 0.0635, 0.0605], 0.005))
    .add(torus([0, head - 0.072, 0], 0.0235, 0.0085))
    .add(torus([0, 0.095, 0], 0.0225, 0.007))
    .add(ellipsoid([0, -0.178, 0], [0.032, 0.026, 0.032]));
  s.layer(M.redCloth, { relief: wound, reliefMax: 0.002 }).add(
    capsule([0, -0.14, 0], [0, 0.085, 0], 0.0245, 0.0235),
  );
  return {
    name: 'twinhammers',
    layers: s.layers,
    min: [-0.15, -0.23, -0.1],
    max: [0.17, 0.78, 0.1],
    cell: 0.0048,
    vertices: 3000,
  };
}

/** The foreman counted his workers with this. The tally is cut into the iron. */
function maul(): Sculpt {
  const s = new Sculptor();
  shaft(s, -0.56, 1.0, 0.027);
  const head = 1.03;
  const tally = (x: number, y: number, z: number): number => {
    if (Math.abs(z) < 0.08) return 0;
    let line = 1;
    for (let g = 0; g < 2; g++) {
      const cx = -0.085 + g * 0.17;
      for (let i = 0; i < 4; i++) line = Math.min(line, Math.abs(x - cx - (i - 1.5) * 0.028) - 0.0045);
      line = Math.min(line, (Math.abs(x - cx - (y - head) * 1.1) - 0.0055) * 0.7);
    }
    const inside = Math.max(line, Math.abs(y - head) - 0.052);
    return smoothstep(0.003, -0.003, inside) * 0.008;
  };
  s.layer(vary(M.rust, { edge: hex('#c9bdb0'), wear: 0.7 }), { relief: tally, reliefMax: 0.009 }).add(
    box([0, head, 0], [0.2, 0.105, 0.105], 0.02),
  );
  const brass = s.layer(M.brass);
  const bolts = s.layer(M.iron);
  for (const k of [1, -1]) {
    brass.add(box([0.178 * k, head, 0], [0.018, 0.114, 0.114], 0.01));
    bolts.add(box([0.215 * k, head, 0], [0.016, 0.096, 0.096], 0.014));
    for (const y of [1, -1])
      for (const z of [1, -1]) brass.add(sphere([0.232 * k, head + 0.062 * y, 0.062 * z], 0.0135));
  }
  brass
    .add(torus([0, head - 0.13, 0], 0.031, 0.011))
    .add(torus([0, -0.53, 0], 0.028, 0.011))
    .add(cylinder([0, head + 0.112, 0], 0.044, 0.014, 0.006));
  // A chain around the shaft, so nobody takes it away
  for (let i = 0; i < 9; i++) {
    const a = i * 1.25;
    bolts.add(
      place(
        stretch(torus([0, 0, 0], 0.017, 0.0052), [1.4, 1, 1]),
        [Math.sin(a) * 0.033, 0.48 + i * 0.03, Math.cos(a) * 0.033],
        [i % 2 ? 1.4 : 0.35, a, 0.5],
      ),
      undefined,
      0,
    );
  }
  s.layer(M.darkLeather, { relief: wound, reliefMax: 0.002 })
    .add(capsule([0, -0.42, 0], [0, -0.2, 0], 0.031))
    .add(capsule([0, -0.09, 0], [0, 0.11, 0], 0.031));
  return {
    name: 'foremans-maul',
    layers: s.layers,
    min: [-0.27, -0.6, -0.14],
    max: [0.27, 1.19, 0.14],
    cell: 0.0062,
    vertices: 7000,
  };
}

/** A leaf-shaped point on a long shaft, with a red tassel. */
function spear(): Sculpt {
  const s = new Sculptor();
  shaft(s, -0.92, 1.12, 0.019);
  s.layer(vary(M.blade, { grain: 'y' })).add(
    blade(
      1.2,
      1.62,
      (t) => (0.022 + Math.sin(Math.min(1, t * 1.35) * 2.6) * 0.036) * pointed(t, 0.55),
      0.0135,
    ),
  );
  s.layer(M.steel)
    .add(capsule([0, 1.08, 0], [0, 1.24, 0], 0.0245, 0.015))
    .add(capsule([0, -0.9, 0], [0, -1.02, 0], 0.0205, 0.004));
  s.layer(M.gold)
    .add(torus([0, 1.09, 0], 0.0235, 0.0085))
    .add(torus([0, 1.17, 0], 0.0205, 0.0065))
    .add(torus([0, -0.88, 0], 0.021, 0.008))
    .add(capsule([-0.062, 1.2, 0], [0.062, 1.2, 0], 0.0105), undefined, 0.01);
  s.layer(vary(M.redCloth, { wear: 0.6 }), {
    relief: (x, y, z) => Math.sin(Math.atan2(x, z) * 9 + y * 20) * 0.005,
    reliefMax: 0.006,
  })
    .add(capsule([0, 1.06, 0], [0, 0.95, 0], 0.026, 0.044), undefined, 0.02)
    .cut(halfSpace([0, 1, 0], 0.955));
  s.layer(M.darkLeather, { relief: wound, reliefMax: 0.002 })
    .add(capsule([0, -0.13, 0], [0, 0.13, 0], 0.0225))
    .add(capsule([0, -0.62, 0], [0, -0.4, 0], 0.0225));
  return {
    name: 'spear',
    layers: s.layers,
    min: [-0.09, -1.06, -0.07],
    max: [0.09, 1.65, 0.07],
    cell: 0.0056,
    vertices: 5000,
  };
}

/** The miners' tool. Head at the top, points along x. */
function pickaxe(): Sculpt {
  const s = new Sculptor();
  s.layer(M.oldWood, {
    relief: (x, y, z) => Math.sin(Math.atan2(z, x) * 5 + y * 9) * 0.0018,
    reliefMax: 0.002,
  }).add(capsule([0, -0.5, 0], [0, 0.44, 0], 0.024, 0.021));
  const head = s.layer(vary(M.iron, { grain: 'x' }));
  head.add(box([0, 0.4, 0], [0.055, 0.045, 0.036], 0.012));
  for (const side of [-1, 1])
    head
      .add(capsule([side * 0.03, 0.405, 0], [side * 0.22, 0.385, 0], 0.03, 0.023), undefined, 0.02)
      .add(capsule([side * 0.22, 0.385, 0], [side * 0.4, 0.3, 0], 0.023, 0.004), undefined, 0.012);
  s.layer(M.rust)
    .add(torus([0, 0.35, 0], 0.024, 0.008))
    .add(torus([0, 0.452, 0], 0.022, 0.008));
  s.layer(M.darkLeather, { relief: (_x, y) => Math.sin(y * 260) * 0.0015, reliefMax: 0.0015 }).add(
    capsule([0, -0.46, 0], [0, -0.3, 0], 0.028),
  );
  // The curse has taken hold of the metal.
  s.layer(M.crystal)
    .add(
      place(
        extrude(
          [
            [-0.018, 0],
            [0.018, 0],
            [0.004, 0.1],
            [-0.004, 0.1],
          ],
          0.014,
        ),
        [0.05, 0.42, 0.01],
        [0.3, 0.3, -0.5],
      ),
    )
    .add(
      place(
        extrude(
          [
            [-0.014, 0],
            [0.014, 0],
            [0.003, 0.075],
            [-0.003, 0.075],
          ],
          0.012,
        ),
        [0.09, 0.4, -0.01],
        [-0.5, 0, -0.9],
      ),
    );
  return {
    name: 'pickaxe',
    layers: s.layers,
    min: [-0.43, -0.55, -0.12],
    max: [0.43, 0.56, 0.12],
    cell: 0.008,
    vertices: 3500,
  };
}

export const MODELS = {
  shortsword,
  longsword,
  greatsword,
  daggers: dagger,
  hammer,
  twinhammers: twinHammer,
  'foremans-maul': maul,
  spear,
  pickaxe,
};
