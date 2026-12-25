import { BLESSING, type BlessingId } from '../../content/wonders.ts';
import type { World } from '../world.ts';

/** What an altar has given to the hero. There is only one at a time, and it does not last. */
export class Blessing {
  id: BlessingId | null = null;
  /** Seconds that are left, and blows that still do nothing. */
  left = 0;
  holds = 0;

  /** Share of its time that is left. */
  get share(): number {
    return this.id ? this.left / BLESSING[this.id].time : 0;
  }

  get damage(): number {
    return this.id === 'hammer' ? 1 + BLESSING.hammer.damage : 1;
  }

  get pace(): number {
    return this.id === 'wind' ? 1 + BLESSING.wind.pace : 1;
  }

  /** Seconds between two dashes are this much shorter. */
  get dash(): number {
    return this.id === 'wind' ? BLESSING.wind.dash : 1;
  }

  get gold(): number {
    return this.id === 'vein' ? 1 + BLESSING.vein.gold : 1;
  }

  take(world: World, id: BlessingId): void {
    const { player: p } = world;
    this.id = id;
    this.left = BLESSING[id].time;
    this.holds = id === 'stone' ? BLESSING.stone.holds : 0;
    if (id === 'hearth') p.heal(world, p.maxHealth);
    world.emit({ type: 'blessing', id, phase: 'begins', x: p.x, z: p.z });
  }

  clear(): void {
    this.id = null;
    this.left = this.holds = 0;
  }

  /** A blow falls on stone. Returns true if it did nothing. */
  guards(world: World, angle: number): boolean {
    if (this.id !== 'stone' || this.holds <= 0) return false;
    this.holds--;
    const { x, z } = world.player;
    world.emit({ type: 'warded', x, z, angle, left: this.holds });
    if (this.holds === 0) this.end(world);
    return true;
  }

  step(world: World, dt: number): void {
    if (!this.id) return;
    const { player: p } = world;
    if (this.id === 'hearth' && p.health < p.maxHealth)
      p.health = Math.min(p.maxHealth, p.health + p.maxHealth * BLESSING.hearth.heals * dt);
    this.left -= dt;
    if (this.left <= 0) this.end(world);
  }

  private end(world: World): void {
    const { id } = this;
    if (!id) return;
    const { x, z } = world.player;
    this.clear();
    world.emit({ type: 'blessing', id, phase: 'ends', x, z });
  }
}
