import type { Spot } from '../../map.ts';
import type { DangerSpot, PartSpot, Step, TaskSpot } from '../../works/types.ts';
import { box, way } from '../../world/plan.ts';
import { type Chamber, type Course, go, group, task } from '../chamber.ts';

/** The works of a trap in an iron box. Whoever takes them apart makes the room safe for good. */
function works(c: Course, x: number, z: number, turn = 0): { box: PartSpot; id: string; tasks: TaskSpot[] } {
  const id = c.id('box');
  return { id, box: { kind: 'box', id, x, z, turn }, tasks: c.task ? [task(c, c.task, id, x, z)] : [] };
}

/** Faster further down. */
const pace = (c: Course, slow: number, fast: number): number => slow + (fast - slow) * c.hard;

/** A floor full of spikes. They come up in a pattern that can be read. */
export function spikeHall(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 3.4, 2.6);
  const [w, d] = [13, 5.6];
  const { box: b, id, tasks } = works(c, 10.6, -3.4);
  const pattern = rng.pick(['chess', 'wave', 'lanes'] as const);
  const spikes: DangerSpot[] = [];
  for (let col = 0; col < 5; col++)
    for (let row = 0; row < 3; row++) {
      const share =
        pattern === 'chess' ? ((col + row) % 2) * 0.5 : pattern === 'wave' ? 1 - (col % 3) / 3 : row / 3;
      spikes.push({
        ...{ kind: 'spikes', id: c.id('spikes'), x: -6.4 + col * 3.2, z: -3.3 + row * 3.3, w: 1.5, d: 1.5 },
        ...{ beat: { every, from: share * every }, off: id },
      });
    }
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 5.2)],
      works: {
        parts: [...spikes, b],
        tasks,
        guide: [
          ...go([-10.4, 0]),
          { dash: [9, 0], wide: 3.4 },
          ...go([10.4, -2]),
          { use: id },
          ...go([11, 0]),
        ],
      },
    },
  };
}

/** Bolts fly across the way, one mouth after the other. */
export function dartWalk(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 3, 2.2);
  const [w, d] = [15, 4.4];
  const n = 6;
  const { box: b, id, tasks } = works(c, 12.6, -1.7);
  const south = rng.chance(0.5);
  const darts = Array.from({ length: n }, (_, i): DangerSpot => {
    const up = south && i % 2 === 1;
    return {
      ...{ kind: 'dart', id: c.id('dart'), x: -9.5 + i * 3.6, z: up ? 3.3 : -3.3, turn: up ? 180 : 0 },
      ...{ reach: 6.4, beat: { every, from: (i % 3) * (every / 3) }, off: id },
    };
  });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 3.2)],
      packs: [group(c, 'darts', 6, 0, 0.5, { small: true, radius: 2 })],
      works: {
        parts: [...darts, b],
        tasks,
        guide: [...go([-12, 0]), { dash: [11.4, 0] }, ...go([12.6, -0.4]), { use: id }, ...go([13, 0])],
      },
    },
  };
}

/** Plates in the floor. Each of them belongs to a mouth in the wall. */
export function plateWalk(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [14, 5];
  const { box: b, id, tasks } = works(c, 11.4, -2.6);
  const parts: PartSpot[] = [];
  const walk: Spot[] = [[-11, 0]];
  for (let i = 0; i < 6; i++) {
    const x = -8 + i * 3.1;
    // One gap in every row, and never straight behind the last one.
    const gap = (
      i === 0 ? rng.int(0, 2) : (Math.round((walk[walk.length - 1][1] + 2.4) / 2.4) + rng.int(1, 2)) % 3
    ) as 0 | 1 | 2;
    for (let row = 0; row < 3; row++) {
      if (row === gap) continue;
      const plate = c.id('plate');
      parts.push({ kind: 'plate', id: plate, x, z: (row - 1) * 2.4 });
      parts.push({ kind: 'dart', id: c.id('dart'), x, z: -4, reach: 8, when: plate, off: id });
    }
    walk.push([x, (gap - 1) * 2.4]);
  }
  // Both plates of a row wake the same mouth.
  const mouths = new Map<number, Extract<PartSpot, { kind: 'dart' }>>();
  const all = parts.filter((p) => {
    if (p.kind !== 'dart') return true;
    const old = mouths.get(p.x);
    if (!old) {
      mouths.set(p.x, p);
      return false;
    }
    mouths.set(p.x, { ...old, when: `${old.when} | ${p.when}` });
    return false;
  });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 3.9)],
      works: {
        parts: [...all, ...mouths.values(), b],
        tasks,
        guide: [...go(...walk, [11.2, -1.2]), { use: id }, ...go([12, 0])],
      },
    },
  };
}

/** Blocks fall from the ceiling, one after the other. */
export function crusherLane(c: Course): Chamber {
  const every = pace(c, 3.3, 2.7);
  const [w, d] = [15, 4.6];
  const { box: b, id, tasks } = works(c, 12.4, -2);
  const n = 5;
  const parts = Array.from(
    { length: n },
    (_, i): DangerSpot => ({
      ...{ kind: 'crusher', id: c.id('crusher'), x: -8.4 + i * 4.2, z: 0, w: 1.45, d: 1.75 },
      ...{ beat: { every, from: every - ((i * 0.62) % every) }, off: id },
    }),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        way(1.95, [-w + 1, 0], [w - 1, 0]),
        box(-12.2, 0, 2, 3),
        box(12.2, 0, 2.2, 3.4),
        // Small bays between two blocks, for whoever loses their nerve.
        ...Array.from({ length: n - 1 }, (_, i) => box(-6.3 + i * 4.2, i % 2 ? 2 : -2, 0.85, 1.6)),
      ],
      works: {
        parts: [...parts, b],
        tasks,
        guide: [...go([-11.6, 0]), { dash: [11.4, 0] }, ...go([12.2, -0.6]), { use: id }, ...go([13, 0])],
      },
    },
  };
}

/** A narrow bridge, and axes that swing across it. */
export function bladeBridge(c: Course): Chamber {
  const { rng } = c;
  const every = pace(c, 3.2, 2.5);
  const [w, d] = [14.5, 7.5];
  const { box: b, id, tasks } = works(c, 12, -2.2);
  const n = 4;
  const from = rng.next();
  const blades = Array.from(
    { length: n },
    (_, i): DangerSpot => ({
      ...{ kind: 'blade', id: c.id('blade'), x: -6.3 + i * 4.2, z: 0, reach: 3.6 },
      ...{ beat: { every, from: ((from + i * 0.27) % 1) * every }, off: id },
    }),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, 9.6, 7), box(-11.6, 0, 3.2, 4), box(11.6, 0, 3.2, 4)],
      chasm: [box(0, 0, 8.9, 9), { kind: 'pillar', x: 0, z: 0, w: 10, d: 1.35 }],
      works: {
        parts: [...blades, b],
        tasks,
        guide: [...go([-10.4, 0]), { dash: [10.4, 0] }, ...go([12, -0.8]), { use: id }, ...go([13, 0])],
      },
    },
  };
}

/** Most tiles of this floor give way under a foot. The slab in front of it shows which ones do not. */
export function tileFloor(c: Course): Chamber {
  const { rng } = c;
  const [cols, rows] = [6, 4];
  const [w, d] = [14.5, 5.4];
  const { box: b, id, tasks } = works(c, 11.6, -3);
  const safe: number[] = [];
  const walk: Spot[] = [];
  const at = (col: number, row: number): Spot => [-6.6 + (col + 0.5) * 2.2, -4.2 + (row + 0.5) * 2.1];
  let row = rng.int(0, rows - 1);
  let turn = 0;
  for (let col = 0; col < cols; col++) {
    safe.push(row * cols + col);
    walk.push(at(col, row));
    // Up or down inside a column, but never twice in a row, so two ways never touch.
    if (col < cols - 1 && turn <= 0 && rng.chance(0.8)) {
      const to = row + (row === 0 ? 1 : row === rows - 1 ? -1 : rng.sign());
      safe.push(to * cols + col);
      walk.push(at(col, to));
      row = to;
      turn = rng.int(0, 1);
    } else turn--;
  }
  const floor = c.id('tiles');
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 4.7)],
      works: {
        parts: [
          { kind: 'path', id: floor, x: 0, z: 0, w: 6.6, d: 4.2, cols, rows, safe, off: id },
          { kind: 'spikes', id: c.id('spikes'), x: 0, z: 0, w: 6.6, d: 4.2, when: floor, off: id },
          { kind: 'clue', id: c.id('clue'), x: -9.6, z: -4.5, cols, rows, shows: safe },
          b,
        ],
        tasks,
        guide: [
          ...go([-10, 0], [-8, walk[0][1]]),
          ...go(...walk),
          ...go([8.4, walk[walk.length - 1][1]], [11.4, -1.6]),
          { use: id },
          ...go([12.4, 0]),
        ],
      },
    },
  };
}

/** A long lane that goes uphill. Round stones come down it. */
export function boulderRun(c: Course): Chamber {
  const every = pace(c, 6.4, 5.2);
  const [w, d] = [19, 6.4];
  const { box: b, id, tasks } = works(c, 16.4, -3);
  const bays: Spot[] = [
    [-9, 3.6],
    [-3, -3.6],
    [3, 3.6],
    [9, -3.6],
  ];
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        way(1.9, [-w + 1, 0], [w - 1, 0]),
        ...bays.map(([x, z]) => box(x, z * 0.8, 1.7, 1.9)),
        box(15.4, 0, 3, 4),
        box(-16, 0, 2.4, 3.2),
      ],
      works: {
        parts: [
          { kind: 'boulder', id: c.id('boulder'), x: 13.4, z: 0, to: [-14.4, 0], beat: { every }, off: id },
          b,
        ],
        tasks,
        guide: [
          ...go([-15.4, 2]),
          ...bays.map(
            ([x, z], i): Step => ({
              dash: [x, z * 0.85],
              via:
                i === 0
                  ? [[x, 0]]
                  : [
                      [bays[i - 1][0], 0],
                      [x, 0],
                    ],
            }),
          ),
          {
            dash: [14.6, 1.6],
            via: [
              [bays[3][0], 0],
              [13, 0],
            ],
          },
          ...go([16.2, -1.6]),
          { use: id },
          ...go([17, 0]),
        ],
      },
    },
  };
}

/** Lids over a deep hole. They open in turns. */
export function hatchHall(c: Course): Chamber {
  const every = pace(c, 4.4, 3.6);
  const [w, d] = [14.5, 6];
  const { box: b, id, tasks } = works(c, 12, -2.4);
  const lids: PartSpot[] = [];
  for (let col = 0; col < 5; col++)
    for (let row = 0; row < 2; row++)
      lids.push({
        ...{ kind: 'hatch', id: c.id('lid'), x: -6.4 + col * 3.2, z: -1.6 + row * 3.2, w: 1.62, d: 1.62 },
        beat: { every, from: ((col + row) % 2) * every * 0.5 },
      });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, 9.4, 4.6), box(-11.6, 0, 3, 4), box(11.6, 0, 3, 4)],
      chasm: [box(0, 0, 7.6, 6)],
      works: {
        parts: [...lids, b],
        tasks,
        guide: [
          ...go([-9.6, 0]),
          ...go([-9, -1.6]),
          { dash: [9, -1.6] },
          ...go([12, -1]),
          { use: id },
          ...go([13, 0]),
        ],
      },
    },
  };
}
