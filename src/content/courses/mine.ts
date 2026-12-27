import type { Chamber, Course, Room } from './chamber.ts';
import { some } from './chamber.ts';
import type { CoursePlan } from './course.ts';
import { arena } from './rooms/arena.ts';
import { arrive, farewell, guards } from './rooms/basics.ts';
import { axes, crumbles, islands, lifts, wheel } from './rooms/jumps.ts';
import { buried, walled, winch } from './rooms/rescue.ts';
import { railway } from './rooms/ride.ts';
import {
  bladeBridge,
  boulderRun,
  crusherLane,
  dartWalk,
  gauntlet,
  hatchHall,
  plateWalk,
  spikeHall,
} from './rooms/traps.ts';
import { pool, race, sump } from './rooms/water.ts';

const run = (c: Course, rooms: readonly Room[]): Chamber[] => rooms.map((room) => room(c));

/** Three miners are still alive, each behind other rubble. */
const RESCUE: CoursePlan = {
  skin: 'mine',
  task: 'miners',
  rooms: (c) => {
    const [a, b, d] = some(c, [buried, winch, walled], 3);
    return [
      ...[arrive(c), guards(c, { share: 0.8 }), a(c, 0), b(c, 1)],
      ...[guards(c, { strong: true, prize: true }), d(c, 2), farewell(c)],
    ];
  },
};

/** The old security system of the mine still works. */
const TRAPS: CoursePlan = {
  skin: 'mine',
  task: 'traps',
  rooms: (c) => {
    const [a, b, d, e] = some(c, [spikeHall, dartWalk, plateWalk, crusherLane, hatchHall, bladeBridge], 4);
    return [
      ...run(c, [arrive, a, b]),
      ...[guards(c, { strong: true, prize: true }), d(c), boulderRun(c), e(c), gauntlet(c), farewell(c)],
    ];
  },
};

/** The great hall under the mine. Everybody down here has heard the horn. */
const WAVES: CoursePlan = {
  skin: 'mine',
  task: 'waves',
  rooms: (c) => [arrive(c), guards(c, { share: 0.8 }), arena(c), farewell(c, false)],
};

/** Water has come in. Valves let it out again, and where they do not, somebody has to dive. */
const FLOOD: CoursePlan = {
  skin: 'mine',
  task: 'drain',
  rooms: (c) => [
    arrive(c),
    pool(c),
    sump(c),
    guards(c, { strong: true, prize: true }),
    pool(c),
    race(c),
    farewell(c),
  ],
};

/** A shaft without a floor. */
const SHAFT: CoursePlan = {
  skin: 'mine',
  rooms: (c) => {
    const [a, b, d, e, f] = some(c, [islands, lifts, crumbles, wheel, axes], 5);
    return [
      ...run(c, [arrive, a, b]),
      guards(c, { strong: true, prize: true }),
      ...run(c, [d, e, f]),
      farewell(c),
    ];
  },
};

/** The line to the lowest halls. It has no brakes. */
const LINE: CoursePlan = {
  skin: 'mine',
  task: 'ride',
  rooms: (c) => [
    arrive(c),
    guards(c, { share: 0.8 }),
    railway(c, {
      beats: [
        ['one', 'low', 'loot', 'two', 'low'],
        [
          ['loot', 'bats', 'two'],
          ['one', 'low'],
        ],
        ['bats', 'two', 'gate', 'low', 'one'],
      ],
      fork: ['gold', 'way'],
    }),
    guards(c, { strong: true, prize: true }),
    guards(c, { share: 0.9 }),
    railway(c, {
      speed: 12,
      chased: true,
      beats: [
        ['two', 'boarder', 'low', 'rain', 'gate'],
        [
          ['one', 'low'],
          ['loot', 'low', 'two'],
        ],
        ['low', 'rain', 'two', 'maze'],
      ],
      fork: ['end', 'way'],
    }),
    farewell(c),
  ],
};

export const MINE_COURSES = { 2: RESCUE, 4: TRAPS, 5: LINE, 6: WAVES, 7: FLOOD, 8: SHAFT } as const;
