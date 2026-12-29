import { clamp, smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  place,
  type Shape,
  shape,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { blend, hex, type Rgb } from '../lib/color.ts';
import { M, type Material, material, vary } from '../lib/materials.ts';
import { type Layer, type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { boulder, DARK_ICE, EXPEDITION, facets, ICE, icicle, LIT_ICE, SNOW } from '../parts/frost.ts';
import * as J from '../parts/jungle.ts';
import { COPPER, CRUST, cracks, flame, HOT, SCALED_IRON, under } from '../parts/lava.ts';
import { hewn, OLD_BONE, ONYX, PALE, SHROUD, skull, TARNISH, thornCross, VIOLET } from '../parts/tomb.ts';
import { blade, pointed } from './weapons.ts';

/**
 * What Runa makes of the weapons of the heroes for every deeper stage. They stand like all weapons: the grip at the
 * origin, the blade along +y, its edges along x, the face of a hammer towards +x.
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
type P = [number, number, number];
type Box = [number, number, number];

const wound: Partial<Layer> = {
  relief: (x, y, z) => sin(y * 205 + atan2(z, x)) * 0.0016,
  reliefMax: 0.002,
};
const done = (s: Sculptor, name: string, lo: Box, hi: Box, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});
/** A thin line of light along the middle of a blade, on both sides. `bend` says for every height where that is. */
const vein = (from: number, to: number, wide: number, thick: number, bend = (_y: number): number => 0) =>
  shape(
    (x, y, z) => {
      const t = clamp((y - from) / (to - from), 0, 1);
      const w = wide * (1 - t * 0.7) + noise3(0, y * 24, 2) * wide * 0.3;
      return max(abs(x - bend(y)) - w, abs(z) - thick * (1 - t * 0.35), y - to, from - y) * 0.8;
    },
    [0, (from + to) / 2, 0],
    (to - from) / 2 + 0.05,
  );

// ---------------------------------------------------------------- jungle
const GREEN_STEEL = vary(M.blade, { color: hex('#93ad94'), edge: hex('#f2ffe6'), grain: 'y' });
const GREEN_GRIP = vary(M.darkLeather, { color: hex('#33401f'), edge: hex('#98ab5a') });

/** A vine that winds around a shaft, with leaves and glowing buds. */
function vines(s: Sculptor, from: number, to: number, r: number, turns: number, leaf = 0.075): void {
  const steps = Math.ceil(turns * 9);
  const at = (t: number, off: number): P => {
    const a = t * turns * PI * 2;
    return [cos(a) * (r + off), from + (to - from) * t, sin(a) * (r + off)];
  };
  J.cord(
    s.layer(J.VINE),
    Array.from({ length: steps + 1 }, (_, i) => at(i / steps, 0.002)),
    0.0075,
    0.0048,
    0.004,
  );
  const leaves = s.layer(J.LEAF);
  const buds = s.layer(J.LUMEN);
  for (let i = 1; i < turns * 2; i++) {
    const t = i / (turns * 2);
    const a = t * turns * PI * 2;
    leaves.add(
      place(J.blade(leaf, leaf * 0.34, { thick: 0.0052, rise: 0.7, bend: 0.5, fold: 0.3 }), at(t, 0.002), [
        0,
        PI / 2 - a,
        0,
      ]),
      undefined,
      0,
    );
    if (i % 2) buds.add(sphere(at(t + 0.05 / turns, 0.005), 0.0085), undefined, 0);
  }
}

/** Roots that hold the blade instead of a guard. */
function rootGuard(s: Sculptor, y: number, wide: number, r: number): void {
  const roots = s.layer(J.ROOT, J.bark(0.0035));
  roots.add(ellipsoid([0, y, 0], [r * 2.1, r * 1.5, r * 1.6]), undefined, 0.01);
  for (const k of [1, -1]) {
    J.cord(
      roots,
      J.curve(
        [
          [0, y, 0],
          [wide * 0.5 * k, y - 0.012, 0.006 * k],
          [wide * 0.92 * k, y + 0.03, 0],
          [wide * k, y + 0.095, -0.006 * k],
        ],
        4,
      ),
      r,
      r * 0.28,
      0.01,
    );
    J.cord(
      roots,
      J.curve(
        [
          [0.02 * k, y, 0.012],
          [wide * 0.4 * k, y + 0.035, 0.02],
          [wide * 0.52 * k, y + 0.075, 0.008],
        ],
        3,
      ),
      r * 0.62,
      r * 0.2,
      0.008,
    );
  }
}

function jungleLongsword(): Sculpt {
  const s = new Sculptor();
  // Three leaves that grew into one blade
  const half = (t: number): number =>
    (0.047 + 0.0125 * abs(sin(t * PI * 2.6 + 0.5)) - t * 0.012) * pointed(t, 0.84);
  s.layer(GREEN_STEEL).add(blade(0.13, 1.22, half, 0.0145, undefined, 0.8));
  s.layer(J.LUMEN).add(vein(0.17, 1.0, 0.0065, 0.0088));
  rootGuard(s, 0.115, 0.17, 0.02);
  s.layer(GREEN_GRIP, wound).add(capsule([0, -0.14, 0], [0, 0.09, 0], 0.0185, 0.0205));
  s.layer(J.ROOT, J.bark(0.003))
    .add(torus([0, -0.146, 0], 0.0175, 0.0085))
    .add(capsule([0.024, -0.15, 0], [0.012, -0.212, 0], 0.0075, 0.004), undefined, 0.006)
    .add(capsule([-0.024, -0.15, 0], [-0.012, -0.212, 0], 0.0075, 0.004), undefined, 0.006);
  s.layer(J.LUMEN).add(ellipsoid([0, -0.182, 0], [0.0205, 0.026, 0.0205]));
  const leaves = s.layer(J.LEAF);
  for (const [k, y, z] of [
    [1, 0.135, 0.012],
    [-1, 0.13, -0.012],
  ])
    leaves.add(
      place(
        J.blade(0.12, 0.034, { thick: 0.0055, rise: 1.2, bend: 0.3 }),
        [0.02 * k, y, z],
        [0, (PI / 2) * k, 0],
      ),
      undefined,
      0,
    );
  return done(s, 'jungleLongsword', [-0.22, -0.24, -0.07], [0.22, 1.24, 0.07], 0.0046, 5200);
}

function jungleDaggers(): Sculpt {
  const s = new Sculptor();
  // The claw of a mantis, with teeth on its inner edge
  const bend = (t: number): number => t * t * 0.1 - sin(t * PI) * 0.016;
  const claw = blade(
    0.07,
    0.56,
    (t) => (0.031 + sin(t * PI) * 0.006) * pointed(t, 0.45) + abs(((t * 9) % 1) - 0.5) * 0.007 * (1 - t),
    0.0125,
    bend,
  );
  s.layer(vary(J.THORN, { rough: 0.3 })).add(claw);
  s.layer(J.VENOM).add(vein(0.095, 0.44, 0.0048, 0.0112, (y) => bend((y - 0.07) / 0.49)));
  s.layer(J.ROOT, J.bark(0.0025))
    .add(ellipsoid([0, 0.062, 0], [0.036, 0.022, 0.024]))
    .add(capsule([0.024, 0.062, 0], [0.072, 0.03, 0], 0.012, 0.003), undefined, 0.01)
    .add(capsule([-0.024, 0.062, 0], [-0.066, 0.104, 0], 0.012, 0.003), undefined, 0.01)
    .add(ellipsoid([0, -0.138, 0], [0.02, 0.022, 0.02]));
  s.layer(GREEN_GRIP, wound).add(capsule([0, -0.118, 0], [0, 0.045, 0], 0.0175, 0.0165));
  s.layer(J.LEAF)
    .add(
      place(J.blade(0.085, 0.026, { thick: 0.0045, rise: 1 }), [0.012, 0.075, 0.012], [0, 0.9, 0]),
      undefined,
      0,
    )
    .add(
      place(J.blade(0.075, 0.024, { thick: 0.0045, rise: 1 }), [-0.012, 0.075, -0.012], [0, 3.9, 0]),
      undefined,
      0,
    );
  return done(s, 'jungleDaggers', [-0.11, -0.2, -0.09], [0.15, 0.6, 0.09], 0.004, 3600);
}

function jungleGreatsword(): Sculpt {
  const s = new Sculptor();
  const [from, tip] = [0.18, 1.74];
  // One leaf of the eldest tree. It has teeth like a saw.
  const teeth = (t: number): number => (1 - ((t * 15) % 1)) * 0.016 * (1 - t * 0.6);
  s.layer(GREEN_STEEL).add(
    blade(
      from,
      tip,
      (t) => (0.056 + sin(min(1, t * 1.16) * PI) * 0.034 + teeth(t)) * pointed(t, 0.74),
      0.0175,
    ),
  );
  s.layer(J.LUMEN).add(vein(0.24, 1.5, 0.009, 0.0205));
  const ribs = s.layer(J.LUMEN);
  for (let i = 0; i < 7; i++) {
    const y = 0.42 + i * 0.15;
    for (const k of [1, -1])
      for (const z of [1, -1])
        ribs.add(
          capsule(
            [0.004 * k, y, 0.0168 * z],
            [(0.056 - i * 0.0035) * k, y + 0.062, 0.0082 * z],
            0.0036,
            0.0018,
          ),
          undefined,
          0,
        );
  }
  rootGuard(s, 0.15, 0.245, 0.026);
  s.layer(J.ROOT, J.bark(0.003)).add(capsule([0, -0.42, 0], [0, 0.14, 0], 0.021));
  s.layer(GREEN_GRIP, wound)
    .add(capsule([0, -0.38, 0], [0, -0.17, 0], 0.0245))
    .add(capsule([0, -0.1, 0], [0, 0.1, 0], 0.0245));
  const claw = s.layer(J.ROOT, J.bark(0.003));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.4;
    J.cord(
      claw,
      J.curve(
        [
          [0, -0.415, 0],
          [sin(a) * 0.036, -0.45, cos(a) * 0.036],
          [sin(a) * 0.017, -0.512, cos(a) * 0.017],
        ],
        3,
      ),
      0.0105,
      0.004,
      0.006,
    );
  }
  s.layer(J.LUMEN).add(ellipsoid([0, -0.462, 0], [0.025, 0.031, 0.025]));
  vines(s, 0.2, 0.62, 0.036, 1.5, 0.09);
  return done(s, 'jungleGreatsword', [-0.29, -0.54, -0.14], [0.29, 1.77, 0.14], 0.006, 7200);
}

function jungleSpear(): Sculpt {
  const s = new Sculptor();
  s.layer(J.ROOT, J.bark(0.003)).add(capsule([0, -0.95, 0], [0, 1.14, 0], 0.0195, 0.0185));
  s.layer(GREEN_STEEL).add(
    blade(1.2, 1.7, (t) => (0.02 + sin(min(1, t * 1.3) * 2.7) * 0.044) * pointed(t, 0.5), 0.0145),
  );
  s.layer(J.LUMEN)
    .add(vein(1.24, 1.56, 0.006, 0.0165))
    .add(ellipsoid([0, 1.145, 0], [0.029, 0.037, 0.029]));
  // Four roots grip the light, two thorns guard the blade.
  const roots = s.layer(J.ROOT, J.bark(0.0028));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.78;
    J.cord(
      roots,
      J.curve(
        [
          [0, 1.07, 0],
          [sin(a) * 0.033, 1.12, cos(a) * 0.033],
          [sin(a) * 0.029, 1.175, cos(a) * 0.029],
          [0, 1.235, 0],
        ],
        3,
      ),
      0.0105,
      0.0085,
      0.006,
    );
  }
  const thorns = s.layer(J.THORN);
  for (const k of [1, -1])
    J.cord(
      thorns,
      J.curve(
        [
          [0.012 * k, 1.2, 0],
          [0.082 * k, 1.205, 0],
          [0.112 * k, 1.27, 0],
          [0.1 * k, 1.35, 0],
        ],
        4,
      ),
      0.014,
      0.002,
      0.006,
    );
  s.layer(GREEN_GRIP, wound)
    .add(capsule([0, -0.14, 0], [0, 0.14, 0], 0.0228))
    .add(capsule([0, -0.62, 0], [0, -0.4, 0], 0.0228));
  s.layer(J.THORN).add(capsule([0, -0.93, 0], [0, -1.05, 0], 0.0205, 0.002));
  vines(s, 0.62, 1.05, 0.0205, 2, 0.085);
  return done(s, 'jungleSpear', [-0.15, -1.08, -0.12], [0.15, 1.72, 0.12], 0.0058, 6200);
}

function jungleHammer(): Sculpt {
  const s = new Sculptor();
  const head = 1.03;
  s.layer(J.ROOT, J.bark(0.0035)).add(capsule([0, -0.55, 0], [0, head + 0.05, 0], 0.0245, 0.024));
  // The stump of a tree that did not want to be felled
  const stump = place(cylinder([0, 0, 0], 0.107, 0.19, 0.016), [0.012, head, 0], [0, 0, PI / 2]);
  s.layer(J.ROOT, J.bark(0.013, 'x')).add(stump);
  const rings = (_x: number, y: number, z: number): number => sin(hypot(y - head, z * 1.08) * 330) * 0.0022;
  s.layer(vary(J.STALK, { color: hex('#9c8358'), edge: hex('#e2cfa0'), detail: 'wood', grain: 'z' }), {
    relief: rings,
    reliefMax: 0.003,
  })
    .add(place(cylinder([0, 0, 0], 0.092, 0.012, 0.004), [0.202, head, 0], [0, 0, PI / 2]), undefined, 0)
    .add(place(cylinder([0, 0, 0], 0.092, 0.012, 0.004), [-0.178, head, 0], [0, 0, PI / 2]), undefined, 0);
  // Iron rings keep it together.
  const iron = s.layer(vary(M.iron, { color: hex('#4d5a4c'), edge: hex('#c8d6bd') }));
  for (const x of [0.13, -0.106])
    iron.add(
      place(
        shape((px, py, pz) => max(abs(hypot(px, pz) - 0.113) - 0.0085, abs(py) - 0.014), [0, 0, 0], 0.14),
        [x, head, 0],
        [0, 0, PI / 2],
      ),
      undefined,
      0,
    );
  s.layer(J.MOSS, { relief: (x, y, z) => fbm(x * 30, y * 30, z * 30, 2) * 0.012, reliefMax: 0.012 })
    .add(ellipsoid([0.02, head + 0.1, 0.01], [0.09, 0.022, 0.06]))
    .add(ellipsoid([-0.09, head + 0.086, -0.035], [0.05, 0.02, 0.04]));
  // And mushrooms like the place.
  const stalks = s.layer(J.STALK);
  const caps = s.layer(J.CAP);
  const glow = s.layer(J.LUMEN);
  for (const [x, z, h, r] of [
    [0.05, 0.022, 0.085, 0.036],
    [0.004, -0.034, 0.056, 0.025],
    [-0.062, 0.018, 0.066, 0.029],
  ]) {
    const y = head + 0.1;
    stalks.add(capsule([x, y - 0.01, z], [x + 0.006, y + h, z], 0.0095, 0.0075), undefined, 0.002);
    caps.add(J.dome([x + 0.006, y + h - 0.004, z], r, r * 0.8), undefined, 0);
    glow.add(
      shape(
        (px, py, pz) => max(hypot(px - x - 0.006, pz - z) - r * 0.82, abs(py - y - h + 0.006) - 0.0042),
        [x, y + h, z],
        r + 0.02,
      ),
      undefined,
      0,
    );
  }
  s.layer(GREEN_GRIP, wound)
    .add(capsule([0, -0.42, 0], [0, -0.2, 0], 0.0285))
    .add(capsule([0, -0.09, 0], [0, 0.11, 0], 0.0285));
  s.layer(J.ROOT, J.knots(0.01)).add(ellipsoid([0, -0.555, 0], [0.036, 0.04, 0.036]));
  vines(s, 0.3, 0.86, 0.0255, 2, 0.095);
  return done(s, 'jungleHammer', [-0.21, -0.61, -0.15], [0.23, 1.26, 0.15], 0.0064, 7600);
}

// ---------------------------------------------------------------- frost
const SILVER = vary(M.gold, { color: hex('#b9cad6'), edge: hex('#ffffff'), rough: 0.3 });
const COLD_WOOD = vary(M.oldWood, { color: hex('#27303f'), edge: hex('#9fb9cb'), wear: 0.7 });
const WOOL: Partial<Layer> = {
  relief: (x, y, z) => sin(y * 150 + atan2(x, z) * 2) * 0.0022,
  reliefMax: 0.003,
};

function frostDaggers(): Sculpt {
  const s = new Sculptor();
  // Icicles from the hall of the Warden. They never melt, and nobody knows why.
  const bend = (t: number): number => t * t * 0.055;
  s.layer(ICE).add(
    shape(
      (x, y, z) => {
        const t = clamp((y - 0.06) / 0.52, 0, 1);
        const px = x - bend(t);
        const w = (0.034 - t * 0.008) * (1 - smoothstep(0.45, 1, t) * 0.97) + 0.003 * sin(y * 90) * (1 - t);
        // Six flat sides
        const d = max(abs(px) / w, (abs(px) * 0.5) / w + abs(z) / (w * 0.42));
        return max((d - 1) * w * 0.38, y - 0.58, 0.05 - y);
      },
      [0.02, 0.32, 0],
      0.31,
    ),
  );
  s.layer(LIT_ICE).add(vein(0.09, 0.42, 0.0052, 0.0135, (y) => bend((y - 0.06) / 0.52)));
  s.layer(SILVER)
    .add(box([0, 0.056, 0], [0.034, 0.015, 0.022], 0.006))
    .add(capsule([0.02, 0.056, 0], [0.082, 0.078, 0], 0.012, 0.003), undefined, 0.01)
    .add(capsule([-0.02, 0.056, 0], [-0.082, 0.078, 0], 0.012, 0.003), undefined, 0.01)
    .add(torus([0, -0.115, 0], 0.0155, 0.006));
  const spikes = s.layer(LIT_ICE);
  spikes
    .add(place(facets(0.013, 0.075, 5, 3), [0.024, 0.066, 0.006], [0.12, 0, -0.62]), undefined, 0)
    .add(place(facets(0.013, 0.066, 5, 5), [-0.024, 0.066, -0.006], [-0.12, 0, 0.62]), undefined, 0)
    .add(place(facets(0.0185, 0.05, 6, 2), [0, -0.122, 0], [PI, 0, 0]), undefined, 0);
  s.layer(EXPEDITION, WOOL).add(capsule([0, -0.105, 0], [0, 0.04, 0], 0.0175, 0.0168));
  return done(s, 'frostDaggers', [-0.1, -0.19, -0.05], [0.12, 0.6, 0.05], 0.004, 3400);
}

function frostTwinhammers(): Sculpt {
  const s = new Sculptor();
  const head = 0.64;
  s.layer(COLD_WOOD).add(capsule([0, -0.17, 0], [0, head + 0.02, 0], 0.0215, 0.02));
  s.layer(ICE)
    .add(place(boulder([0.092, 0.069, 0.066], 3, 0.84, 14), [0.06, head, 0]))
    .add(place(boulder([0.062, 0.058, 0.056], 7, 0.84, 12), [-0.06, head, 0]), undefined, 0.004);
  const silver = s.layer(SILVER);
  silver
    .add(
      subtract(
        box([0, head, 0], [0.017, 0.078, 0.073], 0.006),
        box([0, head, 0], [0.03, 0.05, 0.048], 0.004),
      ),
    )
    .add(torus([0, head - 0.09, 0], 0.0235, 0.0085))
    .add(torus([0, 0.095, 0], 0.0225, 0.007))
    .add(ellipsoid([0, -0.182, 0], [0.029, 0.024, 0.029]));
  s.layer(LIT_ICE)
    .add(place(facets(0.024, 0.115, 5, 4), [0.004, head + 0.066, 0], [0, 0.3, 0.05]), undefined, 0)
    .add(place(facets(0.015, 0.07, 5, 6), [0.03, head + 0.062, 0.012], [0.2, 0, -0.4]), undefined, 0)
    .add(place(facets(0.015, 0.06, 5, 8), [-0.026, head + 0.062, -0.01], [-0.2, 0, 0.45]), undefined, 0);
  const drops = s.layer(ICE);
  for (const [x, z, h] of [
    [0.09, 0.03, 0.05],
    [0.062, -0.034, 0.038],
    [-0.066, 0.022, 0.042],
  ])
    drops.add(place(icicle(0.0095, h, x * 60), [x, head - 0.052, z], [PI, 0, 0]), undefined, 0.003);
  s.layer(SNOW, { relief: (x, y, z) => fbm(x * 30, y * 30, z * 30, 2) * 0.006, reliefMax: 0.007 }).add(
    ellipsoid([0.072, head + 0.06, 0], [0.05, 0.013, 0.036]),
  );
  s.layer(EXPEDITION, WOOL).add(capsule([0, -0.15, 0], [0, 0.085, 0], 0.0245, 0.0235));
  return done(s, 'frostTwinhammers', [-0.15, -0.23, -0.1], [0.18, 0.83, 0.1], 0.0048, 4200);
}

function frostHammer(): Sculpt {
  const s = new Sculptor();
  const head = 1.03;
  s.layer(COLD_WOOD).add(capsule([0, -0.54, 0], [0, head, 0], 0.0235, 0.0225));
  // A block of old ice. Something small and bright is frozen in it.
  s.layer(DARK_ICE).add(place(boulder([0.15, 0.098, 0.094], 5, 0.86, 18), [0.05, head, 0]));
  s.layer(LIT_ICE)
    .add(place(facets(0.05, 0.2, 5, 3), [-0.075, head, 0], [0, 0, PI / 2 + 0.12]), undefined, 0.004)
    .add(place(facets(0.024, 0.13, 5, 6), [-0.08, head + 0.045, 0.02], [0.1, 0, PI / 2 - 0.34]), undefined, 0)
    .add(
      place(facets(0.024, 0.12, 5, 9), [-0.08, head - 0.04, -0.02], [-0.1, 0, PI / 2 + 0.55]),
      undefined,
      0,
    )
    .add(place(facets(0.034, 0.2, 5, 4), [0.0, head + 0.08, 0], [0, 0.4, 0.04]), undefined, 0)
    .add(place(facets(0.022, 0.12, 5, 7), [0.05, head + 0.08, 0.02], [0.24, 0, -0.38]), undefined, 0);
  const frame = (x: number, w: number) =>
    subtract(box([x, head, 0], [w, 0.108, 0.103], 0.008), box([x, head, 0], [w * 2, 0.082, 0.078], 0.006));
  s.layer(SILVER)
    .add(frame(0.136, 0.0135))
    .add(frame(-0.03, 0.0135))
    .add(torus([0, head - 0.125, 0], 0.026, 0.0095))
    .add(torus([0, -0.5, 0], 0.0245, 0.009))
    .add(capsule([0, -0.52, 0], [0, -0.62, 0], 0.0235, 0.004));
  const drops = s.layer(ICE);
  for (let i = 0; i < 6; i++) {
    const x = -0.02 + i * 0.034;
    drops.add(
      place(
        icicle(0.0125, 0.06 + ((i * 37) % 5) * 0.014, i),
        [x, head - 0.082, (i % 2 ? 1 : -1) * 0.042],
        [PI, 0, 0],
      ),
      undefined,
      0.004,
    );
  }
  s.layer(SNOW, { relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 2) * 0.008, reliefMax: 0.009 }).add(
    ellipsoid([0.09, head + 0.085, 0], [0.085, 0.019, 0.055]),
  );
  s.layer(EXPEDITION, WOOL)
    .add(capsule([0, -0.42, 0], [0, -0.2, 0], 0.0275))
    .add(capsule([0, -0.09, 0], [0, 0.11, 0], 0.0275));
  return done(s, 'frostHammer', [-0.3, -0.64, -0.13], [0.25, 1.32, 0.13], 0.0064, 6400);
}

// ---------------------------------------------------------------- lava
const FIRE_GRIP = vary(M.darkLeather, { color: hex('#38201a'), edge: hex('#a0623e') });
const EDGE_IRON = vary(SCALED_IRON, { rough: 0.3, metal: 0.55, edge: hex('#ffd2a0'), wear: 0.9 });
/** A crust with melted rock below it. */
const crusted = (s: Sculptor, body: Shape, size: number, seed: number): void => {
  s.layer(CRUST, cracks(size, size * 0.24, 0.17, seed)).add(body, undefined, 0);
  s.layer(HOT).add(under(body, size * 0.13), undefined, 0);
};

function lavaLongsword(): Sculpt {
  const s = new Sculptor();
  const half = (t: number): number => (0.054 - 0.013 * t + sin(t * 23) * 0.0035) * pointed(t, 0.85);
  s.layer(EDGE_IRON).add(blade(0.13, 1.23, half, 0.0145, undefined, 0.86));
  s.layer(HOT).add(vein(0.16, 1.08, 0.0098, 0.0092));
  const copper = s.layer(COPPER);
  copper
    .add(box([0, 0.112, 0], [0.05, 0.024, 0.03], 0.009))
    .add(torus([0, -0.146, 0], 0.0175, 0.0075))
    .add(ellipsoid([0, -0.184, 0], [0.033, 0.034, 0.026]));
  for (const k of [1, -1])
    copper
      .add(capsule([0.03 * k, 0.112, 0], [0.13 * k, 0.1, 0], 0.0175, 0.015), undefined, 0.016)
      .add(capsule([0.13 * k, 0.1, 0], [0.182 * k, 0.142, 0], 0.015, 0.0105), undefined, 0.012)
      .add(capsule([0.182 * k, 0.142, 0], [0.176 * k, 0.208, 0], 0.0105, 0.002), undefined, 0.008)
      .add(capsule([0.1 * k, 0.108, 0], [0.108 * k, 0.166, 0], 0.0105, 0.002), undefined, 0.01);
  s.layer(vary(HOT, { glow: 0.95 }))
    .add(sphere([0, 0.112, 0.03], 0.0135))
    .add(sphere([0, 0.112, -0.03], 0.0135))
    .add(sphere([0, -0.184, 0.021], 0.0135))
    .add(sphere([0, -0.184, -0.021], 0.0135));
  s.layer(FIRE_GRIP, wound).add(capsule([0, -0.14, 0], [0, 0.09, 0], 0.0185, 0.0205));
  return done(s, 'lavaLongsword', [-0.21, -0.24, -0.06], [0.21, 1.25, 0.06], 0.0046, 5000);
}

function lavaTwinhammers(): Sculpt {
  const s = new Sculptor();
  const head = 0.64;
  s.layer(SCALED_IRON).add(capsule([0, -0.17, 0], [0, head, 0], 0.0205, 0.02));
  crusted(s, box([0.018, head, 0], [0.088, 0.062, 0.059], 0.016), 0.052, 2);
  s.layer(SCALED_IRON)
    .add(box([0.118, head, 0], [0.021, 0.077, 0.073], 0.012))
    .add(capsule([-0.06, head, 0], [-0.142, head + 0.012, 0], 0.044, 0.006), undefined, 0.012);
  s.layer(vary(HOT, { glow: 0.95 })).add(box([0.139, head, 0], [0.0045, 0.052, 0.049], 0.003));
  s.layer(COPPER)
    .add(box([0.082, head, 0], [0.0095, 0.068, 0.0645], 0.005))
    .add(box([-0.054, head, 0], [0.0095, 0.068, 0.0645], 0.005))
    .add(torus([0, head - 0.08, 0], 0.0235, 0.0085))
    .add(torus([0, 0.095, 0], 0.0225, 0.007))
    .add(ellipsoid([0, -0.182, 0], [0.032, 0.026, 0.032]));
  s.layer(vary(M.flame, { glow: 2.2 }))
    .add(place(flame(0.017, 0.082, 2), [0.01, head + 0.055, 0]), undefined, 0)
    .add(place(flame(0.011, 0.05, 5), [0.036, head + 0.055, 0.016]), undefined, 0);
  s.layer(FIRE_GRIP, wound).add(capsule([0, -0.15, 0], [0, 0.085, 0], 0.0245, 0.0235));
  return done(s, 'lavaTwinhammers', [-0.16, -0.23, -0.1], [0.17, 0.81, 0.1], 0.0048, 4200);
}

function lavaSpear(): Sculpt {
  const s = new Sculptor();
  s.layer(SCALED_IRON, {
    relief: (x, y, z) => fbm(x * 30, y * 12, z * 30, 3) * 0.002,
    reliefMax: 0.002,
  }).add(capsule([0, -0.95, 0], [0, 1.15, 0], 0.0185));
  // The blade moves like a flame, even when it lies still.
  const bend = (t: number): number => sin(t * 11) * 0.0135 * (1 - t * 0.6);
  s.layer(EDGE_IRON).add(
    blade(1.2, 1.74, (t) => (0.024 + sin(min(1, t * 1.4) * 2.6) * 0.03) * pointed(t, 0.5), 0.0145, bend),
  );
  s.layer(HOT).add(vein(1.23, 1.6, 0.0075, 0.0162, (y) => bend((y - 1.2) / 0.54)));
  const copper = s.layer(COPPER);
  copper
    .add(capsule([0, 1.1, 0], [0, 1.24, 0], 0.0275, 0.018))
    .add(torus([0, 1.1, 0], 0.0265, 0.0085))
    .add(torus([0, -0.9, 0], 0.0215, 0.008))
    .add(capsule([0, -0.92, 0], [0, -1.04, 0], 0.0205, 0.003));
  for (const k of [1, -1])
    copper
      .add(capsule([0.014 * k, 1.17, 0], [0.074 * k, 1.196, 0], 0.0125, 0.0095), undefined, 0.01)
      .add(capsule([0.074 * k, 1.196, 0], [0.09 * k, 1.3, 0], 0.0095, 0.0015), undefined, 0.006);
  s.layer(vary(HOT, { glow: 0.95 }))
    .add(sphere([0, 1.17, 0.024], 0.0125))
    .add(sphere([0, 1.17, -0.024], 0.0125));
  crusted(s, capsule([0, 0.98, 0], [0, 1.065, 0], 0.029, 0.031), 0.034, 4);
  s.layer(FIRE_GRIP, wound)
    .add(capsule([0, -0.14, 0], [0, 0.14, 0], 0.0225))
    .add(capsule([0, -0.62, 0], [0, -0.4, 0], 0.0225));
  return done(s, 'lavaSpear', [-0.12, -1.07, -0.07], [0.12, 1.76, 0.07], 0.0056, 5400);
}

function lavaHammer(): Sculpt {
  const s = new Sculptor();
  const head = 1.02;
  s.layer(SCALED_IRON).add(capsule([0, -0.54, 0], [0, head, 0], 0.0235, 0.0235));
  // An anvil on a pole. The furnace is still inside.
  crusted(s, box([0.0, head, 0], [0.112, 0.086, 0.082], 0.022), 0.07, 6);
  s.layer(SCALED_IRON)
    .add(box([0.142, head, 0], [0.038, 0.106, 0.1], 0.014))
    .add(capsule([-0.09, head + 0.02, 0], [-0.25, head + 0.045, 0], 0.062, 0.008), undefined, 0.02)
    .add(box([0, head + 0.1, 0], [0.046, 0.022, 0.044], 0.008))
    .add(cylinder([0, head + 0.145, 0], 0.031, 0.034, 0.006), undefined, 0.01);
  s.layer(vary(HOT, { glow: 0.95 }))
    .add(box([0.181, head, 0], [0.0055, 0.082, 0.076], 0.004))
    .add(cylinder([0, head + 0.175, 0], 0.023, 0.007, 0.002));
  s.layer(vary(M.flame, { glow: 2.2 }))
    .add(place(flame(0.025, 0.12, 1), [0, head + 0.176, 0]), undefined, 0)
    .add(place(flame(0.013, 0.07, 4), [0.014, head + 0.176, 0.01]), undefined, 0);
  const copper = s
    .layer(COPPER)
    .add(box([0.1, head, 0], [0.0115, 0.0935, 0.0895], 0.006))
    .add(box([-0.084, head, 0], [0.0115, 0.0935, 0.0895], 0.006))
    .add(torus([0, head - 0.115, 0], 0.0265, 0.0095))
    .add(torus([0, -0.5, 0], 0.0245, 0.0095))
    .add(place(box([0, 0, 0], [0.032, 0.032, 0.028], 0.008), [0, -0.55, 0], [0, 0, PI / 4]));
  for (const y of [1, -1])
    for (const z of [1, -1]) copper.add(sphere([0.142, head + 0.076 * y, 0.101 * z], 0.0115), undefined, 0);
  s.layer(FIRE_GRIP, wound)
    .add(capsule([0, -0.42, 0], [0, -0.2, 0], 0.0275))
    .add(capsule([0, -0.09, 0], [0, 0.11, 0], 0.0275));
  return done(s, 'lavaHammer', [-0.28, -0.62, -0.13], [0.21, 1.34, 0.13], 0.0064, 6400);
}

// ---------------------------------------------------------------- tombs
const GRAVE_GRIP = vary(M.darkLeather, { color: hex('#241c30'), edge: hex('#8a7ba6') });
const GHOST: Material = vary(VIOLET, {
  color: hex('#5a22c8'),
  glow: 0.55,
  edge: hex('#d2b4ff'),
  rough: 0.35,
});
/** Silver that turns to night near the grip. */
const nightSilver = (from: number, tip: number): Material =>
  material(
    (x, y, z): Rgb => {
      const t = clamp((y - from) / (tip - from), 0, 1);
      const old = clamp(fbm(x * 24, y * 9, z * 24, 3) * 1.3 + 0.35, 0, 1);
      return blend(blend(hex('#c9c6d6'), hex('#7d7892'), old), hex('#2a1d4a'), smoothstep(0.32, 0, t) * 0.8);
    },
    { rough: 0.2, metal: 0.6, detail: 'metal', edge: hex('#ffffff'), wear: 0.85, crease: 0.5, vary: 0.12 },
  );

function tombLongsword(): Sculpt {
  const s = new Sculptor();
  const [from, tip] = [0.13, 1.24];
  const half = (t: number): number => (0.045 - t * 0.01) * pointed(t, 0.82);
  s.layer(nightSilver(from, tip)).add(blade(from, tip, half, 0.0125, undefined, 0.7));
  // The blade that it had in its first life still follows it, in pieces.
  const old = place(
    blade(from, tip, (t) => half(t) * 0.92, 0.0075),
    [0.046, 0.05, 0],
  );
  s.layer(GHOST).add(
    shape(
      (x, y, z) => {
        const gap = abs(((y * 6.2 + x * 3 + 10) % 1) - 0.5) * 0.16 - 0.009;
        return max(old.d(x, y, z), -gap * 0.8);
      },
      old.c,
      old.r,
    ),
    undefined,
    0,
  );
  const silver = s.layer(TARNISH);
  silver
    .add(ellipsoid([0, 0.112, 0], [0.043, 0.028, 0.026]), undefined, 0.01)
    .add(torus([0, -0.142, 0], 0.0175, 0.0065));
  for (const k of [1, -1]) {
    J.cord(
      silver,
      J.curve(
        [
          [0, 0.112, 0],
          [0.075 * k, 0.1, 0],
          [0.145 * k, 0.122, 0],
          [0.17 * k, 0.19, 0],
        ],
        4,
      ),
      0.0165,
      0.0035,
      0.006,
    );
    J.cord(
      silver,
      [
        [0.07 * k, 0.1, 0],
        [0.092 * k, 0.06, 0],
      ],
      0.0085,
      0.002,
      0.006,
    );
  }
  for (const z of [0.025, -0.025])
    s.layer(VIOLET).add(ellipsoid([0, 0.112, z], [0.0135, 0.0165, 0.0085]), undefined, 0);
  skull(s.layer(OLD_BONE), [0, -0.185, 0.004], 0, 0.36);
  s.layer(GRAVE_GRIP, wound).add(capsule([0, -0.14, 0], [0, 0.09, 0], 0.018, 0.02));
  return done(s, 'tombLongsword', [-0.2, -0.25, -0.06], [0.2, 1.31, 0.06], 0.0046, 5600);
}

function tombDaggers(): Sculpt {
  const s = new Sculptor();
  // Black glass from under the first grave
  const bend = (t: number): number => t * t * 0.12 - sin(t * PI) * 0.018;
  s.layer(ONYX).add(
    blade(0.07, 0.58, (t) => (0.036 - 0.004 * t + sin(t * 16) * 0.0028) * pointed(t, 0.5), 0.0125, bend),
  );
  s.layer(VIOLET).add(vein(0.09, 0.46, 0.0046, 0.0128, (y) => bend((y - 0.07) / 0.51)));
  s.layer(OLD_BONE)
    .add(capsule([0.0, 0.058, 0], [0.075, 0.036, 0], 0.0145, 0.0095), undefined, 0.008)
    .add(sphere([0.081, 0.041, 0], 0.012), undefined, 0.006)
    .add(sphere([0.08, 0.028, 0], 0.0105), undefined, 0.006)
    .add(capsule([0, 0.058, 0], [-0.062, 0.086, 0], 0.0145, 0.004), undefined, 0.008);
  skull(s.layer(OLD_BONE), [0, -0.142, 0.002], 0, 0.27);
  s.layer(SHROUD, { relief: (_x, y) => abs(sin(y * 120)) * 0.003, reliefMax: 0.003 }).add(
    capsule([0, -0.115, 0], [0, 0.047, 0], 0.0175, 0.0168),
  );
  s.layer(TARNISH)
    .add(torus([0, -0.108, 0], 0.0165, 0.0055))
    .add(torus([0, 0.043, 0], 0.0175, 0.0055));
  return done(s, 'tombDaggers', [-0.09, -0.19, -0.05], [0.16, 0.61, 0.05], 0.004, 3600);
}

function tombTwinhammers(): Sculpt {
  const s = new Sculptor();
  const head = 0.64;
  s.layer(vary(M.oldWood, { color: hex('#2b2535'), edge: hex('#8d80a4') })).add(
    capsule([0, -0.17, 0], [0, head, 0], 0.0215, 0.02),
  );
  // Two stones from graves without a name. Now they have one.
  const stone = place(hewn([0.106, 0.069, 0.062], 4, 2), [0.018, head, 0]);
  const cross = (z: number): Shape[] => [
    box([0.02, head, z], [0.05, 0.0085, 0.012], 0.002),
    box([0.04, head, z], [0.0085, 0.032, 0.012], 0.002),
  ];
  const pale = s.layer(PALE, {
    relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 3) * 0.004,
    reliefMax: 0.004,
  });
  pale.add(stone);
  for (const z of [0.062, -0.062]) for (const c of cross(z)) pale.cut(c);
  const light = s.layer(VIOLET);
  for (const z of [0.0555, -0.0555]) for (const c of cross(z)) light.add(c, undefined, 0);
  s.layer(TARNISH)
    .add(
      subtract(
        box([0.094, head, 0], [0.012, 0.077, 0.07], 0.005),
        box([0.094, head, 0], [0.03, 0.05, 0.045]),
      ),
    )
    .add(
      subtract(
        box([-0.058, head, 0], [0.012, 0.077, 0.07], 0.005),
        box([-0.058, head, 0], [0.03, 0.05, 0.045]),
      ),
    )
    .add(torus([0, head - 0.088, 0], 0.0235, 0.0085))
    .add(torus([0, 0.095, 0], 0.0225, 0.007))
    .add(place(thornCross(0.034, 0.0072), [0, head + 0.094, 0]), undefined, 0.012)
    .add(ellipsoid([0, -0.182, 0], [0.029, 0.026, 0.029]));
  s.layer(SHROUD, { relief: (_x, y) => abs(sin(y * 120)) * 0.0032, reliefMax: 0.0032 })
    .add(capsule([0, -0.15, 0], [0, 0.085, 0], 0.0245, 0.0235))
    .add(capsule([0.02, 0.08, 0.01], [0.045, 0.0, 0.026], 0.011, 0.006), undefined, 0.006);
  return done(s, 'tombTwinhammers', [-0.13, -0.23, -0.1], [0.16, 0.81, 0.1], 0.0048, 4200);
}

function tombSpear(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.oldWood, { color: hex('#2b2535'), edge: hex('#8d80a4'), wear: 0.7 })).add(
    capsule([0, -0.95, 0], [0, 1.14, 0], 0.0195, 0.0185),
  );
  const [from, tip] = [1.22, 1.76];
  s.layer(nightSilver(from, tip)).add(
    blade(
      from,
      tip,
      (t) => (0.03 + sin(t * PI) * 0.006 - t * 0.004) * pointed(t, 0.62),
      0.0135,
      undefined,
      0.5,
    ),
  );
  const ghost = place(
    blade(from, tip, (t) => 0.029 * pointed(t, 0.6), 0.0066),
    [0.034, 0.034, 0],
  );
  s.layer(GHOST).add(
    shape(
      (x, y, z) => max(ghost.d(x, y, z), -(abs(((y * 8 + x * 3 + 10) % 1) - 0.5) * 0.12 - 0.008) * 0.8),
      ghost.c,
      ghost.r,
    ),
    undefined,
    0,
  );
  // The sign that stands on every door down there
  const silver = s.layer(TARNISH);
  silver
    .add(capsule([0, 1.08, 0], [0, 1.25, 0], 0.0265, 0.0165))
    .add(torus([0, 1.08, 0], 0.0245, 0.0085))
    .add(torus([0, -0.9, 0], 0.0215, 0.008))
    .add(capsule([0, -0.92, 0], [0, -1.05, 0], 0.021, 0.003));
  for (const k of [1, -1])
    J.cord(
      silver,
      J.curve(
        [
          [0.01 * k, 1.205, 0],
          [0.075 * k, 1.19, 0],
          [0.112 * k, 1.235, 0],
          [0.082 * k, 1.33, 0],
        ],
        4,
      ),
      0.0135,
      0.0025,
      0.006,
    );
  for (const z of [0.0245, -0.0245])
    s.layer(VIOLET).add(ellipsoid([0, 1.155, z], [0.0115, 0.017, 0.0075]), undefined, 0);
  const torn = s.layer(SHROUD, {
    relief: (x, y, z) => sin(atan2(x, z) * 5 + y * 60) * 0.003,
    reliefMax: 0.004,
  });
  torn
    .add(capsule([0, 1.04, 0], [0, 0.9, 0], 0.0245, 0.0265))
    .add(capsule([0.024, 0.98, 0.008], [0.062, 0.8, 0.02], 0.0125, 0.005), undefined, 0.008)
    .add(capsule([-0.02, 0.95, -0.01], [-0.048, 0.82, -0.02], 0.0115, 0.004), undefined, 0.008);
  s.layer(GRAVE_GRIP, wound)
    .add(capsule([0, -0.14, 0], [0, 0.14, 0], 0.0228))
    .add(capsule([0, -0.62, 0], [0, -0.4, 0], 0.0228));
  return done(s, 'tombSpear', [-0.14, -1.08, -0.07], [0.14, 1.83, 0.07], 0.0056, 5600);
}

export const MODELS = {
  jungleLongsword,
  jungleDaggers,
  jungleGreatsword,
  jungleSpear,
  jungleHammer,
  frostDaggers,
  frostTwinhammers,
  frostHammer,
  lavaLongsword,
  lavaTwinhammers,
  lavaSpear,
  lavaHammer,
  tombLongsword,
  tombDaggers,
  tombTwinhammers,
  tombSpear,
};
