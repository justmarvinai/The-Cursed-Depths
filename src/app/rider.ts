import { RIDE, RIDE_REACH } from '../content/works/numbers.ts';
import { dirX, dirZ } from '../shared/math.ts';
import type { PlayerInput } from '../sim/core/input.ts';
import type { Ride } from '../sim/works/ride.ts';

/** Seconds that a rider looks ahead. */
const LOOK = 1.9;

/** Steers a cart, a raft or a sled: the free lane, a bow under every beam, and a blow for whatever can be struck. */
export function holdOn(ride: Ride, input: PlayerInput): void {
  const { spot, speed, s, side } = ride;
  const far = Math.max(8, speed * LOOK);
  const cost = new Map<number, number>([-1, 0, 1].map((l) => [l, 0]));
  const add = (lane: number, c: number): void => {
    cost.set(lane, (cost.get(lane) ?? 0) + c);
  };
  // Where the way splits, one side may lead into nothing.
  const { next } = spot.legs[ride.leg];
  if (next.length > 1 && ride.line.length - s < far + 6) {
    if (spot.legs[next[0]].broken) add(-1, 900);
    if (spot.legs[next[1]].broken) add(1, 900);
    add(0, 700);
  }
  input.aimX = ride.x + dirX(ride.facing) * 3;
  input.aimZ = ride.z + dirZ(ride.facing) * 3;
  if (ride.rider !== null) input.attack = true;
  for (const m of ride.things[ride.leg]) {
    if (m.gone) continue;
    const ahead = m.spot.at - s;
    const { kind, lane } = m.spot;
    if (kind === 'gate') {
      if (m.open) continue;
      const target = ahead - m.spot.before;
      if (target > -1 && target < far) add(lane, -60);
      if (Math.abs(target) < RIDE_REACH.ahead) input.attack = true;
      continue;
    }
    if (ahead < -0.5 || ahead > far) continue;
    if (kind === 'beam') {
      if (ahead < speed * RIDE.duck.time * 0.6) input.dash = true;
    } else if (kind === 'block' || kind === 'fall') add(lane, 100 + (far - ahead) * 6);
    else if (kind === 'flyer') {
      add(lane, 8);
      if (ahead * (1 + RIDE.sees.flies) < RIDE_REACH.ahead) input.attack = true;
    } else if (kind === 'gold' || kind === 'crate') add(lane, -4);
  }
  const here = side / spot.span;
  let best = 0;
  let low = Number.POSITIVE_INFINITY;
  for (const [lane, c] of cost) {
    const all = c + Math.abs(lane - here) * 3;
    if (all < low) {
      low = all;
      best = lane;
    }
  }
  const way = best - (spot.rails ? ride.lane : here);
  if (Math.abs(way) < (spot.rails ? 0.5 : 0.08)) return;
  const push = Math.sign(way);
  // To the right of where it goes
  input.moveX = -dirZ(ride.facing) * push;
  input.moveZ = dirX(ride.facing) * push;
}
