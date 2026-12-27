import type { ChampionId } from '../../content/champions.ts';
import { ELITE, type EliteModifier } from '../../content/elites.ts';
import type { World } from '../world.ts';
import type { Enemy } from './enemy.ts';

/** What makes an elite special. One of these belongs to one enemy. Champions have two modifiers and a name. */
export class EliteState {
  /** The first one gives the colour. */
  readonly modifiers: readonly EliteModifier[];
  readonly champion: ChampionId | null;
  readonly maxShield: number;
  shield: number;
  /** Seconds since the last damage. */
  calm = 0;
  enraged = false;
  private bombs = 1.2;
  private mire = 1.2;

  constructor(modifiers: readonly EliteModifier[], maxHealth: number, champion: ChampionId | null = null) {
    this.modifiers = modifiers;
    this.champion = champion;
    this.maxShield = this.has('shielded') ? Math.round(maxHealth * ELITE.shielded.share) : 0;
    this.shield = this.maxShield;
  }

  has(modifier: EliteModifier): boolean {
    return this.modifiers.includes(modifier);
  }

  /** The shield breaks from one strong blow and holds against everything else. Returns true if it caught the hit. */
  absorb(world: World, e: Enemy, strong: boolean): boolean {
    this.calm = 0;
    if (this.shield <= 0) return false;
    if (!strong) return true;
    this.shield = 0;
    world.emit({ type: 'shield', enemy: e.id, x: e.x, z: e.z, up: false });
    return true;
  }

  step(world: World, e: Enemy, dt: number): void {
    this.calm += dt;
    if (this.maxShield > 0 && this.shield === 0 && this.calm >= ELITE.shielded.returnsAfter) {
      this.shield = this.maxShield;
      world.emit({ type: 'shield', enemy: e.id, x: e.x, z: e.z, up: true });
    }
    if (!this.enraged && this.has('enraged') && e.health < e.maxHealth * ELITE.enraged.below) {
      this.enraged = true;
      world.emit({ type: 'enrage', enemy: e.id, x: e.x, z: e.z });
    }
    // The rest is left behind while walking.
    if (e.state !== 'approach' || Math.hypot(e.vx, e.vz) < 0.6) return;
    this.bombs -= dt;
    this.mire -= dt;
    if (this.bombs <= 0 && this.has('volatile')) {
      this.bombs = ELITE.volatile.every;
      world.bombs.drop(world, e.x, e.z);
    }
    if (this.mire <= 0 && this.has('cursedGround')) {
      this.mire = ELITE.cursedGround.every;
      world.hazards.addMire(world, e.x, e.z, ELITE.cursedGround.radius, ELITE.cursedGround.life);
    }
  }
}
