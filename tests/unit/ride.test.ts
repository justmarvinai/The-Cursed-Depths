import { describe, expect, it } from 'vitest';
import { holdOn } from '../../src/app/rider.ts';
import { Conductor } from '../../src/audio/music/conductor.ts';
import type { GameMap, Realm } from '../../src/content/map.ts';
import { RIDE } from '../../src/content/works/numbers.ts';
import type { RideLeg, RideSpot, RideThing } from '../../src/content/works/types.ts';
import { angleDelta } from '../../src/shared/math.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput, type PlayerInput } from '../../src/sim/core/input.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { addBarriers } from '../../src/sim/realm/realm.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import type { Ride } from '../../src/sim/works/ride.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { enter } from './courseHelpers.ts';
import { plain } from './helpers.ts';

const thing = (kind: RideThing['kind'], at: number, lane = 0, more: object = {}): RideThing =>
  ({ kind, at, lane, ...more }) as RideThing;

/** A straight way to the east, forty metres long, and whatever comes behind it. */
function tunnel(
  things: readonly RideThing[],
  more: readonly RideLeg[] = [],
  next: readonly number[] = [],
  works: string[] = [],
) {
  const spot: RideSpot = {
    ...{ kind: 'ride', id: 'cart', x: -30, z: 0, style: 'cart', rails: true, span: 2.15, speed: 10 },
    ...{ from: [-31, 2], to: [52, 1] },
    legs: [
      {
        path: [
          [-30, 0],
          [10, 0],
        ],
        next,
        things,
      },
      ...more,
    ],
  };
  const realm: Realm = {
    places: [
      { id: 'old-adit', depth: 1, mood: 'lamps', water: 0, stone: 0, veins: 0, area: [-40, -15, 60, 15] },
    ],
    ...{
      camps: [],
      packs: [],
      chests: [],
      keepsakes: [],
      traders: [],
      cracks: [],
      sleepers: [],
      hollows: [],
    },
    ...{
      quests: [],
      ores: [],
      forges: [],
      wonders: [],
      marvels: [],
      critters: [],
      gates: [],
      ambushes: [],
      bosses: [],
    },
    ...{ exit: null, door: null, back: null },
    works: { skin: 'mine', parts: [spot] },
  } as never;
  const map: GameMap = {
    ...{ id: 'tunnel', layer: 1, look: 1, level: 1, bounds: [-40, -15, 60, 15] },
    carve: [{ kind: 'box', x: 10, z: 0, w: 49, d: 12 }],
    ...{ props: [], lights: [], tracks: [], traps: {}, start: [-31, 2], spawns: [], realm },
  } as never;
  const field = new RoomField(map);
  addBarriers(field, realm);
  const w = plain(
    new World(5, map, field, { ...newRun(5, false, { layer: 1, level: 1, map, realm }), works }),
  );
  w.player.stats.maxHealth = w.player.health = 1000;
  const ride = w.works.rides[0];
  const seen: string[] = [];
  const go = (
    seconds: number,
    play: (r: Ride, i: PlayerInput) => void = () => {},
    until?: () => boolean,
  ): void => {
    for (let t = 0; t < seconds; t += STEP) {
      const input = idleInput();
      play(ride, input);
      w.step(input);
      for (const e of w.drainEvents() as SimEvent[])
        if (e.type === 'work' && !e.what.startsWith('rolls')) seen.push(e.what);
      if (until?.()) return;
    }
  };
  go(0.05, (_, i) => {
    i.interact = true;
  });
  return { w, ride, seen, go, lost: () => 1000 - w.player.health };
}
const beam = (r: Ride, i: PlayerInput): void => {
  i.dash = r.things[r.leg].some((m) => !m.gone && m.spot.at - r.s > 0 && m.spot.at - r.s < 3);
};

describe('A bend in the way', () => {
  it('turns whatever rides on it softly: no jump in the direction from one step to the next', () => {
    // Everything that is rideable has such bends: the way goes up and down by some metres.
    const bends: RideLeg = {
      path: [
        [10, 0],
        [18, 4],
        [26, -3],
        [34, 0],
        [44, 0],
      ],
      next: [],
      things: [],
    };
    const { ride, go } = tunnel([], [bends], [1]);
    let before = ride.facing;
    let turned = 0;
    let [most, sharpest, last] = [0, 0, 0];
    go(
      9,
      () => {
        const step = angleDelta(before, ride.facing);
        turned += Math.abs(step);
        most = Math.max(most, Math.abs(step));
        sharpest = Math.max(sharpest, Math.abs(step - last));
        [before, last] = [ride.facing, step];
      },
      () => ride.phase !== 'rides',
    );
    expect(turned).toBeGreaterThan(1.5);
    // Sixty steps in a second: at most 200 degrees in one, and it never starts or ends abruptly.
    expect(most).toBeLessThan(0.06);
    expect(sharpest).toBeLessThan(0.012);
  });
});

describe('a ride', () => {
  it('begins with a key, carries the hero to the other end and lets them get off', () => {
    const { w, ride, seen, go, lost } = tunnel([]);
    expect(w.player.state).toBe('ride');
    go(12, undefined, () => ride.phase === 'over');
    expect(seen).toEqual(['begins', 'arrives']);
    go(1.5);
    expect(w.player.state).toBe('free');
    expect(Math.hypot(w.player.x - 52, w.player.z - 1)).toBeLessThan(2.5);
    expect(lost()).toBe(0);
    expect(w.works.save()).toContain('cart');
  });

  it('has the music of a fight from its start to its end', () => {
    const { w, go } = tunnel([]);
    const loud = (): boolean => new Conductor().cue('play', w, 0.1).levels.combat === 1;
    go(1);
    expect(loud()).toBe(true);
    go(20);
    expect(loud()).toBe(false);
  });

  it('hits what stands on its rail, and jumps to another one in time', () => {
    const hit = tunnel([thing('block', 20)]);
    hit.go(12, undefined, () => hit.ride.phase === 'over');
    expect(hit.seen).toContain('block-hits');
    expect(hit.lost()).toBeGreaterThan(0);

    const free = tunnel([thing('block', 20)]);
    free.go(
      12,
      (r, i) => {
        if (r.lane === 0) i.moveZ = 1;
      },
      () => free.ride.phase === 'over',
    );
    expect(free.seen).toContain('hops');
    expect(free.ride.lane).toBe(1);
    expect(free.lost()).toBe(0);
  });

  it('only lets somebody through below a beam who ducks', () => {
    const hit = tunnel([thing('beam', 20)]);
    hit.go(12, undefined, () => hit.ride.phase === 'over');
    expect(hit.seen).toContain('beam-hits');

    const low = tunnel([thing('beam', 20)]);
    low.go(12, beam, () => low.ride.phase === 'over');
    expect(low.lost()).toBe(0);
  });

  it('opens a gate for whoever strikes the signal before it', () => {
    const shut = tunnel([thing('gate', 32, 1, { before: 12 })]);
    shut.go(12, undefined, () => shut.ride.phase === 'over');
    expect(shut.seen).toContain('gate-hits');

    const open = tunnel([thing('gate', 32, 1, { before: 12 })]);
    open.go(
      12,
      (r, i) => {
        if (r.lane === 0) i.moveZ = 1;
        i.attack = Math.abs(20 - r.s) < 2;
      },
      () => open.ride.phase === 'over',
    );
    expect(open.seen).toContain('gate-opens');
    expect(open.lost()).toBe(0);
  });

  it('strikes wings in the air, and shakes off whoever has jumped on', () => {
    const { ride, seen, go, lost } = tunnel([thing('flyer', 16), thing('boarder', 26)]);
    go(12, holdOn, () => ride.phase === 'over');
    expect(seen).toContain('flyer-kills');
    expect(seen).toContain('boarder-kills');
    expect(lost()).toBe(0);

    const lazy = tunnel([thing('boarder', 10)]);
    lazy.go(12, undefined, () => lazy.ride.phase === 'over');
    expect(lazy.seen).toContain('boarder-bites');
    expect(lazy.lost()).toBeGreaterThan(0);
  });

  const straight = (more: Partial<RideLeg> = {}): RideLeg => ({
    path: [
      [10, 0],
      [50, 0],
    ],
    next: [],
    things: [],
    ...more,
  });

  it('takes the way of the side that somebody keeps to', () => {
    const { ride, go } = tunnel([], [straight(), straight()], [1, 2]);
    go(
      12,
      (r, i) => {
        if (r.lane > -1) i.moveZ = -1;
      },
      () => ride.leg > 0,
    );
    expect(ride.leg).toBe(1);
  });

  it('falls at the end of a broken line, costs a part of the health and comes back on the other way', () => {
    const { ride, seen, go, lost } = tunnel(
      [],
      [
        straight({
          path: [
            [10, 0],
            [30, 0],
          ],
          broken: true,
        }),
        straight(),
      ],
      [1, 2],
    );
    go(
      20,
      (r, i) => {
        if (r.leg === 0 && r.lane > -1) i.moveZ = -1;
      },
      () => ride.phase === 'over',
    );
    expect(seen).toEqual(expect.arrayContaining(['falls', 'returns', 'arrives']));
    expect(ride.leg).toBe(2);
    expect(lost()).toBeCloseTo(1000 * RIDE.hits.fall_share, -1);
  });

  it('is only caught by what rolls behind it after a crash', () => {
    const chased = [
      straight({
        chased: true,
        path: [
          [10, 0],
          [50, 0],
        ],
        things: [],
      }),
    ];
    const calm = tunnel([], chased, [1]);
    calm.go(20, undefined, () => calm.ride.phase === 'over');
    expect(calm.seen).toContain('chased');
    expect(calm.seen).not.toContain('crushed');
    expect(calm.lost()).toBe(0);
  });

  it('stands at its start again after a death, and is a quick way back once it has arrived', () => {
    const first = tunnel([thing('block', 12)]);
    first.go(2);
    first.ride.reset();
    expect(first.ride.phase).toBe('waits');
    expect(first.ride.s).toBe(0);
    expect(first.ride.things[0][0].gone).toBe(false);

    const again = tunnel([], [], [], ['cart']);
    again.go(1.5);
    expect(again.w.player.state).toBe('free');
    expect(Math.hypot(again.w.player.x - 52, again.w.player.z - 1)).toBeLessThan(1.5);
  });

  it('lets the hero drink without stopping', () => {
    const { w, go } = tunnel([]);
    w.player.health = 500;
    w.player.potions = 2;
    go(3, (_, i) => {
      i.potion = w.player.potions === 2;
    });
    expect(w.player.state).toBe('ride');
    expect(w.player.potions).toBe(1);
    expect(w.player.health).toBeGreaterThan(550);
  });
});

/** All levels of all stages in which somebody rides. */
const RIDES = [
  [1, 5],
  [2, 8],
  [3, 9],
  [5, 8],
] as const;

describe('every way on which somebody rides', () => {
  it.each(RIDES.flatMap(([layer, n]) => [1, 2, 3, 4].map((seed) => [layer, n, seed] as const)))(
    'can be ridden without a scratch, by somebody who is quick: layer %i, level %i, seed %i',
    (layer, n, seed) => {
      const level = openLevel(seed, layer, n);
      const realm = { ...level.realm, packs: [] };
      const w = enter({ ...level, realm, map: { ...level.map, realm } }, seed);
      expect(w.works.rides).toHaveLength(2);
      for (const ride of w.works.rides) {
        w.player.place(ride.x, ride.z);
        ride.use(w);
        const { health } = w.player;
        for (let t = 0; t < 60 && ride.phase !== 'over'; t += STEP) {
          const input = idleInput();
          if (w.player.state === 'ride') holdOn(ride, input);
          w.step(input);
        }
        expect([ride.id, ride.phase, health - w.player.health]).toEqual([ride.id, 'over', 0]);
      }
    },
  );
});
