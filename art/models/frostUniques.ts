import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { capsule, place, sphere, torus } from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { facets, ICE, icicle, LIT_ICE, SNOW } from '../parts/frost.ts';

const { abs, PI, sin } = Math;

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

export const MODELS = { 'wardens-vigil': vigil };
