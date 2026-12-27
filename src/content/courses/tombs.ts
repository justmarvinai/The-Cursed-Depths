import type { Chamber, Course, Room } from './chamber.ts';
import { some } from './chamber.ts';
import type { CoursePlan } from './course.ts';
import { arena } from './rooms/arena.ts';
import { arrive, farewell, guards } from './rooms/basics.ts';
import { axes, crumbles, islands, lifts, wheel } from './rooms/jumps.ts';
import { chain, darkHall, repeated, twice } from './rooms/moods.ts';
import { blocks, levers, lights, signs, weights } from './rooms/riddles.ts';
import { crossing } from './rooms/ride.ts';
import {
  bladeBridge,
  crusherLane,
  dartWalk,
  gauntlet,
  plateWalk,
  spikeHall,
  tileFloor,
} from './rooms/traps.ts';

const run = (c: Course, rooms: readonly Room[]): Chamber[] => rooms.map((room) => room(c));

/** Whoever forgets the dead does not get past them. */
const NAMES: CoursePlan = {
  skin: 'tomb',
  task: 'names',
  rooms: (c) => {
    const [a, b] = some(c, [lights, levers, blocks, weights], 2);
    return [
      ...[arrive(c), signs(c), guards(c, { share: 0.9 }), a(c)],
      ...[guards(c, { strong: true, prize: true }), b(c), signs(c), farewell(c)],
    ];
  },
};

/** The first watch still guards the way. Its traps never sleep. */
const WATCH: CoursePlan = {
  skin: 'tomb',
  task: 'traps',
  rooms: (c) => {
    const pool = [bladeBridge, spikeHall, tileFloor, plateWalk, dartWalk, crusherLane];
    const [a, b, d, e, f] = some(c, pool, 5);
    return [
      ...run(c, [arrive, a, b]),
      guards(c, { strong: true, prize: true }),
      ...run(c, [d, e, f, gauntlet]),
      farewell(c),
    ];
  },
};

/** The candles have gone out, one after the other. */
const DARK: CoursePlan = {
  skin: 'tomb',
  task: 'dark',
  rooms: (c) => [
    ...[arrive(c), darkHall(c), guards(c, { share: 0.8 }), darkHall(c)],
    ...[guards(c, { strong: true, prize: true }), darkHall(c), farewell(c)],
  ],
};

/** The shift that built this place still hangs in its chains. */
const HANGING: CoursePlan = {
  skin: 'tomb',
  rooms: (c) => {
    const [a, b, d] = some(c, [islands, crumbles, bladeBridge, axes], 3);
    return [
      ...run(c, [arrive, lifts, a, wheel]),
      guards(c, { strong: true, prize: true }),
      ...run(c, [b, lifts, d]),
      farewell(c),
    ];
  },
};

/** They have been waiting for somebody who gives the sign. */
const BONES: CoursePlan = {
  skin: 'tomb',
  task: 'waves',
  rooms: (c) => [arrive(c), guards(c, { share: 0.9 }), arena(c), farewell(c, false)],
};

/** In this house everything happens twice. */
const ECHOES: CoursePlan = {
  skin: 'tomb',
  task: 'echoes',
  rooms: (c) => [
    ...[arrive(c), repeated(c), guards(c, { share: 0.8 }), twice(c)],
    ...[guards(c, { strong: true, prize: true }), chain(c), farewell(c)],
  ],
};

/** A boat, a rope, and below it nothing at all. */
const FERRY: CoursePlan = {
  skin: 'tomb',
  task: 'ride',
  rooms: (c) => [
    arrive(c),
    guards(c, { share: 0.9 }),
    crossing(c, {
      beats: [
        ['one', 'bats', 'two', 'low', 'loot'],
        [
          ['loot', 'bats', 'two'],
          ['low', 'one', 'low'],
        ],
        ['maze', 'low', 'boarder', 'two'],
      ],
      fork: ['gold', 'way'],
    }),
    guards(c, { strong: true, prize: true }),
    guards(c, { share: 0.9 }),
    crossing(c, {
      speed: 9.8,
      beats: [
        ['boarder', 'two', 'low', 'maze', 'bats'],
        [
          ['two', 'low'],
          ['loot', 'one', 'loot', 'low'],
        ],
        ['low', 'boarder', 'maze', 'two', 'low'],
      ],
      fork: ['way', 'gold'],
    }),
    farewell(c),
  ],
};

export const TOMB_COURSES = {
  ...{ 2: NAMES, 3: WATCH, 4: DARK, 5: HANGING, 6: BONES, 7: ECHOES, 8: FERRY },
} as const;
