import * as THREE from 'three';
import { SHARDS } from '../../content/tomb.ts';
import { clamp, damp, lerp, smoothstep, TAU } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { ModelLibrary } from '../models/library.ts';
import type { HumanInput } from './humanAnimator.ts';
import { HumanEnemyActor } from './humanEnemy.ts';
import { smoothTime } from './placement.ts';

const m4 = new THREE.Matrix4();
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const euler = new THREE.Euler();
const [HEAD, HAND_R, HAND_L] = [3, 6, 9];

/** Steps aside when a heavy blow comes. The legs do what the hero's legs do. */
export class DelverActor extends HumanEnemyActor {
  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('delver', library, detail);
  }

  protected override direct(e: Enemy, _t: number, i: HumanInput): void {
    i.gliding = false;
    if (e.state !== 'approach' || e.skipping <= 0) return;
    i.clip = 'dash';
    i.key += 'dash';
    i.phase = 1;
    i.fade = 0.04;
    i.gliding = true;
  }
}

/** Floats, and is a stain on the floor whenever it likes to be. */
export class ShadeActor extends HumanEnemyActor {
  readonly palms = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** 0 to 1: how much of it is a shadow on the floor. */
  sunken = 0;
  private time = Math.random() * 9;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('shade', library, detail);
  }

  override begin(e: Enemy): void {
    super.begin(e);
    this.sunken = 0;
  }

  protected override direct(_e: Enemy, _t: number, i: HumanInput): void {
    i.gliding = true;
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    this.time += dt;
    const phase = e.attackPhase(smoothTime(e, alpha));
    const busy = e.state === 'windup' || e.state === 'attack' || e.state === 'recover';
    let goal = 0;
    if (busy && e.attack?.id === 'shadeStep') goal = smoothstep(0.55, 1, phase);
    else if (busy && e.attack?.id === 'shadeRise') goal = 1 - smoothstep(0.1, 0.5, phase);
    else if (e.state === 'spawn')
      goal = 1 - smoothstep(0.2, 0.8, clamp(e.t / Math.max(0.1, e.arrival), 0, 1));
    this.sunken += (goal - this.sunken) * damp(goal > this.sunken ? 26 : 12, dt);
    const { joints } = this.animator.solver;
    this.palms[0].copy(joints[HAND_R]).applyMatrix4(this.root);
    this.palms[1].copy(joints[HAND_L]).applyMatrix4(this.root);
  }
}

/** Four crystals circle around him. Each shot is one of them. */
export class CasterActor extends HumanEnemyActor {
  /** Where the crystals are, in the world. */
  readonly tips = Array.from({ length: SHARDS.count }, () => new THREE.Vector3());
  /** 0 to 1: how much light has gathered. */
  power = 0;
  private readonly shards: THREE.Mesh[] = [];
  /** How much of each crystal is there. They grow again after the last shot. */
  private readonly grown = Array.from({ length: SHARDS.count }, () => 1);
  private time = Math.random() * 9;
  private angle = 0;
  private raised = 0;
  private low = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('shardCaster', library, detail);
    for (let i = 0; i < SHARDS.count; i++) this.shards.push(this.attach(library, 'tombShard', detail));
  }

  override begin(e: Enemy): void {
    super.begin(e);
    this.grown.fill(1);
    this.raised = this.low = 0;
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    this.time += dt;
    const t = smoothTime(e, alpha);
    const busy = e.state === 'windup' || e.state === 'attack' || e.state === 'recover';
    const phase = busy ? e.attackPhase(t) : 0;
    const volley = busy && e.attack?.id === 'shardVolley';
    const bloom = busy && e.attack?.id === 'shardBloom';
    // Up, points forward, one beside the other: everybody can see that there are four.
    const up = volley ? smoothstep(0.1, 0.7, phase) * (1 - smoothstep(2.05, 2.6, phase)) : 0;
    this.raised += (up - this.raised) * damp(16, dt);
    const down = bloom ? smoothstep(0.1, 0.8, phase) * (1 - smoothstep(1, 1.4, phase)) : 0;
    this.low += (down - this.low) * damp(18, dt);
    const burst = bloom ? smoothstep(1, 1.5, phase) * (1 - smoothstep(2, 2.9, phase)) : 0;
    this.power = Math.max(this.raised * 0.8, this.low, burst);
    this.angle += dt * (0.9 + this.low * 13 + burst * 5);
    const gone = e.state === 'dead' ? clamp(t * 1.5, 0, 1) : e.state === 'stagger' ? 0.25 : 0;
    const count = this.shards.length;
    this.shards.forEach((mesh, i) => {
      const spent = volley && e.state === 'attack' && i < e.spat;
      const back = volley && e.state === 'recover' ? 0 : 1;
      if (spent) this.grown[i] = 0;
      else if (this.grown[i] < 1 && back && e.state !== 'attack')
        this.grown[i] = Math.min(1, this.grown[i] + dt * 1.6);
      const a = this.angle + (i / count) * TAU;
      const r = lerp(0.66, 0.34, this.low) + burst * 1.3 + gone * 0.5;
      const y = lerp(1.3 + Math.sin(this.time * 1.7 + i * 1.9) * 0.1, 0.5, this.low) - gone * 1.1;
      at.set(Math.sin(a) * r, y, Math.cos(a) * r);
      turn.setFromEuler(euler.set(0.16, a, 0, 'YXZ'));
      if (this.raised > 0.001) {
        const side = i - (count - 1) / 2;
        at.lerp(size.set(-side * 0.34, 1.98 - Math.abs(side) * 0.1, 0.12), this.raised);
        // The tip leans over and points at whoever it is meant for.
        turn.slerp(aim.setFromEuler(euler.set(1.35, 0, side * 0.12, 'YXZ')), this.raised);
      }
      const s = this.grown[i] * (1 - gone * 0.6);
      mesh.visible = s > 0.02;
      m4.compose(at, turn, size.setScalar(Math.max(0.02, s)));
      mesh.matrix.multiplyMatrices(this.root, m4);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.castShadow = false;
      this.tips[i].copy(at).applyMatrix4(this.root);
    });
  }
}

const aim = new THREE.Quaternion();

/** A statue that has learned to answer. */
export class TombGuardianActor extends HumanEnemyActor {
  /** Middle of the glaive, for sparks. */
  readonly edge = new THREE.Vector3();

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('tombGuardian', library, detail);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    this.edge.set(0, 1.2, 0).applyMatrix4(this.weapon.matrix);
  }
}

/** Her voice is a thread between two others. */
export class SingerActor extends HumanEnemyActor {
  readonly palms = [new THREE.Vector3(), new THREE.Vector3()] as const;
  readonly mouth = new THREE.Vector3();
  /** 0 to 1: how loud she is. */
  power = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('graveSinger', library, detail);
  }

  protected override direct(_e: Enemy, _t: number, i: HumanInput): void {
    i.gliding = true;
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const busy = e.state === 'windup' || e.state === 'attack';
    const goal = busy ? clamp(e.attackPhase(smoothTime(e, alpha)), 0, 1) : 0;
    this.power += (goal - this.power) * damp(12, dt);
    const { joints, rotations } = this.animator.solver;
    this.mouth.set(0, 0.02, 0.16).applyQuaternion(rotations[HEAD]).add(joints[HEAD]).applyMatrix4(this.root);
    this.palms[0].copy(joints[HAND_R]).applyMatrix4(this.root);
    this.palms[1].copy(joints[HAND_L]).applyMatrix4(this.root);
  }
}
