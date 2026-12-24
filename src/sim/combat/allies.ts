import { POWERS } from '../../content/items/uniques.ts';
import { angleOf, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';

export type AllyState = 'rise' | 'walk' | 'strike' | 'sink';

/** Somebody who has been buried without a name, and who helps whoever sets them free. */
export interface Ally {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  facing: number;
  pfacing: number;
  state: AllyState;
  /** Seconds in this state, and until they go back. */
  t: number;
  left: number;
  struck: boolean;
}

const BLOW = { weight: 'light', poise: 12, knockback: 2.4, guardBreak: false } as const;
const RADIUS = 0.35;

/** The dead who fight for the hero. Nobody can hurt them, and nobody looks at them. */
export class Allies {
  readonly list: Ally[] = [];
  private nextId = 1;
  /** Whoever falls to one of them does not call another one. */
  private striking = false;

  clear(): void {
    this.list.length = 0;
  }

  /** A fallen enemy lets go of somebody. */
  call(world: World, e: Enemy): void {
    const p = world.player;
    if (this.striking || p.state === 'dead' || !p.stats.powers.has('gravebound-gauntlets')) return;
    if (e.raised || e.def.role === 'boss') return;
    const { most, lasts } = POWERS.gravebound;
    if (this.list.length >= most) {
      // They stay longer instead.
      const oldest = this.list.reduce((a, b) => (a.left < b.left ? a : b));
      if (oldest.state !== 'sink') oldest.left = lasts;
      return;
    }
    const at = { x: e.x, z: e.z };
    world.field.resolve(at, RADIUS, false, true);
    const { x, z } = at;
    const facing = e.facing + Math.PI;
    this.list.push({
      id: this.nextId++,
      x,
      z,
      px: x,
      pz: z,
      facing,
      pfacing: facing,
      state: 'rise',
      t: 0,
      left: lasts,
      struck: false,
    });
    world.emit({ type: 'ally', x, z, phase: 'rise' });
  }

  private prey(world: World, a: Ally): Enemy | null {
    let best: Enemy | null = null;
    let near: number = POWERS.gravebound.sees;
    for (const e of world.enemies) {
      if (!e.targetable || !e.engaged || e.def.flying) continue;
      const d = Math.hypot(e.x - a.x, e.z - a.z);
      if (d >= near) continue;
      near = d;
      best = e;
    }
    return best;
  }

  private enter(a: Ally, state: AllyState): void {
    a.state = state;
    a.t = 0;
    a.struck = false;
  }

  step(world: World, dt: number): void {
    const { rise, sink, windup, time, reach, speed, damage } = POWERS.gravebound;
    const p = world.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      a.px = a.x;
      a.pz = a.z;
      a.pfacing = a.facing;
      a.t += dt;
      a.left -= dt;
      if (a.state === 'sink') {
        if (a.t >= sink) this.list.splice(i, 1);
        continue;
      }
      if (a.state === 'rise') {
        if (a.t >= rise) this.enter(a, 'walk');
        continue;
      }
      const e = this.prey(world, a);
      if (a.state === 'strike') {
        if (e && !a.struck) a.facing = turnTowards(a.facing, angleOf(e.x - a.x, e.z - a.z), 9 * dt);
        if (a.t >= windup && !a.struck) {
          a.struck = true;
          world.emit({ type: 'ally', x: a.x + dirX(a.facing), z: a.z + dirZ(a.facing), phase: 'strike' });
          if (e && Math.hypot(e.x - a.x, e.z - a.z) < reach + e.radius + 0.5) {
            this.striking = true;
            const amount = Math.max(1, Math.round(p.stats.hit * damage));
            e.takeHit(world, amount, false, BLOW, angleOf(e.x - a.x, e.z - a.z), 'status', null);
            this.striking = false;
          }
        }
        if (a.t >= time) this.enter(a, 'walk');
        continue;
      }
      if (a.left <= 0) {
        this.enter(a, 'sink');
        world.emit({ type: 'ally', x: a.x, z: a.z, phase: 'sink' });
        continue;
      }
      // Without anybody to fight they stay close to the hero.
      const goal = e ?? p;
      const d = Math.hypot(goal.x - a.x, goal.z - a.z);
      const angle = angleOf(goal.x - a.x, goal.z - a.z);
      a.facing = turnTowards(a.facing, angle, 10 * dt);
      const near = e ? reach + e.radius * 0.8 : 2.4;
      if (d > near) {
        const go = Math.min(speed * dt, d - near + 0.01);
        world.field.move(a, dirX(angle) * go, dirZ(angle) * go, RADIUS, false, true);
      } else if (e) this.enter(a, 'strike');
    }
  }
}
