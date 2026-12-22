import * as THREE from 'three';
import { clamp, lerp, lerpAngle } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { placeRoot, smoothTime } from './placement.ts';
import { RatAnimator, type RatMode } from './ratAnimator.ts';
import { createSkinned } from './skinnedModel.ts';

const RAT_SCALE = 1.45;

export class RatActor implements EnemyActor {
  readonly group = new THREE.Group();
  private readonly look: EnemyLook;
  private readonly animator = new RatAnimator();
  private readonly body: THREE.SkinnedMesh;
  private build = 1;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    this.body = createSkinned(library.get('rat'), this.look.material, this.animator.matrices);
    this.body.matrixAutoUpdate = false;
    this.group.add(this.body);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.look.begin(e);
    this.animator.reset(e.facing);
    this.build = 0.9 + (Math.sin(e.id * 3.7) * 0.5 + 0.5) * 0.22;
  }

  hit(_angle: number, _yaw: number, power: number): void {
    this.look.hit();
    this.animator.hit(power);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const t = smoothTime(e, alpha);
    let mode: RatMode = 'move';
    let phase = 0;
    if (e.state === 'windup' || e.state === 'attack' || e.state === 'recover') {
      mode = 'leap';
      phase = e.attackPhase(t);
    } else if (e.state === 'spawn') {
      mode = 'spawn';
      phase = clamp(t / e.def.spawnTime, 0, 1);
    } else if (e.state === 'stagger') {
      mode = 'stagger';
      phase = clamp(t / e.staggerFor, 0, 1);
    } else if (e.state === 'dead') {
      mode = 'dead';
      phase = t / 1.1;
    }
    const yaw = lerpAngle(e.pfacing, e.facing, alpha);
    if (e.status.frozen <= 0 || e.state === 'dead')
      this.animator.update({ vx: e.vx, vz: e.vz, yaw, mode, phase }, dt);
    const a = this.animator;
    placeRoot(
      this.body.matrix,
      lerp(e.px, e.x, alpha),
      lerp(e.pz, e.z, alpha),
      yaw,
      RAT_SCALE * this.build * e.size,
      a.lift,
      a.tip,
      a.roll,
    );
    this.body.matrixWorldNeedsUpdate = true;
    this.body.castShadow = this.look.solid;
    this.look.update(e, t, dt);
  }
}
