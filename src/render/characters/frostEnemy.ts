import * as THREE from 'three';
import { PLATES } from '../../content/frost.ts';
import { clamp, damp, lerp, smoothstep, TAU } from '../../shared/math.ts';
import { GOLEM } from '../../shared/rigs.ts';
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
const [CHEST, HAND_R, HAND_L] = [2, 6, 9];

/** The next icicle lies on the crossbow while he aims. */
export class HunterActor extends HumanEnemyActor {
  /** The point of the icicle, where the shot begins. */
  readonly muzzle = new THREE.Vector3();
  /** 0 to 1: how sure his aim is. */
  aim = 0;
  private readonly bolt: THREE.Mesh;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('iceHunter', library, detail);
    this.bolt = this.attach(library, 'frostBolt', detail);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const phase = e.state === 'windup' ? e.attackPhase(smoothTime(e, alpha)) : 0;
    this.aim = phase;
    this.bolt.visible = e.state === 'approach' || e.state === 'windup' || e.state === 'stagger';
    // It grows in the cold of the stock.
    const grown = e.state === 'windup' ? lerp(0.62, 1, smoothstep(0, 0.4, phase)) : 0.62;
    this.bolt.matrix.compose(at.set(0, 0.34, 0.07), turn.identity(), size.setScalar(grown));
    this.bolt.matrix.premultiply(this.weapon.matrix);
    this.bolt.matrixWorldNeedsUpdate = true;
    this.bolt.castShadow = this.look.solid;
    this.muzzle.set(0, 0.8, 0.07).applyMatrix4(this.weapon.matrix);
  }
}

/** Two halves of armour that hang on its shoulders until somebody knocks them off. */
export class GolemActor extends HumanEnemyActor {
  /** Middle of its breast, for the light in there. */
  readonly heart = new THREE.Vector3();
  private readonly plates: readonly [THREE.Mesh, THREE.Mesh];
  private readonly rattle: [number, number] = [0, 0];
  private last = PLATES.count as number;
  private time = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('iceGolem', library, detail);
    this.plates = [this.attach(library, 'frostPlateR', detail), this.attach(library, 'frostPlateL', detail)];
  }

  override begin(e: Enemy): void {
    super.begin(e);
    this.last = e.plates;
    this.rattle[0] = this.rattle[1] = 0;
  }

  protected override direct(e: Enemy, _t: number, i: HumanInput): void {
    if (e.state === 'stagger' && e.staggerFor > 2) i.clip = 'broken';
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    this.time += dt;
    if (e.plates < this.last) this.rattle[e.plates >= 1 ? 0 : 1] = 1;
    this.last = e.plates;
    const { joints, rotations } = this.animator.solver;
    this.plates.forEach((mesh, n) => {
      // The right half goes first.
      mesh.visible = e.plates > 1 - n;
      this.rattle[n] = Math.max(0, this.rattle[n] - dt * 3);
      const loose = this.rattle[n] + (e.plates > 1 - n && e.plates < 2 - n ? 0.14 : 0);
      const shake = Math.sin(this.time * 46 + n) * loose * 0.05;
      turn.setFromEuler(euler.set(shake, shake * 0.6, -shake)).premultiply(rotations[CHEST]);
      m4.compose(joints[CHEST], turn, size.setScalar(1));
      mesh.matrix.multiplyMatrices(this.root, m4);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.castShadow = this.look.solid;
    });
    this.heart
      .set(0, 1.2 - GOLEM.chest[1], 0.3)
      .applyQuaternion(rotations[CHEST])
      .add(joints[CHEST])
      .applyMatrix4(this.root);
  }
}

const SHARDS = 6;

/** Floats in a ring of splinters. While she works they gather between her hands. */
export class WraithActor extends HumanEnemyActor {
  /** Between her hands, where the ward begins. */
  readonly palms = new THREE.Vector3();
  /** Strength of the light there. */
  power = 0;
  private readonly shards: THREE.Mesh[] = [];
  private time = Math.random() * 9;
  private angle = 0;
  private gather = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('frostWraith', library, detail);
    for (let i = 0; i < SHARDS; i++) this.shards.push(this.attach(library, 'frostShard', detail));
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    this.time += dt;
    const { joints } = this.animator.solver;
    const t = smoothTime(e, alpha);
    const casting = e.attack?.kind === 'ward' && e.state === 'windup';
    this.palms.copy(joints[HAND_R]).add(joints[HAND_L]).multiplyScalar(0.5);
    const goal = casting ? smoothstep(0.1, 0.8, e.attackPhase(t)) : 0;
    this.gather += (goal - this.gather) * damp(goal > this.gather ? 14 : 5, dt);
    const burst = e.attack?.kind === 'burst' ? e.attackPhase(t) : 0;
    this.power = Math.max(this.gather, burst < 1 ? burst * 0.8 : burst < 2 ? 1 : 0);
    this.angle += dt * (1.1 + this.gather * 9 + (burst > 0 && burst < 1 ? burst * 8 : 0));
    const spread = burst > 1 ? 1 + smoothstep(1, 1.6, burst) * (1 - smoothstep(2, 3, burst)) * 1.4 : 1;
    const gone = e.state === 'dead' ? clamp(t * 1.6, 0, 1) : 0;
    this.shards.forEach((mesh, i) => {
      const a = this.angle + (i / SHARDS) * TAU;
      const r = lerp(0.62 + Math.sin(this.time * 1.3 + i * 2) * 0.05, 0.2, this.gather) * spread + gone * 0.5;
      const y = 1.22 + Math.sin(this.time * 1.9 + i * 1.7) * 0.12 - gone * 1.2;
      at.set(Math.sin(a) * r, y, Math.cos(a) * r);
      if (this.gather > 0) at.lerp(size.copy(this.palms).add(euler3(a, 0.22)), this.gather);
      turn.setFromEuler(euler.set(Math.sin(this.time + i) * 0.5, a, 0.25 + spread * 0.4 - 0.4));
      m4.compose(at, turn, size.setScalar(0.62 + (i % 3) * 0.2 - gone * 0.5));
      mesh.matrix.multiplyMatrices(this.root, m4);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.castShadow = false;
    });
    this.palms.applyMatrix4(this.root);
  }
}

const ring = new THREE.Vector3();
const euler3 = (a: number, r: number): THREE.Vector3 => ring.set(Math.sin(a) * r, Math.cos(a) * r, 0);
