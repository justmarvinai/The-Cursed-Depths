import { fbm } from '../../src/shared/noise.ts';
import {
  box,
  capsule,
  cylinder,
  ellipsoid,
  place,
  type Shape,
  shape,
  sphere,
  subtract,
  torus,
} from '../../src/shared/sdf.ts';
import { hex } from '../lib/color.ts';
import { M, material, vary } from '../lib/materials.ts';
import { type Sculpt, Sculptor } from '../lib/sculpt.ts';
import { OLD_BONE, TARNISH } from '../parts/tomb.ts';

const { atan2, cos, hypot, max, PI, sin } = Math;

/** What Ivo left behind in the tombs, and what the lamplighter still wanted to bring home. */
const small = (name: string, s: Sculptor, w = 0.28, h = 0.3, cell = 0.0065, vertices = 1500): Sculpt => ({
  name,
  layers: s.layers,
  min: [-w, -0.03, -w],
  max: [w, h, w],
  cell,
  vertices,
});
const PALE_WOOD = material('#b3946a', {
  rough: 0.7,
  detail: 'wood',
  edge: hex('#e8d3a6'),
  crease: 0.8,
  grain: 'x',
});
const CARD = material('#8d3b2a', { rough: 0.9, edge: hex('#d79a7c'), crease: 0.7, vary: 0.3 });
const CHALK = material('#d9d6cf', { rough: 0.98, edge: hex('#ffffff'), crease: 0.6, vary: 0.2 });
const STRAW = material('#a58a4a', {
  rough: 0.98,
  detail: 'cloth',
  edge: hex('#d8c07c'),
  crease: 0.85,
  vary: 0.5,
});
const INK = vary(M.black, { color: hex('#17131c') });

/** Eight of them are burnt. */
function tombKeepMatches(): Sculpt {
  const s = new Sculptor();
  const at = (p: Shape): Shape => place(p, [-0.06, 0.05, -0.04], [0, 0.35, 0]);
  s.layer(CARD).add(
    at(
      subtract(
        box([0, 0, 0], [0.13, 0.045, 0.085], 0.008),
        box([0.05, 0.02, 0], [0.12, 0.045, 0.072], 0.004),
      ),
    ),
    undefined,
    0,
  );
  s.layer(vary(CHALK, { color: hex('#d9c9a0') })).add(
    at(box([-0.05, 0.047, 0], [0.06, 0.004, 0.055], 0.003)),
    undefined,
    0,
  );
  const wood = s.layer(PALE_WOOD);
  const burnt = s.layer(INK);
  const red = s.layer(material('#d6341f', { rough: 0.7, glow: 0.35, edge: hex('#ff9a7a') }));
  for (let i = 0; i < 9; i++) {
    const a = -0.5 + i * 0.33 + sin(i * 4.1) * 0.25;
    const [x, z] = [0.1 + cos(i * 2.4) * 0.075, 0.09 + sin(i * 2.4) * 0.07];
    const [dx, dz] = [cos(a) * 0.075, sin(a) * 0.075];
    const y = 0.014 + (i % 3) * 0.014;
    if (i === 4) {
      wood.add(capsule([x - dx, y + 0.02, z - dz], [x + dx, y + 0.02, z + dz], 0.0085), undefined, 0);
      red.add(ellipsoid([x + dx, y + 0.02, z + dz], [0.017, 0.015, 0.017]), undefined, 0);
    } else {
      wood.add(capsule([x - dx, y, z - dz], [x + dx * 0.1, y, z + dz * 0.1], 0.0085), undefined, 0);
      burnt.add(
        capsule([x + dx * 0.1, y, z + dz * 0.1], [x + dx * 0.8, y + 0.008, z + dz * 0.9], 0.009, 0.007),
        undefined,
        0,
      );
    }
  }
  return small('tombKeepMatches', s, 0.26, 0.15, 0.006);
}

/** A slate with a name on it, and the chalk that has written it. */
function tombKeepChalk(): Sculpt {
  const s = new Sculptor();
  const at = (p: Shape): Shape => place(p, [0, 0.055, 0], [0.16, 0.2, 0]);
  s.layer(PALE_WOOD).add(
    at(subtract(box([0, 0, 0], [0.21, 0.018, 0.16], 0.01), box([0, 0.02, 0], [0.175, 0.02, 0.125], 0.004))),
    undefined,
    0,
  );
  s.layer(material('#3a3f4a', { rough: 0.7, detail: 'stone', edge: hex('#7e8696') })).add(
    at(box([0, 0.0, 0], [0.18, 0.009, 0.13], 0.003)),
    undefined,
    0,
  );
  const white = s.layer(vary(CHALK, { glow: 0.12 }));
  for (const [i, n] of [0.13, 0.1, 0.12].entries())
    for (let k = 0; k < 7; k++) {
      const x = -0.13 + (k / 7) * n * 2;
      const z = -0.075 + i * 0.062;
      white.add(
        at(
          capsule(
            [x, 0.012, z + (k % 2 ? 0.014 : -0.012)],
            [x + n * 0.24, 0.012, z + (k % 2 ? -0.012 : 0.014)],
            0.0055,
          ),
        ),
        undefined,
        0.002,
      );
    }
  s.layer(CHALK, { relief: (x, y, z) => fbm(x * 40, y * 40, z * 40, 2) * 0.004, reliefMax: 0.004 }).add(
    capsule([0.08, 0.09, 0.13], [0.2, 0.05, 0.19], 0.022, 0.018),
    undefined,
    0,
  );
  return small('tombKeepChalk', s, 0.28, 0.16);
}

/** It has a dent that fits a hand of stone. */
function tombKeepHelmet(): Sculpt {
  const s = new Sculptor();
  const at = (p: Shape): Shape => place(p, [0, 0.03, 0], [-0.2, 0.4, 0.12]);
  const bowl = subtract(
    subtract(ellipsoid([0, 0.05, 0], [0.18, 0.2, 0.2]), ellipsoid([0, 0.04, 0], [0.165, 0.185, 0.185])),
    box([0, -0.2, 0], [0.4, 0.2, 0.4], 0.001),
  );
  s.layer(vary(M.darkSteel, { color: hex('#8a7c5c'), edge: hex('#e4d3a4'), wear: 0.8 }), {
    relief: (x, y, z) =>
      fbm(x * 10, y * 10, z * 10, 3) * 0.008 -
      0.03 * Math.exp(-((x - 0.1) ** 2 + (y - 0.2) ** 2 + (z - 0.06) ** 2) / 0.005),
    reliefMax: 0.03,
  })
    .add(at(bowl), undefined, 0)
    .add(at(place(torus([0, 0, 0], 0.2, 0.016), [0, 0.006, 0.01], [0.03, 0, 0])), undefined, 0.015)
    .add(at(capsule([0, 0.245, -0.12], [0, 0.23, 0.13], 0.016)), undefined, 0.02);
  s.layer(M.brass).add(
    at(place(cylinder([0, 0, 0], 0.045, 0.026, 0.01), [0, 0.13, 0.19], [PI / 2 - 0.3, 0, 0])),
    undefined,
    0,
  );
  // The lamp on it is out.
  s.layer(material('#2a3038', { rough: 0.15, edge: hex('#8ea0b0'), wear: 0.5 })).add(
    at(place(ellipsoid([0, 0, 0], [0.034, 0.014, 0.034]), [0, 0.135, 0.216], [PI / 2 - 0.3, 0, 0])),
    undefined,
    0,
  );
  return small('tombKeepHelmet', s, 0.27, 0.32, 0.0085);
}

function tombKeepWick(): Sculpt {
  const s = new Sculptor();
  s.layer(PALE_WOOD)
    .add(cylinder([0, 0.025, 0], 0.13, 0.018, 0.008), undefined, 0)
    .add(cylinder([0, 0.2, 0], 0.13, 0.018, 0.008), undefined, 0)
    .add(cylinder([0, 0.23, 0], 0.028, 0.02, 0.006), undefined, 0);
  const cotton = s.layer(
    material('#d8cdb0', { rough: 0.98, detail: 'cloth', edge: hex('#fffaf0'), crease: 0.9 }),
    {
      relief: (_x, y, z) => sin(y * 230 + z * 6) * 0.005,
      reliefMax: 0.006,
    },
  );
  cotton.add(cylinder([0, 0.112, 0], 0.1, 0.07, 0.01), undefined, 0);
  const p = [
    [0.09, 0.08, 0.05],
    [0.15, 0.03, 0.1],
    [0.1, 0.014, 0.19],
    [-0.02, 0.014, 0.21],
    [-0.13, 0.014, 0.17],
  ] as const;
  for (let i = 0; i < p.length - 1; i++) cotton.add(capsule(p[i], p[i + 1], 0.011), undefined, 0.01);
  s.layer(INK).add(capsule([-0.13, 0.014, 0.17], [-0.18, 0.016, 0.12], 0.011, 0.006), undefined, 0.004);
  return small('tombKeepWick', s, 0.25, 0.28);
}

/** Without its clapper. Somebody rang it all the same. */
function tombKeepBell(): Sculpt {
  const s = new Sculptor();
  const profile = (y: number): number =>
    0.075 + 0.075 * Math.exp(-y * 16) + 0.012 * cos(Math.min(1, y / 0.2) * PI);
  const body = shape((x, y, z) => max((hypot(x, z) - profile(y)) * 0.8, y - 0.2, -y), [0, 0.1, 0], 0.24);
  const inside = shape(
    (x, y, z) => max((hypot(x, z) - profile(y) + 0.018) * 0.8, y - 0.18, -y - 0.05),
    [0, 0.1, 0],
    0.24,
  );
  const at = (p: Shape): Shape => place(p, [0.05, 0.1, -0.02], [0.3, 0.2, 1.25]);
  s.layer(vary(M.brass, { wear: 0.95 }), {
    relief: (x, y, z) => fbm(x * 12, y * 12, z * 12, 3) * 0.006,
    reliefMax: 0.006,
  })
    .add(at(subtract(body, inside)), undefined, 0)
    .add(at(torus([0, 0.05, 0], 0.118, 0.008)), undefined, 0.006)
    .add(at(sphere([0, 0.2, 0], 0.045)), undefined, 0.02);
  s.layer(M.darkLeather).add(
    at(place(torus([0, 0, 0], 0.045, 0.014), [0, 0.26, 0], [PI / 2, 0, 0])),
    undefined,
    0,
  );
  return small('tombKeepBell', s, 0.28, 0.28, 0.0072);
}

/** A cut for every skull. */
function tombKeepTally(): Sculpt {
  const s = new Sculptor();
  const at = (p: Shape): Shape => place(p, [0, 0.055, 0], [0.1, 0.45, 0.08]);
  const stick = s.layer(OLD_BONE, {
    relief: (x, y, z) => fbm(x * 5, y * 30, z * 30, 3) * 0.006,
    reliefMax: 0.006,
  });
  stick.add(at(box([0, 0, 0], [0.26, 0.026, 0.036], 0.016)), undefined, 0);
  const deep = s.layer(INK);
  for (let i = 0; i < 17; i++) {
    const x = -0.225 + i * 0.025 + Math.floor(i / 5) * 0.012;
    const long = i % 5 === 4;
    const cut = place(
      box([0, 0, 0], [0.0045, 0.014, long ? 0.05 : 0.026], 0.001),
      [x, 0.026, long ? 0 : 0.014],
      [0, long ? 0.35 : 0.04, 0],
    );
    stick.cut(at(cut));
    deep.add(
      at(
        place(
          box([0, 0, 0], [0.004, 0.006, long ? 0.034 : 0.018], 0.001),
          [x, 0.015, long ? 0 : 0.012],
          [0, long ? 0.35 : 0.04, 0],
        ),
      ),
      undefined,
      0,
    );
  }
  s.layer(M.redCloth).add(
    at(place(torus([0, 0, 0], 0.036, 0.009), [0.235, 0, 0], [0, 0, PI / 2])),
    undefined,
    0.004,
  );
  return small('tombKeepTally', s, 0.29, 0.13, 0.006, 1700);
}

/** Small beads on wires. The last wire has nine, and one of them is black. */
function tombKeepAbacus(): Sculpt {
  const s = new Sculptor();
  const at = (p: Shape): Shape => place(p, [0, 0.085, 0], [0.28, 0.15, 0]);
  s.layer(vary(M.wood, { grain: 'x' }), {
    relief: (x, y, z) => fbm(x * 4, y * 26, z * 26, 3) * 0.006,
    reliefMax: 0.006,
  })
    .add(at(box([0, 0, -0.17], [0.22, 0.026, 0.02], 0.008)), undefined, 0)
    .add(at(box([0, 0, 0.17], [0.22, 0.026, 0.02], 0.008)), undefined, 0)
    .add(at(box([-0.21, 0, 0], [0.018, 0.026, 0.18], 0.008)), undefined, 0)
    .add(at(box([0.21, 0, 0], [0.018, 0.026, 0.18], 0.008)), undefined, 0);
  const wire = s.layer(TARNISH);
  const red = s.layer(material('#b3452f', { rough: 0.5, edge: hex('#f2b39c'), wear: 0.5 }));
  const pale = s.layer(vary(OLD_BONE, { color: hex('#d8ccae') }));
  const black = s.layer(INK);
  for (let row = 0; row < 5; row++) {
    const z = -0.12 + row * 0.06;
    wire.add(at(capsule([-0.2, 0, z], [0.2, 0, z], 0.0055)), undefined, 0);
    const left = [3, 5, 2, 6, 8][row];
    for (let i = 0; i < 9; i++) {
      const x = i < left ? -0.175 + i * 0.033 : 0.175 - (8 - i) * 0.033;
      const layer = row === 4 && i === 8 ? black : row % 2 ? pale : red;
      layer.add(at(place(ellipsoid([0, 0, 0], [0.0155, 0.024, 0.024]), [x, 0, z])), undefined, 0);
    }
  }
  return small('tombKeepAbacus', s, 0.27, 0.2, 0.0062, 1900);
}

function tombKeepPlumb(): Sculpt {
  const s = new Sculptor();
  s.layer(vary(M.brass, { wear: 0.9 }))
    .add(
      place(
        shape(
          (x, y, z) => max((hypot(x, z) - 0.055 * Math.min(1, (y + 0.13) / 0.12)) * 0.8, y - 0.07, -y - 0.13),
          [0, -0.02, 0],
          0.16,
        ),
        [0.11, 0.07, 0.09],
        [1.25, 0.7, 0],
      ),
      undefined,
      0,
    )
    .add(
      place(cylinder([0, 0.085, 0], 0.026, 0.02, 0.006), [0.11, 0.07, 0.09], [1.25, 0.7, 0]),
      undefined,
      0.006,
    );
  const cord = s.layer(M.sackcloth, {
    relief: (x, y, z) => sin(atan2(x, z) * 60 + y * 90) * 0.003,
    reliefMax: 0.004,
  });
  for (let i = 0; i < 4; i++)
    cord.add(
      place(
        torus([0, 0, 0], 0.115 - (i % 2) * 0.014, 0.014),
        [-0.08, 0.018 + i * 0.023, -0.05],
        [0.05 * (i % 2 ? 1 : -1), 0, 0.03],
      ),
      undefined,
      0,
    );
  cord.add(capsule([0.03, 0.06, -0.03], [0.09, 0.05, 0.02], 0.011), undefined, 0.01);
  // Something has held on to this end.
  s.layer(vary(M.crystal, { color: hex('#7a3bdc'), glow: 0.9 })).add(
    capsule([-0.19, 0.02, -0.06], [-0.24, 0.014, 0.05], 0.013, 0.006),
    undefined,
    0.01,
  );
  return small('tombKeepPlumb', s, 0.27, 0.2);
}

/** Folded out as far as a man is long. */
function tombKeepRule(): Sculpt {
  const s = new Sculptor();
  const wood = s.layer(vary(PALE_WOOD, { color: hex('#d3b04c'), edge: hex('#fbe7a8') }));
  const marks = s.layer(INK);
  const brass = s.layer(M.brass);
  const p = [
    [-0.24, -0.1],
    [-0.12, 0.15],
    [0.0, -0.12],
    [0.12, 0.13],
    [0.24, -0.09],
  ] as const;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i];
    const [bx, bz] = p[i + 1];
    const len = hypot(bx - ax, bz - az);
    const turn = -atan2(bz - az, bx - ax);
    const y = 0.03 + (i % 2) * 0.017;
    const at = (q: Shape): Shape => place(q, [(ax + bx) / 2, y, (az + bz) / 2], [0, turn, 0]);
    wood.add(at(box([0, 0, 0], [len / 2 + 0.02, 0.0085, 0.024], 0.006)), undefined, 0);
    for (let k = 0; k < 7; k++)
      marks.add(
        at(
          box(
            [-len / 2 + 0.03 + k * 0.034, 0.0085, 0.013 - (k % 3 ? 0 : 0.006)],
            [0.0032, 0.003, k % 3 ? 0.009 : 0.015],
            0.001,
          ),
        ),
        undefined,
        0,
      );
    if (i > 0) brass.add(cylinder([ax, 0.052, az], 0.014, 0.012, 0.004), undefined, 0);
  }
  return small('tombKeepRule', s, 0.28, 0.1, 0.0058, 1700);
}

function tombKeepDoll(): Sculpt {
  const s = new Sculptor();
  s.layer(STRAW, { relief: (x, y, z) => sin(atan2(x, z) * 16 + y * 5) * 0.009, reliefMax: 0.01 })
    .add(sphere([0, 0.4, 0], 0.068))
    .add(capsule([0, 0.33, 0], [0, 0.17, 0], 0.045, 0.07), undefined, 0.02)
    .add(
      shape((x, y, z) => max((hypot(x, z) - 0.05 - (0.2 - y) * 0.42) * 0.85, y - 0.2, -y), [0, 0.1, 0], 0.18),
      undefined,
      0.03,
    )
    .add(capsule([-0.15, 0.24, 0.02], [0.15, 0.28, 0.01], 0.026), undefined, 0.02);
  s.layer(M.redCloth)
    .add(torus([0, 0.33, 0], 0.046, 0.014))
    .add(torus([0, 0.19, 0], 0.066, 0.016));
  s.layer(M.black)
    .add(sphere([-0.024, 0.41, 0.064], 0.011))
    .add(sphere([0.026, 0.41, 0.064], 0.011));
  return small('tombKeepDoll', s, 0.2, 0.52, 0.0085);
}

export const MODELS = {
  tombKeepMatches,
  tombKeepChalk,
  tombKeepHelmet,
  tombKeepWick,
  tombKeepBell,
  tombKeepTally,
  tombKeepAbacus,
  tombKeepPlumb,
  tombKeepRule,
  tombKeepDoll,
};
