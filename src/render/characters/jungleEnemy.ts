import * as THREE from 'three';
import { clamp, damp, lerp, lerpAngle, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { drawSimplyInCrowds } from '../models/shadowRange.ts';
import type { CritterAnimator, CritterInput } from './critterAnimator.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { HumanEnemyActor } from './humanEnemy.ts';
import { BeetleAnimator, MantisAnimator, SpitterAnimator, ThornlingAnimator } from './jungleAnimators.ts';
import { placeRoot, smoothTime } from './placement.ts';
import { createSkinned } from './skinnedModel.ts';
import { HandAnimator } from './tombAnimators.ts';

const RAD = Math.PI / 180;
const SPECS = {
  thornling: {
    model: 'jungleThornling',
    scale: ThornlingAnimator.scale,
    create: () => new ThornlingAnimator(),
  },
  spittingBloom: {
    model: 'jungleSpitter',
    scale: SpitterAnimator.scale,
    create: () => new SpitterAnimator(),
  },
  bladeMantis: { model: 'jungleMantis', scale: MantisAnimator.scale, create: () => new MantisAnimator() },
  hornedBeetle: { model: 'jungleBeetle', scale: BeetleAnimator.scale, create: () => new BeetleAnimator() },
  graveHand: { model: 'tombHand', scale: HandAnimator.scale, create: () => new HandAnimator() },
} as const;
export type CritterKind = keyof typeof SPECS;

/** Bushes, blossoms, insects, and hands without anybody. */
export class CritterActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  private readonly animator: CritterAnimator;
  private readonly body: THREE.SkinnedMesh;
  private readonly scale: number;
  private readonly input: CritterInput = {
    x: 0,
    z: 0,
    yaw: 0,
    vx: 0,
    vz: 0,
    mode: 'move',
    phase: 0,
    t: 0,
    length: 1,
  };
  private build = 1;

  constructor(kind: CritterKind, library: ModelLibrary, detail: THREE.Texture) {
    const { model, scale, create } = SPECS[kind];
    this.scale = scale;
    this.animator = create();
    this.look = new EnemyLook(detail);
    this.body = createSkinned(library.get(model), this.look.material, this.animator.matrices);
    drawSimplyInCrowds(this.body, () => this.look.simple);
    this.body.matrixAutoUpdate = false;
    this.group.add(this.body);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.look.begin(e);
    this.look.material.u.uVeil.value = e.veil;
    this.animator.reset(e.facing);
    this.build = (0.94 + (Math.sin(e.id * 3.7) * 0.5 + 0.5) * 0.13) * e.size;
  }

  hit(_angle: number, _yaw: number, power: number): void {
    this.look.hit();
    this.animator.hit(power * 0.6);
  }

  /** Where a point of the resting body is now, in the world. */
  locate(out: THREE.Vector3, bone: number): THREE.Vector3 {
    const { chain } = this.animator;
    return out
      .sub(chain.restOf(bone))
      .applyQuaternion(chain.turnOf(bone))
      .add(chain.jointOf(bone))
      .applyMatrix4(this.body.matrix);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const t = smoothTime(e, alpha);
    const i = this.input;
    i.x = lerp(e.px, e.x, alpha);
    i.z = lerp(e.pz, e.z, alpha);
    i.yaw = lerpAngle(e.pfacing, e.facing, alpha);
    i.vx = e.vx;
    i.vz = e.vz;
    i.mode = e.disguised ? 'hide' : 'move';
    i.phase = 0;
    i.t = t;
    i.length = 1;
    if (e.state === 'windup' || e.state === 'attack' || e.state === 'recover') {
      i.mode = e.attack?.id ?? 'move';
      i.phase = e.attackPhase(t);
    } else if (e.state === 'spawn') {
      i.mode = 'spawn';
      i.phase = e.arrival > 0 ? clamp(t / e.arrival, 0, 1) : 1;
    } else if (e.state === 'stagger') {
      i.mode = e.tipped ? 'tipped' : 'stagger';
      i.length = e.staggerFor;
      i.phase = clamp(t / e.staggerFor, 0, 1);
    } else if (e.state === 'dead') {
      i.mode = 'dead';
      i.phase = t / 0.9;
    }
    const a = this.animator;
    if (e.status.frozen <= 0 || e.state === 'dead') a.update(i, this.build, dt);
    placeRoot(
      this.body.matrix,
      i.x,
      i.z,
      i.yaw + a.spin * RAD,
      this.scale * this.build,
      a.lift,
      a.tip,
      a.roll,
    );
    this.body.matrixWorldNeedsUpdate = true;
    this.look.update(e, t, dt);
    const veil = lerp(e.pveil, e.veil, alpha);
    this.look.material.u.uVeil.value = veil;
    this.body.castShadow = this.look.solid && veil < 0.4;
  }
}

const ALONG = new THREE.Vector3();
/** Length of the whip in metres of the model, and how thick it is. */
const LASH = { length: 2.45, wide: 1.5 };

/** Its right arm grows into a whip before it strikes, and into the ground when it reaches for somebody. */
export class RootwalkerActor extends HumanEnemyActor {
  /** End of the whip, for leaves and splinters. */
  readonly whip = new THREE.Vector3();
  readonly hands = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** 0 to 1: how long the whip is. */
  grown = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('rootwalker', library, detail);
  }

  override begin(e: Enemy): void {
    super.begin(e);
    this.grown = 0;
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const busy = e.state === 'windup' || e.state === 'attack' || e.state === 'recover';
    const phase = busy && e.attack?.id === 'rootLash' ? e.attackPhase(smoothTime(e, alpha)) : 0;
    const goal = phase > 0 ? smoothstep(0.12, 0.92, phase) * (1 - smoothstep(2.25, 2.8, phase)) : 0;
    this.grown += (goal - this.grown) * damp(phase > 0 ? 40 : 12, dt);
    this.weapon.visible = this.grown > 0.03;
    if (this.weapon.visible) {
      const w = LASH.wide * (0.5 + this.grown * 0.5);
      this.weapon.matrix.scale(ALONG.set(w, LASH.length * this.grown, w));
    }
    this.whip.set(0, 1, 0).applyMatrix4(this.weapon.matrix);
    const { joints } = this.animator.solver;
    this.hands[0].copy(joints[6]).applyMatrix4(this.root);
    this.hands[1].copy(joints[9]).applyMatrix4(this.root);
  }
}

/** Spores fall from her hat wherever she goes. */
export class SporeMotherActor extends HumanEnemyActor {
  readonly hat = new THREE.Vector3();
  readonly palms = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** 0 to 1: how close she is to doing what she wants to do. */
  power = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('sporeMother', library, detail);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const phase = e.state === 'windup' ? e.attackPhase(smoothTime(e, alpha)) : 0;
    this.power += (phase - this.power) * damp(12, dt);
    const { joints, rotations } = this.animator.solver;
    this.hat.set(0, 0.28, 0).applyQuaternion(rotations[3]).add(joints[3]).applyMatrix4(this.root);
    this.palms[0].copy(joints[6]).applyMatrix4(this.root);
    this.palms[1].copy(joints[9]).applyMatrix4(this.root);
  }
}
