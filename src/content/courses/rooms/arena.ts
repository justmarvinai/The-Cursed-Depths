import type { ChampionId } from '../../champions.ts';
import type { Carve, Spot } from '../../map.ts';
import type { PartSpot, WaveSpot } from '../../works/types.ts';
import { box } from '../../world/plan.ts';
import { block, type Chamber, type Course, go, rubble, task } from '../chamber.ts';
import { floor, keep } from './basics.ts';

const champion = (c: Course): ChampionId | undefined => c.home.packs?.find((p) => p.champion)?.champion;

/** Each wave is another one: a ring, a rush from one side, an endless stream, stones from above. */
function waves(c: Course): WaveSpot[] {
  const { rng } = c;
  const styles: WaveSpot['style'][] = ['stream', 'rush', 'ring', 'rain', 'rush', 'stream', 'ring'];
  const n = 5 + Math.round(c.hard * 2);
  const last = n - 1;
  return Array.from(
    { length: n },
    (_, i): WaveSpot => ({
      kinds: rng.pick(c.groups),
      budget: c.budget * (0.8 + (0.73 * i) / last),
      style: i === last ? 'ring' : styles[i],
      ...(i >= 2 && i % 2 === 0 && { elite: true }),
      ...(i === last && champion(c) && { champion: true }),
    }),
  );
}

/** One huge hall. A horn hangs in its middle, and whoever blows it does not leave before everybody is beaten. */
export function arena(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [27, 18];
  const siege = c.id('horn');
  const doors: Spot[] = [
    [-14, -14.6],
    [0, -16],
    [14, -14.6],
    [-14, 14.6],
    [0, 16],
    [14, 14.6],
  ];
  const cover: Spot[] = rng.pick([
    [
      [-11, -5],
      [11, 5],
      [-9, 6],
      [9, -6],
    ],
    [
      [-13, 0],
      [13, 0],
      [0, -8],
      [0, 8],
    ],
    [
      [-12, -6],
      [-4, 7],
      [4, -7],
      [12, 6],
    ],
  ] as Spot[][]);
  const holes = doors.map(([x, z]): Carve => box(x, z, 2.4, 2.8));
  // In deeper levels the hall itself fights as well.
  const strips = c.hard > 0.35 ? cover : [];
  const spikes = strips.map(
    ([x, z], i): PartSpot => ({
      ...{ kind: 'spikes', id: c.id('strip'), x: x * 0.52, z: z * 0.5, w: 2.6, d: 1.1, turn: i % 2 ? 90 : 0 },
      ...{ beat: { every: 7, from: i * 1.75 }, when: 'alarm' },
    }),
  );
  const prize = keep(c, 19.6, -4);
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [
        floor(c, 0, 0, 22, 14),
        ...holes,
        box(-w + 3, 0, 3.4, 2.6),
        box(w - 3, 0, 3.4, 2.6),
        ...cover.map(([x, z]) => block(c, x, z, rng.range(1.3, 1.9), rng.range(1.3, 1.9))),
      ],
      props: cover.flatMap(([x, z]) => rubble(c, x, z, 3, 2.5)),
      chests: [{ id: c.id('chest'), x: 19.6, z: 4.4, turn: 180 }],
      keepsakes: prize,
      works: {
        parts: spikes,
        siege: {
          ...{ id: siege, x: 0, z: 0, hall: [-22, -14.5, 22, 14.5], waves: waves(c) },
          bars: [
            [-w + 2.4, 0, 90],
            [w - 2.4, 0, 90],
          ],
          spawns: doors.map(([x, z]): Spot => [x, z * 0.96]),
          ...(champion(c) && { champion: champion(c) }),
        },
        tasks: c.task ? [task(c, c.task, 'siege', 0, 0)] : [],
        guide: [
          ...go([-w + 4, 0], [-1.5, 0]),
          { unless: 'siege', steps: [{ use: siege }, { wait: 'siege' }] },
          ...go([w - 3, 0]),
        ],
      },
    },
  };
}
