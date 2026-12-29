import { TOKENS } from '../../content/balance.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';

const POOLS = ['melee', 'ranged'] as const;
type Pool = (typeof POOLS)[number];

const poolOf = (e: Enemy): Pool | null =>
  e.def.role === 'support' || e.def.role === 'boss' ? null : e.def.role === 'ranged' ? 'ranged' : 'melee';

/** Decides who may attack. Everyone else circles, so a crowd stays readable. */
export class Director {
  private gap = 0;

  step(world: World, dt: number): void {
    this.gap -= dt;
    for (const pool of POOLS)
      this.share(world, pool, TOKENS[pool].find(([to]) => world.danger <= to)?.[1] ?? 2);
  }

  private share(world: World, pool: Pool, most: number): void {
    let free = most;
    for (const e of world.enemies) {
      if (!e.hasToken || poolOf(e) !== pool) continue;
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
        if (e.hasToken || e.state !== 'approach' || e.cooldown > 0 || poolOf(e) !== pool) continue;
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
