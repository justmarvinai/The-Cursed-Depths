import type { Rng } from '../../shared/rng.ts';
import type { Carve, ChestSpot, CrackSpot, Spot, Track } from '../map.ts';
import type { PropPlacement } from '../rooms/types.ts';
import { box, bridge, gateFrame, oval, pillar, way } from '../world/plan.ts';
import type { Link } from './layout.ts';

/** A part of a cave that is wide enough for something to live or stand in. */
export interface Room {
  x: number;
  z: number;
  r: number;
}

/** A cave that was dug for one game. All positions count from the middle of its cell. */
export interface Cave {
  carve: Carve[];
  /** What flows through it, or is not there. The layer decides what it is. */
  pool?: Carve[];
  rooms: Room[];
  tracks?: Track[];
  props?: PropPlacement[];
  cracks?: Omit<CrackSpot, 'id'>[];
  /** Treasures that only this cave has a place for. */
  chests?: Omit<ChestSpot, 'id'>[];
  /** Bars in front of a chamber. The lever that raises them is somewhere else in the level. */
  gate?: Spot;
  /** Where a door stands in the north. */
  door?: Spot;
}

export interface Dig {
  rng: Rng;
  links: readonly Link[];
  /** Halls of hewn stone instead of caves. */
  square: boolean;
  /** Something flows down here, or the ground is missing. */
  wet: boolean;
  /** Half of the width of a tunnel. */
  half: number;
}

/** A chamber: round in a cave, with corners in a tomb. */
const chamber = ({ square }: Dig, x: number, z: number, w: number, d: number, turn = 0): Carve =>
  square ? box(x, z, w * 0.9, d * 0.92) : oval(x, z, w, d, turn);

/** From the neighbour to a spot in this cave. */
function lead({ rng, square, half }: Dig, { side, mouth: [x, z] }: Link, [tx, tz]: Spot): Carve {
  const flat = side === 'e' || side === 'w';
  if (square) return flat ? way(half, [x, z], [tx, z], [tx, tz]) : way(half, [x, z], [x, tz], [tx, tz]);
  const knee: Spot = flat
    ? [Math.sign(x) * rng.range(19, 22), z + rng.range(-1.5, 1.5)]
    : [x + rng.range(-1.5, 1.5), Math.sign(z) * rng.range(12.5, 14.5)];
  return way(half, [x, z], knee, [tx, tz]);
}
const closest = (rooms: readonly Spot[], [x, z]: Spot): Spot =>
  rooms.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a));

/** One big cave with bays and pillars. */
function cavern(k: Dig): Cave {
  const { rng } = k;
  const [x, z] = [rng.range(-3, 3), rng.range(-1.5, 1.5)];
  const [w, d] = [rng.range(13.5, 17), rng.range(8.6, 10.6)];
  const carve = [chamber(k, x, z, w, d, rng.range(-10, 10))];
  const rooms: Room[] = [{ x: x + rng.range(-4, 4), z, r: 4 }];
  const first = rng.range(0, 6.28);
  for (let i = 0; i < 3; i++) {
    const a = first + i * 2.09 + rng.range(-0.4, 0.4);
    const bay = { x: x + Math.sin(a) * w * 0.82, z: z + Math.cos(a) * d * 0.7 };
    carve.push(chamber(k, bay.x, bay.z, rng.range(6, 8.4), rng.range(4.8, 6.2)));
    rooms.push({ ...bay, r: 2.8 });
  }
  const turn = rng.range(0, 6.28);
  const stones = rng.int(2, 4);
  for (let i = 0; i < stones; i++) {
    const a = turn + (i / stones) * 6.28 + rng.range(-0.3, 0.3);
    const far = rng.range(0.42, 0.6);
    const at = [x + Math.sin(a) * w * far, z + Math.cos(a) * d * far] as const;
    carve.push(pillar(...at, rng.range(1.5, 2.6), rng.range(1.3, 2), k.square ? 0 : rng.range(-30, 30)));
  }
  for (const l of k.links) carve.push(lead(k, l, [x, z]));
  return { carve, rooms };
}

/** Two caves with a short and a long way between them. */
function twins(k: Dig): Cave {
  const { rng } = k;
  const tilt = rng.sign() * rng.range(2.5, 5);
  const a: Spot = [-rng.range(11.5, 14), tilt];
  const b: Spot = [rng.range(11.5, 14), -tilt];
  const round = -Math.sign(tilt) * rng.range(10.5, 12.5);
  const carve = [
    chamber(k, ...a, rng.range(8.6, 10.6), rng.range(7, 8.6), rng.range(-15, 15)),
    chamber(k, ...b, rng.range(8.6, 10.6), rng.range(7, 8.6), rng.range(-15, 15)),
    k.square ? way(k.half, a, [0, a[1]], [0, b[1]], b) : way(k.half, a, [0, rng.range(-1.5, 1.5)], b),
    k.square
      ? way(1.95, a, [a[0], round], [b[0], round], b)
      : way(1.95, a, [a[0] + 3, round * 0.8], [0, round], [b[0] - 3, round * 0.8], b),
    pillar(a[0] + rng.range(-3, 3), a[1] + rng.range(-1.5, 1.5), rng.range(1.4, 2.2), rng.range(1.2, 1.8)),
  ];
  for (const l of k.links) carve.push(lead(k, l, closest([a, b], l.mouth)));
  return {
    carve,
    rooms: [
      { x: a[0], z: a[1], r: 3.6 },
      { x: b[0], z: b[1], r: 3.6 },
    ],
  };
}

/** A way around a block of rock, and something hidden inside it. */
function ring(k: Dig): Cave {
  const { rng } = k;
  const [w, d] = [rng.range(17, 19), rng.range(12, 13.2)];
  const south = rng.sign();
  const carve = [
    chamber(k, 0, 0, w, d),
    k.square ? pillar(0, 0, w * 0.5, d * 0.52) : pillar(0, 0, w * 0.56, d * 0.56),
    ...(k.square ? [{ kind: 'pillar', x: 0, z: 0, w: w * 0.62, d: d * 0.4 } as const] : []),
    chamber(k, 0, 0, 5, 2.9),
    way(1.7, [0, 0], [0, south * d * 0.7]),
  ];
  const around = (a: number): Spot => [Math.sin(a) * w * 0.78, Math.cos(a) * d * 0.78];
  const spots = Array.from({ length: 12 }, (_, i) => around((i / 12) * 6.283));
  for (const l of k.links) carve.push(lead(k, l, closest(spots, l.mouth)));
  const [e, o] = [around(1.57 + rng.range(-0.3, 0.3)), around(-1.57 + rng.range(-0.3, 0.3))];
  return {
    carve,
    rooms: [
      { x: e[0], z: e[1], r: 2.6 },
      { x: o[0], z: o[1], r: 2.6 },
      { x: 0, z: -south * d * 0.78, r: 2.4 },
    ],
    cracks: [{ x: 0, z: south * d * 0.45, turn: 0 }],
    chests: [{ x: rng.range(-2, 2), z: -0.9, turn: rng.range(-20, 20), rich: true }],
  };
}

/** A tunnel that winds from one side to the other, with pockets. */
function winding(k: Dig): Cave {
  const { rng } = k;
  const flip = rng.sign();
  const n = 4;
  const bends: Spot[] = Array.from({ length: n }, (_, i) => [
    -17 + (34 * i) / (n - 1) + rng.range(-1.5, 1.5),
    (i % 2 === 0 ? 1 : -1) * flip * rng.range(5, 8.5),
  ]);
  const square = bends.flatMap((b, i): Spot[] => (i === 0 ? [b] : [[b[0], bends[i - 1][1]], b]));
  const carve = [way(rng.range(2.5, 2.9), ...(k.square ? square : bends))];
  const rooms: Room[] = [];
  bends.forEach(([x, z], i) => {
    const [w, d] = [rng.range(5.4, 7.4), rng.range(4.4, 5.6)];
    carve.push(chamber(k, x, z, w, d, rng.range(-20, 20)));
    rooms.push({ x, z, r: 2.6 });
    // Pockets on the outside of a bend
    if (i > 0 && i < n - 1) {
      const out: Spot = [x + rng.range(-3, 3), z + Math.sign(z) * rng.range(6.4, 7.4)];
      carve.push(way(1.8, [x, z], out), chamber(k, ...out, 3.8, 2.6));
    }
  });
  for (const l of k.links) carve.push(lead(k, l, closest(bends, l.mouth)));
  return { carve, rooms };
}

/** A long hall with two rows of pillars, and side chambers. */
function gallery(k: Dig): Cave {
  const { rng } = k;
  const [w, d] = [rng.range(17.5, 20), rng.range(6.6, 7.8)];
  const z = rng.range(-1.5, 1.5);
  const carve: Carve[] = [box(0, z, w, d)];
  const rows = [-12.4, -6.2, 0, 6.2, 12.4];
  for (const x of rows)
    for (const side of [-1, 1])
      if (rng.chance(0.82))
        carve.push(box2(k, x + rng.range(-0.4, 0.4), z + side * rng.range(3.1, 3.7), rng.range(0.95, 1.35)));
  const rooms: Room[] = [
    { x: -w * 0.5, z, r: 3 },
    { x: w * 0.5, z, r: 3 },
  ];
  for (const side of [-1, 1]) {
    if (!rng.chance(0.75)) continue;
    const at: Spot = [rng.range(-13, 13), z + side * (d + rng.range(4.6, 5.6))];
    if (k.links.some((l) => Math.sign(l.mouth[1]) === side && Math.abs(l.mouth[0] - at[0]) < 8)) continue;
    carve.push(way(1.95, [at[0], z], at), chamber(k, ...at, rng.range(4.8, 6), rng.range(3.2, 3.8)));
    rooms.push({ x: at[0], z: at[1], r: 2.2 });
  }
  for (const l of k.links) {
    const [mx, mz] = l.mouth;
    const flat = l.side === 'e' || l.side === 'w';
    carve.push(lead(k, l, flat ? [Math.sign(mx) * (w - 3), z] : [mx, z + Math.sign(mz) * (d - 2)]));
  }
  return { carve, rooms };
}
const box2 = ({ square }: Dig, x: number, z: number, r: number): Carve =>
  pillar(x, z, square ? r : r * 1.15, r);

/** A cave cut in two by something nobody can walk through, with bridges across. */
function river(k: Dig): Cave {
  const { rng } = k;
  const [w, d] = [rng.range(18, 20), rng.range(10, 12)];
  const lean = rng.range(-7, 7);
  const bend: Spot = [rng.range(-2.5, 2.5), rng.range(-2, 2)];
  const flow: Spot[] = [[-lean, -d - 2], [bend[0] - lean * 0.4, -d * 0.45], bend, [lean, d + 2]];
  const wide = rng.range(2.1, 2.9);
  const across = (z: number, half: number): Carve => {
    const x = z < 0 ? (-lean * 0.4 + bend[0]) * (z / (-d * 0.45)) : lean * (z / d);
    return bridge(
      half,
      [x - wide - 3.4, z + rng.range(-0.8, 0.8)],
      [x + wide + 3.4, z + rng.range(-0.8, 0.8)],
    );
  };
  const west: Spot = [-w * 0.56, rng.range(-2, 2)];
  const east: Spot = [w * 0.56, rng.range(-2, 2)];
  const carve = [
    chamber(k, 0, 0, w, d),
    chamber(k, -w * 0.72, rng.range(-3, 3), 6.6, 6.2),
    chamber(k, w * 0.72, rng.range(-3, 3), 6.6, 6.2),
  ];
  for (const l of k.links) carve.push(lead(k, l, closest([west, east], l.mouth)));
  return {
    carve,
    pool: [way(wide, ...flow), across(-d * 0.5, 1.5), across(d * 0.42, 1.35)],
    rooms: [
      { x: west[0], z: west[1], r: 3.4 },
      { x: east[0], z: east[1], r: 3.4 },
    ],
  };
}

/** A lake with an island, and something on the island. */
function island(k: Dig): Cave {
  const { rng } = k;
  const [w, d] = [rng.range(18, 20), rng.range(12, 13)];
  const from = rng.pick([-1, 1]);
  const [ix, iz] = [rng.range(-1.5, 1.5), rng.range(-1, 1)];
  const carve = [chamber(k, 0, 0, w, d)];
  const around = Array.from({ length: 10 }, (_, i): Spot => {
    const a = (i / 10) * 6.283;
    return [Math.sin(a) * w * 0.84, Math.cos(a) * d * 0.84];
  });
  for (const l of k.links) carve.push(lead(k, l, closest(around, l.mouth)));
  return {
    carve,
    pool: [
      oval(0, 0, w * 0.62, d * 0.6),
      pillar(ix, iz, 3.8, 2.7),
      bridge(
        1.35,
        [ix, iz],
        [from * w * 0.38, iz + rng.range(1, 2.4)],
        [from * w * 0.74, iz + rng.range(-1, 3)],
      ),
    ],
    rooms: [
      { x: -w * 0.8, z: rng.range(-3, 3), r: 2.4 },
      { x: w * 0.8, z: rng.range(-3, 3), r: 2.4 },
    ],
    chests: [{ x: ix - from * 1.1, z: iz - 0.9, turn: from * 20, rich: true }],
  };
}

/** A den with holes on all sides. */
function den(k: Dig): Cave {
  const { rng } = k;
  const [w, d] = [rng.range(9.5, 11), rng.range(7, 8)];
  const carve = [chamber(k, 0, 0, w, d)];
  const rooms: Room[] = [{ x: 0, z: 0, r: 4 }];
  const holes = 5;
  const first = rng.range(0, 6.28);
  for (let i = 0; i < holes; i++) {
    const a = first + (i / holes) * 6.283 + rng.range(-0.25, 0.25);
    const at: Spot = [Math.sin(a) * rng.range(17, 20), Math.cos(a) * rng.range(11, 13)];
    carve.push(way(1.95, [0, 0], k.square ? [at[0], 0] : [at[0] * 0.55, at[1] * 0.62], at));
    carve.push(chamber(k, ...at, rng.range(4.4, 5.6), rng.range(3.4, 4.2)));
    rooms.push({ x: at[0], z: at[1], r: 2.2 });
  }
  for (const l of k.links) {
    const near = closest(
      rooms.slice(1).map((r) => [r.x, r.z] as const),
      l.mouth,
    );
    carve.push(lead(k, l, near));
  }
  return { carve, rooms };
}

/** A cave with a treasure chamber behind bars. Whoever wants to get in has to find the lever. */
function vault(k: Dig): Cave {
  const { rng } = k;
  const side = rng.sign();
  const x = side * rng.range(8, 11);
  const main: Spot = [-side * rng.range(1, 3), 4.4];
  const carve = [
    chamber(k, ...main, rng.range(13.5, 15.5), rng.range(7, 7.8)),
    chamber(k, main[0] - side * 9, main[1] + rng.range(-1, 2), 6.4, 5.6),
    way(1.95, [x, 2], [x, -12]),
    chamber(k, x, -14.6, 5.6, 3.6),
    pillar(main[0] + side * rng.range(1.5, 3), main[1] + rng.range(-1.5, 1.5), 1.9, 1.5),
  ];
  for (const l of k.links) {
    // From the north the way goes around the chamber.
    if (l.side === 'n') carve.push(way(k.half, l.mouth, [-side * 14, -15], [-side * 14, 2], main));
    else carve.push(lead(k, l, main));
  }
  return {
    carve,
    gate: [x, -7.6],
    props: gateFrame(x, -7.3),
    rooms: [
      { x: main[0] - side * 8, z: main[1], r: 3 },
      { x: main[0] + side * 6.5, z: main[1] + 1, r: 3 },
    ],
    chests: [
      { x: x - 1.9, z: -15.6, turn: 14, rich: true },
      { x: x + 2, z: -15.4, turn: -16 },
    ],
  };
}

/** Where a track leaves the cave: a timber frame. */
const frame = (x: number, z: number): PropPlacement[] => [
  { kind: 'post', x, z: z - 1.72 },
  { kind: 'post', x, z: z + 1.72 },
  { kind: 'beam', x, y: 3.02, z, turn: 90, stretch: [1.06, 1, 1] },
];

/** The old line still runs through this cave, and nobody stops it. */
function rails(k: Dig): Cave {
  const { rng } = k;
  const [w, d] = [rng.range(16, 18), rng.range(9.5, 11)];
  const tilt = rng.sign() * rng.range(2.4, 4.4);
  const ends = [
    [-w - 5.5, tilt],
    [w + 5.5, -tilt],
  ] as const;
  // Whoever comes from the side enters above or below the line, never on it.
  const north: Spot = [rng.range(-5, 5), -d * 0.52];
  const south: Spot = [rng.range(-5, 5), d * 0.52];
  const carve = [
    chamber(k, 0, 0, w, d),
    chamber(k, north[0] - 9, north[1], 6, 4.6),
    chamber(k, south[0] + 9, south[1], 6, 4.6),
    way(1.5, ends[0], [-w * 0.6, tilt * 0.8], [w * 0.6, -tilt * 0.8], ends[1]),
  ];
  for (const l of k.links) {
    const [x, z] = l.mouth;
    const flat = l.side === 'e' || l.side === 'w';
    const track = x < 0 ? tilt : -tilt;
    const spot = flat ? (z < track ? north : south) : closest([north, south], l.mouth);
    if (!flat || Math.abs(z - track) > 5.4) {
      carve.push(lead(k, l, spot));
      continue;
    }
    // Too close to the line: go around it first
    const clear = track + (z < track ? -5.6 : 5.6);
    carve.push(way(k.half, [x, z], [Math.sign(x) * 25, z], [Math.sign(x) * 19.5, clear], spot));
  }
  return {
    carve,
    rooms: [
      { x: north[0] - 7, z: north[1], r: 2.8 },
      { x: south[0] + 7, z: south[1], r: 2.8 },
    ],
    tracks: [
      {
        points: [
          [ends[0][0] - 0.5, ends[0][1]],
          [-w * 0.6, tilt * 0.8],
          [w * 0.6, -tilt * 0.8],
          [ends[1][0] + 0.5, ends[1][1]],
        ],
        carts: true,
      },
    ],
    props: [...frame(-w - 0.9, tilt * 0.94), ...frame(w + 0.9, -tilt * 0.94)],
  };
}

/** How deep a door stands in the wall, and the hall in front of it. */
const recess = (k: Dig, x: number, z: number): { carve: Carve[]; door: Spot } => ({
  carve: [way(k.half + 0.2, [x, 0], [x, z + 3]), box(x, z + 1.4, 2.7, 3.4)],
  door: [x, z],
});

/** Behind the door: a quiet cave with a fire. */
function arrival(k: Dig): Cave {
  const { rng } = k;
  const side = rng.sign();
  const x = -side * rng.range(1.5, 4);
  const at: Spot = [side * 1.5, 1.5];
  const { carve, door } = recess(k, x, -14);
  carve.push(chamber(k, ...at, rng.range(10.5, 12), rng.range(7.2, 8.2)));
  carve.push(chamber(k, at[0] + side * 6, at[1] + rng.range(-2, 2), 6.4, 5.4));
  for (const l of k.links) carve.push(lead(k, l, at));
  return {
    carve,
    door,
    rooms: [
      { x: at[0] + side * 5.6, z: at[1] - 1, r: 3 },
      { x: at[0] - side * 5.6, z: at[1] + 2.4, r: 3 },
    ],
  };
}

/** In front of the next door: enough room for whoever guards it. */
function doorway(k: Dig): Cave {
  const { rng } = k;
  const x = rng.range(-4, 4);
  const { carve, door } = recess(k, x, -14.4);
  const [w, d] = [rng.range(12.5, 14.5), rng.range(8, 9)];
  carve.push(chamber(k, x * 0.4, 2.6, w, d));
  for (const side of [-1, 1])
    carve.push(pillar(x + side * rng.range(5.4, 6.4), rng.range(-1.4, 0.4), 1.5, 1.4));
  for (const l of k.links) carve.push(lead(k, l, [x * 0.4 + Math.sign(l.mouth[0]) * 4, 3.4]));
  return {
    carve,
    door,
    rooms: [
      { x, z: 1.4, r: 3.4 },
      { x: x * 0.4 - 8, z: 4.6, r: 2.6 },
      { x: x * 0.4 + 8, z: 4.6, r: 2.6 },
    ],
  };
}

export const CAVES = {
  ...{ cavern, twins, ring, winding, gallery, river, island, den, vault, rails },
  ...{ arrival, doorway },
} as const;
export type CaveKind = keyof typeof CAVES;
