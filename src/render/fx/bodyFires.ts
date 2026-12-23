import * as THREE from 'three';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { BeastActor } from '../characters/beastActor.ts';
import type { EnemyActor } from '../characters/enemyLook.ts';
import { DemonActor, LavaGolemActor, PriestActor } from '../characters/lavaEnemy.ts';
import { type Emitter, FIRE, r } from './emitter.ts';
import type { FlameField } from './flames.ts';

const [CHEST, NECK, TAIL] = [1, 2, 8];
/** The burning mane of a hound: bone, place on the resting body, size. */
const MANE = [
  [CHEST, 0.78, -0.02, 0.24],
  [CHEST, 0.84, 0.14, 0.32],
  [NECK, 0.92, 0.3, 0.36],
  [NECK, 0.96, 0.42, 0.28],
] as const;
const SMOKE = [0.05, 0.042, 0.04] as const;

/** Fire that belongs to a body: manes, crowns, burning hands and open furnaces. */
export class BodyFires {
  private readonly fx: Emitter;
  private readonly flames: FlameField;
  private readonly at = new THREE.Vector3();

  constructor(fx: Emitter, flames: FlameField) {
    this.fx = fx;
    this.flames = flames;
  }

  /** Lights the body. Fills in the lamp of cursed creatures if this one shines, and returns its strength. */
  show(actor: EnemyActor, e: Enemy, dt: number, lamp: THREE.Vector3): number {
    if (e.state === 'dead' || !actor.group.visible) return 0;
    if (actor instanceof BeastActor) {
      this.beast(actor, e, dt);
      return 0;
    }
    if (actor instanceof DemonActor) return this.demon(actor, e, dt, lamp);
    if (actor instanceof LavaGolemActor) {
      const { core, chimney } = actor;
      this.fx.flare(core.x, core.y, core.z, 0.55 * e.size, [2.4, 0.8, 0.12], 0.05, 0.55);
      this.flames.put(chimney.x, chimney.y - 0.1, chimney.z, 0.42 * e.size, e.id * 1.7, 0.7);
      if (Math.random() < dt * 9)
        this.fx.dust(chimney.x, chimney.y + 0.2, chimney.z, 1, 0.1, 0.5, 0.26, [...SMOKE], 0.5, 1.6);
      if (Math.random() < dt * 7) this.fx.sparks(core.x, core.y, core.z, r(0, 6.3), 1.4, 1, 2.4, FIRE);
      lamp.set(core.x, core.y + 0.6, core.z + 0.7);
      return e.state === 'windup' ? 26 : 13;
    }
    if (actor instanceof PriestActor) {
      const { bowl, power } = actor;
      const size = (0.34 + power * 0.34) * e.size;
      for (let k = 0; k < 3; k++)
        this.flames.put(
          bowl.x + (k - 1) * 0.07,
          bowl.y - 0.06,
          bowl.z,
          size * (k === 1 ? 1 : 0.7),
          e.id + k * 2.1,
        );
      this.fx.flare(bowl.x, bowl.y + 0.1, bowl.z, 0.3 + power * 0.4, [2.6, 1, 0.2], 0.05, 0.5);
      if (Math.random() < dt * (5 + power * 40))
        this.fx.sparks(bowl.x, bowl.y + 0.1, bowl.z, r(0, 6.3), 1.6, 1, 2.2, FIRE);
      lamp.set(bowl.x, bowl.y + 0.3, bowl.z + 0.4);
      return 12 + power * 16;
    }
    return 0;
  }

  private beast(actor: BeastActor, e: Enemy, dt: number): void {
    const { at, flames } = this;
    if (e.def.kind === 'ashHound') {
      for (const [bone, y, z, size] of MANE) {
        actor.locate(at.set(0, y, z), bone);
        flames.put(at.x, at.y - 0.08, at.z, size * 1.15 * e.size, e.id * 2.3 + z * 9, 0.85);
      }
      if (Math.random() < dt * 5) this.fx.sparks(at.x, at.y, at.z, r(0, 6.3), 1.5, 1, 1.8, FIRE);
      return;
    }
    actor.locate(at.set(0, 0.12, -1.3), TAIL);
    flames.put(at.x, at.y - 0.06, at.z, 0.34 * e.size, e.id * 1.9, 0.9);
  }

  private demon(actor: DemonActor, e: Enemy, dt: number, lamp: THREE.Vector3): number {
    const { flames, fx } = this;
    const { crown, palms, power } = actor;
    flames.put(crown.x, crown.y - 0.04, crown.z, 0.34 * e.size, e.id * 1.3, 0.9);
    const size = (0.2 + power * 0.42) * e.size;
    for (const [i, palm] of palms.entries()) {
      flames.put(palm.x, palm.y - 0.1, palm.z, size, e.id + i * 3.7, 0.6 + power * 0.5);
      if (power < 0.1) continue;
      fx.flare(palm.x, palm.y, palm.z, 0.14 + power * 0.26, [4.4, 1.8, 0.4], 0.05, power);
      if (Math.random() < dt * 30 * power) fx.sparks(palm.x, palm.y, palm.z, r(0, 6.3), 2, 1, 2.6, FIRE);
    }
    lamp.set((palms[0].x + palms[1].x) / 2, 1.9, (palms[0].z + palms[1].z) / 2 + 0.6);
    return 7 + power * 24;
  }
}
