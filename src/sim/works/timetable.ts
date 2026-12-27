import type { Spot } from '../../content/map.ts';
import type { SpotOf } from '../../content/works/types.ts';

/** A platform starts and stops softly: at the stop it has this share of its speed, and more with each metre. */
const SOFT = { least: 0.3, more: 1.6 };
/** Metres until it is as fast as it can be. */
const RAMP = (1 - SOFT.least) / SOFT.more;

interface Leg {
  from: Spot;
  to: Spot;
  length: number;
  /** Seconds on the way, and when it sets out. */
  takes: number;
  starts: number;
}

/** Seconds for the first `s` metres after a stop, not longer than the ramp. */
const rampTime = (s: number, speed: number): number =>
  Math.log(1 + (SOFT.more * s) / SOFT.least) / (SOFT.more * speed);

/**
 * Where a platform is at which second. It is calculated from the time and not added up step by step: two platforms
 * that meet would drift apart otherwise, and after five minutes nobody could step from one to the other any more.
 */
export class Timetable {
  readonly round: number;
  private readonly legs: Leg[] = [];
  private readonly speed: number;

  constructor({ path, ring, speed, wait }: Pick<SpotOf<'mover'>, 'path' | 'ring' | 'speed' | 'wait'>) {
    this.speed = speed;
    const stops = ring ? [...path, path[0]] : [...path, ...path.slice(0, -1).reverse()];
    let starts = 0;
    for (let i = 1; i < stops.length; i++) {
      const [from, to] = [stops[i - 1], stops[i]];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const half = Math.min(RAMP, length / 2);
      const takes = 2 * rampTime(half, speed) + (length - 2 * half) / speed;
      this.legs.push({ from, to, length, takes, starts });
      starts += takes + wait;
    }
    this.round = starts;
  }

  /** Metres of a leg that lie behind it after `t` seconds. */
  private along({ length, takes }: Pick<Leg, 'length' | 'takes'>, t: number): number {
    if (t >= takes) return length;
    if (t > takes / 2) return length - this.along({ length, takes }, takes - t);
    const most = Math.min(RAMP, length / 2);
    const until = rampTime(most, this.speed);
    if (t > until) return most + (t - until) * this.speed;
    return ((Math.exp(SOFT.more * this.speed * t) - 1) * SOFT.least) / SOFT.more;
  }

  at(time: number, out: { x: number; z: number }): void {
    const t = time % this.round;
    let leg = this.legs[0];
    for (const l of this.legs) if (t >= l.starts) leg = l;
    const k = leg.length > 0 ? this.along(leg, t - leg.starts) / leg.length : 1;
    out.x = leg.from[0] + (leg.to[0] - leg.from[0]) * k;
    out.z = leg.from[1] + (leg.to[1] - leg.from[1]) * k;
  }
}
