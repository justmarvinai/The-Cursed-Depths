import { HOLD } from '../../content/wild.ts';
import type { World } from '../world.ts';

/** Roots around the legs of the hero. They can turn and strike, but they cannot leave. */
export class Hold {
  /** Blows of a normal sword until it breaks. 0 is free. */
  strength = 0;
  /** What it was in the beginning. */
  full = 1;
  private left = 0;
  private immune = 0;

  get active(): boolean {
    return this.strength > 0;
  }

  /** Returns false if they slip off. */
  grab(world: World, strength: number): boolean {
    const p = world.player;
    if (this.active || this.immune > 0 || p.state === 'dead' || p.state === 'dash' || p.invulnerable > 0)
      return false;
    if (world.cheats.godMode || p.stats.powers.has('rootwalkers-boots')) return false;
    this.strength = this.full = strength;
    this.left = HOLD.lasts;
    p.vx = p.vz = 0;
    world.emit({ type: 'heroHeld', x: p.x, z: p.z });
    return true;
  }

  /** A swing or a tug. 1 is one blow of a normal sword. */
  cut(world: World, amount: number): void {
    if (!this.active) return;
    this.strength -= amount;
    if (this.strength <= 0.01) this.free(world);
    else
      world.emit({ type: 'rootCut', x: world.player.x, z: world.player.z, left: this.strength / this.full });
  }

  private free(world: World): void {
    this.strength = 0;
    this.immune = HOLD.immune;
    world.emit({ type: 'heroFreed', x: world.player.x, z: world.player.z });
  }

  step(world: World, dt: number): void {
    this.immune = Math.max(0, this.immune - dt);
    if (!this.active) return;
    this.left -= dt;
    if (this.left <= 0) this.free(world);
  }

  clear(): void {
    this.strength = this.immune = 0;
  }
}
