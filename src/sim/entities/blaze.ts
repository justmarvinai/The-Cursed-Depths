import { BLAZE } from '../../content/fire.ts';
import type { World } from '../world.ts';

/** Flames on the clothes of the hero. */
export class Blaze {
  /** Seconds until they go out by themselves. */
  left = 0;
  private tick = 0;

  ignite(world: World): void {
    const p = world.player;
    if (p.state === 'dead' || world.cheats.godMode || p.stats.powers.has('salamander-hide')) return;
    if (this.left <= 0) {
      this.tick = BLAZE.tick;
      world.emit({ type: 'heroBurns', x: p.x, z: p.z });
    }
    this.left = BLAZE.lasts;
  }

  /** The wind of a dash puts them out. */
  douse(world: World): void {
    if (this.left <= 0) return;
    this.left = 0;
    world.emit({ type: 'heroDoused', x: world.player.x, z: world.player.z });
  }

  step(world: World, dt: number): void {
    if (this.left <= 0) return;
    this.left = Math.max(0, this.left - dt);
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick += BLAZE.tick;
    world.player.scorch(world, BLAZE.perSecond * BLAZE.tick, 'burn');
  }

  clear(): void {
    this.left = 0;
  }
}
