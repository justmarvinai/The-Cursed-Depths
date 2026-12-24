import { DREAD } from '../../content/tomb.ts';
import type { World } from '../world.ts';

/** A shadow on the hero. The next heavy blow uses it up. Light takes it away. */
export class Dread {
  /** Seconds until it fades. */
  left = 0;

  add(world: World): void {
    const p = world.player;
    if (p.state === 'dead' || world.cheats.godMode) return;
    if (this.left <= 0) world.emit({ type: 'heroMarked', x: p.x, z: p.z });
    this.left = DREAD.lasts;
  }

  /** How much harder this blow is. Heavy ones use the shadow up. */
  spend(world: World, heavy: boolean): number {
    if (!heavy || this.left <= 0) return 1;
    this.left = 0;
    world.emit({ type: 'dreadBurst', x: world.player.x, z: world.player.z });
    return 1 + DREAD.burst;
  }

  lift(world: World): void {
    if (this.left <= 0) return;
    this.left = 0;
    world.emit({ type: 'heroUnmarked', x: world.player.x, z: world.player.z });
  }

  step(world: World, dt: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left > 0) return;
    this.left = 0;
    world.emit({ type: 'heroUnmarked', x: world.player.x, z: world.player.z });
  }

  clear(): void {
    this.left = 0;
  }
}
