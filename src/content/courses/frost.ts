import type { Chamber, Course, Room } from './chamber.ts';
import { some } from './chamber.ts';
import type { CoursePlan } from './course.ts';
import { arena } from './rooms/arena.ts';
import { arrive, farewell, guards } from './rooms/basics.ts';
import { axes, crumbles, gusts, islands, pads, wheel } from './rooms/jumps.ts';
import { drifts } from './rooms/moods.ts';
import { frozen } from './rooms/rescue.ts';
import { blocks, fires, levers, weights } from './rooms/riddles.ts';
import { slide } from './rooms/ride.ts';
import {
  bladeBridge,
  boulderRun,
  crusherLane,
  dartWalk,
  gauntlet,
  hatchHall,
  spikeHall,
} from './rooms/traps.ts';

const run = (c: Course, rooms: readonly Room[]): Chamber[] => rooms.map((room) => room(c));

/** Teeth of ice above, below and beside the way. */
const TEETH: CoursePlan = {
  skin: 'frost',
  task: 'traps',
  rooms: (c) => {
    const [a, b, d, e] = some(c, [spikeHall, crusherLane, dartWalk, bladeBridge, hatchHall], 4);
    return [
      ...run(c, [arrive, a, b]),
      ...[guards(c, { strong: true, prize: true }), d(c), boulderRun(c), e(c), gauntlet(c), farewell(c)],
    ];
  },
};

/** On the lake a block only stops where something stops it. */
const MIRROR: CoursePlan = {
  skin: 'frost',
  task: 'riddles',
  rooms: (c) => {
    const [a, b] = some(c, [levers, weights, fires], 2);
    return [
      ...[arrive(c), blocks(c, { slides: true, count: 1 }), guards(c, { share: 0.8 }), a(c)],
      ...[blocks(c, { slides: true, count: 2 }), guards(c, { strong: true, prize: true }), b(c)],
      ...[blocks(c, { slides: true, count: 2 }), farewell(c)],
    ];
  },
};

/** An expedition went in here, and nobody has ever come back. They are still standing where they stood. */
const EXPEDITION: CoursePlan = {
  skin: 'frost',
  task: 'frozen',
  rooms: (c) => [
    ...[arrive(c), frozen(c, 0), guards(c, { share: 0.9 }), frozen(c, 1)],
    ...[guards(c, { strong: true, prize: true }), frozen(c, 2), farewell(c)],
  ],
};

/** The web hangs over one single hall. */
const WEB: CoursePlan = {
  skin: 'frost',
  task: 'waves',
  rooms: (c) => [arrive(c), guards(c, { share: 0.9 }), arena(c), farewell(c, false)],
};

/** Outside of the light of a fire nobody lasts for long. */
const BLIZZARD: CoursePlan = {
  skin: 'frost',
  task: 'beacons',
  rooms: (c) => [
    ...[arrive(c), drifts(c), guards(c, { strong: true, prize: true })],
    ...[drifts(c), guards(c, { share: 0.9 }), farewell(c)],
  ],
};

/** The hall breathes in, and it breathes out. */
const BREATH: CoursePlan = {
  skin: 'frost',
  rooms: (c) => {
    const [a, b, d, e] = some(c, [islands, pads, crumbles, wheel, axes], 4);
    return [
      ...run(c, [arrive, gusts, a, b]),
      guards(c, { strong: true, prize: true }),
      ...run(c, [gusts, d, e]),
      farewell(c),
    ];
  },
};

/** Ten years ago they pulled blocks of blue ice up here. Now it only goes down. */
const SLED: CoursePlan = {
  skin: 'frost',
  task: 'ride',
  rooms: (c) => [
    arrive(c),
    guards(c, { share: 0.9 }),
    slide(c, {
      beats: [
        ['one', 'two', 'loot', 'low', 'two'],
        [
          ['two', 'low'],
          ['loot', 'rain'],
        ],
        ['low', 'maze', 'two'],
      ],
      fork: ['way', 'gold'],
    }),
    guards(c, { strong: true, prize: true }),
    guards(c, { share: 0.9 }),
    slide(c, {
      speed: 13.2,
      chased: true,
      beats: [
        ['two', 'low', 'maze', 'bats'],
        [
          ['loot', 'rain'],
          ['low', 'two'],
        ],
        ['rain', 'maze', 'two'],
      ],
      fork: ['gold', 'way'],
    }),
    farewell(c),
  ],
};

export const FROST_COURSES = {
  ...{ 2: TEETH, 3: MIRROR, 4: EXPEDITION, 6: WEB, 7: BLIZZARD, 8: BREATH, 9: SLED },
} as const;
