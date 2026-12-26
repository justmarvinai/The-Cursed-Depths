import type { Spot } from '../../map.ts';
import type { PropPlacement } from '../../rooms/types.ts';
import { makeBoard } from '../../works/blocks.ts';
import { STONE } from '../../works/numbers.ts';
import type { PartSpot, Step } from '../../works/types.ts';
import { box } from '../../world/plan.ts';
import { type Chamber, type Course, go, task } from '../chamber.ts';
import { exitGate } from './basics.ts';

/** What somebody does who knows the answer. Whoever comes back later only walks through. */
const answered = (solved: string, steps: readonly Step[], out: Spot): Step[] => [
  { unless: solved, steps: [...steps, { wait: solved }] },
  { find: out },
];

const tasks = (c: Course, id: string, x: number, z: number) => (c.task ? [task(c, c.task, id, x, z)] : []);

/** Heavy blocks and plates that only a block presses. On ice a block slides until something stops it. */
export function blocks(c: Course, o: { slides?: true; count?: number } = {}): Chamber {
  const { rng } = c;
  const [cols, rows] = o.slides ? [9, 6] : [8, 6];
  const count = o.count ?? (c.hard < 0.3 ? 2 : 3);
  const start = Math.floor(rows / 2) * cols;
  const end = start + cols - 1;
  const { board, answer } = makeBoard(rng, {
    ...{
      cols,
      rows,
      blocks: o.slides ? Math.min(2, count) : count,
      walls: o.slides ? 7 : 5,
      slides: o.slides === true,
    },
    pushes: o.slides ? [4, 8] : c.hard < 0.4 ? [6, 12] : [8, 16],
    ...{ start, keep: [end, end - 1, start + 1] },
  });
  const at = (n: number): Spot => [
    ((n % cols) - (cols - 1) / 2) * STONE.step,
    (Math.floor(n / cols) - (rows - 1) / 2) * STONE.step,
  ];
  const [w, d] = [(cols * STONE.step) / 2 + 3.4, (rows * STONE.step) / 2];
  const solved = c.id('blocks');
  const within = [...at(0), ...at(cols * rows - 1)] as [number, number, number, number];
  const stones = board.blocks.map((n): PartSpot => {
    const [x, z] = at(n);
    return {
      kind: 'stone',
      id: c.id('block'),
      x,
      z,
      within,
      done: solved,
      ...(o.slides && { slides: true }),
    };
  });
  const plates = board.goals.map((n): PartSpot => {
    const [x, z] = at(n);
    return { kind: 'plate', id: c.id('plate'), x, z, stones: true };
  });
  const props = [...board.walls].map((n): PropPlacement => {
    const [x, z] = at(n);
    return { kind: 'workBlock', x, z, turn: rng.int(0, 3) * 90 };
  });
  const again = c.id('again');
  const guide: Step[] = answer.map(({ block, dx, dz }) => ({ push: stones[block].id, dx, dz }));
  const [sx, sz] = at(start);
  return {
    ...{ w, d: d + 1.2, in: sz, out: sz },
    plan: {
      carve: [
        box(0, 0, (cols * STONE.step) / 2 + 0.55, d + 0.55),
        box(-w + 1.8, sz, 2.4, 2.4),
        box(w - 1.8, sz, 2.4, 2.4),
      ],
      props,
      ...(o.slides && { ice: [box(0, 0, (cols * STONE.step) / 2 + 0.6, d + 0.6)] }),
      works: {
        parts: [
          ...plates,
          ...stones,
          { kind: 'latch', id: solved, x: 0, z: 0, when: plates.map((p) => p.id).join(' & ') },
          {
            kind: 'lever',
            id: again,
            x: -w + 1.2,
            z: sz - 2,
            back: 1,
            resets: stones.map((s) => s.id),
          },
          exitGate(c, w, sz, solved),
        ],
        tasks: tasks(c, solved, 0, 0),
        guide: answered(solved, [{ tidy: again }, ...go([sx, sz]), ...guide], [w, sz]),
      },
    },
  };
}

/** Bells, and a box that knows the tune. */
export function bells(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [12, 7];
  const n = c.hard < 0.5 ? 4 : 5;
  const list = Array.from({ length: n }, (_, i): PartSpot => {
    const a = (i / (n - 1) - 0.5) * 2.1;
    return { kind: 'bell', id: c.id('bell'), x: Math.sin(a) * 7.4, z: 1.6 - Math.cos(a) * 6, tone: i };
  });
  const long = 4 + Math.round(c.hard * 2);
  const tune: string[] = [];
  while (tune.length < long) {
    const next = rng.pick(list).id;
    if (next !== tune[tune.length - 1]) tune.push(next);
  }
  const solved = c.id('tune');
  const walk = tune.flatMap((id): Step[] => {
    const b = list.find((o) => o.id === id);
    return b ? [...go([b.x * 0.86, b.z + 1.35]), { use: id }] : [];
  });
  return {
    ...{ w, d, in: 2.6, out: 2.6 },
    plan: {
      carve: [box(0, 0.4, w - 0.6, 6.4)],
      works: {
        parts: [
          ...list,
          { kind: 'order', id: solved, x: 0, z: 2, of: tune, teller: true },
          exitGate(c, w, 2.6, solved),
        ],
        tasks: tasks(c, solved, 0, 2),
        guide: answered(solved, [...go([-9, 2.6], [0, 3.6]), { use: solved }, ...walk], [w, 2.6]),
      },
    },
  };
}

/** Nine tiles. Every step turns a tile and its neighbours. All of them have to shine. */
export function lights(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [10.5, 7.6];
  const step = 3.1;
  const ids = Array.from({ length: 9 }, () => c.id('rune'));
  const near = (i: number): number[] => {
    const [x, z] = [i % 3, Math.floor(i / 3)];
    return [i - 1, i + 1, i - 3, i + 3].filter(
      (j) => j >= 0 && j < 9 && Math.abs((j % 3) - x) + Math.abs(Math.floor(j / 3) - z) === 1,
    );
  };
  const presses = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  rng.shuffle(presses);
  presses.length = 2 + Math.round(c.hard * 2);
  const lit = Array.from({ length: 9 }, () => true);
  for (const p of presses) for (const i of [p, ...near(p)]) lit[i] = !lit[i];
  const at = (i: number): Spot => [((i % 3) - 1) * step, (Math.floor(i / 3) - 1) * step];
  const solved = c.id('shine');
  const tiles = ids.map((id, i): PartSpot => {
    const [x, z] = at(i);
    return {
      kind: 'rune',
      id,
      x,
      z,
      glyph: i,
      turns: near(i).map((j) => ids[j]),
      done: solved,
      ...(lit[i] && { lit: true }),
    };
  });
  // Between the tiles there is just enough room to walk.
  const guide = presses.flatMap((p): Step[] => {
    const [x, z] = at(p);
    const lane = z + (z > 0 ? 1.55 : z < 0 ? -1.55 : 1.55);
    const out: Spot = [-1.5 * step - 0.4, lane];
    return go(out, [x, lane], [x, z + Math.sign(lane - z) * 0.5], [x, lane], out);
  });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.6, 7)],
      works: {
        parts: [
          ...tiles,
          { kind: 'latch', id: solved, x: 0, z: 0, when: ids.join(' & ') },
          exitGate(c, w, 0, solved),
        ],
        tasks: tasks(c, solved, 0, 0),
        guide: answered(solved, [...go([-1.5 * step - 1, 0]), ...guide], [w, 0]),
      },
    },
  };
}

/** Fires that do not burn long. All of them have to burn at once. */
export function fires(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [15, 9];
  const n = c.hard < 0.5 ? 4 : 5;
  const list = Array.from({ length: n }, (_, i): PartSpot => {
    const a = (i / n) * 6.283 + 0.5;
    return {
      kind: 'brazier',
      id: c.id('bowl'),
      x: Math.sin(a) * 10,
      z: Math.cos(a) * 5.8,
      burns: 12 - c.hard * 2.5,
    };
  });
  const solved = c.id('flames');
  const brood = c.id('brood');
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        box(0, 0, w - 0.5, 8.2),
        { kind: 'pillar', x: -3.4, z: 0.4, w: 1.5, d: 1.5 },
        { kind: 'pillar', x: 3.6, z: -0.6, w: 1.5, d: 1.5 },
      ],
      works: {
        parts: [
          ...list,
          { kind: 'latch', id: solved, x: 0, z: 0, when: list.map((b) => b.id).join(' & ') },
          {
            kind: 'brood',
            id: brood,
            x: 0,
            z: 0,
            when: list[rng.int(1, 2)].id,
            kinds: rng.pick(c.groups),
            budget: c.budget * 0.5,
            radius: 3,
          },
          exitGate(c, w, 0, solved),
        ],
        tasks: tasks(c, solved, 0, 0),
        guide: answered(
          solved,
          [
            ...go([-11, 0]),
            ...list.flatMap((b): Step[] => [...go([b.x * 0.86, b.z * 0.78]), { use: b.id }]),
            { calm: true },
            ...list.flatMap((b): Step[] => [...go([b.x * 0.86, b.z * 0.78]), { use: b.id }]),
          ],
          [w, 0],
        ),
      },
    },
  };
}

/** A row of levers. A slab further up the way shows how they have to stand. */
export function levers(c: Course): Chamber {
  const { rng } = c;
  const n = c.hard < 0.4 ? 4 : 5;
  const [w, d] = [12.5, 5.6];
  const want = Array.from({ length: n }, () => rng.chance(0.5));
  if (!want.includes(true)) want[rng.int(0, n - 1)] = true;
  if (!want.includes(false)) want[rng.int(0, n - 1)] = false;
  const ids = want.map(() => c.id('lever'));
  const list = ids.map((id, i): PartSpot => ({ kind: 'lever', id, x: (i - (n - 1) / 2) * 2.6 + 2.4, z: -4 }));
  const solved = c.id('levers');
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 4.8)],
      works: {
        parts: [
          ...list,
          {
            kind: 'clue',
            id: c.id('clue'),
            x: -9.4,
            z: -4.6,
            cols: n,
            rows: 1,
            shows: want.flatMap((on, i) => (on ? [i] : [])),
          },
          {
            kind: 'latch',
            id: solved,
            x: 0,
            z: 0,
            when: ids.map((id, i) => (want[i] ? id : `!${id}`)).join(' & '),
          },
          exitGate(c, w, 0, solved),
        ],
        tasks: tasks(c, solved, 0, 0),
        guide: answered(
          solved,
          [
            ...go([-9, 0]),
            ...ids.flatMap((id, i): Step[] => [
              ...go([(i - (n - 1) / 2) * 2.6 + 2.4, -2.6]),
              { set: id, on: want[i] },
            ]),
          ],
          [w, 0],
        ),
      },
    },
  };
}

/** Tiles with signs. A slab shows in which order they want to be touched. */
export function signs(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [12.5, 7];
  const glyphs = [0, 1, 2, 3, 4, 5, 6, 7];
  rng.shuffle(glyphs);
  const spots: Spot[] = [
    [-3.2, -4.2],
    [1.6, -4.4],
    [6.2, -3.6],
    [-1, 0.2],
    [3.8, 0.4],
    [-3.4, 4.4],
    [1.4, 4.6],
    [6.4, 3.8],
  ];
  const tiles = spots.map(
    ([x, z], i): PartSpot => ({ kind: 'rune', id: c.id('sign'), x, z, glyph: glyphs[i] }),
  );
  const order = [0, 1, 2, 3, 4, 5, 6, 7];
  rng.shuffle(order);
  order.length = 4 + Math.round(c.hard);
  const solved = c.id('signs');
  const walk = order.map((i): Step => ({ find: spots[i] }));
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 6.4)],
      works: {
        parts: [
          ...tiles,
          { kind: 'order', id: solved, x: 0, z: 0, of: order.map((i) => tiles[i].id) },
          {
            kind: 'clue',
            id: c.id('clue'),
            x: -9.6,
            z: -6,
            cols: order.length,
            rows: 1,
            shows: order.map((i) => glyphs[i]),
            glyphs: true,
          },
          exitGate(c, w, 0, solved),
        ],
        tasks: tasks(c, solved, 0, 0),
        guide: answered(solved, [...go([-8, 0]), ...walk], [w, 0]),
      },
    },
  };
}

/** A gate that only stays open while somebody stands on its plate, or something. */
export function weights(c: Course): Chamber {
  const [w, d] = [13, 5.4];
  const plate = c.id('plate');
  const stone = c.id('block');
  const again = c.id('again');
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 4.6)],
      works: {
        parts: [
          { kind: 'plate', id: plate, x: 3, z: -3 },
          // In the middle, so there is room to push on every side, however crooked the rock is.
          { kind: 'stone', id: stone, x: -3, z: 0, done: plate },
          // Whoever has pushed the stone into a corner needs it back.
          { kind: 'lever', id: again, x: -w + 1.6, z: -3, back: 1, resets: [stone] },
          { kind: 'gate', id: c.id('gate'), x: w + 1.5, z: 0, turn: 90, w: 2.35, when: plate },
        ],
        tasks: tasks(c, plate, 3, -3),
        guide: answered(
          plate,
          [
            { tidy: again },
            { push: stone, dx: 1, dz: 0 },
            { push: stone, dx: 1, dz: 0 },
            { push: stone, dx: 1, dz: 0 },
            { push: stone, dx: 1, dz: 0 },
            { push: stone, dx: 0, dz: -1 },
            { push: stone, dx: 0, dz: -1 },
          ],
          [w, 0],
        ),
      },
    },
  };
}
