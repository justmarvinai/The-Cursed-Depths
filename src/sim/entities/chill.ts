import { CHILL } from '../../content/frost.ts';
import type { World } from '../world.ts';

/** The cold in the bones of the hero. */
export class Chill {
  /** 0 to 1. At 1 the hero freezes. */
  value = 0;
  /** Seconds that the hero still stands in the ice. */
  frozen = 0;
  /** Seconds in which the cold has no hold. */
  immune = 0;
  private held = 0;

  /** 1 is normal speed. */
  get pace(): number {
    return 1 - CHILL.slow * this.value;
  }

  add(world: World, amount: number): void {
    const p = world.player;
    if (amount <= 0 || this.immune > 0 || this.frozen > 0 || p.state === 'dead' || world.cheats.godMode)
      return;
    this.value += amount * (1 - p.stats.resist.frost);
    this.held = CHILL.lasts;
    if (this.value < 1) return;
    this.value = 1;
    // Somebody whose heart is colder than the ice does not freeze.
    if (p.stats.powers.has('winterheart')) return;
    this.frozen = CHILL.frozen;
    world.emit({ type: 'heroFrozen', x: p.x, z: p.z });
  }

  /** Somebody stands at a fire. */
  warm(amount: number): void {
    this.value = Math.max(0, this.value - amount);
  }

  /** A press of any button breaks a piece off. */
  struggle(world: World): void {
    this.frozen -= CHILL.struggle;
    world.emit({ type: 'struggle', x: world.player.x, z: world.player.z });
  }

  step(world: World, dt: number): void {
    this.immune = Math.max(0, this.immune - dt);
    if (this.frozen !== 0) {
      this.frozen -= dt;
      if (this.frozen > 0) return;
      this.clear();
      this.immune = CHILL.immune;
      world.emit({ type: 'heroThawed', x: world.player.x, z: world.player.z });
      return;
    }
    this.held -= dt;
    if (this.held <= 0) this.value = Math.max(0, this.value - CHILL.fades * dt);
  }

  clear(): void {
    this.value = this.frozen = this.held = this.immune = 0;
  }
}
