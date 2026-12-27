import type { Chamber, Course, Room } from './chamber.ts';
import { some } from './chamber.ts';
import type { CoursePlan } from './course.ts';
import { arena } from './rooms/arena.ts';
import { arrive, farewell, guards } from './rooms/basics.ts';
import { axes, crumbles, islands, lifts, pads, wheel } from './rooms/jumps.ts';
import { altar, gift } from './rooms/rescue.ts';
import { blocks, levers, lights, signs, weights } from './rooms/riddles.ts';
import { river } from './rooms/ride.ts';
import { dartWalk, gauntlet, hatchHall, plateWalk, spikeHall, tileFloor } from './rooms/traps.ts';
import { pool } from './rooms/water.ts';

const run = (c: Course, rooms: readonly Room[]): Chamber[] => rooms.map((room) => room(c));

/** The jungle lets nobody pass who takes without giving. */
const ALTAR: CoursePlan = {
  skin: 'wild',
  task: 'altar',
  rooms: (c) => {
    const looks = some(c, ['seed', 'blossom', 'dew', 'flower'], 3);
    const ids = looks.map((l) => c.id(l));
    const between = some(c, [weights, pads, dartWalk, lights], 2);
    return [
      arrive(c),
      gift(c, ids[0], looks[0]),
      between[0]({ ...c, task: null }),
      gift(c, ids[1], looks[1]),
      guards(c, { strong: true, prize: true }),
      between[1]({ ...c, task: null }),
      gift(c, ids[2], looks[2]),
      altar(c, ids),
      farewell(c),
    ];
  },
};

/** Somebody built halls here, long before the first miner. Their doors still ask questions. */
const RUINS: CoursePlan = {
  skin: 'wild',
  task: 'riddles',
  rooms: (c) => {
    const [a, b, d] = some(c, [signs, lights, levers, weights], 3);
    return [
      ...[arrive(c), a(c), guards(c, { share: 0.8 }), blocks(c)],
      ...[guards(c, { strong: true, prize: true }), b(c), pool({ ...c, task: null }), d(c), farewell(c)],
    ];
  },
};

/** Between the great mushrooms there is nothing but air. */
const CAPS: CoursePlan = {
  skin: 'wild',
  rooms: (c) => {
    const [a, b, d, e] = some(c, [islands, crumbles, wheel, lifts, axes], 4);
    return [
      ...run(c, [arrive, pads, a]),
      guards(c, { strong: true, prize: true }),
      ...run(c, [b, pads, d, e]),
      farewell(c),
    ];
  },
};

/** Whoever built the ruins did not want visitors. */
const SNARES: CoursePlan = {
  skin: 'wild',
  task: 'traps',
  rooms: (c) => {
    const [a, b, d, e] = some(c, [dartWalk, tileFloor, hatchHall, spikeHall, plateWalk], 4);
    return [
      ...run(c, [arrive, a, b]),
      ...[
        guards(c, { strong: true, prize: true }),
        d(c),
        guards(c, { share: 0.8 }),
        e(c),
        gauntlet(c),
        farewell(c),
      ],
    ];
  },
};

/** A river that has never seen the sky. */
const RIVER: CoursePlan = {
  skin: 'wild',
  task: 'ride',
  rooms: (c) => [
    arrive(c),
    guards(c, { share: 0.9 }),
    river(c, {
      beats: [
        ['one', 'loot', 'low', 'two', 'bats'],
        [
          ['loot', 'one', 'loot', 'bats'],
          ['two', 'low', 'two'],
        ],
        ['two', 'low', 'maze', 'bats'],
      ],
      fork: ['gold', 'way'],
    }),
    guards(c, { strong: true, prize: true }),
    guards(c, { share: 0.9 }),
    river(c, {
      speed: 10.6,
      beats: [
        ['two', 'boarder', 'low', 'two', 'one'],
        [
          ['maze', 'low'],
          ['bats', 'loot', 'loot', 'one'],
        ],
        ['low', 'maze', 'boarder', 'two', 'low'],
      ],
      fork: ['way', 'gold'],
    }),
    farewell(c),
  ],
};

/** The court still sits here, and everybody who comes in is a guest until the horn sounds. */
const COURT: CoursePlan = {
  skin: 'wild',
  task: 'waves',
  rooms: (c) => [arrive(c), guards(c, { share: 0.9 }), arena(c), farewell(c, false)],
};

export const JUNGLE_COURSES = { 2: ALTAR, 3: RUINS, 5: CAPS, 6: SNARES, 8: RIVER, 9: COURT } as const;
