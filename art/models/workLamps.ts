import { fbm } from '../../src/shared/noise.ts';
import { capsule, cylinder, ellipsoid, place, shape, sphere, torus } from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** Lamps on long chains, for halls whose floor is too far away. The light hangs 2.2 m above the ground. */

const { abs, cos, hypot, max, min, sin, PI } = Math;
type V = [number, number, number];
const TOP = 7.4;
const Y = 2.2;

const done = (name: string, s: Sculptor, lo: V, hi: V, cell: number, vertices: number): Sculpt => ({
  name,
  layers: s.layers,
  min: lo,
  max: hi,
  cell,
  vertices,
});

/** Links that hang in each other, up into the dark. */
function chain(s: Sculptor, from: number): void {
  const iron = s.layer(vary(M.iron, { wear: 0.7 }));
  let i = 0;
  for (let y = from + 0.07; y < TOP; y += 0.155)
    iron.add(
      place(
        shape(
          (x, py, z) => {
            const q = max(0, abs(py) - 0.045);
            return hypot(hypot(x, q) - 0.042, z) - 0.014;
          },
          [0, 0, 0],
          0.12,
        ),
        [0, y, 0],
        [0, i++ % 2 ? PI / 2 : 0.2, 0],
      ),
      undefined,
      0,
    );
}

function workLampMine(): Sculpt {
  const s = new Sculptor();
  chain(s, Y + 0.34);
  const iron = s.layer(vary(M.iron, { wear: 0.85 }));
  iron
    .add(torus([0, Y + 0.33, 0], 0.05, 0.013), undefined, 0)
    .add(
      shape(
        (x, y, z) =>
          max((hypot(x, z) - max(0.03, 0.27 + (Y + 0.1 - y) * 1.25)) * 0.62, y - Y - 0.29, Y + 0.07 - y),
        [0, Y + 0.18, 0],
        0.34,
      ),
    )
    .add(cylinder([0, Y - 0.29, 0], 0.22, 0.03, 0.01))
    .add(cylinder([0, Y - 0.35, 0], 0.14, 0.03, 0.01));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    iron.add(
      capsule([sin(a) * 0.19, Y + 0.08, cos(a) * 0.19], [sin(a) * 0.2, Y - 0.28, cos(a) * 0.2], 0.015),
      undefined,
      0,
    );
  }
  s.layer(vary(M.flame, { glow: 5.5 })).add(capsule([0, Y - 0.2, 0], [0, Y - 0.02, 0], 0.09, 0.03));
  return done('workLampMine', s, [-0.34, Y - 0.42, -0.34], [0.34, TOP, 0.34], 0.017, 2600);
}

/** An iron basket with coals. */
function workLampFire(): Sculpt {
  const s = new Sculptor();
  chain(s, Y + 0.5);
  const iron = s.layer(vary(M.iron, { color: hex('#2a2220') }));
  for (const [y, r] of [
    [Y + 0.05, 0.36],
    [Y - 0.18, 0.27],
  ])
    iron.add(torus([0, y, 0], r, 0.022), undefined, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    iron.add(
      capsule([sin(a) * 0.37, Y + 0.14, cos(a) * 0.37], [sin(a) * 0.1, Y - 0.32, cos(a) * 0.1], 0.018),
      undefined,
      0,
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.3;
    iron.add(capsule([sin(a) * 0.36, Y + 0.06, cos(a) * 0.36], [0, Y + 0.56, 0], 0.012), undefined, 0);
  }
  const coal = s.layer(material('#ff5a14', { rough: 0.9, glow: 3.4, crease: 0.9, vary: 0.6 }), {
    relief: (x, y, z) => fbm(x * 9, y * 9, z * 9, 3) * 0.05,
    reliefMax: 0.05,
  });
  coal.add(ellipsoid([0, Y - 0.08, 0], [0.26, 0.16, 0.26]));
  return done('workLampFire', s, [-0.42, Y - 0.38, -0.42], [0.42, TOP, 0.42], 0.019, 2600);
}

/** A cage in which something blue burns that needs no oil. */
function workLampSoul(): Sculpt {
  const s = new Sculptor();
  chain(s, Y + 0.44);
  const iron = s.layer(vary(M.iron, { color: hex('#3a3742'), wear: 0.6 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    for (let k = 0; k < 6; k++) {
      const at = (t: number): V => {
        const r = 0.05 + sin(t * PI) * 0.23;
        return [sin(a) * r, Y - 0.38 + t * 0.8, cos(a) * r];
      };
      iron.add(capsule(at(k / 6), at((k + 1) / 6), 0.015), undefined, 0);
    }
  }
  iron
    .add(torus([0, Y + 0.02, 0], 0.28, 0.016), undefined, 0)
    .add(sphere([0, Y - 0.42, 0], 0.05), undefined, 0)
    .add(sphere([0, Y + 0.42, 0], 0.055), undefined, 0);
  s.layer(material('#6f7dff', { rough: 0.4, glow: 4.6, wear: 0, crease: 0, vary: 0 })).add(
    capsule([0, Y - 0.1, 0], [0, Y + 0.14, 0], 0.095, 0.02),
  );
  return done('workLampSoul', s, [-0.34, Y - 0.5, -0.34], [0.34, TOP, 0.34], 0.017, 2600);
}

/** A flower on a creeper that opens downwards and shines. */
function workLampBud(): Sculpt {
  const s = new Sculptor();
  const bark = material('#3d4a24', { rough: 0.85, detail: 'wood', edge: hex('#8a9a56'), wear: 0.4 });
  const stem = s.layer(bark, {
    relief: (x, y, z) => fbm(x * 12, y * 5, z * 12, 3) * 0.012,
    reliefMax: 0.012,
  });
  const at = (y: number, k: number): V => {
    const a = y * 2.6 + k * PI;
    const r = 0.035 + min(0.03, (y - Y) * 0.01);
    return [sin(a) * r, y, cos(a) * r];
  };
  for (const k of [0, 1])
    for (let y = Y + 0.24; y < TOP; y += 0.16)
      stem.add(capsule(at(y, k), at(y + 0.16, k), 0.026), undefined, 0.02);
  const leaf = s.layer(material('#5f8a34', { rough: 0.7, edge: hex('#c8e08a'), wear: 0.6 }));
  for (const y of [Y + 0.7, Y + 1.5, Y + 2.6, Y + 3.7])
    for (const a of [y * 3, y * 3 + 2.6])
      leaf.add(place(ellipsoid([0, 0, 0.13], [0.07, 0.014, 0.14]), [0, y, 0], [0.5, a, 0]), undefined, 0);
  const petal = s.layer(material('#1f8f78', { rough: 0.5, glow: 0.7, edge: hex('#9dffe0'), wear: 0.8 }));
  for (let i = 0; i < 6; i++)
    petal.add(
      place(ellipsoid([0, -0.17, 0.12], [0.1, 0.2, 0.026]), [0, Y + 0.22, 0], [-0.42, (i / 6) * PI * 2, 0]),
      undefined,
      0.02,
    );
  s.layer(material('#7dffd2', { rough: 0.4, glow: 5, wear: 0, crease: 0, vary: 0 })).add(
    sphere([0, Y - 0.04, 0], 0.1),
  );
  return done('workLampBud', s, [-0.34, Y - 0.3, -0.34], [0.34, TOP, 0.34], 0.018, 2600);
}

/** Old lamp in a lump of ice. It has not gone out. */
function workLampIce(): Sculpt {
  const s = new Sculptor();
  chain(s, Y + 0.3);
  const ice = s.layer(
    material('#8fc8ec', { rough: 0.16, glow: 0.55, edge: hex('#eefaff'), wear: 0.9, crease: 0.4 }),
    {
      relief: (x, y, z) => fbm(x * 6, y * 3, z * 6, 3) * 0.03,
      reliefMax: 0.03,
    },
  );
  ice.add(ellipsoid([0, Y + 0.16, 0], [0.2, 0.16, 0.2]));
  for (const [x, z, long, r] of [
    [0, 0, 0.62, 0.13],
    [0.14, 0.05, 0.4, 0.08],
    [-0.12, 0.09, 0.46, 0.08],
    [0.03, -0.15, 0.36, 0.07],
    [-0.1, -0.08, 0.28, 0.06],
    [0.09, 0.15, 0.3, 0.055],
  ])
    ice.add(capsule([x, Y + 0.12, z], [x * 1.15, Y + 0.12 - long, z * 1.15], r, 0.006), undefined, 0.03);
  s.layer(material('#5fc4ff', { rough: 0.3, glow: 4.2, wear: 0, crease: 0, vary: 0 }))
    .add(sphere([0.09, Y + 0.13, 0.17], 0.05))
    .add(sphere([-0.15, Y + 0.17, 0.1], 0.045))
    .add(sphere([0.0, Y - 0.16, 0.12], 0.035));
  return done('workLampIce', s, [-0.3, Y - 0.56, -0.3], [0.3, TOP, 0.3], 0.017, 2600);
}

export const MODELS: Record<string, () => Sculpt> = {
  workLampMine,
  workLampFire,
  workLampSoul,
  workLampBud,
  workLampIce,
};
