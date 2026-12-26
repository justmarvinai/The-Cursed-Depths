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

/** Turns one answer after the other into things on the way. Between two of them there is always time to breathe. */
function strew(rng: Rng, beats: readonly Beat[], from: number, to: number, last: number): RideThing[] {
  const out: RideThing[] = [];
  const step = (to - from) / beats.length;
  let lane = last;
  /** Another lane than before, so that somebody who only holds on is always in the wrong place. */
  const other = (): number => rng.pick(LANES.filter((l) => l !== lane));
  beats.forEach((beat, i) => {
    const at = from + step * (i + 0.5) + rng.range(-0.8, 0.8);
    switch (beat) {
      case 'one':
        out.push({ kind: 'block', at, lane });
        lane = other();
        out.push({ kind: 'gold', at: at + 0.4, lane });
        break;
      case 'two': {
        const free = other();
        for (const l of LANES) if (l !== free) out.push({ kind: 'block', at, lane: l });
        lane = free;
        break;
      }
      case 'maze': {
        // Left, right, left: three walls with one gap each.
        for (let k = 0; k < 3; k++) {
          const free = k === 1 ? 0 : k === 0 ? lane || 1 : -(lane || 1);
          for (const l of LANES) if (l !== free) out.push({ kind: 'block', at: at + (k - 1) * 8.5, lane: l });
        }
        lane = -(lane || 1);
        break;
      }
      case 'low':
        out.push({ kind: 'beam', at, lane: 0 });
        break;
      case 'bats': {
        out.push({ kind: 'flyer', at: at - 1.4, lane });
        if (rng.chance(0.6)) out.push({ kind: 'flyer', at: at + 2.6, lane: other() });
        break;
      }
      case 'loot':
        lane = other();
        out.push({ kind: 'crate', at: at - 1.6, lane }, { kind: 'gold', at: at + 0.8, lane });
        out.push({ kind: 'gold', at: at + 2.6, lane }, { kind: 'crate', at: at + 1.6, lane: other() });
        break;
      case 'rain':
        out.push({ kind: 'fall', at: at - 3.6, lane }, { kind: 'fall', at: at + 3.6, lane: other() });
        break;
      case 'gate':
        lane = rng.pick([-1, 1]);
        out.push({ kind: 'gate', at: at + step * 0.42, before: step * 0.55, lane });
        break;
      case 'boarder':
        out.push({ kind: 'boarder', at: at - 2, lane: 0 });
        break;
    }
  });
  return out;
}

/** One long way there and back and there again, on something that does not stop. */
export function trip(c: Course, o: Trip): Chamber {
  const { rng } = c;
  const { w, row, half, span } = o;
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
      route(
        [
          [split, z[1]],
          [split - side * 1.25, z[1] + s],
          [-split + side * 1.25, z[1] + s],
          [-split, z[1]],
        ],
        7,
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
        ...strew(rng, a, 15, straight, 0),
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
        things: strew(rng, beats, 13, lost ? lengthOf(way) - 9 : rounds - 9, 0),
        ...(lost && { broken: true as const }),
      };
    }),
    {
      path: paths[3],
      next: [],
      things: strew(rng, b, last - (straight - 6), last - 13, 0),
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
    ...{ style: 'cart', rails: true, span: 2.15, speed: 10, half: 4.5, w: 50, row: 19, every: 13 },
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
    ...{ style: 'raft', rails: false, span: 2.7, speed: 8.6, half: 4.9, w: 50, row: 20, every: 13 },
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
    ...{ style: 'sled', rails: false, span: 2.7, speed: 11, half: 4.7, w: 50, row: 19, every: 14 },
    flies: 9.8,
    ...o,
    bed: (ways) => ({ ice: ways }),
  });

/** Nobody has ever seen the ground below this boat. */
export const crossing = (c: Course, o: More): Chamber =>
  trip(c, {
    ...{ style: 'ferry', rails: false, span: 2.8, speed: 7.8, half: 5.2, w: 50, row: 20.5, every: 12.5 },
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
