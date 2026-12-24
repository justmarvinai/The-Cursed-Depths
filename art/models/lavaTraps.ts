import { fbm } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  type Shape,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { boulder } from '../parts/frost.ts';
import { ASH, BASALT, COPPER, CRUST, column, cracks, HOT, MELT, SCALED_IRON, under } from '../parts/lava.ts';

const { cos, PI, sin } = Math;
type V = [number, number, number];
const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});
const rough = (f: number, k: number) => ({
  relief: (x: number, y: number, z: number): number => fbm(x * f, y * f, z * f, 3) * k,
  reliefMax: k,
});

/** The head of a beast in the wall. It breathes fire along +z. */
function lavaJet(): Sculpt {
  const s = new Sculptor();
  const y = 0.62;
  const stone = s.layer(BASALT, rough(7, 0.02));
  stone
    .add(place(column(0.34, 1.0, 2), [-0.5, 0, -0.44]), undefined, 0)
    .add(place(column(0.3, 0.86, 5), [0.52, 0, -0.42]), undefined, 0)
    .add(place(column(0.36, 1.36, 7), [0.02, 0, -0.6]), undefined, 0)
    .add(ellipsoid([0, y + 0.12, -0.12], [0.42, 0.36, 0.42]), undefined, 0.05)
    .add(ellipsoid([0, y + 0.13, 0.22], [0.27, 0.16, 0.24]), undefined, 0.08)
    .add(ellipsoid([0, y - 0.34, 0.12], [0.27, 0.1, 0.3]), undefined, 0.05)
    .add(capsule([0.13, y + 0.31, 0.14], [0.34, y + 0.27, 0.02], 0.075, 0.06), undefined, 0.03)
    .add(capsule([-0.13, y + 0.31, 0.14], [-0.34, y + 0.27, 0.02], 0.075, 0.06), undefined, 0.03)
    .cut(ellipsoid([0, y - 0.1, 0.26], [0.235, 0.17, 0.52]))
    .cut(ellipsoid([0.17, y + 0.2, 0.2], [0.065, 0.05, 0.07]))
    .cut(ellipsoid([-0.17, y + 0.2, 0.2], [0.065, 0.05, 0.07]))
    .cut(sphere([0.07, y + 0.17, 0.46], 0.03))
    .cut(sphere([-0.07, y + 0.17, 0.46], 0.03));
  const horn = s.layer(COPPER);
  for (const k of [-1, 1])
    horn
      .add(capsule([k * 0.3, y + 0.36, -0.06], [k * 0.52, y + 0.52, 0.0], 0.075, 0.055), undefined, 0.03)
      .add(capsule([k * 0.52, y + 0.52, 0.0], [k * 0.56, y + 0.78, 0.13], 0.055, 0.012), undefined, 0.03);
  const teeth = s.layer(SCALED_IRON);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.082;
    const z = 0.4 - Math.abs(i) * 0.05;
    teeth
      .add(capsule([x, y + 0.03, z], [x, y - 0.1, z + 0.015], 0.032, 0.006), undefined, 0)
      .add(capsule([x + 0.04, y - 0.27, z], [x + 0.04, y - 0.14, z + 0.01], 0.032, 0.006), undefined, 0);
  }
  teeth.add(place(torus([0, 0, 0], 0.27, 0.035), [0, y - 0.1, 0.1], [PI / 2, 0, 0]), undefined, 0);
  s.layer(HOT)
    .add(ellipsoid([0, y - 0.1, -0.12], [0.2, 0.14, 0.09]))
    .add(sphere([0.165, y + 0.2, 0.18], 0.036))
    .add(sphere([-0.165, y + 0.2, 0.18], 0.036));
  s.layer(ASH, rough(8, 0.03)).add(ellipsoid([0, -0.05, 0.12], [0.66, 0.12, 0.42]), undefined, 0.05);
  return done('lavaJet', s, [-0.9, -0.08, -1.0], [0.9, 1.48, 0.62], 0.0155, 3600);
}

/** A hole in the ground. Whatever it has spat out before lies around it. */
function lavaGeyser(): Sculpt {
  const s = new Sculptor();
  const crust = s.layer(CRUST, cracks(0.26, 0.05, 0.18, 4));
  const melt = s.layer(HOT);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    const k = 0.8 + 0.2 * sin(i * 2.7);
    const rock = place(
      boulder([0.21 * k, 0.17 * k, 0.18 * k], i, 0.84, 14),
      [sin(a) * 0.62, 0.06, cos(a) * 0.62],
      [0, a, 0],
    );
    crust.add(rock, undefined, 0.05);
    melt.add(under(rock, 0.034), undefined, 0.05);
  }
  crust.add(
    subtract(ellipsoid([0, -0.05, 0], [0.98, 0.17, 0.98]), ellipsoid([0, 0.1, 0], [0.5, 0.4, 0.5])),
    undefined,
    0.06,
  );
  s.layer(MELT, rough(8, 0.03)).add(ellipsoid([0, -0.02, 0], [0.56, 0.07, 0.56]));
  return done('lavaGeyser', s, [-1.05, -0.12, -1.05], [1.05, 0.36, 1.05], 0.0165, 3200);
}

/** A raft of basalt columns. Whoever steps on it should not stay. */
function lavaSlab(): Sculpt {
  const s = new Sculptor();
  const stone = s.layer(BASALT, rough(7, 0.014));
  const step = 0.43;
  for (let q = -3; q <= 3; q++)
    for (let p = -3; p <= 3; p++) {
      const x = (p + (q & 1) * 0.5) * step;
      const z = q * step * 0.87;
      const d = Math.hypot(x, z);
      if (d > 1.08) continue;
      const h = 0.36 + 0.035 * sin(p * 5.1 + q * 3.3) - (d > 0.8 ? 0.035 : 0);
      stone.add(place(column(step * 0.515, h, p * 3.1 + q * 7.7 + 1), [x, -0.3, z]), undefined, 0);
    }
  stone.cut(box([0, -0.9, 0], [3, 0.5, 3]));
  s.layer(vary(HOT, { glow: 0.5 })).add(ellipsoid([0, -0.22, 0], [1.16, 0.15, 1.16]), undefined, 0);
  return done('lavaSlab', s, [-1.4, -0.42, -1.4], [1.4, 0.2, 1.4], 0.018, 3200);
}

/** What a golem throws, and what a Colossus throws. */
function lavaLump(): Sculpt {
  const s = new Sculptor();
  const body = boulder([0.36, 0.32, 0.34], 4, 0.88, 20);
  s.layer(CRUST, cracks(0.19, 0.055, 0.22, 6)).add(body, undefined, 0);
  s.layer(HOT).add(under(body, 0.03), undefined, 0);
  return done('lavaLump', s, [-0.5, -0.45, -0.48], [0.5, 0.45, 0.48], 0.0125, 1400);
}

// ---- Keepsakes: small things that somebody once cared about, about 40 cm wide.
const small = (name: string, s: Sculptor, w = 0.28, h = 0.3, cell = 0.0065, vertices = 1500): Sculpt =>
  done(name, s, [-w, -0.03, -w], [w, h, w], cell, vertices);
const flat = (s: Shape, y = 0.05, turn = 0): Shape => place(s, [0, y, 0], [-PI / 2 + 0.12, 0, turn]);

function lavaKeepRope(): Sculpt {
  const s = new Sculptor();
  const twist = {
    relief: (x: number, y: number, z: number): number => sin(Math.atan2(x, z) * 46 + y * 90) * 0.0035,
    reliefMax: 0.004,
  };
  const rope = s.layer(M.sackcloth, twist);
  for (let i = 0; i < 3; i++)
    rope.add(
      place(torus([0, 0, 0], 0.15 - i * 0.012, 0.02), [i * 0.01, 0.03 + i * 0.034, 0], [0.04 * i, 0, 0.03]),
      undefined,
      0,
    );
  rope.add(capsule([0.15, 0.05, 0.02], [0.21, 0.04, 0.15], 0.019), undefined, 0.02);
  s.layer(CRUST, twist).add(capsule([0.21, 0.04, 0.15], [0.12, 0.03, 0.24], 0.02, 0.012), undefined, 0.02);
  s.layer(HOT).add(sphere([0.115, 0.03, 0.245], 0.012), undefined, 0.01);
  return small('lavaKeepRope', s, 0.28, 0.17);
}

function lavaKeepPipe(): Sculpt {
  const s = new Sculptor();
  const clay = s.layer(material('#cfc3ac', { rough: 0.75, edge: hex('#efe6d3'), crease: 0.8, vary: 0.25 }));
  clay
    .add(capsule([-0.15, 0.06, 0], [-0.14, 0.17, 0.0], 0.06, 0.068), undefined, 0.02)
    .add(capsule([-0.12, 0.045, 0], [0.24, 0.035, 0.06], 0.024, 0.014), undefined, 0.03)
    .cut(capsule([-0.138, 0.17, 0], [-0.135, 0.3, 0], 0.048));
  s.layer(M.black).add(cylinder([-0.14, 0.17, 0], 0.045, 0.012, 0.004));
  return small('lavaKeepPipe', s, 0.27, 0.27, 0.0075);
}

function lavaKeepFlask(): Sculpt {
  const s = new Sculptor();
  s.layer(M.leather)
    .add(flat(ellipsoid([0, 0.02, 0], [0.13, 0.15, 0.06]), 0.07, 0.4), undefined, 0.02)
    .add(flat(capsule([0, 0.14, 0], [0, 0.22, 0], 0.04, 0.03), 0.07, 0.4), undefined, 0.03)
    .cut(flat(ellipsoid([0.02, 0.0, 0.07], [0.07, 0.09, 0.03]), 0.07, 0.4));
  s.layer(M.brass)
    .add(flat(place(torus([0, 0, 0], 0.036, 0.009), [0, 0.2, 0]), 0.07, 0.4), undefined, 0)
    .add(place(capsule([0, 0, 0], [0, 0.03, 0], 0.024), [0.14, 0.03, 0.12], [0.8, 0, 0.7]), undefined, 0);
  s.layer(M.darkLeather)
    .add(capsule([0.1, 0.06, -0.12], [0.2, 0.03, 0.02], 0.009), undefined, 0.01)
    .add(capsule([0.2, 0.03, 0.02], [0.14, 0.03, 0.12], 0.009), undefined, 0.01);
  return small('lavaKeepFlask', s, 0.28, 0.2);
}

function lavaKeepApron(): Sculpt {
  const s = new Sculptor();
  const fold = {
    relief: (x: number, y: number, z: number): number =>
      sin(x * 34 + fbm(x * 9, y * 9, z * 9, 2) * 5) * 0.007 + fbm(x * 30, y * 30, z * 30, 2) * 0.004,
    reliefMax: 0.012,
  };
  s.layer(M.leather, fold)
    .add(place(box([0, 0.05, 0], [0.19, 0.02, 0.16], 0.018), [0, 0, 0], [0.04, 0.2, 0]), undefined, 0.02)
    .add(
      place(box([0.01, 0.09, 0.02], [0.17, 0.018, 0.12], 0.016), [0, 0, 0], [0, 0.1, 0.05]),
      undefined,
      0.02,
    );
  s.layer(M.darkLeather)
    .add(capsule([0.17, 0.1, 0.1], [0.25, 0.03, 0.22], 0.011), undefined, 0.02)
    .add(capsule([-0.17, 0.09, 0.09], [-0.24, 0.02, 0.17], 0.011), undefined, 0.02);
  const gold = s.layer(vary(M.gold, { glow: 0.02 }));
  for (const [x, z, r] of [
    [0.04, 0.03, 0.026],
    [-0.06, -0.02, 0.018],
    [0.1, -0.04, 0.014],
    [-0.02, 0.09, 0.012],
  ])
    gold.add(ellipsoid([x, 0.112, z], [r, 0.008, r * 0.8]), undefined, 0.02);
  return small('lavaKeepApron', s, 0.3, 0.17);
}

function lavaKeepCoin(): Sculpt {
  const s = new Sculptor();
  const gold = s.layer(vary(M.gold, { glow: 0.02 }));
  gold
    .add(place(ellipsoid([0, 0, 0], [0.12, 0.022, 0.12]), [0, 0.05, 0], [0.3, 0, 0.1]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.11, 0.013), [0, 0.055, 0], [0.3, 0, 0.1]), undefined, 0.01)
    .add(capsule([0.04, 0.03, 0.1], [0.08, 0.012, 0.2], 0.032, 0.022), undefined, 0.04)
    .add(ellipsoid([0.085, 0.01, 0.21], [0.05, 0.014, 0.04]), undefined, 0.03)
    .add(ellipsoid([-0.16, 0.012, 0.09], [0.035, 0.012, 0.028]), undefined, 0.01);
  s.layer(BASALT, rough(16, 0.008)).add(ellipsoid([0, -0.01, 0.03], [0.24, 0.035, 0.24]), undefined, 0);
  return small('lavaKeepCoin', s, 0.27, 0.16, 0.006);
}

function lavaKeepCollar(): Sculpt {
  const s = new Sculptor();
  const band = subtract(
    intersect(
      ellipsoid([0, 0.05, 0], [0.17, 0.2, 0.15]),
      intersect(halfSpace([0, 1, 0], 0.085), halfSpace([0, -1, 0], -0.01)),
    ),
    ellipsoid([0, 0.05, 0], [0.153, 0.3, 0.133]),
  );
  s.layer(M.leather).add(band, undefined, 0);
  const iron = s.layer(SCALED_IRON);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + 0.3;
    iron.add(
      capsule([sin(a) * 0.166, 0.05, cos(a) * 0.146], [sin(a) * 0.205, 0.055, cos(a) * 0.185], 0.016, 0.004),
      undefined,
      0,
    );
  }
  s.layer(M.brass)
    .add(place(ellipsoid([0, 0, 0], [0.045, 0.045, 0.007]), [0, 0.03, 0.215], [-1.1, 0, 0]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.016, 0.005), [0, 0.05, 0.175], [0, 0, PI / 2]), undefined, 0);
  return small('lavaKeepCollar', s, 0.27, 0.13, 0.006);
}

function lavaKeepCandle(): Sculpt {
  const s = new Sculptor();
  const wax = s.layer(vary(M.black, { rough: 0.35, edge: BASALT.edge, wear: 0.8 }));
  wax
    .add(capsule([0, 0.02, 0], [0.012, 0.27, 0], 0.052, 0.044), undefined, 0.03)
    .add(ellipsoid([0, 0.01, 0], [0.13, 0.03, 0.12]), undefined, 0.05);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1;
    wax.add(
      capsule(
        [sin(a) * 0.045, 0.27 - i * 0.006, cos(a) * 0.045],
        [sin(a) * 0.066, 0.14 - (i % 3) * 0.04, cos(a) * 0.066],
        0.016,
        0.012,
      ),
      undefined,
      0.02,
    );
  }
  s.layer(COPPER).add(torus([0, 0.022, 0], 0.14, 0.012), undefined, 0.01);
  s.layer(vary(M.flame, { glow: 3 })).add(
    place(ellipsoid([0, 0, 0], [0.016, 0.036, 0.016]), [0.013, 0.34, 0]),
    undefined,
    0.01,
  );
  return small('lavaKeepCandle', s, 0.18, 0.4);
}

function lavaKeepMould(): Sculpt {
  const s = new Sculptor();
  const clay = s.layer(vary(M.sackcloth, { color: [0.17, 0.075, 0.045], detail: 'stone' }), rough(18, 0.006));
  clay.add(place(box([0, 0.055, 0], [0.22, 0.045, 0.17], 0.02), [0, 0, 0], [0.1, 0.2, 0]), undefined, 0);
  for (const [x, z, r] of [
    [-0.13, -0.08, 0.05],
    [-0.02, -0.08, 0.05],
    [-0.13, 0.05, 0.05],
    [-0.02, 0.05, 0.05],
    [0.12, -0.01, 0.075],
  ])
    clay.cut(place(ellipsoid([x, 0.105, z], [r, 0.03, r]), [0, 0, 0], [0.1, 0.2, 0]));
  return small('lavaKeepMould', s, 0.28, 0.16);
}

/** The last of it. A long fuse is for people who have somewhere to go. */
function lavaKeepFuse(): Sculpt {
  const s = new Sculptor();
  const cord = s.layer(vary(M.sackcloth, { color: hex('#8c6f4a') }), {
    relief: (x, y, z) => sin(Math.atan2(x, z) * 52 + y * 110) * 0.003,
    reliefMax: 0.004,
  });
  for (let i = 0; i < 4; i++)
    cord.add(
      place(
        torus([0, 0, 0], 0.075 + (i % 2) * 0.012, 0.0135),
        [-0.1, 0.02 + i * 0.022, 0.02],
        [0.05, i, 0.04],
      ),
      undefined,
      0,
    );
  cord
    .add(capsule([-0.03, 0.08, 0.06], [0.05, 0.05, 0.12], 0.0125), undefined, 0.01)
    .add(capsule([0.05, 0.05, 0.12], [0.14, 0.03, 0.08], 0.0125), undefined, 0.01);
  s.layer(CRUST).add(capsule([0.14, 0.03, 0.08], [0.2, 0.024, 0.01], 0.013, 0.009), undefined, 0.004);
  s.layer(HOT).add(sphere([0.205, 0.024, 0.0], 0.017), undefined, 0.004);
  // Three sticks that were not needed any more.
  const stick = s.layer(material('#a8412c', { rough: 0.85, edge: hex('#e6a184'), crease: 0.7 }));
  for (const [x, y, z] of [
    [0.07, 0.03, -0.13],
    [0.07, 0.03, -0.065],
    [0.07, 0.083, -0.098],
  ])
    stick.add(place(cylinder([0, 0, 0], 0.031, 0.1, 0.006), [x, y, z], [0, 0.1, PI / 2]), undefined, 0);
  s.layer(M.sackcloth).add(box([0.07, 0.055, -0.098], [0.014, 0.062, 0.072], 0.028), undefined, 0);
  return small('lavaKeepFuse', s, 0.27, 0.2);
}

export const MODELS: Record<string, () => Sculpt> = {
  lavaJet,
  lavaGeyser,
  lavaSlab,
  lavaLump,
  lavaKeepRope,
  lavaKeepPipe,
  lavaKeepFlask,
  lavaKeepApron,
  lavaKeepCoin,
  lavaKeepCollar,
  lavaKeepCandle,
  lavaKeepMould,
  lavaKeepFuse,
};
