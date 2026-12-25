import { BLOW } from '../../content/breakables.ts';
import { HOLLOW } from '../../content/hollows.ts';
import type { HollowSpot } from '../../content/map.ts';
import { XP } from '../../content/progress.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf } from '../../shared/math.ts';
import { gainXp } from '../items/actions.ts';
import type { World } from '../world.ts';

/** A hidden room and the false wall in front of it. */
export class Hollow {
  readonly spot: HollowSpot;
  phase: 'whole' | 'cracked' | 'falls' | 'open';
  /** Seconds in this phase. Very large after loading a saved game. */
  t = 999;
  private tough = HOLLOW.tough;
  private quiet = 2;

  constructor(spot: HollowSpot, found: boolean) {
    this.spot = spot;
    this.phase = found ? 'open' : 'whole';
  }

  /** Nobody can break this wall. It waits until the boss of the hall has fallen. */
  get sealed(): boolean {
    return this.spot.kind === 'forge';
  }

  get found(): boolean {
    return this.phase === 'falls' || this.phase === 'open';
  }

  step(world: World, dt: number): void {
    this.t += dt;
    if (this.phase === 'open') return;
    if (this.phase === 'falls') {
      if (this.t < HOLLOW.falls) return;
      this.phase = 'open';
      this.t = 0;
      world.field.setBuried(this.spot.id, false);
      this.tell(world, 'opens');
      return;
    }
    if (this.sealed) return;
    const { player: p, aiRng } = world;
    const d = Math.hypot(p.x - this.spot.x, p.z - this.spot.z);
    if (d > HOLLOW.tells || p.state === 'dead') return;
    this.quiet -= dt;
    if (this.quiet > 0) return;
    // Once somebody has struck it, it never comes to rest again.
    this.quiet = aiRng.range(HOLLOW.trickle[0], HOLLOW.trickle[1]) * (this.phase === 'cracked' ? 0.4 : 1);
    this.tell(world, 'trickles');
  }

  /** Does this swing meet the false wall? */
  within(x: number, z: number, facing: number, reach: number, lo: number, hi: number): boolean {
    if (this.found || this.sealed) return false;
    const [dx, dz] = [this.spot.x - x, this.spot.z - z];
    const rel = angleDelta(facing, angleOf(dx, dz));
    return Math.hypot(dx, dz) < reach + HOLLOW.near && rel > lo - 0.6 && rel < hi + 0.6;
  }

  struck(world: World, weight: AttackWeight): void {
    this.hurt(world, BLOW[weight]);
  }

  /** The wall of the smithy comes down. */
  reveal(world: World): void {
    if (this.found) return;
    this.phase = 'falls';
    this.t = 0;
    this.tell(world, 'falls');
  }

  hurt(world: World, power: number): void {
    if (this.found || this.sealed) return;
    this.tough -= power;
    this.t = 0;
    if (this.tough > 0) {
      this.phase = 'cracked';
      this.quiet = 0.7;
      this.tell(world, 'cracks');
      return;
    }
    this.phase = 'falls';
    this.tell(world, 'falls');
    gainXp(world, XP.secret);
  }

  private tell(world: World, phase: 'trickles' | 'cracks' | 'falls' | 'opens'): void {
    const { x, z, turn, id } = this.spot;
    world.emit({ type: 'hollow', phase, hollow: id, x, z, angle: (turn * Math.PI) / 180 });
  }
}
