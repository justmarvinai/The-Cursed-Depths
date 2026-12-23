import { angleOf } from '../../shared/math.ts';
import type { HitSource } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { World } from '../world.ts';
import type { Colossus } from './colossus.ts';
import { Enemy } from './enemy.ts';

/**
 * What a hand is doing: resting in the lake, hanging in the air above its target, coming down or wiping along,
 * stuck in the rock, going up again, or lying there without strength.
 */
export type HandMode = 'rest' | 'aim' | 'strike' | 'stuck' | 'lift' | 'limp';

/** It never dies on its own, so it always has far more health than anybody can take. */
const ENDLESS = 1e7;

/** One hand of the Colossus. Whoever hurts it hurts the giant behind it. */
export class ColossusHand extends Enemy {
  readonly owner: Colossus;
  readonly side: -1 | 1;
  mode: HandMode = 'rest';
  /** Which kind of blow it is busy with. */
  job: 'slam' | 'swipe' | 'clap' = 'slam';
  /** Seconds in this mode, now and one step ago, and how many it will be. */
  since = 0;
  psince = 0;
  lasts = 0;
  /** Where this movement began and where it ends. */
  readonly from = { x: 0, z: 0 };
  readonly to = { x: 0, z: 0 };
  /** The hero has already been hit by this blow. */
  spentBlow = false;

  constructor(world: World, id: number, owner: Colossus, side: -1 | 1) {
    super(world, id, 'colossusHand', owner.x + side * 5, owner.z, { floor: owner.floor });
    this.owner = owner;
    this.side = side;
    this.facing = this.pfacing = 0;
    this.health = ENDLESS;
    this.state = 'spawn';
  }

  /** It can only be reached while it lies on the rock. */
  override get targetable(): boolean {
    return (this.mode === 'stuck' || this.mode === 'limp') && this.owner.state !== 'dead';
  }

  override get engaged(): boolean {
    return false;
  }

  get busy(): boolean {
    return this.mode !== 'rest' && this.mode !== 'lift';
  }

  go(mode: HandMode, lasts: number): void {
    this.mode = mode;
    this.since = this.psince = 0;
    this.lasts = lasts;
    this.from.x = this.x;
    this.from.z = this.z;
    // Only a hand on the ground is in the way.
    this.state = mode === 'stuck' || mode === 'limp' ? 'recover' : 'spawn';
  }

  override step(world: World, dt: number): void {
    this.px = this.x;
    this.pz = this.z;
    this.psince = this.since;
    this.pt = this.t;
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.t += dt;
    this.since += dt;
    this.embersLeft -= dt;
    if (this.embersLeft <= 0) this.embers = 0;
    this.status.step(world, this, dt);
  }

  override takeHit(
    world: World,
    amount: number,
    crit: boolean,
    source: HitSource,
    angle: number,
    by: HitBy = 'player',
    element: Parameters<Enemy['takeHit']>[6] = null,
  ): boolean {
    if (!this.targetable) return false;
    this.health = ENDLESS;
    const still = { ...source, poise: 0, knockback: 0 };
    const landed = super.takeHit(world, this.owner.felt(amount, by), crit, still, angle, by, element);
    const lost = ENDLESS - this.health;
    this.health = ENDLESS;
    if (lost > 0) this.owner.hurt(world, lost, angleOf(this.x - this.owner.x, this.z - this.owner.z), true);
    return landed;
  }
}
