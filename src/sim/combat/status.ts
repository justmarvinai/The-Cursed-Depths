import { planOf } from '../../content/bosses.ts';
import { type Element, STATUS } from '../../content/hazards.ts';
import { POWERS } from '../../content/items/uniques.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';
import { TICK } from './hitSource.ts';

/** What a body is made of decides how much cold and fire do to it. */
const bodyOf = ({ def }: Enemy): { chill: number; burn: number } =>
  def.cold ? STATUS.cold : def.hot ? STATUS.hot : def.plant ? STATUS.plant : PLAIN;
const PLAIN = { chill: 1, burn: 1 };

/** Lasting effects on one enemy. All values count down to zero. */
export class StatusSet {
  /** Build-up from 0 to 1. At 1 the enemy freezes solid. */
  chill = 0;
  chillTime = 0;
  frozen = 0;
  private immune = 0;
  burn = 0;
  private burnTick = 0;
  /** Strength of the flames and of the poison. The hero's weapon decides it. */
  private burnPower = 1;
  private poisonPower = 1;
  poison = 0;
  poisonTime = 0;
  private poisonTick = 0;
  mark = 0;

  /** 1 is normal speed. */
  get pace(): number {
    return this.chillTime > 0 ? STATUS.frost.slow : 1;
  }

  /**
   * `weight` is how hard the hit was, 1 for a normal sword blow. `power` is how good the weapon is,
   * 1 for a simple one.
   */
  add(world: World, e: Enemy, element: Element, weight = 1, power = 1): void {
    if (e.state === 'dead') return;
    let frozen = false;
    const amulet = world.player.stats.powers.has('frost-amulet');
    switch (element) {
      case 'frost':
        this.chillTime = STATUS.frost.lasts * (amulet ? POWERS.amulet.lasts : 1);
        if (this.immune > 0 || this.frozen > 0) break;
        this.chill +=
          STATUS.frost.perHit *
          Math.min(2.5, weight) *
          (amulet ? POWERS.amulet.chill : 1) *
          (e.def.role === 'boss' ? planOf(e.def.kind).chill : 1) *
          bodyOf(e).chill;
        if (this.chill >= 1) {
          this.solidify(world, e);
          frozen = true;
        }
        break;
      case 'fire':
        if (this.burn <= 0) {
          this.burnTick = STATUS.fire.tick;
          this.burnPower = power;
        }
        this.burnPower = Math.max(this.burnPower, power);
        this.burn = STATUS.fire.lasts;
        break;
      case 'poison':
        if (this.poison === 0) this.poisonTick = STATUS.poison.tick;
        // Heavy weapons bring more poison at once. Every touch counts for at least half a dose.
        this.poison = Math.min(STATUS.poison.stacks, this.poison + Math.max(0.5, weight));
        this.poisonPower = power;
        this.poisonTime = STATUS.poison.lasts;
        break;
      case 'shadow':
        this.mark = STATUS.shadow.lasts;
        break;
    }
    world.emit({ type: 'status', enemy: e.id, element, x: e.x, z: e.z, frozen });
  }

  /** At once and completely, whatever it is made of. */
  freeze(world: World, e: Enemy): void {
    if (e.state === 'dead') return;
    this.chillTime = STATUS.frost.lasts;
    this.solidify(world, e);
    world.emit({ type: 'status', enemy: e.id, element: 'frost', x: e.x, z: e.z, frozen: true });
  }

  private solidify(world: World, e: Enemy): void {
    this.chill = 0;
    this.frozen = STATUS.frost.frozen;
    this.immune = STATUS.frost.frozen + STATUS.frost.immune * (e.def.role === 'boss' ? 3 : 1);
    e.daze(world, STATUS.frost.frozen);
  }

  step(world: World, e: Enemy, dt: number): void {
    this.immune = Math.max(0, this.immune - dt);
    this.frozen = Math.max(0, this.frozen - dt);
    this.mark = Math.max(0, this.mark - dt);
    this.chillTime = Math.max(0, this.chillTime - dt);
    if (this.chillTime <= 0) this.chill = 0;
    if (this.burn > 0) {
      this.burn -= dt;
      this.burnTick -= dt;
      if (this.burnTick <= 0) {
        this.burnTick += STATUS.fire.tick;
        const amount = STATUS.fire.perSecond * STATUS.fire.tick * this.burnPower * bodyOf(e).burn;
        e.melt(world, STATUS.fire.tick);
        e.takeHit(world, amount, false, TICK, e.hitAngle, 'status', 'fire');
      }
    }
    if (this.poison > 0) {
      this.poisonTime -= dt;
      this.poisonTick -= dt;
      if (this.poisonTick <= 0) {
        this.poisonTick += STATUS.poison.tick;
        const body = e.def.plant ? STATUS.plant.poison : 1;
        const amount = STATUS.poison.perSecond * STATUS.poison.tick * this.poison * this.poisonPower * body;
        e.takeHit(world, amount, false, TICK, e.hitAngle, 'status', 'poison');
      }
      if (this.poisonTime <= 0) this.poison = 0;
    }
  }

  /** Fire jumps to others when its victim dies. */
  spread(world: World, from: Enemy): void {
    if (this.burn <= 0) return;
    for (const o of world.enemies) {
      if (o === from || !o.targetable || o.status.burn > 0) continue;
      if (Math.hypot(o.x - from.x, o.z - from.z) < STATUS.fire.spread)
        o.status.add(world, o, 'fire', 1, this.burnPower);
    }
  }
}
