import type { Chamber, Course, Room } from './chamber.ts';
import { some } from './chamber.ts';
import type { CoursePlan } from './course.ts';
import { arena } from './rooms/arena.ts';
import { arrive, farewell, guards } from './rooms/basics.ts';
import { axes, crumbles, islands, lifts, pads, wheel } from './rooms/jumps.ts';
import { beltHall, flight } from './rooms/moods.ts';
import { altar, gift } from './rooms/rescue.ts';
import { bells, fires } from './rooms/riddles.ts';
import { crusherLane, dartWalk, gauntlet, plateWalk, spikeHall } from './rooms/traps.ts';

const run = (c: Course, rooms: readonly Room[]): Chamber[] => rooms.map((room) => room(c));

/** The basalt sings when somebody strikes it. It opens its doors only for those who have listened. */
const ORGAN: CoursePlan = {
  skin: 'lava',
  task: 'organ',
  rooms: (c) => [
    ...[arrive(c), bells(c), guards(c, { share: 0.9 }), bells(c)],
    ...[guards(c, { strong: true, prize: true }), bells(c), farewell(c)],
  ],
};

/** Nobody walks through a river of fire. But somebody can jump over it. */
const EMBER: CoursePlan = {
  skin: 'lava',
  molten: true,
  rooms: (c) => {
    const [a, b, d, e, f] = some(c, [islands, crumbles, lifts, pads, wheel, axes], 5);
    return [
      ...run(c, [arrive, a, b]),
      guards(c, { strong: true, prize: true }),
      ...run(c, [d, e, f]),
      farewell(c),
    ];
  },
};

/** The foundry has been running for forty years, and nobody has told it that it may stop. */
const FOUNDRY: CoursePlan = {
  skin: 'lava',
  task: 'forge',
  molten: true,
  rooms: (c) => {
    const [a, b] = some(c, [crusherLane, spikeHall, dartWalk, plateWalk], 2);
    return [
      ...run(c, [arrive, beltHall, a]),
      ...[
        guards(c, { strong: true, prize: true }),
        beltHall(c),
        guards(c, { share: 0.9 }),
        b(c),
        gauntlet(c),
        farewell(c),
      ],
    ];
  },
};

/** Ash as far as the light reaches, and something moves in it. */
const ASH: CoursePlan = {
  skin: 'lava',
  task: 'waves',
  rooms: (c) => [arrive(c), guards(c, { share: 0.9 }), arena(c), farewell(c, false)],
};

/** In the chapel they prayed to the fire. It is still waiting for its offerings. */
const CHAPEL: CoursePlan = {
  skin: 'lava',
  task: 'altar',
  rooms: (c) => {
    const looks = ['coal', 'candle', 'heart'];
    const ids = looks.map((l) => c.id(l));
    const quiet = { ...c, task: null };
    return [
      ...[arrive(c), gift(c, ids[0], looks[0]), fires(quiet), gift(c, ids[1], looks[1])],
      ...[guards(c, { strong: true, prize: true }), fires(quiet), gift(c, ids[2], looks[2])],
      ...[altar(c, ids), farewell(c)],
    ];
  },
};

/** The causeway is broken, and the lava below it has woken up. */
const FLIGHT: CoursePlan = {
  skin: 'lava',
  task: 'flight',
  molten: true,
  rooms: (c) => [
    ...[arrive(c), flight(c), guards(c, { strong: true, prize: true })],
    ...[axes(c), islands(c), flight(c), farewell(c)],
  ],
};

export const LAVA_COURSES = { 2: ORGAN, 3: EMBER, 4: FOUNDRY, 6: ASH, 7: CHAPEL, 8: FLIGHT } as const;
