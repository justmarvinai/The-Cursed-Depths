import { RIDE, RIDE_REACH } from '../content/works/numbers.ts';
import { dirX, dirZ } from '../shared/math.ts';
import type { PlayerInput } from '../sim/core/input.ts';
import type { Ride } from '../sim/works/ride.ts';

/** Seconds that a rider looks ahead. */
const LOOK = 2.6;
const LANES = [-1, 0, 1] as const;
/** What a rider thinks of a place: a rock, wings in the face, the signal of a gate, gold. */
const COST = { rock: 500, wings: 8, signal: -60, gold: -4 } as const;

/** One line across the way, and what it costs to be on the left, in the middle and on the right of it. */
interface Line {
  ahead: number;
  cost: [number, number, number];
}

/** Everything ahead that asks for a side, the nearest first. */
function linesOf(ride: Ride, far: number): Line[] {
  const { spot, s } = ride;
  const out: Line[] = [];
  const add = (ahead: number, lane: number, cost: number): void => {
    let line = out.find((o) => Math.abs(o.ahead - ahead) < 0.8);
    if (!line) {
      line = { ahead, cost: [0, 0, 0] };
      out.push(line);
    }
    line.cost[lane + 1] += cost;
  };
  for (const m of ride.things[ride.leg]) {
    if (m.gone) continue;
    const ahead = m.spot.at - s;
    const { kind, lane } = m.spot;
    if (kind === 'gate') {
      if (!m.open && ahead - m.spot.before > -1) add(ahead - m.spot.before, lane, COST.signal);
    } else if (ahead < -1 || ahead > far) continue;
    else if (kind === 'block' || kind === 'fall') add(ahead, lane, COST.rock);
    else if (kind === 'flyer') add(ahead / (1 + RIDE.sees.flies), lane, COST.wings);
    else if (kind === 'gold' || kind === 'crate') add(ahead, lane, COST.gold);
  }
  // Where the way splits, one side may lead into nothing, and the middle ends at a rock.
  const { next } = spot.legs[ride.leg];
  const end = ride.line.length - s;
  if (next.length > 1 && end < far + 6) {
    add(end, 0, COST.rock);
    if (spot.legs[next[0]].broken) add(end, -1, COST.rock * 2);
    if (spot.legs[next[1]].broken) add(end, 1, COST.rock * 2);
  }
  // Whatever only shines is over as soon as it has been passed.
  return out
    .filter((o) => o.ahead < far + 6 && (o.ahead > 0 || o.cost.some((k) => k > COST.wings)))
    .sort((a, b) => a.ahead - b.ahead);
}

/** The best side for the next line, by somebody who already thinks of all the others behind it. */
function choose(ride: Ride, here: number, far: number): number {
  const { rails } = ride.spot;
  const speed = Math.max(ride.speed, 5);
  const each = rails ? RIDE.hop.again : ride.spot.span / RIDE.free.speed;
  let all = LANES.map((lane) => ({ first: lane as number, cost: 0, lane: here }));
  let at = 0;
  linesOf(ride, far).forEach((line, i) => {
    all = LANES.map((lane) => {
      let best = { first: lane as number, cost: Number.POSITIVE_INFINITY, lane: lane as number };
      // The first line is reached from wherever the vehicle is right now.
      for (const from of i === 0 ? all.slice(0, 1) : all) {
        const way = Math.abs(lane - from.lane);
        const time = (line.ahead - at - (i === 0 ? 1.1 : 2.1)) / speed;
        // Whoever is still on the way when the line comes meets whatever stands in between.
        const late = way > 0.1 && time < way * each;
        const between = LANES.filter(
          (l) => l >= Math.min(from.lane, lane) - 0.6 && l <= Math.max(from.lane, lane) + 0.6,
        );
        const risk = late ? Math.max(0, ...between.map((l) => line.cost[l + 1])) : 0;
        // Better soon than late.
        const cost = from.cost + way * (1 + i * 0.02) + risk;
        if (cost < best.cost) best = { first: i === 0 ? lane : from.first, cost, lane };
      }
      return { ...best, cost: best.cost + line.cost[lane + 1] };
    });
    at = line.ahead;
  });
  return all.reduce((a, b) => (b.cost < a.cost ? b : a)).first;
}

/** Steers a cart, a raft or a sled: the free lane, a bow under every beam, and a blow for whatever can be struck. */
export function holdOn(ride: Ride, input: PlayerInput): void {
  const { spot, speed, s, side } = ride;
  const far = Math.max(8, speed * LOOK);
  input.aimX = ride.x + dirX(ride.facing) * 3;
  input.aimZ = ride.z + dirZ(ride.facing) * 3;
  if (ride.rider !== null) input.attack = true;
  for (const m of ride.things[ride.leg]) {
    if (m.gone) continue;
    const ahead = m.spot.at - s;
    const { kind } = m.spot;
    if (kind === 'gate') {
      if (!m.open && Math.abs(ahead - m.spot.before) < RIDE_REACH.ahead) input.attack = true;
    } else if (kind === 'beam') {
      if (ahead > -0.5 && ahead < speed * RIDE.duck.time * 0.6) input.dash = true;
    } else if (kind === 'flyer') {
      if (ahead > -0.5 && ahead * (1 + RIDE.sees.flies) < RIDE_REACH.ahead) input.attack = true;
    }
  }
  const here = spot.rails ? ride.lane : side / spot.span;
  // Without rails it glides on for a while, and whoever knows that lets go in time.
  const glides = spot.rails ? 0 : (ride.drift * Math.abs(ride.drift)) / (2 * RIDE.free.pull * spot.span);
  const way = choose(ride, here, far) - here - glides;
  if (Math.abs(way) < (spot.rails ? 0.5 : 0.08)) return;
  const push = Math.sign(way);
  // To the right of where it goes
  input.moveX = -dirZ(ride.facing) * push;
  input.moveZ = dirX(ride.facing) * push;
}
