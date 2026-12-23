import { noise3 } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  halfSpace,
  intersect,
  place,
  shape,
  shell,
  sphere,
  stretch,
  torus,
} from '../../src/shared/sdf.ts';
import { gem } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/**
 * Accessories, much larger than life: they are only seen lying on the ground and as pictures in the
 * bag. All of them stand upright on the ground.
 */
const { abs, atan2, hypot, max, sin, cos, PI } = Math;
type Box3 = [number, number, number];
const trinket = (name: string, s: Sculptor, min: Box3, max3: Box3, vertices = 2600): Sculpt => ({
  name,
  layers: s.layers,
  min,
  max: max3,
  cell: 0.005,
  vertices,
});

/** A band of gold with a stone. The Ring of Blood is black iron with a drop that never dries. */
const ring = (blood: boolean) => (): Sculpt => {
  const s = new Sculptor();
  const band = place(torus([0, 0, 0], 0.115, 0.022), [0, 0.135, 0], [PI / 2, 0, 0]);
  s.layer(blood ? vary(M.iron, { color: hex('#2b2526') }) : M.gold, {
    relief: (x, y) => {
      const a = atan2(x, y - 0.135);
      return blood ? sin(a * 22 + sin(a * 5) * 3) * 0.0028 : -max(0, 1 - abs(sin(a * 14)) * 3) * 0.003;
    },
    reliefMax: 0.004,
  })
    .add(
      shape((x, y, z) => band.d(x, y, z * 0.72), band.c, band.r),
      undefined,
      0,
    )
    .add(cylinder([0, 0.262, 0], 0.05, 0.02, 0.01), undefined, 0.02);
  const claws = s.layer(blood ? M.darkSteel : M.gold);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    claws.add(
      capsule([sin(a) * 0.05, 0.268, cos(a) * 0.05], [sin(a) * 0.036, 0.325, cos(a) * 0.036], 0.011, 0.007),
      undefined,
      0,
    );
  }
  if (blood)
    s.layer(bloodDrop())
      .add(sphere([0, 0.305, 0], 0.044))
      .add(capsule([0, 0.31, 0], [0, 0.4, 0], 0.036, 0.002), undefined, 0.02);
  else
    s.layer(vary(M.crystal, { color: hex('#3f8fc4'), edge: hex('#c8ecff'), glow: 0.35, metal: 0.2 })).add(
      stretch(place(gem(0.05, 0.05), [0, 0.3, 0]), [1, 1, 1]),
    );
  return trinket(blood ? 'ring-of-blood' : 'ring', s, [-0.16, -0.03, -0.09], [0.16, 0.42, 0.09]);
};
const bloodDrop = () =>
  vary(M.redCloth, {
    color: hex('#a30a12'),
    rough: 0.1,
    glow: 0.9,
    detail: 'none',
    vary: 0.1,
    edge: hex('#ff6a5a'),
  });

/** A pendant on a chain. */
function amulet(): Sculpt {
  const s = new Sculptor();
  const chain = s.layer(M.gold);
  for (let i = 0; i < 22; i++) {
    const a = 0.42 + (i / 21) * (PI * 2 - 0.84);
    const at: Box3 = [sin(a + PI) * 0.125, 0.3 - cos(a + PI) * -0.145, 0];
    chain.add(
      place(stretch(torus([0, 0, 0], 0.0125, 0.0045), [1.35, 1, 1]), at, [i % 2 ? PI / 2 : 0.25, 0, -a]),
      undefined,
      0,
    );
  }
  s.layer(M.gold, { relief: (x, y) => sin(atan2(x, y - 0.1) * 16) * 0.0025, reliefMax: 0.003 })
    .add(place(cylinder([0, 0, 0], 0.075, 0.013, 0.008), [0, 0.1, 0], [PI / 2, 0, 0]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.075, 0.0125), [0, 0.1, 0], [PI / 2, 0, 0]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.017, 0.006), [0, 0.193, 0], [0, 0, PI / 2]), undefined, 0);
  s.layer(vary(M.crystal, { color: hex('#1f9a5b'), edge: hex('#b9ffd8'), glow: 0.4, metal: 0.2 }))
    .add(ellipsoid([0, 0.1, 0.014], [0.04, 0.047, 0.021]))
    .add(ellipsoid([0, 0.1, -0.014], [0.04, 0.047, 0.021]));
  return trinket('amulet', s, [-0.18, 0, -0.05], [0.18, 0.48, 0.05], 3600);
}

/** A carved tooth on a red cord. */
function charm(): Sculpt {
  const s = new Sculptor();
  s.layer(M.bone, {
    relief: (x, y) =>
      max(0, 1 - abs(sin(y * 60 + sin(x * 60) * 0.6)) * 4) * 0.003 * (y > 0.12 && y < 0.24 ? 1 : 0),
    reliefMax: 0.004,
  }).add(
    shape(
      (x, y, z) => {
        const t = Math.max(0, Math.min(1, (0.29 - y) / 0.29));
        const bend = t * t * 0.09 - 0.02;
        return max(hypot(x - bend, z * 1.2) - 0.052 * (1 - t ** 1.6) - 0.002, y - 0.29) * 0.8;
      },
      [0, 0.15, 0],
      0.2,
    ),
  );
  s.layer(M.brass)
    .add(cylinder([-0.02, 0.285, 0], 0.056, 0.022, 0.008))
    .add(place(torus([0, 0, 0], 0.022, 0.007), [-0.02, 0.327, 0], [PI / 2, 0, 0]));
  s.layer(M.redCloth, { relief: (x, y) => sin((x + y) * 190) * 0.0018, reliefMax: 0.002 })
    .add(
      place(stretch(torus([0, 0, 0], 0.07, 0.0085), [0.72, 1, 1]), [-0.02, 0.4, 0], [PI / 2, 0, 0]),
      undefined,
      0,
    )
    .add(capsule([-0.03, 0.33, 0.012], [-0.085, 0.22, 0.03], 0.0075, 0.006))
    .add(capsule([-0.01, 0.33, 0.012], [0.05, 0.24, 0.034], 0.0075, 0.006));
  s.layer(vary(M.crystal, { color: hex('#2c79b8'), glow: 0.3 }))
    .add(sphere([-0.088, 0.21, 0.031], 0.017))
    .add(sphere([0.054, 0.228, 0.036], 0.017));
  return trinket('charm', s, [-0.13, -0.02, -0.08], [0.13, 0.5, 0.08], 2800);
}

/** A tiny brass cage. The canary is still inside. */
function cage(): Sculpt {
  const s = new Sculptor();
  const brass = s.layer(M.brass);
  brass
    .add(cylinder([0, 0.02, 0], 0.115, 0.018, 0.008))
    .add(torus([0, 0.05, 0], 0.103, 0.009))
    .add(torus([0, 0.2, 0], 0.103, 0.008))
    .add(sphere([0, 0.335, 0], 0.019))
    .add(place(torus([0, 0, 0], 0.028, 0.0075), [0, 0.38, 0], [PI / 2, 0, 0]));
  const bars = 12;
  for (let i = 0; i < bars; i++) {
    const a = (i / bars) * PI * 2 + 0.13;
    // The little door stands open
    if (i === 0) continue;
    const [x, z] = [sin(a) * 0.103, cos(a) * 0.103];
    brass
      .add(capsule([x, 0.03, z], [x, 0.21, z], 0.0062), undefined, 0)
      .add(capsule([x, 0.21, z], [x * 0.66, 0.296, z * 0.66], 0.0062), undefined, 0)
      .add(capsule([x * 0.66, 0.296, z * 0.66], [0, 0.33, 0], 0.0062), undefined, 0);
  }
  s.layer(M.wood).add(capsule([-0.1, 0.095, -0.01], [0.1, 0.095, -0.01], 0.0075));
  const bird = s.layer(
    vary(M.gold, {
      color: hex('#f2c21c'),
      metal: 0,
      rough: 0.8,
      detail: 'none',
      glow: 0.12,
      edge: hex('#fff2a0'),
    }),
    {
      relief: (x, y, z) => noise3(x * 60, y * 60, z * 60) * 0.003,
      reliefMax: 0.003,
    },
  );
  bird
    .add(ellipsoid([0, 0.14, 0], [0.035, 0.044, 0.042]))
    .add(sphere([0, 0.198, 0.02], 0.028), undefined, 0.008)
    .add(capsule([0, 0.125, -0.03], [0, 0.075, -0.092], 0.017, 0.007), undefined, 0.012)
    .add(ellipsoid([0.033, 0.142, -0.006], [0.011, 0.033, 0.035]))
    .add(ellipsoid([-0.033, 0.142, -0.006], [0.011, 0.033, 0.035]));
  s.layer(vary(M.flame, { glow: 0.2 })).add(capsule([0, 0.197, 0.044], [0, 0.19, 0.068], 0.0095, 0.002));
  s.layer(M.black)
    .add(sphere([0.0165, 0.206, 0.039], 0.0055))
    .add(sphere([-0.0165, 0.206, 0.039], 0.0055));
  return trinket('canarys-cage', s, [-0.14, -0.01, -0.14], [0.14, 0.43, 0.14], 6500);
}

/** A dented lantern with a flame that nobody lit. */
function lamp(): Sculpt {
  const s = new Sculptor();
  s.layer(M.rust)
    .add(cylinder([0, 0.025, 0], 0.095, 0.024, 0.008))
    .add(cylinder([0, 0.062, 0], 0.075, 0.018, 0.006))
    .add(cylinder([0, 0.242, 0], 0.078, 0.01, 0.005))
    .add(intersect(shell(sphere([0, 0.235, 0], 0.074), 0.008), halfSpace([0, -1, 0], -0.25)))
    .add(cylinder([0, 0.318, 0], 0.026, 0.02, 0.006));
  const wire = s.layer(M.iron);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    wire.add(
      capsule([sin(a) * 0.077, 0.07, cos(a) * 0.077], [sin(a) * 0.077, 0.24, cos(a) * 0.077], 0.0062),
      undefined,
      0,
    );
  }
  wire
    .add(torus([0, 0.155, 0], 0.079, 0.0062))
    .add(
      intersect(
        place(torus([0, 0, 0], 0.092, 0.0068), [0, 0.3, 0], [PI / 2, 0, 0]),
        halfSpace([0, -1, 0], -0.3),
      ),
    );
  s.layer(vary(M.flame, { color: hex('#7fe0ff'), glow: 4.5 }))
    .add(ellipsoid([0, 0.13, 0], [0.027, 0.04, 0.027]))
    .add(capsule([0, 0.14, 0], [0.006, 0.206, 0], 0.021, 0.002), undefined, 0.02);
  s.layer(M.brass).add(box([0, 0.056, 0.084], [0.03, 0.017, 0.007], 0.004));
  return trinket('miners-last-lamp', s, [-0.13, -0.01, -0.13], [0.13, 0.42, 0.13], 4200);
}

export const MODELS = {
  ring: ring(false),
  'ring-of-blood': ring(true),
  amulet,
  charm,
  'canarys-cage': cage,
  'miners-last-lamp': lamp,
};
