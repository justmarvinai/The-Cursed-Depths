import * as THREE from 'three';
import { clamp, lerp, lerpAngle } from '../../shared/math.ts';
import { CRAWLER, RIGS, WEAVER } from '../../shared/rigs.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { drawSimplyInCrowds } from '../models/shadowRange.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { placeRoot, smoothTime } from './placement.ts';
import { createSkinned } from './skinnedModel.ts';
import { SpiderAnimator, type SpiderInput } from './spiderAnimator.ts';

const SPECS = {
  crawler: { model: 'crawler', rig: RIGS.crawler, proportions: CRAWLER, scale: 1.12 },
  frostSpider: { model: 'frostSpider', rig: RIGS.frostSpider, proportions: WEAVER, scale: 1.16 },
} as const;
export type SpiderKind = keyof typeof SPECS;

/** Everything that walks on eight legs. */
export class SpiderActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  private readonly animator: SpiderAnimator;
  private readonly body: THREE.SkinnedMesh;
  private readonly scale: number;
  private readonly input: SpiderInput = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, mode: 'move', phase: 0 };
  private build = 1;

  constructor(kind: SpiderKind, library: ModelLibrary, detail: THREE.Texture) {
    const { model, rig, proportions, scale } = SPECS[kind];
    this.scale = scale;
    this.look = new EnemyLook(detail);
    this.animator = new SpiderAnimator(rig, proportions, scale);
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
    this.animator.reset();
    this.build = e.size * (0.94 + (Math.sin(e.id * 4.3) * 0.5 + 0.5) * 0.14);
  }

  hit(_angle: number, _yaw: number, power: number): void {
    this.look.hit();
    this.animator.hit(power * 0.5);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const t = smoothTime(e, alpha);
    const i = this.input;
    i.x = lerp(e.px, e.x, alpha);
    i.z = lerp(e.pz, e.z, alpha);
    i.yaw = lerpAngle(e.pfacing, e.facing, alpha);
    i.vx = e.vx;
    i.vz = e.vz;
    i.mode = 'move';
    i.phase = 0;
    const jumps = e.attack?.kind === 'pounce';
    switch (e.state) {
      case 'windup':
      case 'attack':
      case 'recover': {
        const phase = e.attackPhase(t);
        i.mode =
          e.attack?.kind === 'web'
            ? 'web'
            : !jumps
              ? 'stab'
              : phase < 1
                ? 'crouch'
                : phase < 2
                  ? 'jump'
                  : 'stuck';
        i.phase = jumps ? phase % 1 : phase;
        break;
      }
      case 'spawn':
        i.mode = 'spawn';
        i.phase = clamp(t / e.def.spawnTime, 0, 1);
        break;
      case 'stagger':
        i.mode = 'stagger';
        i.phase = clamp(t / e.staggerFor, 0, 1);
        break;
      case 'dead':
        i.mode = 'dead';
        i.phase = t / 1.1;
        break;
    }
    const a = this.animator;
    if (e.status.frozen <= 0 || e.state === 'dead') a.update(i, dt);
    placeRoot(this.body.matrix, i.x, i.z, i.yaw, this.scale * this.build, a.lift, a.tip, a.roll);
    this.body.matrixWorldNeedsUpdate = true;
    this.body.castShadow = this.look.solid;
    this.look.update(e, t, dt);
  }
}
