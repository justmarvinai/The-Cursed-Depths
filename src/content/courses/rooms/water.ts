import type { Spot } from '../../map.ts';
import type { PartSpot } from '../../works/types.ts';
import { box, oval } from '../../world/plan.ts';
import { type Chamber, type Course, go, group, task } from '../chamber.ts';
import { exitGate } from './basics.ts';

/**
 * A deep pool with an island. The valve on it lets the water run off, and the bars behind it open. Whoever does
 * not want to wait dives through a side tunnel instead: behind it, where the water has never come, hangs a lever.
 */
export function pool(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [16, 15];
  const [valve, lever] = [c.id('valve'), c.id('lever')];
  const ways = `${valve} | ${lever}`;
  const at: Spot = [rng.range(-2, 3), rng.range(-2.5, 1)];
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        ...[oval(0, 0, w - 0.4, 9.6), box(-w + 2.4, 0, 2.6, 3), box(w - 2.4, 0, 2.6, 3)],
        ...[box(5.8, 9.4, 2.1, 4), oval(7.2, 12.6, 4.4, 2.2)],
      ],
      chests: [
        { id: c.id('chest'), x: at[0] - 6.6, z: at[1] + 5.4, turn: 150 },
        { id: c.id('dry'), x: 10.2, z: 12.4, turn: -90 },
      ],
      packs: [group(c, 'shore', w - 5.4, -4.6, 0.6, { small: true, radius: 1.6 })],
      works: {
        basins: [
          {
            id: c.id('pool'),
            shape: [
              ...[oval(0, 0, w - 4.4, 7.8), box(5.8, 8.6, 2.4, 3)],
              { kind: 'pillar', x: at[0], z: at[1], w: 2.5, d: 2.1 },
            ],
            dives: [box(5.8, 9.1, 3, 1.7)],
            ...{ depth: 2.6, slope: 1.15, drained: valve },
          },
        ],
        parts: [
          { kind: 'valve', id: valve, x: at[0], z: at[1] },
          { kind: 'lever', id: lever, x: 7.6, z: 13.2, keeps: true },
          exitGate(c, w, 0, ways),
        ],
        tasks: c.task ? [task(c, c.task, ways, ...at)] : [],
        guide: [
          ...go([-w + 2, 0], [at[0], at[1] + 1.3]),
          { use: valve },
          { drained: true },
          ...go([w - 2, 0]),
        ],
      },
    },
  };
}

/** The ceiling has come down into the water. The only way is below it. */
export function sump(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [18, 6];
  const bend = rng.sign() * rng.range(1.4, 2.4);
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        box(-w + 4.4, 0, 4.2, 4.4),
        box(w - 4.4, 0, 4.2, 4.4),
        {
          kind: 'path',
          half: 2.5,
          points: [
            [-w + 5, 0],
            [-4, bend],
            [0, bend],
            [4, -bend],
            [w - 5, 0],
          ],
        },
        oval(0, bend * 1.3, 3.4, 3),
      ],
      works: {
        basins: [
          {
            id: c.id('sump'),
            shape: [box(0, 0, w - 5.6, 7)],
            ...{ depth: 2.5, slope: 1.3 },
            dives: [box(-6.2, 0, 3.6, 7), box(6.4, 0, 3.6, 7)],
          },
        ],
        guide: go([-w + 5, 0], [-4, bend], [0, bend], [4, -bend], [w - 5, 0], [w - 1, 0]),
      },
    },
  };
}

/** Water runs through this hall and takes along whoever swims in it. */
export function race(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [17, 9];
  const down = rng.sign();
  const flows = [-7.6, 0, 7.6].map(
    (x, i): PartSpot => ({
      ...{
        kind: 'flow',
        id: c.id('stream'),
        x,
        z: 0,
        w: 2.4,
        d: 7.4,
        turn: (i % 2 ? down : -down) > 0 ? 0 : 180,
      },
      ...{ style: 'water', speed: 2.1 + c.hard },
    }),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 0.4, 8.2)],
      packs: [group(c, 'far', w - 4.6, 3, 0.5, { small: true, radius: 1.6 })],
      works: {
        basins: [
          {
            id: c.id('race'),
            shape: [
              box(0, 0, w - 5, 9),
              { kind: 'pillar', x: -3.8, z: down * 4.6, w: 1.4, d: 2.6 },
              { kind: 'pillar', x: 3.8, z: -down * 4.6, w: 1.4, d: 2.6 },
            ],
            ...{ depth: 2.2, slope: 1.2 },
          },
        ],
        parts: flows,
        guide: go([-w + 3, 0], [-3.8, down * 4.2], [3.8, -down * 4.2], [w - 3, 0]),
      },
    },
  };
}
