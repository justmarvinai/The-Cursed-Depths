import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { ModelLibrary } from '../models/library.ts';
import type { HumanInput } from './humanAnimator.ts';
import { HumanEnemyActor } from './humanEnemy.ts';
import { smoothTime } from './placement.ts';

const [CHEST, HEAD, HAND_R, HAND_L] = [2, 3, 6, 9];

/** A fire in each hand while it aims. Its body forms out of smoke wherever it goes. */
export class DemonActor extends HumanEnemyActor {
  readonly palms = [new THREE.Vector3(), new THREE.Vector3()] as const;
  readonly crown = new THREE.Vector3();
  /** 0 to 1: how much fire is in the hands. */
  power = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('fireDemon', library, detail);
  }

  /** 0 to 1 while it comes back out of the smoke, otherwise 1. */
  private back(e: Enemy, t: number): number {
    return e.state === 'spawn' && e.arrival < e.def.spawnTime ? clamp(t / e.arrival, 0, 1) : 1;
  }

  protected override direct(e: Enemy, t: number, i: HumanInput): void {
    if (this.back(e, t) < 1) i.clip = 'blink';
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const phase = e.state === 'windup' ? e.attackPhase(smoothTime(e, alpha)) : 0;
    this.power += (smoothstep(0.05, 0.5, phase) - this.power) * damp(phase > 0 ? 20 : 9, dt);
    const { joints } = this.animator.solver;
    this.palms[0].copy(joints[HAND_R]).applyMatrix4(this.root);
    this.palms[1].copy(joints[HAND_L]).applyMatrix4(this.root);
    this.crown.copy(joints[HEAD]).applyMatrix4(this.root);
    this.crown.y += 0.2 * e.size;
    const back = this.back(e, smoothTime(e, alpha));
    if (back < 1) this.look.material.u.uDissolve.value = smoothstep(0.85, 0.2, back);
    this.group.visible = back > 0.18;
  }
}

/** Glows through all cracks before it strikes. The furnace in its back can be seen from afar. */
export class LavaGolemActor extends HumanEnemyActor {
  /** The open furnace, for light and sparks. */
  readonly core = new THREE.Vector3();
  readonly hand = new THREE.Vector3();
  readonly chimney = new THREE.Vector3();

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('lavaGolem', library, detail);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const { joints, rotations } = this.animator.solver;
    this.core
      .set(0, 0.06, -0.42)
      .applyQuaternion(rotations[CHEST])
      .add(joints[CHEST])
      .applyMatrix4(this.root);
    this.chimney
      .set(0, 0.72, -0.12)
      .applyQuaternion(rotations[CHEST])
      .add(joints[CHEST])
      .applyMatrix4(this.root);
    this.hand.copy(joints[HAND_R]).applyMatrix4(this.root);
  }
}

const BOWL = new THREE.Vector3(0, 0.95, 0);

export class PriestActor extends HumanEnemyActor {
  /** The bowl on the staff. */
  readonly bowl = new THREE.Vector3();
  /** 0 to 1: how far the prayer has come. */
  power = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('cinderPriest', library, detail);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const phase = e.state === 'windup' ? e.attackPhase(smoothTime(e, alpha)) : 0;
    this.power += (phase - this.power) * damp(12, dt);
    this.bowl.copy(BOWL).applyMatrix4(this.weapon.matrix);
  }
}
