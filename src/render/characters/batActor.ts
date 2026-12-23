import * as THREE from 'three';
import { clamp, lerp, lerpAngle } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { drawSimplyInCrowds } from '../models/shadowRange.ts';
import { BatAnimator, type BatMode } from './batAnimator.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { placeRoot, smoothTime } from './placement.ts';
import { createSkinned } from './skinnedModel.ts';

const BAT_SCALE = 1.12;

export class BatActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly animator = new BatAnimator();
  private readonly body: THREE.SkinnedMesh;
  readonly look: EnemyLook;
  private build = 1;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    this.body = createSkinned(library.get('bat'), this.look.material, this.animator.matrices);
    drawSimplyInCrowds(this.body, () => this.look.simple);
    this.body.matrixAutoUpdate = false;
    this.group.add(this.body);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.animator.reset(e.facing);
    this.look.begin(e);
    this.build = (0.95 + (Math.sin(e.id * 5.1) * 0.5 + 0.5) * 0.12) * e.size;
  }

  hit(_angle: number, _yaw: number, power: number): void {
    this.look.hit();
    this.animator.hit(power);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const t = smoothTime(e, alpha);
    let mode: BatMode = 'move';
    let phase = 0;
    if (e.state === 'windup' || e.state === 'attack' || e.state === 'recover') {
      mode = 'swoop';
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
    const a = this.animator;
    if (e.status.frozen <= 0 || e.state === 'dead') a.update({ vx: e.vx, vz: e.vz, yaw, mode, phase }, dt);
    const x = lerp(e.px, e.x, alpha);
    const z = lerp(e.pz, e.z, alpha);
    const scale = BAT_SCALE * this.build;
    placeRoot(this.body.matrix, x, z, yaw, scale, a.lift / scale, a.tip, a.roll);
    this.body.matrixWorldNeedsUpdate = true;
    this.body.castShadow = this.look.solid;
    this.look.update(e, t, dt);
  }
}
