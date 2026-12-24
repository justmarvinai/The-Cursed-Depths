import { ANCIENT } from '../../content/ancientRoot.ts';
import { angleOf } from '../../shared/math.ts';
import type { HitSource } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { World } from '../world.ts';
import type { AncientRoot } from './ancientRoot.ts';
import { Enemy } from './enemy.ts';

/** Asleep below the ground, raised above its target, on its way down, lying there or alive, and on its way back. */
export type PartMode = 'rest' | 'aim' | 'fall' | 'lies' | 'lift';

/** Whoever hurts it hurts the Ancient Root. A node has a life of its own on top of that. */
export class RootPart extends Enemy {
  readonly owner: AncientRoot;
  readonly job: 'node' | 'club';
  /** Number among those with the same job. */
  readonly index: number;
  mode: PartMode = 'rest';
  /** Seconds in this mode, now and one step ago, and how many it will be. */
  since = 0;
  psince = 0;
  lasts = 0;

  constructor(
    world: World,
    id: number,
    owner: AncientRoot,
    job: 'node' | 'club',
    index: number,
    at: [number, number],
  ) {
    super(world, id, 'rootNode', at[0], at[1], { floor: owner.floor });
    this.owner = owner;
    this.job = job;
    this.index = index;
    this.facing = this.pfacing = angleOf(at[0] - owner.x, at[1] - owner.z);
    this.state = 'spawn';
    if (job === 'club') this.health = 1e7;
  }

  /** Only what lies on the ground can be reached. */
  override get targetable(): boolean {
    return this.mode === 'lies' && this.owner.state !== 'dead';
  }

  /** Nobody has to wait for it, and it calls nobody. */
  override get engaged(): boolean {
    return false;
  }

  get busy(): boolean {
    return this.mode !== 'rest' && this.mode !== 'lift';
  }

  go(mode: PartMode, lasts: number): void {
    this.mode = mode;
    this.since = this.psince = 0;
    this.lasts = lasts;
    // Only what lies there is in the way.
    this.state = mode === 'lies' ? 'recover' : 'spawn';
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
    const mine = this.health;
    // It never dies like others do: the Root decides what happens to it.
    this.health = 1e7;
    const still = { ...source, poise: 0, knockback: 0 };
    const landed = super.takeHit(world, this.owner.felt(amount, this), crit, still, angle, by, element);
    const lost = 1e7 - this.health;
    // A node has its share of the life of the whole tree.
    const share = this.maxHealth / (ANCIENT.node.health * this.owner.maxHealth);
    this.health = this.job === 'club' ? 1e7 : mine - lost * share;
    if (lost > 0) this.owner.hurt(world, lost, this, angle);
    return landed;
  }
}
