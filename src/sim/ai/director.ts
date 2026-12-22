import { TOKENS } from '../../content/balance.ts';
import type { World } from '../world.ts';

/** Decides who may attack. Everyone else circles, so a crowd stays readable. */
export class Director {
  private gap = 0;

  step(world: World, dt: number): void {
    this.gap -= dt;
    let free = TOKENS.melee;
    for (const e of world.enemies) {
      if (!e.hasToken) continue;
      // Someone who cannot reach the player gives others a chance.
      if (e.state === 'approach' && e.waited > 4.5) {
        e.hasToken = false;
        e.waited = 0;
      } else free--;
    }
    while (free > 0) {
      let best = null;
      let bestScore = Number.NEGATIVE_INFINITY;
      for (const e of world.enemies) {
        if (e.hasToken || e.state !== 'approach' || e.cooldown > 0) continue;
        const dist = Math.hypot(e.x - world.player.x, e.z - world.player.z);
        if (dist > e.def.waitDistance + 2.2) continue;
        const score = e.waited - dist * 0.5;
        if (score > bestScore) {
          bestScore = score;
          best = e;
        }
      }
      if (!best) return;
      best.hasToken = true;
      best.waited = 0;
      free--;
    }
  }

  mayStart(): boolean {
    return this.gap <= 0;
  }

  started(): void {
    this.gap = TOKENS.minGap;
  }
}
