import { ELITE, type EliteModifier } from '../../content/elites.ts';
import type { World } from '../world.ts';
import type { Enemy } from './enemy.ts';

/** What makes an elite special. One of these belongs to one enemy. */
export class EliteState {
  readonly modifier: EliteModifier;
  readonly maxShield: number;
  shield: number;
  /** Seconds since the last damage. */
  calm = 0;
  enraged = false;
  private timer = 1.2;

  constructor(modifier: EliteModifier, maxHealth: number) {
    this.modifier = modifier;
    this.maxShield = modifier === 'shielded' ? Math.round(maxHealth * ELITE.shielded.share) : 0;
    this.shield = this.maxShield;
  }

  /** Takes damage before the body does. Returns true if the shield caught it. */
  absorb(world: World, e: Enemy, amount: number): boolean {
    this.calm = 0;
    if (this.shield <= 0) return false;
    this.shield = Math.max(0, this.shield - amount);
    if (this.shield === 0) world.emit({ type: 'shield', enemy: e.id, x: e.x, z: e.z, up: false });
    return true;
  }

  step(world: World, e: Enemy, dt: number): void {
    this.calm += dt;
    switch (this.modifier) {
      case 'shielded':
        if (this.shield === 0 && this.calm >= ELITE.shielded.returnsAfter) {
          this.shield = this.maxShield;
          world.emit({ type: 'shield', enemy: e.id, x: e.x, z: e.z, up: true });
        }
        break;
      case 'enraged':
        if (!this.enraged && e.health < e.maxHealth * ELITE.enraged.below) {
          this.enraged = true;
          world.emit({ type: 'enrage', enemy: e.id, x: e.x, z: e.z });
        }
        break;
      case 'volatile':
        if (!this.walking(e, dt)) break;
        this.timer = ELITE.volatile.every;
        world.bombs.drop(world, e.x, e.z);
        break;
      case 'cursedGround':
        if (!this.walking(e, dt)) break;
        this.timer = ELITE.cursedGround.every;
        world.hazards.addMire(world, e.x, e.z, ELITE.cursedGround.radius, ELITE.cursedGround.life);
        break;
    }
  }

  /** Counts down only while the elite moves. */
  private walking(e: Enemy, dt: number): boolean {
    if (e.state === 'approach' && Math.hypot(e.vx, e.vz) > 0.6) this.timer -= dt;
    return this.timer <= 0;
  }
}
