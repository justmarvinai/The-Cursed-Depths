import type { Rng } from '../../../shared/rng.ts';
import type { Carve, Spot, Track } from '../../map.ts';
import type { RideLeg, RideSign, RideSpot, RideThing } from '../../works/types.ts';
import { box, oval, type PlacePlan, way } from '../../world/plan.ts';
import { type Chamber, type Course, go, task } from '../chamber.ts';

/** What waits on the way. Each of them asks for one answer. */
export type Beat = 'one' | 'two' | 'low' | 'bats' | 'loot' | 'rain' | 'gate' | 'boarder' | 'maze';

export interface Trip {
  style: RideSpot['style'];
  rails: boolean;
  span: number;
  speed: number;
  /** Half of the width of the tunnel. */
  half: number;
  /** Half of the length of a row, and metres between two rows. */
  w: number;
  row: number;
  /** What comes, row by row. The second row splits in the middle: what lies on its two sides. */
  beats: readonly [readonly Beat[], readonly [readonly Beat[], readonly Beat[]], readonly Beat[]];
  fork: readonly [RideSign, RideSign];
  /** Something large rolls behind on the last stretch. */
  chased?: boolean;
  /** Metres between two answers. */
  every: number;
  /** What the ground under the way is made of. `ways`: the way itself, `ends`: where it breaks off. */
  bed: (ways: readonly Carve[], ends: readonly Spot[]) => Partial<PlacePlan>;
  /** Metres that it flies over the crevices behind the start and in front of the end. */
  flies?: number;
}

/** Places on a way every metre or so, with round corners. */
export function route(corners: readonly Spot[], radius: number): Spot[] {
  const out: Spot[] = [corners[0]];
  const line = (to: Spot): void => {
    const [x, z] = out[out.length - 1];
    const l = Math.hypot(to[0] - x, to[1] - z);
    const n = Math.max(1, Math.round(l / 1.6));
    if (l > 0.05)
      for (let i = 1; i <= n; i++) out.push([x + ((to[0] - x) * i) / n, z + ((to[1] - z) * i) / n]);
  };
  for (let i = 1; i < corners.length - 1; i++) {
    const [[ax, az], [bx, bz], [cx, cz]] = [corners[i - 1], corners[i], corners[i + 1]];
    const [la, lc] = [Math.hypot(ax - bx, az - bz), Math.hypot(cx - bx, cz - bz)];
    const r = Math.min(radius, la * 0.499, lc * 0.499);
    const from: Spot = [bx + ((ax - bx) / la) * r, bz + ((az - bz) / la) * r];
    const to: Spot = [bx + ((cx - bx) / lc) * r, bz + ((cz - bz) / lc) * r];
    line(from);
    for (let k = 1; k <= 10; k++) {
      const t = k / 10;
      const [p, q, s] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      out.push([from[0] * p + bx * q + to[0] * s, from[1] * p + bz * q + to[1] * s]);
    }
  }
  line(corners[corners.length - 1]);
  return out;
}

/** Both ends of a way swing softly into the line that it leaves and comes back to. */
function ease(path: readonly Spot[], [dx, dz]: Spot): Spot[] {
  /** From a to b, with these two directions. */
  const swing = (a: Spot, b: Spot, [ax, az]: Spot, [bx, bz]: Spot): Spot[] =>
    Array.from({ length: 7 }, (_, i) => {
      const t = (i + 1) / 8;
      const [h1, h2, h3] = [t ** 3 - 2 * t * t + t, 3 * t * t - 2 * t ** 3, t ** 3 - t * t];
      return [a[0] + (b[0] - a[0]) * h2 + ax * h1 + bx * h3, a[1] + (b[1] - a[1]) * h2 + az * h1 + bz * h3];
    });
  const way = (i: number): number => Math.atan2(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
  const straight = (i: number, k: number): boolean => Math.abs(way(i) - way(k)) < 0.01;
  // The whole straight piece at either end takes part.
  let from = 1;
  let to = path.length - 2;
  while (from < to && straight(0, from)) from++;
  while (to > from && straight(path.length - 2, to - 1)) to--;
  const [a, b, c, d] = [path[0], path[from], path[to], path[path.length - 1]];
  const [first, last] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - c[0], d[1] - c[1])];
  return [
    a,
    ...swing(a, b, [dx * first, dz * first], [b[0] - a[0], b[1] - a[1]]),
    ...path.slice(from, to + 1),
    ...swing(c, d, [d[0] - c[0], d[1] - c[1]], [dx * last, dz * last]),
    d,
  ];
}

const lengthOf = (path: readonly Spot[]): number =>
  path.reduce((n, p, i) => (i === 0 ? 0 : n + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])), 0);

/** The same way, a few metres to the right. */
const beside = (path: readonly Spot[], side: number): Spot[] =>
  path.map(([x, z], i) => {
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - ((b[1] - a[1]) / l) * side, z + ((b[0] - a[0]) / l) * side];
  });

const LANES = [-1, 0, 1] as const;

/** One line across the way: what stands in it, and where somebody gets through. */
interface Row {
  /** Metres that it needs behind the row before. */
  need: number;
  free: readonly number[];
  things: readonly (RideThing & { at: number })[];
}

/** How fast somebody goes, and seconds from one track to the next. */
interface Pace {
  speed: number;
  track: number;
}
const paceOf = ({ speed, rails }: Pick<Trip, 'speed' | 'rails'>): Pace => ({
  speed,
  track: rails ? 0.31 : 0.46,
});

/** Metres that somebody needs to see it, to decide, and to get over so many tracks. */
const room = ({ speed, track }: Pace, tracks: number): number => speed * (0.3 + track * tracks) + 1.6;

/** The rows of all these beats, one behind the other. Whoever is quick gets through every one of them unharmed. */
function rows(rng: Rng, beats: readonly Beat[], first: number, speed: Pace): Row[] {
  const out: Row[] = [];
  // Where somebody may be when the next one comes.
  let maybe: readonly number[] = [first];
  let lane = first;
  const other = (): number => rng.pick(LANES.filter((l) => l !== lane));
  const add = (things: Row['things'], free: readonly number[] = LANES, more = 0): void => {
    const away = Math.max(...maybe.map((a) => Math.min(...free.map((f) => Math.abs(a - f)))));
    // Whatever still lies behind the last line does not count as room.
    const tail = Math.max(0, ...(out[out.length - 1]?.things ?? []).map((t) => t.at));
    out.push({ need: room(speed, away) + more + tail, free, things });
    maybe = free;
  };
  const wall = (open: number): void =>
    add(
      LANES.filter((l) => l !== open).map((l) => ({ kind: 'block', at: 0, lane: l })),
      [open],
    );
  for (const beat of beats)
    switch (beat) {
      case 'one': {
        const shut = lane;
        lane = other();
        const free = LANES.filter((l) => l !== shut);
        add(
          [
            { kind: 'block', at: 0, lane: shut },
            { kind: 'gold', at: 0.4, lane },
          ],
          free,
        );
        break;
      }
      case 'two':
        lane = other();
        wall(lane);
        break;
      case 'maze': {
        // Left, middle, right: three walls with one gap each.
        const from = lane || 1;
        for (const open of [from, 0, -from]) wall(open);
        lane = -from;
        break;
      }
      case 'low':
        add([{ kind: 'beam', at: 0, lane: 0 }]);
        break;
      case 'bats': {
        const things: Row['things'][number][] = [{ kind: 'flyer', at: -1.4, lane }];
        if (rng.chance(0.6)) things.push({ kind: 'flyer', at: 2.6, lane: other() });
        add(things, LANES, 1.5);
        break;
      }
      case 'loot': {
        lane = other();
        add(
          [
            { kind: 'crate', at: -1.6, lane },
            { kind: 'gold', at: 0.8, lane },
            { kind: 'gold', at: 2.6, lane },
            { kind: 'crate', at: 1.6, lane: other() },
          ],
          LANES,
          2,
        );
        break;
      }
      case 'rain':
        for (let i = 0; i < 2; i++) {
          const under = lane;
          add(
            [{ kind: 'fall', at: 0, lane: under }],
            LANES.filter((l) => l !== under),
          );
          lane = other();
        }
        break;
      case 'gate': {
        lane = rng.pick([-1, 1]);
        const before = room(speed, 0) + 3;
        add([{ kind: 'gate', at: 0, before, lane }], LANES, before + room(speed, 2) - room(speed, 0));
        break;
      }
      case 'boarder':
        add([{ kind: 'boarder', at: -2, lane: 0 }], LANES, 3);
        break;
    }
  return out;
}

/** What comes when a stretch is longer than its answers. */
const FILL = ['two', 'low', 'one', 'two', 'low', 'maze', 'rain', 'two', 'low', 'loot'] as const;

/** Turns one answer after the other into things on the way. What does not fit any more is left out. */
function strew(
  rng: Rng,
  beats: readonly Beat[],
  from: number,
  to: number,
  last: number,
  speed: Pace,
): RideThing[] {
  let list = rows(rng, beats, last, speed);
  const long = (): number => list.reduce((n, r, i) => (i === 0 ? n : n + r.need), 0);
  // The way is never empty for long. Whatever else comes, the wish list comes first.
  const more = [...beats];
  while (long() < (to - from) * 0.88 && more.length < 24) {
    more.push(rng.pick(FILL));
    list = rows(rng, more, last, speed);
  }
  while (list.length > 1 && long() > to - from) list = list.slice(0, -1);
  // Whatever is left over is shared by all, so that nothing comes like the beat of a drum.
  const spare = (to - from - long()) / list.length;
  let at = from + spare * rng.range(0.2, 0.7);
  return list.flatMap(({ need, things }, i) => {
    if (i > 0) at += need + spare * rng.range(0.75, 1);
    const here = at;
    return things.map((t) => ({ ...t, at: here + t.at }));
  });
}

/** One long way there and back and there again, on something that does not stop. */
export function trip(c: Course, o: Trip): Chamber {
  const { rng } = c;
  const { w, row, half, span } = o;
  const pace = paceOf(o);
  const z = [-row, 0, row];
  const turn = row / 2;
  const [start, end] = [-w + 8, w - 8];
  const split = w * 0.42;
  const side = half + 3;
  const near = w - half - 1.5;
  const paths: Spot[][] = [
    route(
      [
        [start, z[0]],
        [near, z[0]],
        [near, z[1]],
        [split, z[1]],
      ],
      turn * 0.98,
    ),
    ...[-side, side].map((s) =>
      ease(
        route(
          [
            [split, z[1]],
            [split - side * 1.25, z[1] + s],
            [-split + side * 1.25, z[1] + s],
            [-split, z[1]],
          ],
          7,
        ),
        [-1, 0],
      ),
    ),
    route(
      [
        [-split, z[1]],
        [-near, z[1]],
        [-near, z[2]],
        [end, z[2]],
      ],
      turn * 0.98,
    ),
  ];
  const [first, , , last] = paths.map(lengthOf);
  const straight = near - turn - start;
  const [a, [north, south], b] = o.beats;
  const rounds = lengthOf(paths[1]);
  // Heading west, the north is on the right.
  const [right, left] = o.fork;
  const legs: RideLeg[] = [
    {
      path: paths[0],
      next: [2, 1],
      things: [
        ...strew(rng, a, o.flies ? 24 : 18, straight, 0, pace),
        { kind: 'sign', at: first - 1, lane: 0, left, right },
        // Whoever stays in the middle meets the rock between the two ways.
        { kind: 'block', at: first - 0.6, lane: 0 },
      ],
    },
    ...[north, south].map((beats, i): RideLeg => {
      const lost = o.fork[i] === 'end';
      const way = lost ? paths[1 + i].slice(0, Math.floor(paths[1 + i].length * 0.55)) : paths[1 + i];
      return {
        path: way,
        next: lost ? [] : [3],
        things: strew(rng, beats, 13, lost ? lengthOf(way) - 9 : rounds - 9, 0, pace),
        ...(lost && { broken: true as const }),
      };
    }),
    {
      path: paths[3],
      next: [],
      things: strew(rng, b, last - (straight - 6), last - 13 - (o.flies ? 4 : 0), 0, pace),
      ...(o.chased && { chased: true as const }),
    },
  ];
  const id = c.id('ride');
  const from: Spot = o.rails ? [start - 1.2, z[0] + 2.8] : [start - 2.9, z[0]];
  const to: Spot = [end + (o.rails ? 2.6 : 3.4), z[2] - (o.rails ? 0.6 : 0)];
  if (o.flies) {
    legs[0] = { ...legs[0], things: [...legs[0].things, { kind: 'leap', at: 4.1, lane: 0, long: o.flies }] };
    legs[3] = {
      ...legs[3],
      things: [...legs[3].things, { kind: 'leap', at: last - 13.9, lane: 0, long: o.flies }],
    };
  }
  const ride: RideSpot = {
    kind: 'ride',
    id,
    ...{ x: start, z: z[0], style: o.style, rails: o.rails, span, speed: o.speed, from, to, legs },
  };
  const tracks: Track[] = !o.rails
    ? []
    : legs.flatMap((l) =>
        LANES.map((lane) => ({ points: beside(l.path, lane * span), ride: true as const })),
      );
  const ways = legs.map((l) => way(half - 0.5, ...thin(l.path)));
  const ends = legs.flatMap((l) => (l.broken ? [l.path[l.path.length - 1]] : []));
  const bed = o.bed(ways, ends);
  const shuts = o.rails || o.flies !== undefined;
  const carve: Carve[] = [
    oval(start - 1.5, z[0], 6.4, half + 1.4),
    oval(end + 1.5, z[2], 6.4, half + 1.4),
    way(2.4, [-w, z[0]], [start - 2, z[0]]),
    way(2.4, [w, z[2]], [end + 2, z[2]]),
    ...legs.map((l) => way(half, ...thin(l.path))),
    ...(bed.carve ?? []),
  ];
  return {
    ...{ w, d: row + half + 1.5, in: z[0], out: z[2] },
    plan: {
      ...bed,
      carve,
      tracks,
      chasm: [
        ...(shuts ? [...gaps(start + 4.6, z[0], half), ...gaps(end - 13.4, z[2], half)] : []),
        // The end of a broken way
        ...ends.map(([x, y]) => oval(x, y, half + 0.6, half + 0.6)),
        ...(bed.chasm ?? []),
      ],
      works: {
        ...bed.works,
        parts: [ride],
        tasks: [task(c, 'ride', id, to[0], to[1])],
        guide: [...go(from), { ride: id }, ...go([w - 1, z[2]])],
      },
    },
  };
}

/** Straight stretches need no points in between. */
const thin = (path: readonly Spot[]): Spot[] =>
  path.filter((p, i) => {
    if (i === 0 || i === path.length - 1) return true;
    const [a, b] = [path[i - 1], path[i + 1]];
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-3;
  });

/** Nobody gets into the tunnel on foot. */
const gaps = (x: number, z: number, half: number): Carve[] => [box(x + 4.4, z, 4.4, half + 0.9)];

/** Three rails through the dark. */
export const railway = (c: Course, o: More): Chamber =>
  trip(c, {
    ...{ style: 'cart', rails: true, span: 2.15, speed: 11, half: 4.5, w: 50, row: 19, every: 13 },
    ...o,
    bed: () => ({
      // In the middle of the first and of the last row the floor is missing.
      chasm: [box(c.rng.range(-8, 2), -19, 11, 5.6), box(c.rng.range(-6, 6), 19, 9, 5.6)],
    }),
  });

type More = Pick<Trip, 'beats' | 'fork'> & Partial<Pick<Trip, 'chased' | 'every' | 'speed'>>;

/** Down a wild river, on a few logs. It goes wherever somebody leans. */
export const river = (c: Course, o: More): Chamber =>
  trip(c, {
    ...{ style: 'raft', rails: false, span: 2.7, speed: 9.6, half: 4.9, w: 50, row: 20, every: 13 },
    ...o,
    bed: (ways) => ({
      works: {
        basins: [{ id: c.id('river'), shape: [...cut(ways)], depth: 2.3, slope: 1.35, rapid: true }],
      },
    }),
  });

/** Down through a glacier. In the ice nothing brakes. */
export const slide = (c: Course, o: More): Chamber =>
  trip(c, {
    ...{ style: 'sled', rails: false, span: 2.7, speed: 12.2, half: 4.7, w: 50, row: 19, every: 14 },
    flies: 9.8,
    ...o,
    bed: (ways) => ({ ice: ways }),
  });

/** Nobody has ever seen the ground below this boat. */
export const crossing = (c: Course, o: More): Chamber =>
  trip(c, {
    ...{ style: 'ferry', rails: false, span: 2.8, speed: 8.8, half: 5.2, w: 50, row: 20.5, every: 12.5 },
    ...o,
    bed: (ways) => ({ chasm: cut(ways) }),
  });

/** The way begins and ends at a straight quay. */
function cut(ways: readonly Carve[]): Carve[] {
  return ways.map((l, i) => {
    if (l.kind !== 'path' || (i > 0 && i < ways.length - 1)) return l;
    const points = [...l.points];
    const n = i === 0 ? 0 : points.length - 1;
    // Its round end would lie below the feet of whoever waits there.
    points[n] = [points[n][0] + (i === 0 ? 2.6 : -2.4), points[n][1]];
    return { ...l, points };
  });
}
