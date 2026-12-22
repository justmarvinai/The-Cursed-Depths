import { smoothstep } from '../../src/shared/math.ts';
import { box, capsule, ellipsoid, extrude, place, shape, sphere, torus } from '../../src/shared/sdf.ts';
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

export const MODELS = { longsword, pickaxe };
