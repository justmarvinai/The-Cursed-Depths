import { FACE } from '../../src/shared/face.ts';
import { smoothstep } from '../../src/shared/math.ts';
import { fbm } from '../../src/shared/noise.ts';
import type { V3 } from '../../src/shared/rigs.ts';
import {
  capsule,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  sphere,
  subtract,
} from '../../src/shared/sdf.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { SIDES, worn } from '../parts/armour.ts';

/**
 * Twelve faces for the hero. Eyes, brows and mouth of all of them are at the same place (`shared/face.ts`), because
 * a shader paints lips, irises and beards there. What differs is everything that is made of bone and flesh.
 */
interface Look {
  /** Half the width of the lower jaw at its corners, and how far down those are. */
  jaw: number;
  corner?: number;
  /** Half the width of the chin, how far it stands out, and how far below the usual place it ends. */
  chin: number;
  out?: number;
  long?: number;
  /** Fullness of the cheeks, and how far the bones above them stand out. */
  cheek: number;
  bone: number;
  /** How far the bone above the eyes stands out. */
  brow: number;
  /** Length, width and bridge of the nose. `bend` pushes its middle to one side. */
  nose: number;
  wide: number;
  bridge?: number;
  bend?: number;
  /** Turns the tip up. */
  up?: number;
  lips: number;
  /** Half the height of the opening between the lids. */
  open: number;
  /** Slope of the eyes: above 0 the outer corners are higher. */
  slant?: number;
  /** 0 to 1: wrinkles. */
  age?: number;
  /** 0 to 1: narrower below the cheeks, with softer edges and a finer nose. */
  soft?: number;
  neck: number;
}

const { abs, exp, max, sin } = Math;
/** Smooth: pores and stubble are painted by the shader. */
const SKIN = vary(M.skin, { detail: 'none', rough: 0.55, wear: 0.05, crease: 0.5 });
const [EX, EY, EZ] = FACE.eye;
/** The lower lids grow out of the cheek. With a gap around them everybody seems to wear glasses. */
const MELTS = 0.004;

function head(name: string, l: Look): Sculpt {
  const s = new Sculptor();
  const { corner = 1.638, out = 0, long = 0, bridge = 0, bend = 0, up = 0, slant = 0, age = 0, soft = 0 } = l;
  const fold = (d: number, w: number): number => exp(-((d / w) ** 2));
  /** Lines of a long life: the forehead, beside the eyes, and from the nose to the mouth. */
  const wrinkles = (x: number, y: number, z: number): number => {
    const q = abs(x);
    let d = fbm(x * 60, y * 60, z * 60, 2) * 0.0006;
    if (z < 0.03) return d;
    // From the wings of the nose down to the corners of the mouth, on everybody
    const smile = q - (0.0165 + (1.668 - y) * 0.46);
    if (y < 1.67 && y > 1.63) d += fold(smile, 0.0026) * (0.0009 - soft * 0.0007 + age * 0.0022);
    if (age <= 0) return d;
    if (y > 1.735)
      d +=
        age *
        0.0013 *
        smoothstep(1.735, 1.745, y) *
        smoothstep(0.05, 0.03, q) *
        max(0, sin(y * 470 + q * 16));
    d +=
      age *
      0.0014 *
      fold(y - EY - (q - 0.056) * 0.7 * sin((q - 0.05) * 900), 0.0022) *
      smoothstep(0.05, 0.056, q);
    // Bags below the eyes
    d += age * 0.0016 * fold(y - 1.6795 + (q - EX) ** 2 * 6, 0.0018) * smoothstep(0.05, 0.043, q);
    return d;
  };
  const flesh = s.layer(SKIN, {
    relief: wrinkles,
    reliefMax: 0.004,
    weights: (_x, y, z) => {
      // The throat stays behind when the head turns.
      const at = smoothstep(1.53, 1.592, y + z * 0.25);
      return [
        ['head', at],
        ['chest', 1 - at],
      ];
    },
  });
  flesh
    .add(ellipsoid([0, 1.733, -0.012], [0.0775, 0.0945, 0.0985]), undefined, 0)
    .add(ellipsoid([0, 1.752, 0.012], [0.0665, 0.056, 0.074]), undefined, 0.03)
    .add(
      ellipsoid([0, 1.682, 0.022], [0.062 - soft * 0.0045 + l.cheek * 0.004, 0.074, 0.06]),
      undefined,
      0.03,
    )
    // Throat
    .add(capsule([0, 1.45, -0.02], [0, 1.6, -0.018], 0.057 * l.neck, 0.0515 * l.neck), undefined, 0.03)
    .add(capsule([0, 1.55, 0.02], [0, 1.6, 0.03], 0.024 * l.neck, 0.03), undefined, 0.03);
  const low = FACE.chin - long;
  for (const k of SIDES) {
    // Jaw, from below the ear to the chin
    flesh
      .add(
        capsule(
          [l.jaw * k, corner, -0.004],
          [l.chin * k, low + 0.017, 0.066 + out],
          0.02 - soft * 0.0035,
          0.0155 - soft * 0.0015,
        ),
        undefined,
        0.022,
      )
      .add(
        capsule(
          [(l.jaw + 0.004) * k, 1.69, -0.012],
          [l.jaw * k, corner, -0.004],
          0.018 - soft * 0.002,
          0.02 - soft * 0.0035,
        ),
        undefined,
        0.026,
      )
      .add(ellipsoid([0.041 * k, 1.654, 0.05], [0.021, 0.026, 0.024 + l.cheek * 0.012]), undefined, 0.026)
      .add(
        capsule(
          [0.036 * k, 1.676, 0.0745 + l.bone * 0.004],
          [(0.064 - soft * 0.0035) * k, 1.686, 0.036 + l.bone * 0.003],
          0.0115 + l.bone * 0.003,
          0.012,
        ),
        undefined,
        0.02,
      )
      // The bone above the eye
      .add(
        capsule(
          [0.009 * k, 1.7205, 0.0865 + l.brow * 0.005],
          [0.053 * k, 1.7225 + slant * 0.004, 0.064 + l.brow * 0.003],
          0.0088 - soft * 0.0018 + l.brow * 0.0022,
          0.008 - soft * 0.0014,
        ),
        undefined,
        0.016,
      );
  }
  flesh.add(ellipsoid([0, low + 0.0165, 0.074 + out], [l.chin + 0.007, 0.0165, 0.0155]), undefined, 0.018);
  // The root of the nose comes out of the forehead without a seam
  flesh.add(
    capsule(
      [0, 1.734, 0.0815 + l.brow * 0.003],
      [bend, 1.697, 0.0905 + bridge * 0.006 + (l.nose - 1) * 0.008],
      0.0085,
      0.0072 - soft * 0.0008,
    ),
    undefined,
    0.012,
  );
  // What holds the mouth
  flesh.add(ellipsoid([0, 1.637, 0.066], [0.032, 0.02, 0.0235]), undefined, 0.02);

  // The hollows of the eyes, and the lids that lie on the balls
  for (const k of SIDES) flesh.cut(ellipsoid([EX * k, EY + 0.0028, EZ + 0.0125], [0.0188, 0.0094, 0.0118]));
  const lids = s.layer(SKIN, { bone: 'head', stiff: true });
  for (const k of SIDES) {
    const at: V3 = [EX * k, EY, EZ];
    const ball = sphere(at, FACE.ball + 0.0026);
    const inner = sphere(at, FACE.ball - 0.004);
    const tilt = -slant * 0.14 * k;
    const lid = (way: number, open: number, reach: number) =>
      place(intersect(halfSpace([0, -way, 0], -open), halfSpace([0, way, -0.55], reach)), at, [0, 0, tilt]);
    flesh.add(subtract(intersect(ball, lid(-1, l.open * 0.7, 0.0165)), inner), undefined, MELTS);
    lids
      .add(subtract(intersect(ball, lid(1, l.open, 0.0165)), inner), undefined, 0)
      // A soft fold over the upper lid. Below, only the years leave one.
      .add(
        place(
          capsule(
            [-0.0145, 0.0082 + l.open * 0.3, 0.0092],
            [0.0145, 0.0078 + l.open * 0.3, 0.0062],
            0.0026,
            0.0022,
          ),
          at,
          [0, k * 0.24, tilt],
        ),
        undefined,
        0.008,
      );
    if (age > 0)
      flesh.add(
        place(
          capsule(
            [-0.012, -0.0088, 0.0072],
            [0.0125, -0.0084, 0.0052],
            0.0012 + age * 0.0017,
            0.001 + age * 0.0016,
          ),
          at,
          [0, k * 0.24, tilt],
        ),
        undefined,
        0.008,
      );
  }
  s.layer(vary(M.bone, { rough: 0.12, wear: 0, crease: 0, vary: 0, detail: 'none' }), {
    bone: 'head',
    stiff: true,
  })
    .add(sphere([EX, EY, EZ], FACE.ball), undefined, 0)
    .add(sphere([-EX, EY, EZ], FACE.ball), undefined, 0);

  // Nose
  const tip: V3 = [bend * 0.3, 1.673 - (l.nose - 1) * 0.012 + up * 0.005, 0.1015 + (l.nose - 1) * 0.022];
  const middle: V3 = [bend, 1.692, 0.0935 + bridge * 0.006 + (l.nose - 1) * 0.01];
  const nose = s.layer(SKIN, { bone: 'head', stiff: true });
  const fine = 1 - soft * 0.17;
  nose
    .add(capsule([0, 1.716, 0.0835 + l.brow * 0.003], middle, 0.0068 * fine, 0.0074 * fine), undefined, 0)
    .add(capsule(middle, tip, 0.0074 * fine, 0.0088 * fine * (0.6 + l.wide * 0.4)), undefined, 0.01)
    .add(
      capsule([bend * 0.6, 1.69, 0.082], [0, 1.67, 0.084], 0.011 * fine, 0.0135 * l.wide * fine),
      undefined,
      0.014,
    )
    .add(
      sphere([0.0105 * l.wide * fine, tip[1] - 0.003, 0.0925], 0.0066 * fine * (0.7 + l.wide * 0.3)),
      undefined,
      0.006,
    )
    .add(
      sphere([-0.0105 * l.wide * fine, tip[1] - 0.003, 0.0925], 0.0066 * fine * (0.7 + l.wide * 0.3)),
      undefined,
      0.006,
    );
  // Lips: the line between them is where the shader paints it.
  const mouth = s.layer(SKIN, { bone: 'head', stiff: true });
  mouth.add(
    ellipsoid([0, FACE.mouth - 0.0043, 0.0828], [0.0178, 0.0037 * l.lips, 0.0078 + l.lips * 0.001]),
    undefined,
    0,
  );
  for (const k of SIDES)
    mouth.add(
      ellipsoid(
        [0.0062 * k, FACE.mouth + 0.0037, 0.0826],
        [0.0142, 0.0029 * l.lips, 0.0076 + l.lips * 0.0008],
      ),
      undefined,
      0.0025,
    );

  // Ears: a rim, the bowl inside, and a lobe. They lean back and stand out a little behind.
  const ears = s.layer(SKIN, { bone: 'head', stiff: true });
  const shell_ = shape(
    (x, y, z) => {
      const [v, w] = [y / 1.55, z + y * 0.12];
      const r = Math.hypot(v, w);
      const rim = Math.hypot(max(0, abs(r - 0.0134) - 0.0008), x - 0.002) - 0.0034;
      const bowl = max(r - 0.0135, abs(x + 0.003 - r * 0.24) - 0.0018);
      const inner = Math.hypot(Math.hypot(v + 0.001, w - 0.001) - 0.0072, x) - 0.0022;
      const lobe = Math.hypot(x * 1.5, y + 0.0205, z - 0.0055) - 0.0062;
      return Math.min(rim, bowl, inner, lobe) * 0.75;
    },
    [0, 0, 0],
    0.036,
  );
  for (const k of SIDES) {
    // Mirrored: the bowl opens to the outside on both sides.
    const one = shape((x, y, z) => shell_.d(x * k, y, z), shell_.c, shell_.r);
    ears
      .add(place(one, [0.0805 * k, 1.692, -0.009], [-0.1, -0.5 * k, 0.1 * -k]), undefined, 0)
      .add(ellipsoid([0.0745 * k, 1.688, 0.0], [0.0085, 0.017, 0.009]), undefined, 0.005);
  }
  return worn(name, s, [-0.112, 1.44, -0.13], [0.112, 1.84, 0.135], 4600, 0.0033);
}

const FACES: Readonly<Record<string, Look>> = {
  'head-male-0': {
    jaw: 0.053,
    chin: 0.016,
    cheek: 0,
    bone: 0.4,
    brow: 0.6,
    nose: 1,
    wide: 1,
    lips: 1,
    open: 0.0072,
    neck: 1,
  },
  // A block of a man
  'head-male-1': {
    ...{ jaw: 0.061, corner: 1.63, chin: 0.023, out: 0.004, cheek: 0.2, bone: 0.7, brow: 1.4 },
    ...{ nose: 1.05, wide: 1.25, bridge: 0.4, lips: 0.9, open: 0.0058, slant: -0.3, neck: 1.14 },
  },
  // Nothing but skin and bone
  'head-male-2': {
    ...{ jaw: 0.047, corner: 1.642, chin: 0.011, long: 0.005, cheek: -1.1, bone: 1.2, brow: 0.9 },
    ...{ nose: 1.2, wide: 0.86, bridge: 0.8, lips: 0.8, open: 0.0072, slant: 0.4, age: 0.25, neck: 0.9 },
  },
  // Somebody who has seen a lot
  'head-male-3': {
    ...{ jaw: 0.054, chin: 0.017, out: 0.002, cheek: -0.3, bone: 0.5, brow: 1.1, nose: 1.38, wide: 1.2 },
    ...{ bridge: 1, lips: 0.75, open: 0.0058, slant: -0.6, age: 1, neck: 0.96 },
  },
  // Round and friendly
  'head-male-4': {
    ...{ jaw: 0.056, corner: 1.634, chin: 0.013, out: -0.002, long: -0.003, cheek: 1.3, bone: 0, brow: 0.2 },
    ...{ nose: 0.88, wide: 1.12, up: 0.7, lips: 1.15, open: 0.0082, neck: 1.02 },
  },
  // His nose has been broken more than once
  'head-male-5': {
    ...{ jaw: 0.058, corner: 1.634, chin: 0.02, out: 0.003, cheek: -0.2, bone: 1, brow: 1.2, nose: 1.08 },
    ...{ wide: 1.3, bridge: -0.5, bend: 0.0055, lips: 1.05, open: 0.0062, slant: 0.2, age: 0.35, neck: 1.1 },
  },
  'head-female-0': {
    ...{ jaw: 0.041, corner: 1.642, chin: 0.0095, long: -0.002, cheek: 0.3, bone: 0.5, brow: 0, soft: 1 },
    ...{ nose: 0.84, wide: 0.84, up: 0.35, lips: 1.4, open: 0.0086, slant: 0.35, neck: 0.84 },
  },
  // Sharp as her blades
  'head-female-1': {
    ...{ jaw: 0.04, corner: 1.645, chin: 0.008, out: 0.002, cheek: -0.5, bone: 1.2, brow: 0.2, soft: 0.9 },
    ...{ nose: 0.98, wide: 0.78, bridge: 0.6, lips: 1.15, open: 0.007, slant: 1, neck: 0.84 },
  },
  // Round, with a small nose
  'head-female-2': {
    ...{ jaw: 0.045, corner: 1.638, chin: 0.01, out: -0.001, long: -0.004, cheek: 1.3, bone: 0.1, brow: 0 },
    ...{ soft: 1, nose: 0.78, wide: 0.92, up: 0.9, lips: 1.4, open: 0.009, slant: 0.15, neck: 0.87 },
  },
  // The oldest one of the village who still goes down there
  'head-female-3': {
    ...{ jaw: 0.044, chin: 0.012, cheek: -0.1, bone: 0.8, brow: 0.4, nose: 1.06, wide: 0.95, bridge: 0.4 },
    ...{ soft: 0.7, lips: 1, open: 0.0072, slant: -0.3, age: 0.65, neck: 0.86 },
  },
  // Broad shoulders, broad chin
  'head-female-4': {
    ...{ jaw: 0.049, corner: 1.636, chin: 0.0145, out: 0.002, cheek: 0.1, bone: 0.8, brow: 0.4, soft: 0.7 },
    ...{ nose: 0.94, wide: 1.05, lips: 1.35, open: 0.0078, slant: 0.2, neck: 0.95 },
  },
  // Narrow, with large eyes
  'head-female-5': {
    ...{ jaw: 0.038, corner: 1.646, chin: 0.0085, long: 0.002, cheek: -0.2, bone: 0.9, brow: 0.1, soft: 1 },
    ...{ nose: 0.9, wide: 0.82, bridge: 0.2, up: 0.4, lips: 1.5, open: 0.0092, slant: 0.6, neck: 0.82 },
  },
};

export const MODELS = Object.fromEntries(
  Object.entries(FACES).map(([name, look]) => [name, () => head(name, look)]),
) as Record<string, () => Sculpt>;
