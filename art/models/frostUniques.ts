import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  intersect,
  place,
  type Shape,
  shape,
  shell,
  sphere,
  stretch,
  torus,
  type Vec3,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { DARK_ICE, EXPEDITION, facets, ICE, icicle, LIT_ICE, SNOW } from '../parts/frost.ts';

const { abs, atan2, cos, hypot, max, PI, sin } = Math;

const SILVER = vary(M.gold, { color: hex('#b9cad6'), edge: hex('#ffffff'), rough: 0.3 });

/** The Frost Warden's spear. Its blade melts every spring and comes back sharper. */
function vigil(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.oldWood, { color: hex('#27303f'), edge: hex('#9fb9cb'), wear: 0.7 }), {
    relief: (x, y, z) => sin(y * 70 + Math.atan2(x, z) * 3) * 0.0012 * smoothstep(0.35, 0.5, abs(y)),
    reliefMax: 0.0015,
  }).add(capsule([0, -0.92, 0], [0, 1.1, 0], 0.0195));
  // The blade is one long crystal, with smaller ones that grow out of the same root.
  const blade = s.layer(LIT_ICE);
  blade
    .add(place(facets(0.05, 0.56, 4, 3), [0, 1.12, 0], [0, 0.4, 0]))
    .add(place(facets(0.026, 0.27, 5, 5), [0.022, 1.12, 0.004], [0.1, 0, -0.42]))
    .add(place(facets(0.026, 0.25, 5, 8), [-0.022, 1.12, -0.004], [-0.1, 0, 0.44]))
    .add(place(facets(0.018, 0.17, 5, 2), [0, 1.13, 0.018], [0.42, 0, 0.05]))
    .add(place(facets(0.018, 0.16, 5, 6), [0, 1.13, -0.018], [-0.44, 0, -0.05]));
  const silver = s.layer(SILVER);
  silver
    .add(torus([0, 1.055, 0], 0.024, 0.0095))
    .add(torus([0, 0.96, 0], 0.0225, 0.007))
    .add(torus([0, -0.86, 0], 0.0225, 0.0085))
    .add(capsule([0, 0.97, 0], [0, 1.13, 0], 0.0235, 0.034))
    .add(capsule([0, -0.88, 0], [0, -1.02, 0], 0.022, 0.004));
  // Claws that hold the ice
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.78;
    silver.add(
      capsule(
        [sin(a) * 0.03, 1.08, Math.cos(a) * 0.03],
        [sin(a) * 0.052, 1.24, Math.cos(a) * 0.052],
        0.0085,
        0.003,
      ),
      undefined,
      0.008,
    );
  }
  // Water ran down here once.
  const drops = s.layer(ICE);
  for (const [x, z, y, h] of [
    [0.018, 0.006, 1.03, 0.14],
    [-0.016, 0.01, 1.03, 0.1],
    [0.002, -0.02, 1.03, 0.12],
    [0.014, -0.01, 0.76, 0.08],
    [-0.014, -0.008, 0.72, 0.07],
  ])
    drops.add(place(icicle(0.0105, h, y * 9 + x * 80), [x, y, z], [PI, 0, 0]));
  s.layer(ICE, { relief: (x, y, z) => noise3(x * 40, y * 18, z * 40) * 0.004, reliefMax: 0.005 }).add(
    capsule([0, 0.72, 0], [0, 0.93, 0], 0.022, 0.026),
  );
  s.layer(vary(M.darkLeather, { color: hex('#2b3a5c') }), {
    relief: (_x, y) => sin(y * 240) * 0.0014,
    reliefMax: 0.002,
  })
    .add(capsule([0, -0.14, 0], [0, 0.14, 0], 0.0235))
    .add(capsule([0, -0.62, 0], [0, -0.4, 0], 0.0235));
  s.layer(M.curseEye).add(sphere([0, 1.012, 0.027], 0.0125));
  s.layer(SNOW, { relief: (x, y, z) => fbm(x * 30, y * 30, z * 30, 2) * 0.004, reliefMax: 0.005 }).add(
    capsule([0.004, 1.115, 0], [-0.004, 1.13, 0], 0.036, 0.03),
  );
  return {
    name: 'wardens-vigil',
    layers: s.layers,
    min: [-0.16, -1.06, -0.13],
    max: [0.16, 1.72, 0.13],
    cell: 0.0058,
    vertices: 6200,
  };
}

/** A heart of ice that still beats, held by silver claws. */
function winterheart(): Sculpt {
  const s = new Sculptor();
  const chain = s.layer(SILVER);
  for (let i = 0; i < 24; i++) {
    const a = 0.36 + (i / 23) * (PI * 2 - 0.72);
    chain.add(
      place(
        stretch(torus([0, 0, 0], 0.012, 0.0042), [1.35, 1, 1]),
        [sin(a + PI) * 0.13, 0.41 + cos(a + PI) * 0.145, 0],
        [i % 2 ? PI / 2 : 0.25, 0, -a],
      ),
      undefined,
      0,
    );
  }
  // Two chambers, a point below, and the stumps of the vessels above
  s.layer(LIT_ICE, {
    relief: (x, y, z) => max(0, 1 - abs(noise3(x * 15, y * 11, z * 15)) * 9) * 0.004,
    reliefMax: 0.005,
  })
    .add(ellipsoid([-0.024, 0.165, 0], [0.043, 0.062, 0.041]))
    .add(ellipsoid([0.024, 0.155, 0.006], [0.043, 0.066, 0.041]), undefined, 0.014)
    .add(capsule([0.002, 0.13, 0.002], [0.02, 0.032, 0.004], 0.051, 0.008), undefined, 0.02)
    .add(capsule([0.012, 0.2, 0], [0.026, 0.262, -0.004], 0.0185, 0.0165), undefined, 0.01)
    .add(capsule([-0.022, 0.205, 0.002], [-0.036, 0.25, 0.004], 0.0145, 0.0125), undefined, 0.01);
  // Light runs through its veins.
  const veins = s.layer(vary(M.crystal, { color: hex('#6fd6ff'), edge: hex('#ffffff'), glow: 0.85 }));
  for (const k of [1, -1])
    veins
      .add(capsule([-0.004, 0.205, 0.037 * k], [0.004, 0.15, 0.048 * k], 0.0044, 0.0042), undefined, 0)
      .add(capsule([0.004, 0.15, 0.048 * k], [0.016, 0.075, 0.033 * k], 0.0042, 0.002), undefined, 0)
      .add(capsule([0.002, 0.16, 0.047 * k], [-0.036, 0.125, 0.037 * k], 0.0036, 0.0018), undefined, 0)
      .add(capsule([0.006, 0.135, 0.048 * k], [0.044, 0.112, 0.035 * k], 0.0036, 0.0018), undefined, 0);
  const claws = s.layer(SILVER);
  claws
    .add(place(torus([0, 0, 0], 0.034, 0.0075), [-0.002, 0.262, 0], [0, 0, 0.1]))
    .add(place(torus([0, 0, 0], 0.017, 0.0058), [0, 0.292, 0], [PI / 2, 0, 0]));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.52;
    const [x, z] = [sin(a), cos(a)];
    claws
      .add(capsule([x * 0.034, 0.262, z * 0.034], [x * 0.074, 0.2, z * 0.056], 0.0066, 0.006), undefined, 0)
      .add(
        capsule([x * 0.074, 0.2, z * 0.056], [x * 0.071, 0.125, z * 0.054], 0.006, 0.0018),
        undefined,
        0.004,
      );
  }
  const drops = s.layer(ICE);
  for (const [x, y, h] of [
    [0.02, 0.036, 0.045],
    [-0.012, 0.075, 0.04],
    [0.046, 0.085, 0.034],
  ])
    drops.add(place(icicle(0.0078, h, x * 90), [x, y, 0.004], [PI, 0, 0]));
  return {
    name: 'winterheart',
    layers: s.layers,
    min: [-0.17, -0.02, -0.075],
    max: [0.17, 0.58, 0.075],
    cell: 0.0046,
    vertices: 5200,
  };
}

/** The ember of the last camp in a belly of copper. */
function flask(): Sculpt {
  const s = new Sculptor();
  const copper = vary(M.brass, { color: hex('#a8562c'), edge: hex('#ffbf8a'), rough: 0.34 });
  const belly = ellipsoid([0, 0.12, 0], [0.098, 0.1, 0.098]);
  // Slits like those of a stove
  const slits = shape(
    (x, y, z) => {
      const a = atan2(x, z);
      const side = ((((a / (PI * 2)) * 10) % 1) + 1) % 1;
      return max(abs(side - 0.5) * 0.06 - 0.0105, abs(y - 0.125) - 0.045, 0.05 - hypot(x, z));
    },
    [0, 0.125, 0],
    0.16,
  );
  s.layer(copper, { relief: (x, y, z) => noise3(x * 34, y * 34, z * 34) * 0.0022, reliefMax: 0.003 })
    .add(shell(belly, 0.007), undefined, 0)
    .cut(slits)
    .add(capsule([0, 0.2, 0], [0, 0.275, 0], 0.036, 0.03), undefined, 0.02)
    .add(cylinder([0, 0.018, 0], 0.06, 0.012, 0.006), undefined, 0.012);
  s.layer(vary(M.flame, { color: hex('#ff6a1c'), glow: 3.4 }), {
    relief: (x, y, z) => noise3(x * 42, y * 42, z * 42) * 0.006,
    reliefMax: 0.007,
  }).add(ellipsoid([0, 0.116, 0], [0.076, 0.076, 0.076]));
  s.layer(vary(M.iron, { color: hex('#2f2a28') }))
    .add(torus([0, 0.071, 0], 0.09, 0.0075))
    .add(torus([0, 0.178, 0], 0.085, 0.0075))
    .add(torus([0, 0.262, 0], 0.034, 0.0085));
  s.layer(vary(M.wood, { color: hex('#6d4a2c') })).add(
    capsule([0, 0.285, 0], [0.002, 0.318, 0], 0.025, 0.029),
  );
  s.layer(M.leather, { relief: (_x, y) => sin(y * 210) * 0.0014, reliefMax: 0.002 })
    .add(
      place(stretch(torus([0, 0, 0], 0.08, 0.0085), [0.9, 1.15, 1]), [0, 0.36, 0], [PI / 2, 0, 0]),
      undefined,
      0,
    )
    .add(capsule([-0.036, 0.262, 0], [-0.066, 0.31, 0], 0.0085))
    .add(capsule([0.036, 0.262, 0], [0.066, 0.31, 0], 0.0085));
  s.layer(vary(M.flame, { color: hex('#ffc060'), glow: 2.4 }))
    .add(capsule([0.012, 0.322, 0.008], [0.02, 0.352, 0.012], 0.007, 0.001))
    .add(capsule([-0.01, 0.32, -0.004], [-0.012, 0.342, -0.006], 0.005, 0.001));
  return {
    name: 'ember-flask',
    layers: s.layers,
    min: [-0.13, -0.02, -0.13],
    max: [0.13, 0.48, 0.13],
    cell: 0.0048,
    vertices: 5400,
  };
}

/** A piece of the glacier with an edge. The guard is made of two ice axes. */
function avalanche(): Sculpt {
  const s = new Sculptor();
  const [from, tip] = [0.17, 1.68];
  // The edge is broken in long straight pieces, like the ridge of a mountain.
  const PEAKS = [0.17, 0.33, 0.45, 0.66, 0.79, 1.02, 1.13, 1.36, 1.68];
  const DEEP = [
    [0.084, 0.104, 0.082, 0.106, 0.086, 0.099, 0.078, 0.086, 0.002],
    [0.088, 0.083, 0.108, 0.085, 0.104, 0.08, 0.096, 0.07, 0.002],
  ];
  const ridge = (y: number, k: number): number => {
    let i = 0;
    while (i < PEAKS.length - 2 && y > PEAKS[i + 1]) i++;
    const t = Math.min(1, max(0, (y - PEAKS[i]) / (PEAKS[i + 1] - PEAKS[i])));
    return DEEP[k][i] + (DEEP[k][i + 1] - DEEP[k][i]) * t;
  };
  const blade: Shape = shape(
    (x, y, z) => {
      const w = ridge(y, x > 0 ? 0 : 1);
      const u = Math.min(1, abs(x) / w);
      // Two flat cuts on each side: a thick back and a thin edge
      const thick = u < 0.52 ? 0.027 - u * 0.011 : 0.0213 * (1 - (u - 0.52) / 0.48) + 0.001;
      const cut = 0.0035 * abs(((y * 5.3 + x * 7) % 1) - 0.5) * (u < 0.52 ? 1 : 0.4);
      return max((abs(z) - thick + cut) * 0.8, (abs(x) - w) * 0.75, (y - tip) * 0.9, from - y);
    },
    [0, 0.93, 0],
    0.8,
  );
  s.layer(ICE).add(blade);
  s.layer(LIT_ICE).add(
    intersect(
      shape(
        (x, y, z) => max(abs(x + sin(y * 9) * 0.006) - 0.011, abs(z) - 0.03, abs(y - 0.74) - 0.5),
        [0, 0.74, 0],
        0.55,
      ),
      shape((x, y, z) => blade.d(x, y, z) - 0.0035, blade.c, blade.r),
    ),
    undefined,
    0,
  );
  const steel = s.layer(vary(M.steel, { color: hex('#8797a3'), wear: 0.8 }));
  steel
    .add(box([0, 0.145, 0], [0.062, 0.034, 0.036], 0.01))
    .add(torus([0, -0.4, 0], 0.0205, 0.008))
    .add(capsule([0, -0.41, 0], [0, -0.5, 0], 0.022, 0.003), undefined, 0.01);
  for (const k of [1, -1]) {
    // Pick on one side, adze on the other
    steel
      .add(capsule([0.05 * k, 0.15, 0], [0.16 * k, 0.168, 0], 0.017, 0.0145), undefined, 0.01)
      .add(capsule([0.16 * k, 0.168, 0], [0.215 * k, 0.235, 0], 0.0145, 0.009), undefined, 0.01)
      .add(capsule([0.215 * k, 0.235, 0], [0.226 * k, 0.315, 0], 0.009, 0.0015), undefined, 0.006)
      .add(
        place(box([0, 0, 0], [0.024, 0.0075, 0.032], 0.003), [0.158 * k, 0.137, 0], [0, 0, 1.1 * k]),
        undefined,
        0.014,
      );
    for (let i = 0; i < 3; i++)
      steel.cut(
        place(
          box([0, 0, 0], [0.0045, 0.0045, 0.04]),
          [(0.194 + i * 0.009) * k, 0.222 + i * 0.022, 0],
          [0, 0, 0.78],
        ),
      );
  }
  // Rope and wool from the expedition
  s.layer(EXPEDITION, { relief: (x, y, z) => sin(y * 150 + atan2(x, z) * 2) * 0.0022, reliefMax: 0.003 }).add(
    capsule([0, -0.38, 0], [0, 0.1, 0], 0.0225, 0.024),
  );
  const cord = s.layer(M.sackcloth);
  for (const y of [-0.34, -0.13, 0.07])
    cord.add(torus([0, y, 0], 0.0245, 0.0062)).add(torus([0, y + 0.014, 0], 0.0245, 0.0058));
  cord
    .add(capsule([0.03, 0.1, 0.03], [0.05, -0.04, 0.045], 0.0065, 0.005))
    .add(capsule([0.05, -0.04, 0.045], [0.043, -0.11, 0.04], 0.009, 0.004));
  // Snow that the swing has not shaken off yet
  s.layer(SNOW, { relief: (x, y, z) => fbm(x * 26, y * 26, z * 26, 2) * 0.007, reliefMax: 0.009 })
    .add(ellipsoid([0, 0.195, 0], [0.078, 0.022, 0.036]))
    .add(capsule([0.07, 0.172, 0], [0.13, 0.182, 0], 0.013, 0.007), undefined, 0.012)
    .add(capsule([-0.07, 0.172, 0], [-0.115, 0.18, 0], 0.012, 0.007), undefined, 0.012);
  const splinters = s.layer(DARK_ICE);
  for (const [x, y, lean, h] of [
    [0.05, 0.2, -0.55, 0.17],
    [-0.052, 0.2, 0.5, 0.2],
    [0.03, 0.2, -0.2, 0.13],
    [-0.028, 0.2, 0.24, 0.12],
  ])
    splinters.add(place(facets(0.021, h, 5, x * 70 + 3), [x, y, 0], [0, 0, lean]), undefined, 0);
  return {
    name: 'halvars-avalanche',
    layers: s.layers,
    min: [-0.26, -0.53, -0.07],
    max: [0.26, 1.71, 0.07],
    cell: 0.0056,
    vertices: 6600,
  };
}

/** Six arms of silver around a drop that never thawed. */
function frostAmulet(): Sculpt {
  const s = new Sculptor();
  const chain = s.layer(SILVER);
  for (let i = 0; i < 24; i++) {
    const a = 0.3 + (i / 23) * (PI * 2 - 0.6);
    chain.add(
      place(
        stretch(torus([0, 0, 0], 0.011, 0.0038), [1.35, 1, 1]),
        [sin(a + PI) * 0.125, 0.43 + cos(a + PI) * 0.14, 0],
        [i % 2 ? PI / 2 : 0.25, 0, -a],
      ),
      undefined,
      0,
    );
  }
  const middle = 0.14;
  const star = s.layer(SILVER);
  const frost = s.layer(ICE);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const at = (far: number, side = 0, z = 0): [number, number, number] => [
      sin(a) * far + cos(a) * side,
      middle + cos(a) * far - sin(a) * side,
      z,
    ];
    // Every arm has two pairs of twigs, like a real snowflake.
    star.add(capsule(at(0.03), at(0.118), 0.0072, 0.0042), undefined, 0.004);
    for (const [from, out, up] of [
      [0.062, 0.03, 0.03],
      [0.088, 0.021, 0.021],
    ])
      for (const k of [1, -1])
        star.add(capsule(at(from), at(from + up, out * k), 0.0052, 0.003), undefined, 0.003);
    frost.add(place(facets(0.0105, 0.044, 5, i + 2), at(0.108), [0, 0, -a]), undefined, 0);
    star.add(sphere(at(0.04, 0, 0.012), 0.0062)).add(sphere(at(0.04, 0, -0.012), 0.0062));
  }
  star
    .add(place(torus([0, 0, 0], 0.041, 0.0088), [0, middle, 0], [PI / 2, 0, 0]), undefined, 0.004)
    .add(place(torus([0, 0, 0], 0.0145, 0.0048), [0, middle + 0.158, 0], [0, PI / 2, PI / 2]), undefined, 0)
    .add(capsule([0, middle + 0.12, 0], [0, middle + 0.145, 0], 0.0055, 0.005), undefined, 0.004);
  s.layer(vary(M.crystal, { color: hex('#2f9fe8'), edge: hex('#d8f6ff'), glow: 1.15 }), {
    relief: (x, y, z) => noise3(x * 60, y * 60, z * 60) * 0.0016,
    reliefMax: 0.002,
  }).add(ellipsoid([0, middle, 0], [0.0365, 0.0365, 0.029]));
  return {
    name: 'frost-amulet',
    layers: s.layers,
    min: [-0.17, -0.04, -0.05],
    max: [0.17, 0.6, 0.05],
    cell: 0.0042,
    vertices: 5200,
  };
}

/** Light steel with a row of holes. When it is swung, the wind sings through them. */
function gale(): Sculpt {
  const s = new Sculptor();
  const [from, tip] = [0.13, 1.26];
  const pale = vary(M.blade, { color: hex('#c4dcdc'), edge: hex('#ffffff'), rough: 0.2, grain: 'y' });
  // One long feather: a straight back, and an edge of barbs that point into the wind.
  const middle = (t: number): number => 0.012 * sin(t * PI) - 0.004;
  const fade = (t: number): number => 1 - smoothstep(0.8, 1, t) * 0.97;
  const back = (t: number): number => (0.034 - 0.008 * t) * fade(t);
  const edge = (t: number): number => {
    const barb = (t * 6.4 + 0.25) % 1;
    return (0.03 + 0.031 * barb ** 1.6 * (1 - t * 0.45) - 0.006 * t) * fade(t);
  };
  const HOLES = [0.13, 0.25, 0.37, 0.48, 0.58, 0.67];
  const blade: Shape = shape(
    (x, y, z) => {
      // The barbs sweep upwards, away from the hand.
      const straight = (y - from) / (tip - from);
      const t = Math.min(1, max(0, straight - max(0, x - 0.02) * 0.9));
      const u = x - middle(straight);
      const w = max(0.0015, u > 0 ? edge(t) : back(Math.min(1, max(0, straight))));
      const thick = 0.0135 * (1 - Math.min(1, abs(u) / w) * 0.86) * (1 - 0.3 * t);
      let d = max((abs(z) - thick) * 0.8, (abs(u) - w) * 0.6, y - tip, from - 0.03 - y);
      for (const h of HOLES) {
        // Drops that lean into the wind
        const [hx, hy] = [u + (straight - h) * 0.2, (straight - h) * (tip - from)];
        const hole = hypot(hx / 0.0105, hy / 0.034) - 1;
        d = max(d, -hole * 0.0095);
      }
      return d;
    },
    [0, 0.68, 0],
    0.62,
  );
  s.layer(pale).add(blade);
  // A breath of light lives inside.
  const breath = s.layer(vary(M.crystal, { color: hex('#7ff0dc'), edge: hex('#e8fffa'), glow: 1.5 }));
  for (const h of HOLES) {
    const y = from + h * (tip - from);
    breath.add(
      capsule([middle(h) - 0.0024, y - 0.017, 0], [middle(h) + 0.0024, y + 0.017, 0], 0.0048, 0.0026),
      undefined,
      0,
    );
  }
  // The guard is a pair of wings, spread for landing.
  const wings = s.layer(SILVER);
  wings.add(ellipsoid([0, 0.116, 0], [0.036, 0.034, 0.026]), undefined, 0.008);
  for (const k of [1, -1]) {
    wings.add(capsule([0.02 * k, 0.112, 0], [0.096 * k, 0.15, 0], 0.0135, 0.0105), undefined, 0.012);
    for (let i = 0; i < 5; i++) {
      const root = 0.034 + i * 0.0165;
      const [x, y] = [(root + 0.046 + i * 0.014) * k, 0.082 + i * 0.026 + i * i * 0.0035];
      const from: Vec3 = [root * k, 0.12 + i * 0.0075, 0];
      const to: Vec3 = [x, y, 0];
      const lean = atan2(to[0] - from[0], to[1] - from[1]);
      const long = hypot(to[0] - from[0], to[1] - from[1]) / 2 + 0.012;
      wings.add(
        place(
          ellipsoid([0, 0, 0], [0.0098, long, 0.0062]),
          [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (i % 2 ? 1 : -1) * 0.0035],
          [0, 0, -lean],
        ),
        undefined,
        0.0015,
      );
    }
  }
  // Pommel: a shell that the wind has turned
  wings
    .add(torus([0, -0.15, 0], 0.0165, 0.006))
    .add(place(torus([0, 0, 0], 0.019, 0.0075), [0, -0.19, 0], [PI / 2, 0, 0]), undefined, 0.004)
    .add(capsule([0.019, -0.19, 0], [0.004, -0.232, 0], 0.0075, 0.0015), undefined, 0.006);
  s.layer(vary(M.crystal, { color: hex('#7ff0dc'), glow: 1.3 })).add(sphere([0, -0.19, 0], 0.0105));
  s.layer(vary(M.redCloth, { color: hex('#2f6d6b'), edge: hex('#8fd0c4') }), {
    relief: (x, y, z) => sin(y * 190 + atan2(z, x)) * 0.0017,
    reliefMax: 0.002,
  })
    .add(capsule([0, -0.14, 0], [0, 0.09, 0], 0.0185, 0.0205))
    // Two ribbons that are never quite still
    .add(capsule([0.012, -0.142, 0.012], [0.045, -0.2, 0.02], 0.0058, 0.0072), undefined, 0.004)
    .add(capsule([0.045, -0.2, 0.02], [0.04, -0.265, 0.026], 0.0072, 0.0022), undefined, 0.006)
    .add(capsule([-0.01, -0.142, 0.013], [-0.032, -0.187, 0.024], 0.0052, 0.0064), undefined, 0.004)
    .add(capsule([-0.032, -0.187, 0.024], [-0.05, -0.232, 0.018], 0.0064, 0.002), undefined, 0.006);
  return {
    name: 'blade-of-the-gale',
    layers: s.layers,
    min: [-0.21, -0.29, -0.05],
    max: [0.21, 1.28, 0.05],
    cell: 0.0045,
    vertices: 6000,
  };
}

export const MODELS = {
  'wardens-vigil': vigil,
  winterheart,
  'ember-flask': flask,
  'halvars-avalanche': avalanche,
  'frost-amulet': frostAmulet,
  'blade-of-the-gale': gale,
};
