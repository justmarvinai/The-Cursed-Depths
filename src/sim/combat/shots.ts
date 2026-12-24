import { PLAYER } from '../../content/balance.ts';
import type { ShotShape } from '../../content/frost.ts';
import type { Element } from '../../content/hazards.ts';
import { angleDelta, angleOf, dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../world.ts';

export interface Shot {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  angle: number;
  left: number;
  damage: number;
  shape: ShotShape;
  heavy: boolean;
  element: Element | null;
  chill: number;
  /** Sets the hero on fire. */
  burn: boolean;
}

type Load = Pick<Shot, 'damage' | 'shape' | 'heavy' | 'chill'> & {
  element?: Element;
  burn?: boolean;
};

/** Things that fly straight at the hero. Rock, pillars and crates stop them, and so does a blade. */
export class Shots {
  readonly list: Shot[] = [];
  private nextId = 1;

  fire(world: World, x: number, z: number, angle: number, load: Load): void {
    const s: Shot = {
      id: this.nextId++,
      x: x + dirX(angle) * 0.6,
      z: z + dirZ(angle) * 0.6,
      px: x,
      pz: z,
      angle,
      left: load.shape.range,
      damage: load.damage,
      shape: load.shape,
      heavy: load.heavy,
      element: load.element ?? null,
      chill: load.chill,
      burn: load.burn ?? false,
    };
    this.list.push(s);
    world.emit({
      type: 'shot',
      shot: s.id,
      x: s.x,
      z: s.z,
      angle,
      fire: s.element === 'fire',
      dark: s.element === 'shadow',
    });
  }

  private end(world: World, i: number, broken: boolean): void {
    const [s] = this.list.splice(i, 1);
    const fire = s.element === 'fire';
    const petal = s.element === 'poison';
    const dark = s.element === 'shadow';
    world.emit({ type: 'shotEnd', shot: s.id, x: s.x, z: s.z, angle: s.angle, broken, fire, petal, dark });
  }

  /** The hero's blade meets something that flies. */
  strike(world: World, x: number, z: number, facing: number, reach: number, lo: number, hi: number): boolean {
    let any = false;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d > reach + 0.4) continue;
      const rel = angleDelta(facing, angleOf(s.x - x, s.z - z));
      if (d > 0.8 && (rel < lo - 0.3 || rel > hi + 0.3)) continue;
      any = true;
      this.end(world, i, true);
    }
    return any;
  }

  step(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.px = s.x;
      s.pz = s.z;
      const go = Math.min(s.left, s.shape.speed * dt);
      const sin = dirX(s.angle);
      const cos = dirZ(s.angle);
      s.x += sin * go;
      s.z += cos * go;
      s.left -= go;
      const dx = p.x - s.px;
      const dz = p.z - s.pz;
      const along = dx * sin + dz * cos;
      const side = Math.abs(dx * cos - dz * sin);
      if (along > -0.2 && along < go + PLAYER.radius && side < s.shape.half + PLAYER.radius * 0.7) {
        const hit = p.takeHit(world, s.damage, s.angle, s.heavy, {
          ...(s.element && { element: s.element }),
          chill: s.chill,
          burn: s.burn,
        });
        if (hit) {
          this.end(world, i, false);
          continue;
        }
      }
      if (s.left <= 0.001 || world.field.distance(s.x, s.z) < 0.08) this.end(world, i, false);
    }
  }

  clear(): void {
    this.list.length = 0;
  }
}
