import { PLAYER } from '../../content/balance.ts';
import { BOSS } from '../../content/foreman.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../world.ts';

/** The ground breaks open in a line that runs away from whoever hit it. */
export interface ShockShape {
  /** Half of the width. */
  half: number;
  length: number;
  speed: number;
}

export interface Shock {
  id: number;
  x: number;
  z: number;
  angle: number;
  /** Metres it has run, now and one step ago. */
  far: number;
  pfar: number;
  damage: number;
  hit: boolean;
  shape: ShockShape;
}

/** Lines of breaking ground. Pillars and walls stop them, so the player can hide. */
export class Shocks {
  readonly list: Shock[] = [];
  private nextId = 1;

  send(
    world: World,
    x: number,
    z: number,
    angle: number,
    damage: number,
    shape: ShockShape = BOSS.line,
  ): void {
    const s: Shock = { id: this.nextId++, x, z, angle, far: 0.8, pfar: 0.8, damage, hit: false, shape };
    this.list.push(s);
    world.emit({ type: 'shock', shock: s.id, x, z, angle, big: shape === BOSS.line });
  }

  step(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      const { half, length, speed } = s.shape;
      s.pfar = s.far;
      s.far += speed * dt;
      const sin = dirX(s.angle);
      const cos = dirZ(s.angle);
      if (!s.hit) {
        const dx = p.x - s.x;
        const dz = p.z - s.z;
        const along = dx * sin + dz * cos;
        const side = Math.abs(dx * cos - dz * sin);
        if (along > s.pfar - 0.5 && along < s.far + 0.35 && side < half + PLAYER.radius * 0.6)
          s.hit = p.takeHit(world, s.damage, s.angle, true);
      }
      if (s.far < length && world.field.distance(s.x + sin * s.far, s.z + cos * s.far) > 0.1) continue;
      this.list.splice(i, 1);
      world.emit({
        type: 'shockEnd',
        shock: s.id,
        x: s.x + sin * s.far,
        z: s.z + cos * s.far,
        big: s.shape === BOSS.line,
      });
    }
  }

  clear(): void {
    this.list.length = 0;
  }
}
