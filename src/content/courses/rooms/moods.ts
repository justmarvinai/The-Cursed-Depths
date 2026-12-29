import type { Carve, Spot } from '../../map.ts';
import type { PartSpot, Step } from '../../works/types.ts';
import { box, oval } from '../../world/plan.ts';
import { block, type Chamber, type Course, go, group, rubble, task } from '../chamber.ts';
import { exitGate } from './basics.ts';

/** An open field in a blizzard. Whoever wants to get across has to light one fire after the other. */
export function drifts(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [30, 11];
  const side = rng.sign();
  const fires: Spot[] = [
    [-11, side * 4.6],
    [3, -side * 5],
    [16.5, side * 3.4],
  ];
  const ids = fires.map(() => c.id('beacon'));
  // Whoever has lit them all has beaten the storm, and nobody has to walk through it twice.
  const lit = ids.join(' & ');
  const every = 7 - c.hard * 1.4;
  const gusts = [-17, -4, 9.6, 22].map(
    (x, i): PartSpot => ({
      ...{ kind: 'flow', id: c.id('gust'), x, z: 0, w: 5, d: 9, turn: i % 2 ? 0 : 180 },
      ...{ style: 'wind', speed: 2.6 + c.hard, beat: { every, from: i * 1.7 } },
      when: ids.map((id) => `!${id}`).join(' | '),
    }),
  );
  const rocks: Spot[] = [
    [-18, -side * 3.6],
    [-3.4, side * 3.2],
    [9.6, -side * 1.2],
    [22, side * 5],
  ];
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        oval(0, 0, w - 1.4, d - 0.6),
        box(-w + 4, 0, 4, 4),
        box(w - 4, 0, 4, 4),
        ...rocks.map(([x, z]) => block(c, x, z, rng.range(1.5, 2.3), rng.range(1.3, 1.8))),
      ],
      props: rocks.flatMap(([x, z]) => rubble(c, x, z, 3, 2.8)),
      packs: [
        group(c, 'white', -5, 0, 0.85),
        group(c, 'drift', 11, 4, 0.8),
        group(c, 'lost', 22.5, -3, 0.5, { small: true }),
      ],
      works: {
        parts: [
          { kind: 'storm', id: c.id('storm'), x: 0, z: 0, w: w - 6, d: d + 1, off: lit },
          { kind: 'brazier', id: c.id('hearth'), x: -w + 5.4, z: -3, lit: true },
          ...fires.map(([x, z], i): PartSpot => ({ kind: 'brazier', id: ids[i], x, z })),
          ...gusts,
        ],
        tasks: c.task ? [{ ...task(c, c.task, ids[2], ...fires[2]), of: ids }] : [],
        guide: [
          ...go([-w + 5, 0]),
          ...fires.flatMap(([x, z], i): Step[] => [
            { find: [x, z - Math.sign(z) * 1.5] },
            { unless: ids[i], steps: [{ use: ids[i] }] },
            { calm: true },
          ]),
          { find: [w - 4, 0] },
        ],
      },
    },
  };
}

/** What stands in the way of somebody who runs. */
type Hurdle = 'gap' | 'slalom' | 'slabs' | 'lever' | 'wide';

/** A long causeway. As soon as somebody sets foot on it, the lava behind them begins to rise. */
export function flight(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [47, 8];
  const half = 3.4;
  const pool: Hurdle[] = ['gap', 'slalom', 'slabs', 'lever', 'gap', 'wide', 'slalom', 'lever'];
  rng.shuffle(pool);
  const list = pool.slice(0, 7 + Math.round(c.hard));
  const carve: Carve[] = [box(0, 0, w - 0.6, half), oval(-w + 6, 0, 6.4, 6.6), oval(w - 6, 0, 6.4, 6.8)];
  const chasm: Carve[] = [];
  const parts: PartSpot[] = [];
  const guide: Step[] = [...go([-w + 5, 0], [-w + 12, 0])];
  const [from, to] = [-31.5, 34];
  const step = (to - from) / list.length;
  list.forEach((kind, i) => {
    const x = from + step * (i + 0.5);
    switch (kind) {
      case 'gap':
        chasm.push(box(x, 0, 1.25, half + 1));
        guide.push(...go([x - 2.2, 0]), { leap: [x + 2.3, 0] });
        break;
      case 'wide':
        // Two jumps with a rock in between.
        chasm.push(box(x, 0, 3.3, half + 1), { kind: 'pillar', x, z: 0.8, w: 1.25, d: 1.4 });
        guide.push(...go([x - 4.2, 0.8]), { leap: [x, 0.8] }, { leap: [x + 4.3, 0.8] });
        break;
      case 'slalom': {
        const s = rng.sign();
        carve.push(
          { kind: 'pillar', x: x - 2.3, z: s * 2.5, w: 0.9, d: 2.3 },
          { kind: 'pillar', x: x + 2.3, z: -s * 2.5, w: 0.9, d: 2.3 },
        );
        guide.push(...go([x - 2.3, -s * 1.8], [x + 2.3, s * 1.8]));
        break;
      }
      case 'slabs': {
        // Clear gaps: at slabs that nearly touch each other the feet stop, and nobody sees why.
        chasm.push(box(x, 0, 3, half + 1));
        for (const k of [-1, 0, 1])
          parts.push({ kind: 'crumble', id: c.id('slab'), x: x + k * 2.35, z: 0, w: 1, d: 1.6 });
        guide.push(...go([x - 4.4, 0]), ...[-0.4, 1.95, 4.6].map((k): Step => ({ leap: [x + k, 0] })));
        break;
      }
      case 'lever': {
        const id = c.id('winch');
        parts.push(
          { kind: 'lever', id, x: x - 1.4, z: -half + 0.7, keeps: true },
          { kind: 'gate', id: c.id('port'), x: x + 1.6, z: 0, turn: 90, w: half + 0.3, when: id },
        );
        guide.push(
          ...go([x - 1.4, -half + 1.9]),
          { unless: id, steps: [{ set: id, on: true }] },
          ...go([x + 3, 0]),
        );
        break;
      }
    }
  });
  const tide = c.id('tide');
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve,
      chasm,
      chests: [{ id: c.id('chest'), x: w - 6, z: -5, turn: 0 }],
      works: {
        parts: [
          ...parts,
          {
            ...{ kind: 'tide', id: tide, x: -w + 9.6, z: 0, to: [w - 9.4, 0], half },
            ...{ speed: 3.7 + c.hard * 0.4, from: [-w + 6, 1.4] },
          },
        ],
        tasks: c.task ? [task(c, c.task, tide, w - 8, 0)] : [],
        guide: [...guide, ...go([w - 6, 0], [w - 2, 0])],
      },
    },
  };
}

/** Seconds between the hero and the one who repeats their steps. */
const LATE = 3.6;
const echo = (c: Course, w: number, d: number): PartSpot => ({
  ...{ kind: 'echo', id: c.id('echo'), x: 0, z: 0, w, d, delay: LATE },
});

/** One plate, one gate, and nobody else who could stand on it. Except oneself, a moment ago. */
export function repeated(c: Course): Chamber {
  const [w, d] = [15, 7.5];
  const side = c.rng.sign();
  const [plate, past] = [c.id('plate'), c.id('past')];
  const at: Spot = [-4.4, side * 4.2];
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        box(0, 0, w - 0.5, 6.4),
        { kind: 'pillar', x: 5, z: -4.6, w: 1.1, d: 2.9 },
        { kind: 'pillar', x: 5, z: 4.6, w: 1.1, d: 2.9 },
      ],
      works: {
        parts: [
          { kind: 'plate', id: plate, x: at[0], z: at[1] },
          { kind: 'gate', id: c.id('gate'), x: 5, z: 0, turn: 90, w: 2, when: `${plate} | ${past}` },
          // Whoever has come through once finds it open.
          { kind: 'plate', id: past, x: 8.6, z: 0, keeps: true },
          echo(c, w - 1, d),
        ],
        tasks: c.task ? [task(c, c.task, past, 8.6, 0)] : [],
        guide: [
          ...go([-w + 3, 0]),
          { unless: past, steps: [...go(at), { stay: 1.7 }, ...go([2.6, 0]), { wait: plate }] },
          ...go([8.6, 0], [w - 2, 0]),
        ],
      },
    },
  };
}

/** Two plates that have to be down at the same time. */
export function twice(c: Course): Chamber {
  const [w, d] = [15, 8.5];
  const side = c.rng.sign();
  const [first, second, both] = [c.id('plate'), c.id('plate'), c.id('both')];
  const a: Spot = [-6, side * 5];
  const b: Spot = [4.6, -side * 4.6];
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        box(0, 0, w - 0.5, 7.4),
        { kind: 'pillar', x: -0.8, z: side * 3.4, w: 1.6, d: 2.2 },
        { kind: 'pillar', x: 0.4, z: -side * 5, w: 1.3, d: 1.3 },
      ],
      works: {
        parts: [
          { kind: 'plate', id: first, x: a[0], z: a[1] },
          { kind: 'plate', id: second, x: b[0], z: b[1] },
          { kind: 'latch', id: both, x: 0, z: 0, when: `${first} & ${second}` },
          exitGate(c, w, 0, both),
          echo(c, w - 1, d),
        ],
        tasks: c.task ? [task(c, c.task, both, 0, 0)] : [],
        guide: [
          ...go([-w + 3, 0]),
          {
            unless: both,
            steps: [...go(a), { stay: 1.6 }, ...go([-3.4, 0], [1, -side * 1.6], b), { wait: both }],
          },
          ...go([9, 0], [w - 1, 0]),
        ],
      },
    },
  };
}

/** Three gates in a row. Each of them only opens for somebody who was behind it already. */
export function chain(c: Course): Chamber {
  const [w, d] = [20, 6.5];
  const side = c.rng.sign();
  const plates = [0, 1].map(() => c.id('plate'));
  const past = c.id('past');
  const walls = [-4, 6.5];
  const spots: Spot[] = [
    [-11, side * 3.6],
    [1.2, -side * 3.6],
  ];
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        box(0, 0, w - 0.5, 5.4),
        ...walls.flatMap((x): Carve[] => [
          { kind: 'pillar', x, z: -4.2, w: 1, d: 2.4 },
          { kind: 'pillar', x, z: 4.2, w: 1, d: 2.4 },
        ]),
      ],
      works: {
        parts: [
          ...spots.map(([x, z], i): PartSpot => ({ kind: 'plate', id: plates[i], x, z })),
          ...walls.map(
            (x, i): PartSpot => ({
              ...{ kind: 'gate', id: c.id('gate'), x, z: 0, turn: 90, w: 2 },
              when: `${plates[i]} | ${past}`,
            }),
          ),
          { kind: 'plate', id: past, x: 11, z: 0, keeps: true },
          echo(c, w - 1, d),
        ],
        tasks: c.task ? [task(c, c.task, past, 11, 0)] : [],
        guide: [
          ...go([-w + 3, 0]),
          {
            unless: past,
            steps: spots.flatMap((s, i): Step[] => [
              ...go(s),
              { stay: 1.7 },
              ...go([walls[i] - 2.4, 0]),
              { wait: plates[i] },
              ...go([walls[i] + 2, 0]),
            ]),
          },
          ...go([11, 0], [w - 2, 0]),
        ],
      },
    },
  };
}

/** A hall that belongs to the shadow. Only light brings it back. */
export function darkHall(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [17, 11];
  const id = c.id('dark');
  const needs = c.hard < 0.5 ? 3 : 4;
  const spots: Spot[] = [
    [-11.4, -4.6],
    [-3, 6.4],
    [3.6, -6.6],
    [11, 4.8],
  ];
  const lit = spots.slice(0, needs);
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        box(0, 0, w - 0.5, 9.4),
        ...[-6.4, 0, 6.4].flatMap((x): Carve[] => [
          { kind: 'pillar', x, z: -2.8, w: 1.1, d: 1.1 },
          { kind: 'pillar', x, z: 2.8, w: 1.1, d: 1.1 },
        ]),
      ],
      candles: spots,
      shadows: [{ id, area: [-w + 1, -d, w - 1, d], needs }],
      packs: [group(c, 'night', 2, 0, 0.8), group(c, 'corner', rng.range(8, 11), -5, 0.5, { small: true })],
      works: {
        parts: [exitGate(c, w, 0, id)],
        tasks: c.task ? [task(c, c.task, id, 0, 0)] : [],
        guide: [
          ...go([-w + 3, 0]),
          { unless: id, again: true, steps: lit.map(([x, z]): Step => ({ light: [x, z] })) },
          { calm: true },
          { find: [w, 0] },
        ],
      },
    },
  };
}

/** Belts that carry everybody away, and presses that wait where they end. */
export function beltHall(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [18, 7.5];
  const id = c.id('box');
  const every = 3.6 - c.hard * 0.7;
  const down = rng.sign();
  const belts = [-9, 0, 9].map(
    (x, i): PartSpot => ({
      ...{
        kind: 'flow',
        id: c.id('belt'),
        x,
        z: 0,
        w: 2,
        d: 5.4,
        turn: (i % 2 ? down : -down) > 0 ? 0 : 180,
      },
      ...{ style: 'belt', speed: 1.9 + c.hard * 0.5, when: `!${id}` },
    }),
  );
  const presses = [-4.5, 4.5].flatMap((x, i) =>
    [-3.6, 0, 3.6].map(
      (z, k): PartSpot => ({
        ...{ kind: 'crusher', id: c.id('press'), x, z, w: 1.35, d: 1.55 },
        ...{ beat: { every, from: ((k + i * 1.5) / 3) * every }, off: id },
      }),
    ),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.5, 5.6)],
      // Whoever lets themselves be carried too far falls into it.
      chasm: [box(0, -6.6, 11.4, 1.1), box(0, 6.6, 11.4, 1.1)],
      works: {
        parts: [...belts, ...presses, { kind: 'box', id, x: 14, z: -4.4 }],
        tasks: c.task ? [task(c, c.task, id, 14, -4.4)] : [],
        guide: [
          ...go([-w + 4.6, 0]),
          { dash: [12.6, 0], wide: 3.4 },
          ...go([14, -3]),
          { use: id },
          ...go([w - 2, 0]),
        ],
      },
    },
  };
}
