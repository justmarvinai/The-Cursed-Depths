import type { Spot } from '../../map.ts';
import { DART } from '../../works/numbers.ts';
import type { DangerSpot, PartSpot, TaskSpot } from '../../works/types.ts';
import { box, way } from '../../world/plan.ts';
import { type Chamber, type Course, go, group, task, tough } from '../chamber.ts';

/** The works of a trap in an iron box. Whoever takes them apart makes the room safe for good. */
function works(c: Course, x: number, z: number, turn = 0): { box: PartSpot; id: string; tasks: TaskSpot[] } {
  const id = c.id('box');
  return { id, box: { kind: 'box', id, x, z, turn }, tasks: c.task ? [task(c, c.task, id, x, z)] : [] };
}

/** Faster further down. */
const pace = (c: Course, slow: number, fast: number): number => slow + (fast - slow) * tough(c);

/** Mouths of the same trap that shoot one after the other. */
interface Mouth {
  x: number;
  z: number;
  /** Where it looks to: 0 is south, 90 east. */
  turn: number;
  reach: number;
}

const dart = (c: Course, m: Mouth, more: Partial<Extract<PartSpot, { kind: 'dart' }>>): PartSpot => ({
  ...{ kind: 'dart', id: c.id('dart') },
  ...m,
  ...more,
});

/** A floor full of spikes. They come up in a pattern that can be read, but not by somebody who only runs. */
export function spikeHall(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 2.7, 2.1);
  const [w, d] = [13.5, 6.2];
  const { box: b, id, tasks } = works(c, 11.2, -4);
  const pattern = rng.pick(['chess', 'wave', 'rows', 'whirl', 'wild'] as const);
  const [cols, rows, step] = [6, 4, 2.6];
  const spikes: PartSpot[] = [];
  for (let col = 0; col < cols; col++)
    for (let row = 0; row < rows; row++) {
      const share =
        pattern === 'chess'
          ? ((col + row) % 2) * 0.5
          : pattern === 'wave'
            ? 1 - ((col + (row % 2)) % 3) / 3
            : pattern === 'rows'
              ? (row % 2) * 0.5 + Math.floor(col / 3) * 0.25
              : pattern === 'whirl'
                ? ((((col % 2) + (row % 2) * 2) * 3) % 4) / 4
                : ((col * 5 + row * 3 + col * row) % 4) / 4;
      spikes.push({
        ...{ kind: 'spikes', id: c.id('spikes'), w: 1.22, d: 1.22 },
        ...{ x: (col - (cols - 1) / 2) * step, z: (row - (rows - 1) / 2) * step },
        ...{ beat: { every, from: share * every }, off: id },
      });
    }
  // Whoever takes a rest in the middle hears something breathe in.
  const mouths = [-1, 1].map((side) =>
    dart(
      c,
      { x: side * step, z: side * -5.2, turn: side > 0 ? 0 : 180, reach: 10.6 },
      { beat: { every: every * 2, from: rng.next() * every * 2 }, off: id },
    ),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 5.1)],
      works: {
        parts: [...spikes, ...mouths, b],
        tasks,
        guide: [
          ...go([-10.6, 0]),
          { dash: [10.4, 0], wide: 4.2 },
          ...go([11, -2.6]),
          { use: id },
          ...go([11.8, 0]),
        ],
      },
    },
  };
}

/** Bolts fly across the way, one mouth after the other. They never leave the whole lane free. */
export function dartWalk(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 2.1, 1.6);
  const [w, d] = [17, 5];
  const n = 10;
  const { box: b, id, tasks } = works(c, 14.6, -2);
  const order = rng.pick(['chase', 'meet', 'pairs'] as const);
  const mouths: PartSpot[] = [];
  for (let i = 0; i < n; i++) {
    const up = i % 2 === 1;
    const share = order === 'chase' ? i * 0.29 : order === 'meet' ? (n - i) * 0.37 : Math.floor(i / 2) * 0.45;
    mouths.push(
      dart(
        c,
        { x: -11.4 + i * 2.5, z: up ? 3.7 : -3.7, turn: up ? 180 : 0, reach: 7.2 },
        { count: 4, beat: { every, from: (share % 1) * every }, off: id },
      ),
    );
  }
  // Two more look down the whole lane.
  for (const [i, z] of [-1.6, 1.6].entries())
    mouths.push(
      dart(
        c,
        { x: 13.4, z: z * 1.25, turn: 270, reach: 26 },
        { count: 2, beat: { every: every * 3, from: (i * 0.5 + 0.2) * every * 3 }, off: id },
      ),
    );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 3.6)],
      packs: [group(c, 'darts', 6, 0, 0.5, { small: true, radius: 2 })],
      works: {
        parts: [...mouths, b],
        tasks,
        guide: [
          ...go([-14, 0]),
          { dash: [13, 0], wide: 2.4 },
          ...go([14.6, -0.6]),
          { use: id },
          ...go([15, 0]),
        ],
      },
    },
  };
}

/**
 * Plates in the floor, four in every row and one gap. A step on one of them wakes the mouths of its own row and
 * those of the next one, so that whoever just runs on runs right into the bolts. Bolts that follow a clock fly
 * down the hall as well, so nobody can stand still and count.
 */
export function plateWalk(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [16, 5.2];
  const { box: b, id, tasks } = works(c, 13.4, -2.8);
  const every = pace(c, 3.4, 2.5);
  const [n, lanes, pitch, step] = [7, 4, 1.7, 2.9];
  const at = (lane: number): number => (lane - (lanes - 1) / 2) * pitch;
  const parts: PartSpot[] = [];
  const walk: Spot[] = [];
  const rows: string[] = [];
  let gap = rng.int(0, lanes - 1);
  for (let i = 0; i < n; i++) {
    const x = -9.6 + i * step;
    // Never straight behind the last gap, and often on the other side.
    if (i > 0) gap = (gap + rng.pick([1, 2, 2, 3])) % lanes;
    const names: string[] = [];
    for (let lane = 0; lane < lanes; lane++) {
      if (lane === gap) continue;
      const plate = c.id('plate');
      names.push(plate);
      parts.push({ kind: 'plate', id: plate, x, z: at(lane) });
    }
    rows.push(names.join(' | '));
    walk.push([x, at(gap)]);
  }
  for (let i = 0; i < n; i++) {
    const when = i > 0 ? `${rows[i]} | ${rows[i - 1]}` : rows[i];
    for (const side of [-1, 1])
      parts.push(
        dart(
          c,
          { x: walk[i][0], z: side * 3.9, turn: side < 0 ? 0 : 180, reach: 7.6 },
          { count: 5, warn: DART.snap, when, off: id },
        ),
      );
  }
  for (let lane = 0; lane < lanes; lane++)
    parts.push(
      dart(
        c,
        { x: 11.6, z: at(lane) * 1.05, turn: 270, reach: 23 },
        { count: 2, beat: { every: every * 2, from: ((lane * 0.62) % 1) * every * 2 }, off: id },
      ),
    );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, 11.8, 3.75), box(-w + 3, 0, 2.6, 3.2), box(w - 2.7, 0, 2.3, 4)],
      works: {
        parts: [...parts, b],
        tasks,
        guide: [
          ...go([-13, 0]),
          { dash: [11, 0], via: [[-11.4, walk[0][1]], ...corners(walk)], wide: 0.6 },
          ...go([13.2, -1.4]),
          { use: id },
          ...go([14, 0]),
        ],
      },
    },
  };
}

/** Straight through every gap, and sideways only between two rows. */
const corners = (walk: readonly Spot[]): Spot[] =>
  walk.flatMap(([x, z], i) => {
    const next = walk[i + 1];
    return next ? [[x, z] as Spot, [x + 1.45, z] as Spot, [x + 1.45, next[1]] as Spot] : [[x, z] as Spot];
  });

/** Blocks fall from the ceiling, one after the other. There is just enough room between two of them to hold the breath. */
export function crusherLane(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 2.7, 2.15);
  const [w, d] = [16, 4.8];
  const { box: b, id, tasks } = works(c, 13.4, -2.2);
  const n = 7;
  const step = 3.5;
  const x = (i: number): number => (i - (n - 1) / 2) * step;
  const order = rng.pick([0.5, 0.36, 0.68]);
  const parts = Array.from(
    { length: n },
    (_, i): DangerSpot => ({
      ...{ kind: 'crusher', id: c.id('crusher'), x: x(i), z: 0, w: 1.36, d: 1.75 },
      ...{ beat: { every, from: ((i * order) % 1) * every }, off: id },
    }),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        way(1.95, [-w + 1, 0], [w - 1, 0]),
        box(-13.4, 0, 2, 3),
        box(13.4, 0, 2.1, 3.6),
        // Two small bays, for whoever loses their nerve.
        ...[1, 4].map((i, k) => box(x(i) + step / 2, k ? 2.1 : -2.1, 0.85, 1.5)),
      ],
      works: {
        parts: [...parts, b],
        tasks,
        guide: [...go([-13, 0]), { dash: [12.8, 0] }, ...go([13.4, -0.8]), { use: id }, ...go([14, 0])],
      },
    },
  };
}

/** A narrow bridge, and axes that swing across it. No two of them keep the same time. */
export function bladeBridge(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 2.7, 2.1);
  const [w, d] = [15.5, 7.5];
  const { box: b, id, tasks } = works(c, 13, -2.2);
  const n = 6;
  const from = rng.next();
  const blades = Array.from(
    { length: n },
    (_, i): DangerSpot => ({
      ...{ kind: 'blade', id: c.id('blade'), x: (i - (n - 1) / 2) * 2.9, z: 0, reach: 3.6 },
      ...{ beat: { every: every * (i % 2 ? 1.16 : 1), from: ((from + i * 0.31) % 1) * every }, off: id },
    }),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, 10.6, 7), box(-12.6, 0, 3.2, 4), box(12.6, 0, 3.2, 4)],
      chasm: [box(0, 0, 9.9, 9), { kind: 'pillar', x: 0, z: 0, w: 11, d: 1.05 }],
      works: {
        parts: [...blades, b],
        tasks,
        guide: [...go([-11.4, 0]), { dash: [11.4, 0] }, ...go([13, -0.8]), { use: id }, ...go([14, 0])],
      },
    },
  };
}

/** Most tiles of this floor give way under a foot. The slab in front of it shows which ones do not. */
export function tileFloor(c: Course): Chamber {
  const { rng } = c;
  const [cols, rows] = [7, 5];
  const [tw, td] = [2.1, 1.9];
  const [hw, hd] = [(cols * tw) / 2, (rows * td) / 2];
  const [w, d] = [hw + 7.9, hd + 1.2];
  const { box: b, id, tasks } = works(c, w - 2.9, -3);
  const every = pace(c, 3.4, 2.4);
  const safe: number[] = [];
  const walk: Spot[] = [];
  const at = (col: number, row: number): Spot => [-hw + (col + 0.5) * tw, -hd + (row + 0.5) * td];
  let row = rng.int(0, rows - 1);
  let turn = 0;
  for (let col = 0; col < cols; col++) {
    safe.push(row * cols + col);
    walk.push(at(col, row));
    // Up or down inside a column, but never twice in a row, so two ways never touch.
    if (col < cols - 1 && turn <= 0 && rng.chance(0.85)) {
      const to = row + (row === 0 ? 1 : row === rows - 1 ? -1 : rng.sign());
      safe.push(to * cols + col);
      walk.push(at(col, to));
      row = to;
      turn = rng.int(0, 1);
    } else turn--;
  }
  const floor = c.id('tiles');
  // Something shoots across, so nobody can stand there and think for long.
  const mouths = [1, 3, 5].map((col, i) =>
    dart(
      c,
      { x: at(col, 0)[0], z: -hd - 0.45, turn: 0, reach: hd * 2 + 0.7 },
      { beat: { every, from: (i / 3) * every }, off: id },
    ),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, hd + 0.5)],
      works: {
        parts: [
          { kind: 'path', id: floor, x: 0, z: 0, w: hw, d: hd, cols, rows, safe, off: id },
          { kind: 'spikes', id: c.id('spikes'), x: 0, z: 0, w: hw, d: hd, when: floor, off: id },
          { kind: 'clue', id: c.id('clue'), x: -hw - 3, z: -hd, cols, rows, shows: safe },
          ...mouths,
          b,
        ],
        tasks,
        guide: [
          ...go([-hw - 3.4, 0], [-hw - 1.3, walk[0][1]]),
          { dash: [hw + 1.4, walk[walk.length - 1][1]], via: walk },
          ...go([w - 3.1, -1.6]),
          { use: id },
          ...go([w - 2, 0]),
        ],
      },
    },
  };
}

/** A long lane that goes uphill. Round stones come down it, and not even the bays beside it are quiet. */
export function boulderRun(c: Course): Chamber {
  const every = pace(c, 7, 6);
  const [w, d] = [19, 6.4];
  const { box: b, id, tasks } = works(c, 16.4, -3);
  const bays: Spot[] = [
    [-9, 3.6],
    [-3, -3.6],
    [3, 3.6],
    [9, -3.6],
  ];
  const stones = [0, 0.5].map(
    (from): PartSpot => ({
      ...{ kind: 'boulder', id: c.id('boulder'), x: 13.4, z: 0, to: [-14.4, 0] },
      ...{ beat: { every, from: from * every }, off: id },
    }),
  );
  const spikes = bays.map(
    ([x, z], i): PartSpot => ({
      ...{ kind: 'spikes', id: c.id('spikes'), x, z: z * 0.92, w: 1.5, d: 1.3 },
      ...{ beat: { every: every / 2, from: ((i * 0.3 + 0.1) % 1) * (every / 2) }, off: id },
    }),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        way(1.9, [-w + 1, 0], [w - 1, 0]),
        ...bays.map(([x, z]) => box(x, z * 0.8, 1.9, 1.9)),
        box(15.4, 0, 3, 4),
        box(-16, 0, 2.4, 3.2),
      ],
      works: {
        parts: [...stones, ...spikes, b],
        tasks,
        guide: [
          ...go([-15.4, 2]),
          { dash: [14.6, 1.6], via: detours(bays) },
          ...go([16.2, -1.6]),
          { use: id },
          ...go([17, 0]),
        ],
      },
    },
  };
}

/** Along the lane, and into every bay beside it. */
const detours = (bays: readonly Spot[]): Spot[] => [
  [-13.6, 0],
  ...bays.flatMap(([x, z]): Spot[] => [
    [x, 0],
    [x, z * 0.62],
    [x, 0],
  ]),
  [12.8, 0],
];

/** Lids over a deep hole. They open in turns, and one winding way is always closed for whoever keeps moving. */
export function hatchHall(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 3.9, 3.1);
  const [w, d] = [15.5, 6.2];
  const { box: b, id, tasks } = works(c, 13, -2.4);
  const [cols, rows, step] = [6, 3, 2.66];
  const third = Array.from({ length: cols * rows }, () => rng.int(0, 2));
  let row = rng.int(0, rows - 1);
  for (let col = 0, i = 0; col < cols; col++) {
    third[row * cols + col] = (12 - i++) % 3;
    if (col === 0 || col === cols - 1 || rng.chance(0.4)) continue;
    row += row === 0 ? 1 : row === rows - 1 ? -1 : rng.sign();
    third[row * cols + col] = (12 - i++) % 3;
  }
  const lids: PartSpot[] = [];
  for (let col = 0; col < cols; col++)
    for (let line = 0; line < rows; line++)
      lids.push({
        ...{ kind: 'hatch', id: c.id('lid'), w: 1.34, d: 1.34 },
        ...{ x: (col - (cols - 1) / 2) * step, z: (line - (rows - 1) / 2) * step },
        beat: { every, from: (third[line * cols + col] / 3) * every },
      });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, 10.4, 4.8), box(-12.6, 0, 3, 4), box(12.6, 0, 3, 4)],
      chasm: [box(0, 0, 7.7, 6)],
      works: {
        parts: [...lids, b],
        tasks,
        guide: [
          ...go([-10.2, 0]),
          { dash: [10, 0], wide: 2.7 },
          ...go([12.8, -1]),
          { use: id },
          ...go([14, 0]),
        ],
      },
    },
  };
}

/** Everything that this place has, one behind the other, and the last box of works stands behind all of it. */
export function gauntlet(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 2.7, 2.1);
  const [w, d] = [23, 5.6];
  const { box: b, id, tasks } = works(c, 20.4, -2.4);
  const beat = (share: number, of = every) => ({ every: of, from: (share % 1) * of });
  const parts: PartSpot[] = [];
  // First the floor
  for (let col = 0; col < 3; col++)
    for (let row = 0; row < 2; row++)
      parts.push({
        ...{
          kind: 'spikes',
          id: c.id('spikes'),
          x: -15.6 + col * 2.6,
          z: row ? 1.1 : -1.1,
          w: 1.22,
          d: 1.05,
        },
        ...{ beat: beat(((col + row) % 2) * 0.5), off: id },
      });
  // then the walls
  for (let i = 0; i < 3; i++)
    parts.push(
      dart(
        c,
        { x: -6.6 + i * 2.4, z: i % 2 ? 2.5 : -2.5, turn: i % 2 ? 180 : 0, reach: 4.8 },
        { count: 4, beat: beat(i * 0.33, every * 0.85), off: id },
      ),
    );
  // the air
  const from = rng.next();
  for (let i = 0; i < 3; i++)
    parts.push({
      ...{ kind: 'blade', id: c.id('blade'), x: 2.6 + i * 2.8, z: 0, reach: 3.4 },
      ...{ beat: beat(from + i * 0.31), off: id },
    });
  // and the ceiling.
  for (let i = 0; i < 2; i++)
    parts.push({
      ...{ kind: 'crusher', id: c.id('crusher'), x: 12.6 + i * 3.5, z: 0, w: 1.36, d: 1.75 },
      ...{ beat: beat(i * 0.5), off: id },
    });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        way(2.3, [-w + 1, 0], [-1, 0]),
        box(5.4, 0, 5.4, 5.2),
        way(1.95, [10, 0], [w - 1, 0]),
        box(-20, 0, 2.4, 3.2),
        box(20.2, 0, 2.2, 3.8),
      ],
      chasm: [box(5.4, 0, 4.7, 7), { kind: 'pillar', x: 5.4, z: 0, w: 5.6, d: 1.15 }],
      works: {
        parts: [...parts, b],
        tasks,
        guide: [
          ...go([-18.6, 0]),
          { dash: [-0.4, 0], wide: 1.5 },
          { dash: [18.6, 0] },
          ...go([20.2, -0.9]),
          { use: id },
          ...go([21, 0]),
        ],
      },
    },
  };
}
