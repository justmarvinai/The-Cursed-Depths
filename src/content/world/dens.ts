import { angleOf, dirX, dirZ, smoothstep } from '../../shared/math.ts';
import { RailPath } from '../../shared/rail.ts';
import type { RoomField } from '../../sim/room/field.ts';
import { BREAKABLES } from '../breakables.ts';
import type { Carve, Den, GameMap, Realm, Spot, Track } from '../map.ts';
import type { PropPlacement, RoomLight } from '../rooms/types.ts';

/** Where the carts live: a short tunnel behind bars at each end of their track, and a dark chamber in the rock. */
const DEN = {
  /** Half the width of the tunnel, and half the size of the chamber at its end. */
  half: 1.62,
  chamber: { w: 2.3, d: 2 },
  /** Metres of rails behind the bars, and the rock that has to stay between a chamber and everything else. */
  size: [
    [5.4, 0.9],
    [4.8, 0.9],
    [4.2, 0.9],
    [3.6, 0.6],
  ],
  /** Metres that the rails may give up before they turn away. */
  back: [0, 0.8, 1.6, 2.4, 3.2, 4, 5, 6, 7, 8, 9.5, 11],
  /** Turns of the rails on their way in, in degrees, and the metres that a turn takes. */
  bend: [0, 14, -14, 28, -28, 42, -42, 56, -56, 70, -70, 84, -84],
  curve: 4.2,
  /** Metres of an old tunnel that may become a chamber as it is, and how deep it has to be in the end. */
  old: { most: 8.5, least: 2, deep: 4.2 },
  /** Free space around everything that somebody wants to reach, and around the rails. */
  apart: 2,
  clear: 1.45,
  /** Rock at the edge of the map. */
  edge: 5,
  /** Metres between two points of the way in. */
  step: 0.3,
  /** Metres that the rails may run through the open until they reach the rock. Far is only tried if near is not enough. */
  open: [4.2, 10.5],
} as const;
/** From the rails to the posts, and from the bars to the timber in front of them. */
const LAMP = { side: 1.5, ahead: 0.85, strength: 0.62 } as const;
const FRAME = { side: 1.72, ahead: 0.42, high: 3.02 } as const;
/** Half the width of the bars. */
const GAP = 1.85;
const RAD = Math.PI / 180;

/** All ways to end a track, the best first: straight on, long, and close to the old end. */
const PLANS = DEN.size
  .flatMap(([deep, wall]) => DEN.back.flatMap((back) => DEN.bend.map((bend) => ({ deep, wall, back, bend }))))
  .map((p) => ({ ...p, cost: 5.4 - p.deep + (0.9 - p.wall) * 2 + p.back * 0.5 + Math.abs(p.bend) / 20 }))
  .sort((a, b) => a.cost - b.cost);

export interface Dens {
  tracks: Track[];
  carve: Carve[];
  /** Timber and bars in front of the chambers. */
  props: PropPlacement[];
  /** What stood in the way: where it stands now, or nothing if it is gone. */
  moved: Map<PropPlacement, PropPlacement | null>;
  /** Lamps whose posts are gone. */
  dark: Set<RoomLight>;
  /** Lamps in front of the bars: whoever hears the rails has to see where the cart will come from. */
  lamps: RoomLight[];
}

/** What a chamber must not cut into. */
interface Precious {
  spots: Spot[];
  rooms: (readonly [number, number, number])[];
  /** Chambers that were dug before. */
  lines: Spot[][];
}

/** A way out of a track into the rock. */
interface Way {
  /** The track as it is now. */
  points: Spot[];
  /** All points from where the rails leave their old line. */
  line: Spot[];
  den: Den;
  carve: Carve[];
}

const far = ([ax, az]: Spot, [bx, bz]: Spot): number => Math.hypot(ax - bx, az - bz);
const nearest = (line: readonly Spot[], p: Spot): number => Math.min(...line.map((q) => far(q, p)));

function railOf(points: readonly Spot[]): RailPath {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += far(points[i], points[i - 1]);
  return new RailPath(points, Math.max(160, Math.ceil(length * 3)));
}

function preciousOf({ start }: GameMap, realm: Realm): Precious {
  const { camps, chests, keepsakes, traders, cracks, gates, sleepers, hollows } = realm;
  const { ores, forges, wonders, quests, door, back } = realm;
  const lists: readonly (readonly { x: number; z: number }[])[] = [
    ...[camps, chests, keepsakes, traders, cracks, gates, sleepers, hollows],
    ...[ores, forges, wonders, quests],
  ];
  const doors = [door, back].flatMap((d): Spot[] =>
    d ? [[d.x, d.z] as const, [d.x, d.z + 2] as const] : [],
  );
  const levers = gates.flatMap(({ lever }): Spot[] => (lever ? [[lever[0], lever[1]]] : []));
  return {
    spots: [
      ...[start, ...doors, ...levers],
      ...lists.flat().map(({ x, z }): Spot => [x, z]),
      ...quests.flatMap((q) => q.points),
    ],
    rooms: hollows.map(({ room }) => [room.x, room.z, room.r]),
    lines: [],
  };
}

/** The bars at the last metres of this track, if somebody has put them there by hand. */
function barsAt(points: readonly Spot[], props: readonly PropPlacement[]): PropPlacement | null {
  const rail = railOf(points);
  const at = { x: 0, z: 0, angle: 0 };
  for (const p of props) {
    if (p.kind !== 'bars') continue;
    for (let s = Math.max(0, rail.length - 4.5); s <= rail.length; s += 0.2) {
      rail.at(s, at);
      if (Math.hypot(at.x - p.x, at.z - p.z) < 1) return p;
    }
  }
  return null;
}

/** Is there only rock around the tunnel behind these bars? */
function closed(field: RoomField, [x0, z0]: Spot, { x: bx, z: bz, turn = 0 }: PropPlacement): boolean {
  const step = 0.4;
  const [nx, nz] = [dirX(turn * RAD), dirZ(turn * RAD)];
  const seen = new Set<string>();
  const queue: Spot[] = [[0, 0]];
  for (const [c, r] of queue) {
    const [x, z] = [x0 + c * step, z0 + r * step];
    const through = Math.abs((x - bx) * nx + (z - bz) * nz) < 0.45 && Math.hypot(x - bx, z - bz) < 3;
    if (seen.has(`${c},${r}`) || through || field.wallDistance(x, z) < 0.05) continue;
    seen.add(`${c},${r}`);
    if (seen.size > 360) return false;
    queue.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
  }
  return true;
}

/**
 * A line into the rock that turns by `bend` on its first metres. `from` is the first point where the bars have
 * rock on both sides.
 */
function lineInto(
  field: RoomField,
  [x0, z0]: Spot,
  angle: number,
  bend: number,
  deep: number,
  open: number,
): { line: Spot[]; from: number; turn: number } | null {
  const line: Spot[] = [[x0, z0]];
  let [x, z] = [x0, z0];
  let from = 0;
  let turn = 0;
  for (let i = 1; ; i++) {
    const a = angle + bend * RAD * smoothstep(0, DEN.curve, i * DEN.step);
    const [dx, dz] = [dirX(a), dirZ(a)];
    x += dx * DEN.step;
    z += dz * DEN.step;
    line.push([x, z]);
    if (from > 0) {
      if ((i - from) * DEN.step >= deep) return { line, from, turn };
    } else if ([-1.25, 0, 1.25].every((k) => field.wallDistance(x + dz * k, z - dx * k) < -0.35)) {
      from = i;
      turn = a / RAD;
    } else if (i * DEN.step > open) return null;
  }
}

/** Straight on into the rock behind the end of a track, or null if there is not enough of it. */
function beyond(field: RoomField, [x, z]: Spot, angle: number, length: number): Spot | null {
  const end: Spot = [x + dirX(angle) * length, z + dirZ(angle) * length];
  const around = DEN.half + DEN.size[3][1];
  const rock = [-1.4, -0.7, 0, 0.7, 1.4].every(
    (k) => field.wallDistance(end[0] + dirX(angle + k) * around, end[1] + dirZ(angle + k) * around) < 0,
  );
  return rock ? end : null;
}

/**
 * The old tunnel itself, if it is a dead end with nothing in it: then only the bars are missing. They hang as
 * close to the cave as possible. A short one is dug a little further.
 */
function shut(field: RoomField, points: readonly Spot[], { spots, lines }: Precious): Way | null {
  const rail = railOf(points);
  const at = { x: 0, z: 0, angle: 0 };
  const last = points[points.length - 1];
  const { most, least, deep } = DEN.old;
  for (let back = Math.min(most, rail.length / 3); back >= least; back -= DEN.step) {
    rail.at(rail.length - back, at);
    const { x, z, angle } = at;
    const beside = (k: number): number => field.wallDistance(x + dirZ(angle) * k, z - dirX(angle) * k);
    if (Math.max(beside(-GAP), beside(GAP)) > 0) continue;
    rail.at(rail.length, at);
    const end = back < deep ? beyond(field, last, at.angle, deep - back) : last;
    if (!end) return null;
    const line: Spot[] = [];
    for (let s = rail.length - back; s <= rail.length; s += DEN.step) {
      rail.at(s, at);
      line.push([at.x, at.z]);
    }
    line.push(end);
    const taken = lines.some((o) => o.some((p) => nearest(line, p) < DEN.half * 2 + 0.4));
    if (taken || spots.some((p) => nearest(line, p) < DEN.apart)) return null;
    const den: Den = { x, z, turn: angle / RAD, end };
    if (!closed(field, last, { kind: 'bars', ...den })) continue;
    // Old tunnels are narrow here and there. A cart must not scrape along the rock.
    const past: Spot = [end[0] + dirX(at.angle) * 0.6, end[1] + dirZ(at.angle) * 0.6];
    const wide: Carve = {
      kind: 'path',
      points: [...line.filter((_, i) => i % 2 === 0), past],
      half: DEN.half,
    };
    return { points: end === last ? [...points] : [...points, end], line, den, carve: [wide] };
  }
  return null;
}

/** Is there enough rock around this way in, and nothing that somebody wants to reach? */
function fits(
  field: RoomField,
  [x1, z1, x2, z2]: GameMap['bounds'],
  { line, from }: { line: Spot[]; from: number },
  wall: number,
  { spots, rooms, lines }: Precious,
): boolean {
  const { half, chamber, step, edge } = DEN;
  const inside = line.slice(from);
  const thick = inside.every(([x, z], i) => {
    // The first metres lie beside the old tunnel. After that the rock has to be thick.
    const need = Math.min(half + wall, i * step * 0.8);
    const near = x < x1 + edge || x > x2 - edge || z < z1 + edge || z > z2 - edge;
    return !near && field.wallDistance(x, z) < -need;
  });
  return (
    thick &&
    field.wallDistance(...line[line.length - 1]) < 0.2 - chamber.d - wall &&
    spots.every((p) => nearest(line, p) > DEN.apart) &&
    rooms.every(([x, z, r]) => nearest(line, [x, z]) > r + chamber.w + wall) &&
    lines.every((o) => o.every((p) => nearest(inside, p) > chamber.d * 2 + wall))
  );
}

/** The points of a track up to this many metres. */
function upTo(rail: RailPath, points: readonly Spot[], end: number): Spot[] {
  const last = rail.points.length - 1;
  return points.filter((p, i) => {
    let best = 0;
    rail.points.forEach((q, k) => {
      const now = rail.points[best];
      if (far([q.x, q.z], p) < far([now.x, now.z], p)) best = k;
    });
    return i === 0 || (best / last) * rail.length < end;
  });
}

/** Looks for a place in the rock where the last metres of a track can disappear. */
function dig(field: RoomField, map: GameMap, points: readonly Spot[], precious: Precious): Way | null {
  const rail = railOf(points);
  const at = { x: 0, z: 0, angle: 0 };
  for (const open of DEN.open)
    for (const { deep, wall, back, bend } of PLANS) {
      if (back > rail.length / 2 - 3) continue;
      rail.at(rail.length - back, at);
      const leave: Spot = [at.x, at.z];
      const way = lineInto(field, leave, at.angle, bend, deep, open);
      if (!way || !fits(field, map.bounds, way, wall, precious)) continue;
      const { line, from, turn } = way;
      const end = line[line.length - 1];
      const [x, z] = line[from];
      const every = (n: number): Spot[] =>
        line.filter((_, i) => i > 0 && (i % n === 0 || i === line.length - 1));
      return {
        points: [
          ...(back > 0 ? [...upTo(rail, points, rail.length - back - 1.2), leave] : points),
          ...every(6),
        ],
        line,
        den: { x, z, turn, end },
        carve: [
          { kind: 'path', points: [leave, ...every(2)], half: DEN.half },
          {
            kind: 'oval',
            x: end[0],
            z: end[1],
            ...DEN.chamber,
            turn: angleOf(end[0] - x, end[1] - z) / RAD - 90,
          },
        ],
      };
    }
  return null;
}

/** Posts, a beam and the bars. The model of the bars moves with the carts, so it stands exactly on the rails. */
function timber({ x, z, turn }: Den, old: readonly PropPlacement[]): PropPlacement[] {
  const [dx, dz] = [dirX(turn * RAD), dirZ(turn * RAD)];
  const [px, pz] = [x - dx * FRAME.ahead, z - dz * FRAME.ahead];
  const { side, high } = FRAME;
  // Some tunnels have their frame already.
  if (old.some((p) => p.kind === 'beam' && Math.hypot(p.x - px, p.z - pz) < 1.6))
    return [{ kind: 'bars', x, z, turn }];
  return [
    { kind: 'post', x: px + dz * side, z: pz - dx * side },
    { kind: 'post', x: px - dz * side, z: pz + dx * side },
    { kind: 'beam', x: px, y: high, z: pz, turn, stretch: [1.06, 1, 1] },
    { kind: 'bars', x, z, turn },
  ];
}

/** A lamp at one of the two posts, unless there is light already or something that saved games count. */
function lampAt({ x, z, turn }: Den, { lights, props }: GameMap, { dark, moved }: Dens): RoomLight[] {
  const [dx, dz] = [dirX(turn * RAD), dirZ(turn * RAD)];
  if (lights.some((l) => l.kind === 'lantern' && !dark.has(l) && Math.hypot(l.x - x, l.z - z) < 3.4))
    return [];
  for (const side of [1, -1]) {
    const [lx, lz] = [
      x - dx * LAMP.ahead + dz * side * LAMP.side,
      z - dz * LAMP.ahead - dx * side * LAMP.side,
    ];
    const beside = props.some((p) => {
      const now = moved.get(p) === undefined ? p : moved.get(p);
      return now && BREAKABLES[now.kind] && Math.hypot(now.x - lx, now.z - lz) < 0.85;
    });
    if (!beside) return [{ kind: 'lantern', x: lx, y: 2.3, z: lz, strength: LAMP.strength }];
  }
  return [];
}

/** Puts everything aside that stands where the rails go now. */
function clear({ line }: Way, map: GameMap, out: Dens): void {
  const gone: PropPlacement[] = [];
  const drop = (p: PropPlacement): void => {
    out.moved.set(p, null);
    gone.push(p);
  };
  const inWay = (p: PropPlacement): boolean =>
    nearest(line, [p.x, p.z]) < ((p.y ?? 0) > 0.6 ? 2.1 : DEN.clear);
  for (const p of map.props) {
    const { x, y = 0, z, kind } = p;
    if (out.moved.has(p) || y > 1.6 || kind === 'beam' || kind === 'brace' || !inWay(p)) continue;
    if (!BREAKABLES[kind]) {
      drop(p);
      continue;
    }
    // Saved games count these things. So they are never taken away, only put aside.
    const i = line.reduce((best, q, k) => (far(q, [x, z]) < far(line[best], [x, z]) ? k : best), 0);
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const [nx, nz] = [(b[1] - a[1]) / far(a, b), -(b[0] - a[0]) / far(a, b)];
    const side = (x - line[i][0]) * nx + (z - line[i][1]) * nz >= 0 ? 1 : -1;
    const spots = [side, -side].flatMap((k) =>
      [0.35, 0.9, 1.5].map((more): Spot => {
        const by = k * (DEN.clear + more);
        return [line[i][0] + nx * by, line[i][1] + nz * by];
      }),
    );
    // Beside a lamp it would not be counted.
    const lit = (at: Spot): boolean => [...map.lights, ...out.lamps].some((l) => far([l.x, l.z], at) < 0.8);
    const to = spots.find((at) => !lit(at)) ?? spots[0];
    out.moved.set(p, { ...p, x: to[0], z: to[1] });
  }
  for (const l of map.lights) {
    if (
      nearest(line, [l.x, l.z]) > 1.5 &&
      !gone.some((p) => p.kind === 'post' && Math.hypot(p.x - l.x, p.z - l.z) < 1)
    )
      continue;
    out.dark.add(l);
    // Beside a lamp nothing can be broken, so nobody has counted it. That has to stay so.
    for (const p of map.props)
      if (BREAKABLES[p.kind] && !out.moved.has(p) && Math.hypot(p.x - l.x, p.z - l.z) < 0.75) drop(p);
  }
  // A beam needs both of its posts.
  const posts = gone.filter((p) => p.kind === 'post');
  for (const p of map.props) {
    if ((p.kind !== 'beam' && p.kind !== 'brace') || out.moved.has(p)) continue;
    const a = (p.turn ?? 0) * RAD;
    const reach = p.kind === 'beam' ? 1.6 * (p.stretch?.[0] ?? 1) : 0.6;
    const lies = (o: PropPlacement): boolean =>
      [-1, 1].some(
        (k) => Math.hypot(p.x + Math.cos(a) * reach * k - o.x, p.z - Math.sin(a) * reach * k - o.z) < 0.7,
      );
    if (posts.some(lies)) drop(p);
  }
}

/** Bars that were put up by hand, with nothing but rock behind them. */
export function barred(track: Track, props: readonly PropPlacement[]): Track {
  const { points } = track;
  const dens = [[...points].reverse(), points].map((line): Den | null => {
    const bars = barsAt(line, props);
    return bars && { x: bars.x, z: bars.z, turn: bars.turn ?? 0, end: line[line.length - 1] };
  });
  return { ...track, dens: [dens[0], dens[1]] };
}

/**
 * Both ends of every track disappear in the rock. All of this happens after a level is finished: a saved game
 * keeps its level, only the ends of the rails are new.
 */
export function digDens(map: GameMap, realm: Realm, field: RoomField): Dens {
  const out: Dens = { tracks: [], carve: [], props: [], moved: new Map(), dark: new Set(), lamps: [] };
  const precious = preciousOf(map, realm);
  for (const track of map.tracks) {
    if (track.ride) {
      out.tracks.push(track);
      continue;
    }
    let { points } = track;
    const dens: (Den | null)[] = [];
    // First the end of the line, then its beginning.
    for (let i = 0; i < 2; i++) {
      const end = points[points.length - 1];
      const bars = barsAt(points, map.props);
      const parked = map.props.some((p) => p.kind === 'mineCart' && !p.tilt && far([p.x, p.z], end) < 3);
      if (!track.carts && parked) {
        // Here somebody has loaded the carts. The line begins in the open.
        dens.push(null);
      } else if (bars && closed(field, end, bars)) {
        dens.push({ x: bars.x, z: bars.z, turn: bars.turn ?? 0, end });
      } else {
        const way = shut(field, points, precious) ?? dig(field, map, points, precious);
        if (way) {
          if (bars) out.moved.set(bars, null);
          points = way.points;
          precious.lines.push(way.line);
          out.carve.push(...way.carve);
          out.props.push(...timber(way.den, map.props));
          clear(way, map, out);
          out.lamps.push(...lampAt(way.den, map, out));
        }
        dens.push(way?.den ?? null);
      }
      points = [...points].reverse();
    }
    out.tracks.push({ ...track, points, dens: [dens[1], dens[0]] });
  }
  return out;
}
