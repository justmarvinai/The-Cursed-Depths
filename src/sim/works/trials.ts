import { PLAYER } from '../../content/balance.ts';
import type { TRIAL } from '../../content/works/numbers.ts';
import type { TrialSpot } from '../../content/works/types.ts';
import type { World } from '../world.ts';

/** Why somebody has to begin a room anew: nothing below the feet, a trap, or a wrong answer. */
export type Failing = keyof typeof TRIAL.time;

/** Rooms full of traps and riddles. Whoever fails in one begins it anew, where they came in. */
export class Trials {
  /** The room the hero is in right now. */
  here: TrialSpot | null = null;
  /** Which of its two ends they came through. */
  private end: 0 | 1 = 0;
  private readonly spots: readonly TrialSpot[];

  constructor(spots: readonly TrialSpot[]) {
    this.spots = spots;
  }

  step({ player: p }: World): void {
    if (this.spots.length === 0 || p.state === 'fall' || p.state === 'dead') return;
    const inside = ({ area: [x0, z0, x1, z1] }: TrialSpot): boolean =>
      p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
    if (this.here && inside(this.here)) return;
    this.here = this.spots.find(inside) ?? null;
    if (!this.here) return;
    const [a, b] = this.here.ends.map(([x, z]) => Math.hypot(p.x - x, p.z - z));
    this.end = b < a ? 1 : 0;
  }

  /** Is this the end of the hero, or only of this attempt? Traps never have the last word, unless there is one life. */
  forgives(world: World, trap: boolean): boolean {
    const { realm } = world;
    return this.here !== null && realm !== null && !realm.hard && (trap || !realm.threatened(world));
  }

  /** Everything in this room that is not finished begins anew. Says where the hero stands then. */
  again(world: World): readonly [number, number] | null {
    const { here } = this;
    if (!here) return null;
    const [x0, z0, x1, z1] = here.area;
    world.works.reset(world, (x, z) => x > x0 && x < x1 && z > z0 && z < z1);
    const [x, z] = here.ends[this.end];
    const at = { x, z };
    world.field.resolve(at, PLAYER.radius);
    return [at.x, at.z];
  }
}
