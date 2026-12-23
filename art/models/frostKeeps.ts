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
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { FROZEN_IRON, FROZEN_LEATHER, ICE, SNOW } from '../parts/frost.ts';

const { abs, PI, sin } = Math;

/** Small things that somebody once cared about. Each lies on a heap of stones and is about 40 cm wide. */
const done = (name: string, s: Sculptor, w = 0.3, h = 0.4, cell = 0.0065, vertices = 1500): Sculpt => ({
  name,
  layers: s.layers,
  min: [-w, -0.03, -w],
  max: [w, h, w],
  cell,
  vertices,
});
const RED_WOOL = material('#8e2420', {
  rough: 0.98,
  detail: 'cloth',
  edge: hex('#d08b80'),
  crease: 0.75,
  vary: 0.3,
});
const PAPER = material('#c2b48f', { rough: 0.95, edge: hex('#ece2c4'), crease: 0.7, vary: 0.3 });
const knit = (x: number, y: number, z: number): number =>
  abs(sin(x * 190 + z * 60)) * abs(sin(y * 160 + z * 130)) * 0.005;
const flat = (s: Shape, y = 0.05, turn = 0): Shape => place(s, [0, y, 0], [-PI / 2 + 0.12, 0, turn]);

function frostKeepMitten(): Sculpt {
  const s = new Sculptor();
  s.layer(RED_WOOL, { relief: knit, reliefMax: 0.006 })
    .add(flat(ellipsoid([0, 0.05, 0], [0.085, 0.14, 0.045]), 0.06, 0.3), undefined, 0.02)
    .add(flat(capsule([0.06, -0.01, 0], [0.13, 0.08, 0], 0.036, 0.03), 0.06, 0.3), undefined, 0.03)
    .add(flat(box([0, -0.13, 0], [0.07, 0.055, 0.035], 0.03), 0.06, 0.3), undefined, 0.02);
  s.layer(vary(RED_WOOL, { color: hex('#c9c3b4') }), { relief: knit, reliefMax: 0.006 }).add(
    flat(box([0, -0.18, 0], [0.078, 0.02, 0.043], 0.018), 0.06, 0.3),
    undefined,
    0.01,
  );
  s.layer(ICE).add(place(ellipsoid([0, 0, 0], [0.07, 0.02, 0.05]), [-0.1, 0.03, 0.1]), undefined, 0.01);
  return done('frostKeepMitten', s, 0.28, 0.18);
}

function frostKeepCup(): Sculpt {
  const s = new Sculptor();
  const tin = vary(M.steel, { color: hex('#8b9196'), wear: 0.8, crease: 0.9 });
  const cup = subtract(cylinder([0, 0.11, 0], 0.09, 0.1, 0.012), cylinder([0, 0.14, 0], 0.08, 0.1, 0.012));
  s.layer(tin)
    .add(place(cup, [0, 0, 0], [0.05, 0, 0.08]), undefined, 0)
    .add(place(torus([0, 0, 0], 0.052, 0.01), [0.12, 0.12, 0], [PI / 2, 0, 0]), undefined, 0.01)
    .add(place(torus([0, 0, 0], 0.087, 0.008), [-0.014, 0.21, 0], [0.05, 0, 0.08]), undefined, 0.004);
  s.layer(ICE)
    .add(place(cylinder([0, 0, 0], 0.079, 0.02, 0.01), [-0.01, 0.17, 0], [0.05, 0, 0.08]), undefined, 0.01)
    .add(capsule([-0.08, 0.2, 0.05], [-0.1, 0.05, 0.07], 0.016, 0.008), undefined, 0.02);
  return done('frostKeepCup', s, 0.22, 0.26);
}

function frostKeepSkate(): Sculpt {
  const s = new Sculptor();
  s.layer(M.bone, { relief: (x, y, z) => fbm(x * 30, y * 30, z * 30, 3) * 0.006, reliefMax: 0.006 })
    .add(capsule([-0.2, 0.05, 0], [0.18, 0.05, 0], 0.028, 0.024), undefined, 0.02)
    .add(capsule([0.18, 0.05, 0], [0.26, 0.12, 0], 0.024, 0.014), undefined, 0.03)
    .add(ellipsoid([-0.2, 0.06, 0], [0.045, 0.045, 0.036]), undefined, 0.03);
  s.layer(FROZEN_LEATHER)
    .add(box([-0.02, 0.1, 0], [0.13, 0.014, 0.045], 0.012), undefined, 0.01)
    .add(place(torus([0, 0, 0], 0.056, 0.01), [-0.1, 0.1, 0], [0, 0, PI / 2]), undefined, 0.01)
    .add(place(torus([0, 0, 0], 0.056, 0.01), [0.07, 0.1, 0], [0, 0, PI / 2]), undefined, 0.01)
    .add(capsule([-0.1, 0.05, 0.06], [-0.04, 0.02, 0.17], 0.01), undefined, 0.02);
  return done('frostKeepSkate', s, 0.31, 0.2);
}

function frostKeepDiary(): Sculpt {
  const s = new Sculptor();
  const turn = [0.1, 0.3, 0] as const;
  s.layer(FROZEN_LEATHER)
    .add(place(box([0, 0.02, 0], [0.15, 0.008, 0.11], 0.008), [0, 0.02, 0], turn), undefined, 0)
    .add(place(box([0, 0.082, 0], [0.15, 0.008, 0.11], 0.008), [0, 0.02, 0], turn), undefined, 0)
    .add(place(box([-0.15, 0.05, 0], [0.01, 0.04, 0.11], 0.01), [0, 0.02, 0], turn), undefined, 0.01);
  s.layer(PAPER, { relief: (_x, y) => sin(y * 900) * 0.0015, reliefMax: 0.002 }).add(
    place(box([0.002, 0.05, 0], [0.138, 0.024, 0.1], 0.004), [0, 0.02, 0], turn),
    undefined,
    0,
  );
  s.layer(M.brass).add(
    place(box([0.152, 0.05, 0], [0.006, 0.036, 0.018], 0.005), [0, 0.02, 0], turn),
    undefined,
    0,
  );
  s.layer(SNOW).add(ellipsoid([-0.05, 0.125, -0.03], [0.08, 0.016, 0.06]), undefined, 0.02);
  return done('frostKeepDiary', s, 0.24, 0.18);
}

function frostKeepHarmonica(): Sculpt {
  const s = new Sculptor();
  const turn = [0.25, -0.3, 0] as const;
  s.layer(M.steel)
    .add(place(box([0, 0, 0], [0.17, 0.03, 0.05], 0.018), [0, 0.07, 0], turn), undefined, 0)
    .cut(place(box([0, 0, 0.05], [0.15, 0.013, 0.016], 0.002), [0, 0.07, 0], turn));
  const wood = s.layer(vary(M.oldWood, { grain: 'x' }));
  for (let i = -5; i <= 5; i++)
    wood.add(
      place(box([i * 0.0285, 0, 0.038], [0.006, 0.014, 0.012], 0.002), [0, 0.07, 0], turn),
      undefined,
      0,
    );
  s.layer(M.brass)
    .add(place(box([0.166, 0, 0], [0.012, 0.034, 0.053], 0.012), [0, 0.07, 0], turn), undefined, 0)
    .add(place(box([-0.166, 0, 0], [0.012, 0.034, 0.053], 0.012), [0, 0.07, 0], turn), undefined, 0);
  return done('frostKeepHarmonica', s, 0.24, 0.17);
}

function frostKeepGoggles(): Sculpt {
  const s = new Sculptor();
  s.layer(M.bone)
    .add(place(box([0, 0, 0], [0.17, 0.045, 0.02], 0.02), [0, 0.09, 0], [-0.7, 0.2, 0]), undefined, 0.01)
    .cut(place(box([0.085, 0, 0], [0.055, 0.006, 0.05], 0.003), [0, 0.09, 0], [-0.7, 0.2, 0]))
    .cut(place(box([-0.085, 0, 0], [0.055, 0.006, 0.05], 0.003), [0, 0.09, 0], [-0.7, 0.2, 0]));
  s.layer(FROZEN_LEATHER)
    .add(capsule([0.16, 0.09, -0.03], [0.2, 0.03, -0.16], 0.014), undefined, 0.02)
    .add(capsule([-0.16, 0.09, 0.03], [-0.2, 0.03, -0.12], 0.014), undefined, 0.02)
    .add(capsule([0.2, 0.03, -0.16], [-0.2, 0.03, -0.12], 0.014), undefined, 0.03);
  return done('frostKeepGoggles', s, 0.26, 0.18);
}

function frostKeepTag(): Sculpt {
  const s = new Sculptor();
  const at = [0, 0.07, 0] as const;
  const turn = [PI / 2 - 0.7, 0, 0.12] as const;
  s.layer(M.brass)
    .add(
      place(
        subtract(cylinder([0, 0, 0], 0.13, 0.012, 0.008), cylinder([0, 0, -0.1], 0.02, 0.1, 0.002)),
        [at[0], at[1] + 0.03, at[2]],
        turn,
      ),
      undefined,
      0,
    )
    .add(place(torus([0, 0.012, 0], 0.112, 0.006), [at[0], at[1] + 0.03, at[2]], turn), undefined, 0.004);
  const cut = s.layer(M.darkSteel);
  // 1 1 7
  for (const [a, b] of [
    [
      [-0.055, -0.045],
      [-0.055, 0.045],
    ],
    [
      [-0.015, -0.045],
      [-0.015, 0.045],
    ],
    [
      [0.02, -0.045],
      [0.065, -0.045],
    ],
    [
      [0.065, -0.045],
      [0.035, 0.045],
    ],
  ] as const)
    cut.add(
      place(
        capsule([a[0], 0.014, a[1] + 0.02], [b[0], 0.014, b[1] + 0.02], 0.0075),
        [at[0], at[1] + 0.03, at[2]],
        turn,
      ),
      undefined,
      0,
    );
  s.layer(FROZEN_IRON).add(
    place(torus([0, 0, 0], 0.03, 0.006), [0.01, 0.15, -0.09], [0.4, 0, 0.5]),
    undefined,
    0,
  );
  return done('frostKeepTag', s, 0.2, 0.26);
}

function frostKeepCompass(): Sculpt {
  const s = new Sculptor();
  s.layer(M.brass)
    .add(
      subtract(cylinder([0, 0.05, 0], 0.12, 0.03, 0.012), cylinder([0, 0.075, 0], 0.103, 0.02, 0.003)),
      undefined,
      0,
    )
    .add(
      place(cylinder([0, 0, 0], 0.12, 0.008, 0.008), [0, 0.16, -0.12], [PI / 2 - 0.35, 0, 0]),
      undefined,
      0,
    )
    .add(place(torus([0, 0, 0], 0.024, 0.007), [0, 0.05, 0.15]), undefined, 0);
  s.layer(PAPER).add(cylinder([0, 0.055, 0], 0.102, 0.004, 0.002), undefined, 0);
  s.layer(material('#a02a22', { rough: 0.4, metal: 0.3 })).add(
    capsule([0, 0.066, 0], [0.05, 0.066, 0.06], 0.011, 0.003),
    undefined,
    0,
  );
  s.layer(M.darkSteel).add(capsule([0, 0.066, 0], [-0.05, 0.066, -0.06], 0.011, 0.003), undefined, 0);
  return done('frostKeepCompass', s, 0.22, 0.29);
}

function frostKeepPortrait(): Sculpt {
  const s = new Sculptor();
  const at = [0, 0.14, 0] as const;
  const turn = [-0.55, 0.15, 0.06] as const;
  const oval = (rx: number, ry: number, d: number): Shape => ellipsoid([0, 0, 0], [rx, ry, d]);
  s.layer(M.gold)
    .add(
      place(
        subtract(
          intersect(oval(0.13, 0.165, 0.2), box([0, 0, 0], [0.2, 0.2, 0.016], 0.006)),
          oval(0.103, 0.138, 0.3),
        ),
        at,
        turn,
      ),
      undefined,
      0,
    )
    .add(place(torus([0, 0, 0], 0.02, 0.007), [0.01, 0.29, -0.09], [PI / 2 - 0.5, 0, 0]), undefined, 0);
  s.layer(material('#28303c', { rough: 0.5 })).add(
    place(intersect(oval(0.11, 0.145, 0.2), box([0, 0, -0.006], [0.2, 0.2, 0.006], 0.002)), at, turn),
    undefined,
    0,
  );
  const pale = material('#a9bccb', { rough: 0.5, edge: hex('#e8f2f8') });
  s.layer(pale)
    .add(
      place(intersect(ellipsoid([0, 0.03, 0], [0.036, 0.05, 0.012]), halfSpace([0, 0, -1], 0)), at, turn),
      undefined,
      0.01,
    )
    .add(place(ellipsoid([0, -0.075, 0], [0.075, 0.05, 0.01]), at, turn), undefined, 0.02);
  s.layer(material('#d7e3ea', { rough: 0.8 }))
    .add(place(capsule([-0.04, 0.05, 0.002], [-0.05, -0.05, 0.002], 0.014, 0.012), at, turn), undefined, 0.01)
    .add(place(capsule([0.04, 0.05, 0.002], [0.05, -0.05, 0.002], 0.014, 0.012), at, turn), undefined, 0.01)
    .add(place(capsule([-0.03, 0.078, 0.002], [0.03, 0.078, 0.002], 0.016), at, turn), undefined, 0.01);
  s.layer(FROZEN_IRON).add(box([0, 0.02, -0.08], [0.07, 0.02, 0.05], 0.01), undefined, 0.01);
  return done('frostKeepPortrait', s, 0.2, 0.34);
}

export const MODELS = {
  frostKeepMitten,
  frostKeepCup,
  frostKeepSkate,
  frostKeepDiary,
  frostKeepHarmonica,
  frostKeepGoggles,
  frostKeepTag,
  frostKeepCompass,
  frostKeepPortrait,
};
