import { fbm, noise3 } from '../../src/shared/noise.ts';
import { Rng } from '../../src/shared/rng.ts';
import { box, capsule, cylinder, extrude, place, shape, sphere, torus } from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

const { abs, max, PI } = Math;
type V = [number, number, number];

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});

/** Older than the mine: the miners only found these doors, they did not build them. */
const ashlar = material('#6d6760', {
  rough: 0.94,
  detail: 'stone',
  edge: hex('#a39c90'),
  wear: 0.7,
  crease: 0.95,
  vary: 0.4,
});
const chiselled = (x: number, y: number, z: number): number =>
  fbm(x * 5, y * 5, z * 5, 4) * 0.02 + max(0, 1 - abs(noise3(x * 3, y * 3, z * 3)) / 0.04) * -0.012;
const bronze = vary(M.brass, { color: hex('#7d6136'), wear: 0.75, crease: 0.95 });

/** Posts and lintel of a door between two levels. The origin lies on the threshold. */
function doorFrame(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(77, 3);
  const stone = s.layer(ashlar, { relief: chiselled, reliefMax: 0.035 });
  for (const k of [-1, 1]) {
    let y = 0;
    for (let i = 0; i < 5; i++) {
      const h = r.range(0.52, 0.64);
      const w = i % 2 ? 0.46 : 0.54;
      stone.add(
        place(
          box([0, 0, 0], [w, h / 2 - 0.012, 0.4 + r.range(-0.03, 0.03)], 0.05),
          [k * (2.28 + r.range(-0.03, 0.03)), y + h / 2, r.range(-0.02, 0.02)],
          [0, r.range(-0.03, 0.03), 0],
        ),
        undefined,
        0,
      );
      y += h;
    }
    // A foot that carries everything
    stone.add(box([k * 2.28, 0.12, 0.05], [0.66, 0.15, 0.55], 0.05), undefined, 0);
  }
  for (let i = -3; i <= 3; i++) {
    const middle = i === 0;
    stone.add(
      place(
        box([0, 0, 0], [0.37, middle ? 0.46 : 0.34, middle ? 0.5 : 0.42], 0.05),
        [i * 0.76, 3.16 - abs(i) * 0.035 + (middle ? 0.05 : 0), 0.02],
        [0, 0, -i * 0.025],
      ),
      undefined,
      0,
    );
  }
  stone.add(box([0, 0.02, 0.1], [1.9, 0.05, 0.5], 0.03), undefined, 0);
  // The keystone has a hollow for whatever the dead have left behind.
  const ring = s.layer(bronze, {
    relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 3) * 0.008,
    reliefMax: 0.008,
  });
  ring.add(place(torus([0, 0, 0], 0.25, 0.045), [0, 3.2, 0.54], [PI / 2, 0, 0]), undefined, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    ring.add(sphere([Math.sin(a) * 0.36, 3.2 + Math.cos(a) * 0.36, 0.525], 0.032), undefined, 0);
  }
  s.layer(M.black).add(place(cylinder([0, 0, 0], 0.22, 0.02, 0.005), [0, 3.2, 0.53], [PI / 2, 0, 0]));
  // Three steps lead down into the dark.
  const dark = s.layer(vary(ashlar, { color: hex('#26221f'), wear: 0.2 }));
  for (let i = 0; i < 3; i++)
    dark.add(box([0, 0.1 - i * 0.04, -0.62 - i * 0.42], [1.78, 0.05, 0.2], 0.015), undefined, 0);
  s.layer(M.black).add(box([0, 0.005, -1.2], [1.9, 0.014, 0.95], 0.004));
  return done('doorFrame', s, [-3.0, -0.08, -2.2], [3.0, 3.75, 0.72], 0.034, 5200);
}

/**
 * One wing. It hangs on its left edge and looks the same from both sides, so the right one is the same wing
 * turned around.
 */
function doorLeaf(): Sculpt {
  const s = new Sculptor();
  const r = new Rng(31, 9);
  const w = 1.72;
  const planks = 5;
  const wood = s.layer(vary(M.oldWood, { wear: 0.65, crease: 0.95 }), {
    relief: (x, y, z) =>
      fbm(x * 14, y * 1.7, z * 14, 4) * 0.026 + max(0, 1 - abs(noise3(x * 8, y * 0.7, z * 8)) / 0.05) * 0.012,
    reliefMax: 0.032,
  });
  for (let i = 0; i < planks; i++)
    wood.add(
      box(
        [0.03 + (w / planks) * (i + 0.5), 1.43 + r.range(-0.01, 0.01), 0],
        [w / planks / 2 - 0.008, 1.4, 0.085],
        0.018,
      ),
      undefined,
      0,
    );
  const iron = s.layer(M.rust, {
    relief: (x, y, z) => fbm(x * 7, y * 7, z * 7, 3) * 0.012,
    reliefMax: 0.012,
  });
  for (const side of [-1, 1]) {
    for (const y of [0.4, 2.44]) {
      iron.add(box([w * 0.46, y, side * 0.1], [w * 0.46, 0.08, 0.022], 0.012), undefined, 0);
      for (let i = 0; i < planks; i++)
        iron.add(sphere([0.03 + (w / planks) * (i + 0.5), y, side * 0.126], 0.034), undefined, 0);
    }
    // The band that branches like a root
    for (const [x, y] of [
      [0.62, 1.86],
      [0.62, 1.0],
      [1.24, 1.66],
      [1.24, 1.2],
    ] as const)
      iron.add(capsule([0.08, 1.43, side * 0.1], [x, y, side * 0.1], 0.036), undefined, 0.02);
    iron.add(capsule([0.05, 1.43, side * 0.1], [w * 0.9, 1.43, side * 0.1], 0.05), undefined, 0.02);
    iron.add(
      place(torus([0, 0, 0], 0.12, 0.022), [w - 0.26, 1.26, side * 0.15], [PI / 2, 0, 0]),
      undefined,
      0,
    );
    iron.add(sphere([w - 0.26, 1.39, side * 0.13], 0.045), undefined, 0);
  }
  iron.add(box([w - 0.03, 1.43, 0], [0.05, 1.4, 0.11], 0.012), undefined, 0);
  // Hinges
  for (const y of [0.4, 1.43, 2.44]) iron.add(cylinder([0, y, 0], 0.075, 0.13, 0.015), undefined, 0);
  return done('doorLeaf', s, [-0.1, -0.03, -0.2], [w + 0.06, 2.9, 0.2], 0.02, 3000);
}

/** What the hollow in the keystone holds once the keepsake is found: a small sun. The origin is its middle. */
function doorLight(): Sculpt {
  const s = new Sculptor();
  const warm = material('#ffc56a', { rough: 0.4, glow: 5, wear: 0, crease: 0, vary: 0 });
  s.layer(warm).add(shape((x, y, z) => max(Math.hypot(x, y) - 0.16, abs(z) - 0.02), [0, 0, 0], 0.2));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    s.layer(warm).add(
      place(
        extrude(
          [
            [-0.018, 0.17],
            [0.018, 0.17],
            [0, 0.225],
          ],
          0.01,
        ),
        [0, 0, 0],
        [0, 0, a],
      ),
      undefined,
      0,
    );
  }
  return done('doorLight', s, [-0.26, -0.26, -0.04], [0.26, 0.26, 0.04], 0.011, 700);
}

export const MODELS = { doorFrame, doorLeaf, doorLight };
