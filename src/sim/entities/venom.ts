import { enemyDamageScale } from '../../content/balance.ts';
import { VENOM } from '../../content/wild.ts';
import { reductionOf } from '../items/stats.ts';
import type { World } from '../world.ts';

/** Poison in the blood of the hero. */
export class Venom {
  /** Health it will still take. */
  pending = 0;
  /** Health it takes each second. */
  private rate = 0;
  private tick = 0;
  /** Parts of a point that were not enough for a whole one yet. */
  private rest = 0;

  /** `dose` is before layer scaling. */
  add(world: World, dose: number): void {
    const p = world.player;
    if (dose <= 0 || p.state === 'dead' || world.cheats.godMode || p.stats.powers.has('mooncap-hood')) return;
    const share = reductionOf(p.stats, world.depth, p.health / p.maxHealth, 'poison');
    const more = dose * enemyDamageScale(world.layer, world.floor) * (1 - share);
    if (this.pending <= 0) {
      this.tick = VENOM.tick;
      this.rest = 0;
      world.emit({ type: 'heroPoisoned', x: p.x, z: p.z });
    }
    this.pending = Math.min(p.maxHealth * VENOM.most, this.pending + more);
    this.rate = this.pending / VENOM.lasts;
  }

  /** Clear water takes this much of it away. */
  wash(world: World, amount: number): void {
    if (this.pending <= 0) return;
    this.pending -= amount;
    if (this.pending > 0) {
      this.rate = Math.min(this.rate, this.pending);
      return;
    }
    this.pending = 0;
    world.emit({ type: 'heroCleansed', x: world.player.x, z: world.player.z });
  }

  cure(world: World): void {
    this.wash(world, this.pending + 1);
  }

  step(world: World, dt: number): void {
    if (this.pending <= 0) return;
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick += VENOM.tick;
    const bite = Math.min(this.pending, this.rate * VENOM.tick);
    this.pending = this.pending - bite < 0.05 ? 0 : this.pending - bite;
    this.rest += bite;
    const whole = Math.floor(this.rest);
    if (whole < 1) return;
    this.rest -= whole;
    world.player.wither(world, whole);
  }

  clear(): void {
    this.pending = this.rate = this.rest = 0;
  }
}
