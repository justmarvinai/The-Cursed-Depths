import { EDGE, type WeaponClass } from '../../content/weapons.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';
import { TICK } from './hitSource.ts';

const { shortsword, longsword, greatsword, daggers, hammer, twinhammers, spear } = EDGE;
/** Bosses feel only a part of it. */
const share = (e: Enemy): number => (e.def.role === 'boss' ? EDGE.boss : 1);

/** What the hero's weapon has done to one enemy besides the blow. Everything counts down to zero. */
export class Marks {
  /** Shortsword: seconds in which its legs do not obey. */
  slow = 0;
  /** Longsword: open wounds, how long they stay open, and how much each of them takes in a second. */
  wounds = 0;
  private bleeds = 0;
  private bleedTick = 0;
  private bite = 0;
  /** War hammer: seconds in which its armour is broken. */
  sundered = 0;
  /** Twin hammers: seconds in which its arms are numb. */
  weak = 0;

  pace(e: Enemy): number {
    return this.slow > 0 ? 1 - (1 - shortsword.pace) * share(e) : 1;
  }

  /** How fast it strikes. */
  attack(e: Enemy): number {
    return this.slow > 0 ? 1 - (1 - shortsword.attack) * share(e) : 1;
  }

  /** How hard it strikes. */
  damage(e: Enemy): number {
    return this.weak > 0 ? 1 - twinhammers.less * share(e) : 1;
  }

  /** How much more it takes from everybody. */
  taken(e: Enemy): number {
    return this.sundered > 0 ? 1 + hammer.more * share(e) : 1;
  }

  step(world: World, e: Enemy, dt: number): void {
    this.slow = Math.max(0, this.slow - dt);
    this.sundered = Math.max(0, this.sundered - dt);
    this.weak = Math.max(0, this.weak - dt);
    if (this.wounds === 0) return;
    this.bleeds -= dt;
    this.bleedTick -= dt;
    if (this.bleedTick <= 0) {
      this.bleedTick += longsword.tick;
      const amount = Math.max(1, Math.round(this.bite * this.wounds * longsword.tick * share(e)));
      world.emit({ type: 'edge', enemy: e.id, edge: 'bleed', x: e.x, z: e.z, first: false });
      e.takeHit(world, amount, false, TICK, e.hitAngle, 'status');
    }
    if (this.bleeds <= 0) this.wounds = 0;
  }

  /** One more wound, never more than three. */
  open(bite: number): void {
    if (this.wounds === 0) this.bleedTick = longsword.tick;
    this.wounds = Math.min(longsword.wounds, this.wounds + 1);
    this.bite = Math.max(bite, this.wounds === 1 ? 0 : this.bite);
    this.bleeds = longsword.lasts;
  }
}

/** The point of a spear does more than its shaft. `reach` is how far this blow goes. */
export const atPoint = (kind: WeaponClass, e: Enemy, x: number, z: number, reach: number): boolean =>
  kind === 'spear' && Math.hypot(e.x - x, e.z - z) - e.radius >= reach * spear.from;

/** A blow has drawn blood. Every class of weapon leaves something behind. */
export function leaveMark(world: World, e: Enemy, last: boolean): void {
  const p = world.player;
  const { marks } = e;
  const tell = (first: boolean): void =>
    world.emit({ type: 'edge', enemy: e.id, edge: EDGE[p.weapon.id].id, x: e.x, z: e.z, first });
  if (p.weapon.id === 'daggers') {
    const all = p.leechIn > 0 ? daggers.others : 1;
    p.leechIn = 0.03;
    p.mend((last ? daggers.last : daggers.light) * all * share(e));
    tell(last);
    return;
  }
  if (e.state === 'dead') return;
  switch (p.weapon.id) {
    case 'shortsword':
      tell(marks.slow <= 0);
      marks.slow = shortsword.lasts;
      break;
    case 'longsword':
      tell(marks.wounds < longsword.wounds);
      marks.open(p.stats.hit * longsword.each);
      break;
    case 'greatsword': {
      const below = e.elite ? greatsword.elite : greatsword.below;
      if (e.def.role === 'boss' || e.health >= e.maxHealth * below) break;
      tell(true);
      e.takeHit(world, Math.ceil(e.health) + 1, false, TICK, e.hitAngle, 'status');
      break;
    }
    case 'hammer':
      tell(marks.sundered <= 0);
      marks.sundered = hammer.lasts;
      break;
    case 'twinhammers':
      tell(marks.weak <= 0);
      marks.weak = twinhammers.lasts;
      break;
  }
}
