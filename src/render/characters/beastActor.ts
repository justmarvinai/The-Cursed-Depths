import * as THREE from 'three';
import { clamp, lerp, lerpAngle } from '../../shared/math.ts';
import { RIGS } from '../../shared/rigs.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { drawSimplyInCrowds } from '../models/shadowRange.ts';
import {
  type BeastAnimator,
  type BeastInput,
  type BeastMode,
  HoundAnimator,
  NewtAnimator,
} from './beastAnimator.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { placeRoot, smoothTime } from './placement.ts';
import { createSkinned } from './skinnedModel.ts';

const RAD = Math.PI / 180;
const SPECS = {
  salamander: { model: 'lavaNewt', scale: 1.22, create: () => new NewtAnimator(RIGS.lavaNewt) },
  ashHound: { model: 'lavaHound', scale: 1.24, create: () => new HoundAnimator(RIGS.lavaHound) },
} as const;
/** Which movement belongs to which attack. */
const MOVES: Readonly<Record<string, BeastMode>> = {
  dart: 'dart',
  tail: 'tail',
  bite: 'snap',
  snap: 'snap',
  houndLeap: 'leap',
};
const bone = new THREE.Matrix4();

/** Everything that hunts on four legs. */
export class BeastActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  private readonly animator: BeastAnimator;
  private readonly body: THREE.SkinnedMesh;
  private readonly scale: number;
  private readonly input: BeastInput = { vx: 0, vz: 0, yaw: 0, mode: 'move', phase: 0 };
  private build = 1;

  constructor(kind: keyof typeof SPECS, library: ModelLibrary, detail: THREE.Texture) {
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
    this.animator.reset(e.facing);
    this.build = (0.94 + (Math.sin(e.id * 3.7) * 0.5 + 0.5) * 0.13) * e.size;
  }

  hit(_angle: number, _yaw: number, power: number): void {
    this.look.hit();
    this.animator.hit(power * 0.7);
  }

  /** Where a point of the resting body is now, in the world. */
  locate(out: THREE.Vector3, index: number): THREE.Vector3 {
    return out
      .applyMatrix4(bone.fromArray(this.animator.matrices, index * 16))
      .applyMatrix4(this.body.matrix);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const t = smoothTime(e, alpha);
    const i = this.input;
    i.vx = e.vx;
    i.vz = e.vz;
    i.yaw = lerpAngle(e.pfacing, e.facing, alpha);
    i.mode = 'move';
    i.phase = 0;
    if (e.state === 'windup' || e.state === 'attack' || e.state === 'recover') {
      i.mode = MOVES[e.attack?.id ?? ''] ?? 'snap';
      i.phase = e.attackPhase(t);
    } else if (e.state === 'spawn') {
      i.mode = 'spawn';
      i.phase = e.arrival > 0 ? clamp(t / e.arrival, 0, 1) : 1;
    } else if (e.state === 'stagger') {
      i.mode = 'stagger';
      i.phase = clamp(t / e.staggerFor, 0, 1);
    } else if (e.state === 'dead') {
      i.mode = 'dead';
      i.phase = t / 0.9;
    }
    const a = this.animator;
    if (e.status.frozen <= 0 || e.state === 'dead') a.update(i, dt);
    placeRoot(
      this.body.matrix,
      lerp(e.px, e.x, alpha),
      lerp(e.pz, e.z, alpha),
      i.yaw + a.spin * RAD,
      this.scale * this.build,
      a.lift,
      a.tip,
      a.roll,
    );
    this.body.matrixWorldNeedsUpdate = true;
    this.body.castShadow = this.look.solid;
    this.look.update(e, t, dt);
  }
}
