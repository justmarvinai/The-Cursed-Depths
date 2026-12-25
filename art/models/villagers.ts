import { smoothstep } from '../../src/shared/math.ts';
import { fbm, noise3 } from '../../src/shared/noise.ts';
import { type HumanProportions, KARIN, LENE, ODO, RIGS } from '../../src/shared/rigs.ts';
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
  torus,
} from '../../src/shared/sdf.ts';
import { add, fist, legs, limb, mix, side, sub } from '../lib/body.ts';
import { hex } from '../lib/color.ts';
import { M, type Material, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';

/** Those who stayed above: the miner who turned back, a mother, and a child. */
const { abs, atan2, hypot, max, sin, PI } = Math;

export const wool = (color: string, edge: string): Material =>
  vary(M.darkCloth, { color: hex(color), edge: hex(edge), wear: 0.35, crease: 0.85, vary: 0.45 });
const COAT = wool('#4b3a2b', '#8a7258');
const TROUSERS = wool('#34343a', '#62626c');
const BLANKET = wool('#5e2f24', '#9d6650');
const DRESS = wool('#2f3f4c', '#6b8293');
const APRON = wool('#8c8474', '#c2b9a5');
const SHAWL = wool('#6a5636', '#a68d62');
const FROCK = wool('#6b2f2c', '#a96156');
const HOOD = wool('#7f7460', '#b8ab90');
const SKIN = vary(M.skin, { color: hex('#b58467'), crease: 0.75 });
const OLD_SKIN = vary(M.skin, { color: hex('#a3735a'), crease: 0.95, vary: 0.25 });
const GREY = material('#8b8478', {
  rough: 0.92,
  detail: 'cloth',
  edge: hex('#c9c2b4'),
  wear: 0.5,
  crease: 0.9,
  vary: 0.3,
});
const BROWN = material('#4a2f1c', {
  rough: 0.8,
  detail: 'cloth',
  edge: hex('#8a5f3c'),
  wear: 0.5,
  crease: 0.9,
  vary: 0.3,
});
export const strands = (x: number, y: number, z: number): number => fbm(x * 42, y * 9, z * 42, 2) * 0.012;

/** Folds that hang down from the waist. */
export const folds =
  (count: number, k: number, from: number) =>
  (x: number, y: number, z: number): number =>
    sin(atan2(x, z) * count + y * 3 + noise3(x * 4, y * 3, z * 4) * 3) * k * smoothstep(from, from * 0.4, y) +
    fbm(x * 9, y * 9, z * 9, 2) * 0.006;

/** A skirt from the waist to the ankles that follows both legs. */
export function skirt(
  s: Sculptor,
  m: Material,
  p: HumanProportions,
  top: number,
  flare: number,
  hem: number,
  k = 1,
): void {
  const h = p.hips[1];
  const relief = folds(12, 0.012 * k, h * 1.1);
  s.layer(m, {
    relief,
    reliefMax: 0.024,
    weights: (x, y) => {
      const leg = smoothstep(h * 1.02, h * 0.42, y) * 0.55;
      const left = smoothstep(-0.13 * k, 0.13 * k, x);
      const up = smoothstep(h * 1.0, h * 1.18, y);
      return [
        ['hips', (1 - leg) * (1 - up)],
        ['spine', up],
        ['legL', leg * left],
        ['legR', leg * (1 - left)],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, h * 1.18 - y);
        const r = top + t * flare - t * t * 0.04;
        return (
          max((hypot(x * 0.95, z) - r) * 0.92, y - h * 1.2, hem + noise3(x * 9, 3, z * 9) * 0.02 - y) * 0.9
        );
      },
      [0, h * 0.6, 0],
      h * 0.75,
    ),
    undefined,
    0,
  );
}

/** Upper body and sleeves of one cloth, with hands. `k` 1 is a grown body. */
export function bodice(
  s: Sculptor,
  m: Material,
  skin: Material,
  p: HumanProportions,
  wide: number,
  k: number,
): void {
  const relief = (x: number, y: number, z: number): number =>
    fbm((x * 9) / k, (y * 9) / k, (z * 9) / k, 3) * 0.012 * k;
  const top = s.layer(m, { relief, reliefMax: 0.014 });
  top
    .add(ellipsoid(add(p.spine, [0, 0.01, 0]), [0.145 * wide, 0.14 * k, 0.115 * k]), 'spine', 0.05 * k)
    .add(
      ellipsoid(add(p.chest, [0, 0.05 * k, 0.005]), [0.172 * wide, 0.165 * k, 0.128 * k]),
      'chest',
      0.07 * k,
    )
    .add(capsule(add(p.chest, [0, 0.16 * k, 0]), p.head, 0.062 * k, 0.05 * k), 'chest', 0.04 * k);
  for (const d of [1, -1]) {
    const tag = d > 0 ? 'L' : 'R';
    const [a, e, h] = [side(d, p.arm), side(d, p.elbow), side(d, p.hand)];
    top.add(capsule(add(p.chest, [0.03 * d * k, 0.12 * k, 0]), a, 0.078 * k, 0.07 * k), 'chest', 0.05 * k);
    top.add(sphere(a, 0.071 * k), `arm${tag}`, 0.05 * k);
    for (const l of limb(a, e, 0.068 * k, 0.07 * k, 0.058 * k)) top.add(l, `arm${tag}`, 0.03 * k);
    for (const l of limb(e, mix(e, h, 0.9), 0.058 * k, 0.062 * k, 0.052 * k))
      top.add(l, `elbow${tag}`, 0.03 * k);
    const hand = s.layer(skin, { bone: `hand${tag}`, stiff: true });
    for (const f of fist(h, sub(h, e), [0, 0.28, 1], 0.86 * k, [d, 0, 0])) hand.add(f, undefined, 0.008);
  }
}

/** Skull, nose, brows, ears and two dark eyes. `at` is the middle of the head. */
export function face(
  s: Sculptor,
  skin: Material,
  at: readonly [number, number, number],
  k: number,
  hair: Material,
  nose = 1,
): void {
  const [x, y, z] = at;
  s.layer(skin, {
    bone: 'head',
    stiff: true,
    relief: (a, b, c) => fbm(a * 20, b * 20, c * 20, 2) * 0.004,
    reliefMax: 0.005,
  })
    .add(ellipsoid([x, y + 0.02 * k, z - 0.005], [0.083 * k, 0.108 * k, 0.1 * k]), undefined, 0.03)
    .add(ellipsoid([x, y - 0.062 * k, z + 0.03 * k], [0.055 * k, 0.05 * k, 0.056 * k]), undefined, 0.03)
    .add(
      capsule(
        [x, y + 0.022 * k, z + 0.088 * k],
        [x, y - 0.012 * k, z + (0.088 + 0.022 * nose) * k],
        0.013 * k * nose,
        0.017 * k * nose,
      ),
      undefined,
      0.014,
    )
    .add(ellipsoid([x + 0.084 * k, y, z - 0.004], [0.014 * k, 0.03 * k, 0.02 * k]), undefined, 0.01)
    .add(ellipsoid([x - 0.084 * k, y, z - 0.004], [0.014 * k, 0.03 * k, 0.02 * k]), undefined, 0.01)
    .cut(ellipsoid([x + 0.034 * k, y + 0.018 * k, z + 0.1 * k], [0.02 * k, 0.012 * k, 0.018 * k]))
    .cut(ellipsoid([x - 0.034 * k, y + 0.018 * k, z + 0.1 * k], [0.02 * k, 0.012 * k, 0.018 * k]));
  s.layer(vary(M.black, { rough: 0.2 }), { bone: 'head', stiff: true })
    .add(sphere([x + 0.034 * k, y + 0.017 * k, z + 0.081 * k], 0.0125 * k), undefined, 0)
    .add(sphere([x - 0.034 * k, y + 0.017 * k, z + 0.081 * k], 0.0125 * k), undefined, 0);
  s.layer(hair, { bone: 'head', stiff: true })
    .add(
      capsule(
        [x + 0.018 * k, y + 0.056 * k, z + 0.09 * k],
        [x + 0.055 * k, y + 0.041 * k, z + 0.078 * k],
        0.0095 * k,
        0.007 * k,
      ),
      undefined,
      0,
    )
    .add(
      capsule(
        [x - 0.018 * k, y + 0.056 * k, z + 0.09 * k],
        [x - 0.055 * k, y + 0.041 * k, z + 0.078 * k],
        0.0095 * k,
        0.007 * k,
      ),
      undefined,
      0,
    );
}

/** The tenth man. A blanket around his shoulders, a beard, and a helmet he will not take off. */
function odo(): Sculpt {
  const s = new Sculptor();
  const p = ODO;
  const relief = (x: number, y: number, z: number): number => fbm(x * 9, y * 9, z * 9, 3) * 0.011;
  legs(s, p, TROUSERS, M.leather, M.darkLeather, 0.96, 1, relief);
  bodice(s, COAT, OLD_SKIN, p, 1.12, 1.04);
  // Coat tails
  s.layer(COAT, {
    relief: folds(10, 0.01, 1.0),
    reliefMax: 0.018,
    weights: (x, y) => {
      const leg = smoothstep(0.96, 0.6, y) * 0.8;
      const left = smoothstep(-0.12, 0.12, x);
      return [
        ['hips', 1 - leg],
        ['legL', leg * left],
        ['legR', leg * (1 - left)],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.04 - y);
        const r = 0.166 + t * 0.14;
        return (
          max(
            (abs(hypot(x * 0.96, z) - r) - 0.014) * 0.92,
            y - 1.06,
            0.6 + noise3(x * 8, 2, z * 8) * 0.03 - y,
            -(abs(x) - 0.012 - t * 0.09 + (z < 0 ? 1 : 0)),
          ) * 0.9
        );
      },
      [0, 0.83, 0],
      0.4,
    ),
    undefined,
    0,
  );
  s.layer(M.leather, { bone: 'hips', stiff: true }).add(
    shape(
      (x, y, z) => max(abs(hypot(x * 0.96, z) - 0.183) - 0.011, abs(y - 0.98) - 0.028),
      [0, 0.98, 0],
      0.22,
    ),
    undefined,
    0,
  );
  s.layer(M.brass, { bone: 'hips', stiff: true }).add(
    box([0, 0.98, 0.193], [0.032, 0.028, 0.008], 0.006),
    undefined,
    0,
  );
  // The blanket lies over both shoulders and hangs down his back.
  s.layer(BLANKET, {
    relief: (x, y, z) => folds(9, 0.014, 1.5)(x, y, z) + sin(y * 70) * 0.0022,
    reliefMax: 0.026,
    weights: (x, y) => {
      const low = smoothstep(1.2, 0.95, y);
      const out = smoothstep(0.14, 0.27, abs(x)) * 0.8 * (1 - low);
      return [
        ['chest', (1 - low) * (1 - out)],
        ['spine', low],
        [x > 0 ? 'armL' : 'armR', out],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.44 - y);
        const r = 0.1 + Math.sqrt(t) * 0.27;
        const body = abs(hypot(x / 1.72, z) - r) - 0.017;
        // Open at the front.
        const front = z > 0 ? 0.045 + t * 0.2 - abs(x) : -1;
        return (
          max(body * 0.6, y - 1.45, 0.82 + noise3(x * 7, 2, z * 7) * 0.05 + (z > 0 ? 0.26 : 0) - y, front) *
          0.92
        );
      },
      [0, 1.15, 0],
      0.6,
    ),
    undefined,
    0,
  );
  const head = add(p.head, [0, 0.1, 0.03]);
  face(s, OLD_SKIN, head, 1.02, GREY);
  // Beard down to the chest
  s.layer(GREY, { bone: 'head', stiff: true, relief: strands, reliefMax: 0.014 })
    .add(ellipsoid(add(head, [0, -0.085, 0.052]), [0.078, 0.07, 0.056]), undefined, 0.02)
    .add(capsule(add(head, [0, -0.12, 0.068]), add(head, [0, -0.235, 0.07]), 0.058, 0.018), undefined, 0.03)
    .add(
      capsule(add(head, [0.072, -0.02, 0.01]), add(head, [0.056, -0.09, 0.03]), 0.022, 0.03),
      undefined,
      0.02,
    )
    .add(
      capsule(add(head, [-0.072, -0.02, 0.01]), add(head, [-0.056, -0.09, 0.03]), 0.022, 0.03),
      undefined,
      0.02,
    )
    .add(
      capsule(add(head, [0.005, -0.038, 0.105]), add(head, [0.052, -0.062, 0.085]), 0.016, 0.01),
      undefined,
      0.01,
    )
    .add(
      capsule(add(head, [-0.005, -0.038, 0.105]), add(head, [-0.052, -0.062, 0.085]), 0.016, 0.01),
      undefined,
      0.01,
    )
    .add(ellipsoid(add(head, [0, 0.0, -0.055]), [0.088, 0.09, 0.07]), undefined, 0.02);
  s.layer(M.darkLeather, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 18, y * 18, z * 18, 2) * 0.006,
    reliefMax: 0.007,
  })
    .add(
      intersect(
        ellipsoid(add(head, [0, 0.055, -0.004]), [0.108, 0.1, 0.122]),
        halfSpace([0, -1, 0], -(head[1] + 0.055)),
      ),
      undefined,
      0,
    )
    .add(cylinder(add(head, [0, 0.058, 0.012]), 0.15, 0.011, 0.006), undefined, 0.012);
  // The place where a lamp used to be
  s.layer(M.rust, { bone: 'head', stiff: true })
    .add(box(add(head, [0, 0.105, 0.108]), [0.03, 0.028, 0.012], 0.006), undefined, 0)
    .add(place(torus([0, 0, 0], 0.02, 0.006), add(head, [0, 0.105, 0.124]), [PI / 2, 0, 0]), undefined, 0);
  return {
    name: 'odo',
    layers: s.layers,
    min: [-0.66, -0.02, -0.42],
    max: [0.66, 1.78, 0.42],
    cell: 0.0092,
    vertices: 11000,
    rig: RIGS.odo,
  };
}

/** The mother of the smallest boy who went down. */
function karin(): Sculpt {
  const s = new Sculptor();
  const p = KARIN;
  skirt(s, DRESS, p, 0.128, 0.17, 0.035);
  bodice(s, DRESS, SKIN, p, 1, 0.96);
  // Shoes under the hem
  for (const d of [1, -1])
    s.layer(M.darkLeather, { bone: `foot${d > 0 ? 'L' : 'R'}`, stiff: true }).add(
      capsule([d * 0.115, 0.045, 0.0], [d * 0.125, 0.04, 0.15], 0.046, 0.04),
      undefined,
      0,
    );
  // Apron
  s.layer(APRON, {
    relief: folds(12, 0.008, 1.0),
    reliefMax: 0.016,
    weights: (x, y) => {
      const leg = smoothstep(0.94, 0.4, y) * 0.55;
      const left = smoothstep(-0.13, 0.13, x);
      return [
        ['hips', 1 - leg],
        ['legL', leg * left],
        ['legR', leg * (1 - left)],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.086 - y);
        const r = 0.15 + t * 0.178 - t * t * 0.04;
        return (
          max(
            (abs(hypot(x * 0.95, z) - r) - 0.017) * 0.92,
            y - 1.03,
            0.3 + abs(x) * 0.12 - y,
            abs(x) - 0.13 - t * 0.1,
            -z,
          ) * 0.9
        );
      },
      [0, 0.66, 0.14],
      0.46,
    ),
    undefined,
    0,
  );
  s.layer(APRON, { bone: 'spine', stiff: true }).add(
    shape(
      (x, y, z) => max(abs(hypot(x * 0.95, z) - 0.146) - 0.01, abs(y - 1.03) - 0.022),
      [0, 1.03, 0],
      0.18,
    ),
    undefined,
    0,
  );
  // A shawl, crossed over the chest
  s.layer(SHAWL, {
    relief: folds(9, 0.012, 1.4),
    reliefMax: 0.022,
    weights: (x, y) => {
      const out = smoothstep(0.12, 0.22, abs(x)) * 0.8;
      const low = smoothstep(1.16, 1.0, y);
      return [
        ['chest', (1 - out) * (1 - low)],
        ['spine', low * (1 - out)],
        [x > 0 ? 'armL' : 'armR', out],
      ];
    },
  }).add(
    shape(
      (x, y, z) => {
        const t = max(0, 1.42 - y);
        const r = 0.068 + Math.sqrt(t) * 0.31;
        const low = z > 0 ? 1.06 + abs(x) * 0.55 : 0.98 + abs(x) * 0.7;
        return (
          max(
            (abs(hypot(x / 1.7, z) - r) - 0.018) * 0.6,
            y - 1.43,
            low + noise3(x * 9, 2, z * 9) * 0.02 - y,
          ) * 0.92
        );
      },
      [0, 1.2, 0],
      0.42,
    ),
    undefined,
    0,
  );
  const head = add(p.head, [0, 0.095, 0.022]);
  face(s, SKIN, head, 0.94, BROWN, 0.75);
  s.layer(BROWN, { bone: 'head', stiff: true, relief: strands, reliefMax: 0.014 })
    .add(
      capsule(add(head, [0.012, 0.09, 0.06]), add(head, [0.076, 0.02, 0.045]), 0.022, 0.016),
      undefined,
      0.012,
    )
    .add(
      capsule(add(head, [-0.012, 0.09, 0.06]), add(head, [-0.076, 0.02, 0.045]), 0.022, 0.016),
      undefined,
      0.012,
    );
  // Headscarf, tied at the back
  const opening = ellipsoid(add(head, [0, -0.012, 0.11]), [0.076, 0.105, 0.1]);
  s.layer(HOOD, {
    bone: 'head',
    stiff: true,
    relief: (x, y, z) => fbm(x * 14, y * 14, z * 14, 2) * 0.008,
    reliefMax: 0.009,
  })
    .add(shell(ellipsoid(add(head, [0, 0.016, -0.012]), [0.104, 0.128, 0.122]), 0.009), undefined, 0)
    .add(capsule(add(head, [0, -0.06, -0.12]), add(head, [0.02, -0.2, -0.15]), 0.04, 0.02), undefined, 0.03)
    .add(sphere(add(head, [0, -0.055, -0.125]), 0.034), undefined, 0.02)
    .cut(opening);
  return {
    name: 'karin',
    layers: s.layers,
    min: [-0.56, -0.02, -0.4],
    max: [0.56, 1.72, 0.42],
    cell: 0.009,
    vertices: 10500,
    rig: RIGS.karin,
  };
}

/** She waits for Sunday. */
function lene(): Sculpt {
  const s = new Sculptor();
  const p = LENE;
  const k = 0.66;
  // Thin legs in wool stockings, boots that were somebody else's
  legs(
    s,
    p,
    wool('#57504a', '#8f867c'),
    M.leather,
    M.darkLeather,
    0.58,
    0.82,
    (x, y, z) => fbm(x * 14, y * 14, z * 14, 2) * 0.005,
  );
  skirt(s, FROCK, p, 0.092, 0.27, 0.24, 0.72);
  bodice(s, FROCK, SKIN, p, 0.69, k);
  s.layer(APRON, { bone: 'spine', stiff: true }).add(
    shape((x, y, z) => max(abs(hypot(x * 0.95, z) - 0.1) - 0.008, abs(y - 0.7) - 0.016), [0, 0.7, 0], 0.13),
    undefined,
    0,
  );
  // A collar, too big for her
  s.layer(APRON, { bone: 'chest', stiff: true }).add(
    shape(
      (x, y, z) =>
        max(abs(hypot(x / 1.1, z) - (0.05 + max(0, 0.965 - y) * 1.2)) - 0.008, y - 0.965, 0.905 - y) * 0.75,
      [0, 0.93, 0],
      0.16,
    ),
    undefined,
    0,
  );
  const head = add(p.head, [0, 0.085, 0.018]);
  face(s, SKIN, head, 0.88, BROWN, 0.55);
  const hair = s.layer(BROWN, { bone: 'head', stiff: true, relief: strands, reliefMax: 0.014 });
  hair
    .add(shell(ellipsoid(add(head, [0, 0.022, -0.012]), [0.09, 0.11, 0.105]), 0.013), undefined, 0)
    .cut(ellipsoid(add(head, [0, -0.03, 0.1]), [0.075, 0.105, 0.085]))
    .cut(place(halfSpace([0, 1, 0], 0), add(head, [0, -0.07, 0]), [0, 0, 0]));
  for (const d of [1, -1]) {
    const from = add(head, [0.082 * d, -0.035, -0.03]);
    const to = add(head, [0.125 * d, -0.21, 0.02]);
    const braid = s.layer(BROWN, { bone: 'head', stiff: true });
    for (let i = 0; i <= 6; i++)
      braid.add(sphere(mix(from, to, i / 6), 0.024 - i * 0.0016), undefined, 0.006);
    s.layer(FROCK, { bone: 'head', stiff: true })
      .add(sphere(to, 0.017), undefined, 0.004)
      .add(ellipsoid(add(to, [0.022, 0.006, 0.006]), [0.02, 0.012, 0.008]), undefined, 0.004)
      .add(ellipsoid(add(to, [-0.022, 0.006, 0.006]), [0.02, 0.012, 0.008]), undefined, 0.004);
    braid.add(capsule(to, add(to, [0.004 * d, -0.045, 0.004]), 0.014, 0.006), undefined, 0.004);
  }
  return {
    name: 'lene',
    layers: s.layers,
    min: [-0.4, -0.02, -0.34],
    max: [0.4, 1.28, 0.34],
    cell: 0.0072,
    vertices: 8500,
    rig: RIGS.lene,
  };
}

export const MODELS: Record<string, () => Sculpt> = { odo, karin, lene };
