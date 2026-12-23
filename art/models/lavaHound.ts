import { fbm } from '../../src/shared/noise.ts';
import { HOUND, RIGS, type V3 } from '../../src/shared/rigs.ts';
import { capsule, ellipsoid, place, sphere } from '../../src/shared/sdf.ts';
import { add, limb, mix, side } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { BASALT, CHARRED, HOT, MELT } from '../parts/lava.ts';

const { abs, cos, sin } = Math;
const P = HOUND;

/** A watchdog of the first smiths. The fire took everything but the hunger. */
function lavaHound(): Sculpt {
  const s = new Sculptor();
  const burnt = (x: number, y: number, z: number): number =>
    fbm(x * 15, y * 15, z * 9, 3) * 0.016 + abs(sin(z * 60 + y * 34)) * 0.003;
  const hide = s.layer(CHARRED, { relief: burnt, reliefMax: 0.018, soften: 0.05 });
  // ---- Deep breast, no belly at all
  hide
    .add(ellipsoid([0, 0.67, 0.2], [0.135, 0.155, 0.17]), 'chest', 0.05)
    .add(ellipsoid([0, 0.755, 0.12], [0.1, 0.07, 0.2]), 'chest', 0.06)
    .add(capsule([0, 0.72, 0.0], [0, 0.7, -0.24], 0.062, 0.07), 'hips', 0.05)
    .add(ellipsoid([0, 0.63, -0.34], [0.115, 0.11, 0.14]), 'hips', 0.05)
    .add(capsule([0, 0.73, 0.3], [0, 0.83, 0.46], 0.098, 0.078), 'neck', 0.05);
  // Fire where the heart was, behind open ribs
  s.layer(HOT, { bone: 'chest', stiff: true })
    .add(ellipsoid([0, 0.62, 0.02], [0.088, 0.088, 0.15]), 'chest', 0.05)
    .add(ellipsoid([0, 0.585, 0.13], [0.09, 0.075, 0.1]), 'chest', 0.05);
  const ribs = s.layer(vary(M.bone, { color: hex('#2f2824'), edge: hex('#c0a48c') }), {
    bone: 'chest',
    stiff: true,
  });
  for (let i = 0; i < 6; i++)
    for (const k of [-1, 1]) {
      const z = 0.16 - i * 0.058;
      const w = 0.125 - i * 0.008;
      let from: V3 = [0.035 * k, 0.745, z];
      for (let j = 1; j <= 5; j++) {
        const a = (j / 5) * 2.5;
        const to: V3 = [sin(a) * w * k, 0.62 + cos(a) * 0.13 + i * 0.006, z - 0.012 * j];
        ribs.add(capsule(from, to, 0.0135, 0.0125), 'chest', 0.006);
        from = to;
      }
    }
  // The spine stands out along the whole back
  const spine = s.layer(BASALT, { stiff: true });
  for (let i = 0; i < 11; i++) {
    const z = 0.34 - i * 0.078;
    const bone = i < 3 ? 'neck' : i < 6 ? 'chest' : 'hips';
    const y = i < 3 ? 0.85 - i * 0.03 : 0.79 - i * 0.008;
    spine.add(
      place(capsule([0, -0.03, 0], [0, 0.075 - i * 0.002, 0], 0.024, 0.003), [0, y, z], [-0.75, 0, 0]),
      bone,
      0,
    );
  }
  // ---- Legs
  for (const k of [-1, 1]) {
    const n = k < 0 ? 'R' : 'L';
    const front = [P.front.leg, P.front.shin, P.front.foot].map((v) => side(k, v));
    const back = [P.back.leg, P.back.shin, P.back.foot].map((v) => side(k, v));
    hide.add(ellipsoid(add(front[0], [-0.01 * k, 0.03, 0]), [0.062, 0.125, 0.082]), `legF${n}`, 0.04);
    for (const l of limb(front[0], front[1], 0.058, 0.058, 0.036)) hide.add(l, `legF${n}`, 0.03);
    for (const l of limb(front[1], front[2], 0.036, 0.034, 0.028)) hide.add(l, `shinF${n}`, 0.02);
    hide.add(ellipsoid(add(back[0], [-0.01 * k, -0.02, 0.01]), [0.066, 0.135, 0.1]), `legB${n}`, 0.04);
    for (const l of limb(back[0], back[1], 0.075, 0.062, 0.036)) hide.add(l, `legB${n}`, 0.03);
    hide.add(sphere(back[1], 0.036), `shinB${n}`, 0.02);
    for (const l of limb(back[1], back[2], 0.034, 0.032, 0.028)) hide.add(l, `shinB${n}`, 0.02);
    for (const [foot, bone] of [
      [front[2], `shinF${n}`],
      [back[2], `shinB${n}`],
    ] as const) {
      hide.add(ellipsoid(add(foot, [0, 0.0, 0.03]), [0.047, 0.03, 0.065]), bone, 0.02);
      const claws = s.layer(HOT, { bone, stiff: true });
      for (let i = -1; i <= 1; i++) {
        const from = add(foot, [i * 0.026, 0.0, 0.075]);
        claws.add(capsule(from, add(from, [i * 0.012, -0.014, 0.06]), 0.0145, 0.002), bone, 0);
      }
    }
    // Knees glow like joints of a forge
    s.layer(MELT, { bone: `legB${n}`, stiff: true }).add(
      sphere(mix(back[0], back[1], 0.97), 0.03),
      `legB${n}`,
      0,
    );
  }
  // ---- Tail: a burnt rope of bones
  P.tail.forEach((from, i) => {
    const to = P.tail[i + 1] ?? add(from, [0, -0.05, -0.15]);
    hide.add(capsule(from, to, 0.036 - i * 0.006, 0.03 - i * 0.0068), `tail${i + 1}`, 0.02);
    spine.add(
      place(capsule([0, 0, 0], [0, 0.07 - i * 0.008, 0], 0.017, 0.002), mix(from, to, 0.4), [-1.1, 0, 0]),
      `tail${i + 1}`,
      0,
    );
  });

  // ---- Head: long jaws, ears burnt to stumps
  const H = P.head;
  const at = (x: number, y: number, z: number): V3 => [x, H[1] + y, H[2] + z];
  const skull = s.layer(CHARRED, { bone: 'head', stiff: true, relief: burnt, reliefMax: 0.018 });
  skull
    .add(ellipsoid(at(0, 0.02, 0.02), [0.09, 0.082, 0.105]), 'head', 0.03)
    .add(capsule(at(0, 0.008, 0.08), at(0, -0.012, 0.27), 0.062, 0.04), 'head', 0.03)
    .add(capsule(at(0.052, 0.068, 0.06), at(0.026, 0.044, 0.15), 0.026, 0.018), 'head', 0.02)
    .add(capsule(at(-0.052, 0.068, 0.06), at(-0.026, 0.044, 0.15), 0.026, 0.018), 'head', 0.02)
    .add(capsule(at(0.058, 0.07, -0.02), at(0.105, 0.18, -0.11), 0.034, 0.005), 'head', 0.02)
    .add(capsule(at(-0.058, 0.07, -0.02), at(-0.105, 0.18, -0.11), 0.034, 0.005), 'head', 0.02)
    .cut(ellipsoid(at(0.056, 0.034, 0.105), [0.026, 0.019, 0.028]))
    .cut(ellipsoid(at(-0.056, 0.034, 0.105), [0.026, 0.019, 0.028]));
  s.layer(HOT, { bone: 'head', stiff: true }).add(
    ellipsoid(at(0, -0.034, 0.12), [0.05, 0.026, 0.16]),
    'head',
    0,
  );
  s.layer(M.curseEye, { bone: 'head', stiff: true })
    .add(sphere(at(0.053, 0.035, 0.1), 0.019), 'head', 0)
    .add(sphere(at(-0.053, 0.035, 0.1), 0.019), 'head', 0);
  s.layer(CHARRED, { bone: 'jaw', stiff: true, relief: burnt, reliefMax: 0.018 })
    .add(capsule(at(0, -0.07, 0.04), at(0, -0.085, 0.235), 0.048, 0.028), 'jaw', 0.02)
    .cut(ellipsoid(at(0, -0.045, 0.14), [0.034, 0.022, 0.13]));
  s.layer(HOT, { bone: 'jaw', stiff: true }).add(
    ellipsoid(at(0, -0.068, 0.13), [0.034, 0.017, 0.11]),
    'jaw',
    0,
  );
  const teeth = s.layer(vary(M.bone, { color: hex('#b39c80') }), { stiff: true });
  for (let i = 0; i < 6; i++)
    for (const k of [-1, 1]) {
      const z = 0.09 + i * 0.033;
      const w = 0.046 - i * 0.0028;
      const long = i === 4 ? 0.066 : 0.036;
      teeth
        .add(
          capsule(at(w * k, -0.03, z), at(w * k * 0.96, -0.03 - long, z + 0.004), 0.0095, 0.002),
          'head',
          0,
        )
        .add(
          capsule(
            at(w * k * 0.84, -0.082, z - 0.012),
            at(w * k * 0.84, -0.05 + long * 0.1, z - 0.008),
            0.0085,
            0.002,
          ),
          'jaw',
          0,
        );
    }
  return {
    name: 'lavaHound',
    layers: s.layers,
    min: [-0.26, -0.02, -1.14],
    max: [0.26, 1.1, 0.84],
    cell: 0.0078,
    vertices: 8600,
    crowd: 0.38,
    rig: RIGS.lavaHound,
  };
}

export const MODELS = { lavaHound };
