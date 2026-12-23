import * as THREE from 'three';
import type { EnemyKind } from '../../content/enemies.ts';
import { clamp, damp, lerp, lerpAngle, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { GUARD_STYLE, LANTERN_STYLE, POWDER_STYLE } from './enemyStyles.ts';
import { HumanAnimator, type HumanInput } from './humanAnimator.ts';
import { type HumanStyle, MINER_STYLE } from './humanStyles.ts';
import { placeRoot, smoothTime, type WeaponSample } from './placement.ts';
import { P } from './pose.ts';
import { createSkinned } from './skinnedModel.ts';

interface HumanSpec {
  style: HumanStyle;
  model: string;
  weapon: string;
  /** Part of the weapon that leaves an arc, in metres along it. */
  edge?: readonly [number, number];
}

const SPECS: Partial<Record<EnemyKind, HumanSpec>> = {
  miner: { style: MINER_STYLE, model: 'miner', weapon: 'pickaxe', edge: [0.25, 0.95] },
  powder: { style: POWDER_STYLE, model: 'powderMan', weapon: 'dynamite' },
  guard: { style: GUARD_STYLE, model: 'timberGuard', weapon: 'mineDoor' },
  lantern: { style: LANTERN_STYLE, model: 'lanternBearer', weapon: 'crook' },
};

/** Every enemy with two arms and two legs. */
export class HumanEnemyActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly animator: HumanAnimator;
  readonly trail?: WeaponSample;
  protected readonly look: EnemyLook;
  protected readonly weapon: THREE.Mesh;
  protected readonly root = new THREE.Matrix4();
  private readonly spec: HumanSpec;
  private readonly body: THREE.SkinnedMesh;
  private readonly input: HumanInput = {
    x: 0,
    z: 0,
    yaw: 0,
    vx: 0,
    vz: 0,
    clip: null,
    phase: 0,
    key: '',
    fade: 0.12,
    tremble: 0,
    striding: false,
  };
  private actions = 0;
  private lastState = '';
  private build = 1;

  constructor(kind: EnemyKind, library: ModelLibrary, detail: THREE.Texture) {
    const spec = SPECS[kind];
    if (!spec) throw new Error(`"${kind}" is not a human enemy`);
    this.spec = spec;
    this.animator = new HumanAnimator(spec.style);
    this.look = new EnemyLook(detail);
    this.body = createSkinned(library.get(spec.model), this.look.material, this.animator.solver.matrices);
    this.body.matrixAutoUpdate = false;
    this.weapon = this.attach(library, spec.weapon, detail);
    if (spec.edge) this.trail = { base: new THREE.Vector3(), tip: new THREE.Vector3() };
    this.group.add(this.body);
  }

  /** Something the body carries. It shares flash, glow and dust with the body. */
  protected attach(library: ModelLibrary, model: string, detail: THREE.Texture): THREE.Mesh {
    const mesh = new THREE.Mesh(
      library.get(model).geometry,
      createSculptMaterial(detail, 0.5, this.look.material.u),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    castSimpleShadow(mesh);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.animator.reset();
    this.look.begin(e);
    this.lastState = '';
    this.build = (0.96 + (Math.sin(e.id * 5.1) * 0.5 + 0.5) * 0.09) * e.size;
  }

  hit(angle: number, yaw: number, power: number): void {
    this.look.hit();
    this.animator.hit(angle, yaw, power / this.spec.style.scale);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const t = smoothTime(e, alpha);
    const i = this.input;
    const { style, edge } = this.spec;
    i.x = lerp(e.px, e.x, alpha);
    i.z = lerp(e.pz, e.z, alpha);
    i.yaw = lerpAngle(e.pfacing, e.facing, alpha);
    i.vx = e.state === 'approach' ? e.vx : 0;
    i.vz = e.state === 'approach' ? e.vz : 0;
    i.tremble = 0;
    i.fade = 0.13;
    const state = e.state === 'windup' || e.state === 'attack' || e.state === 'recover' ? 'act' : e.state;
    if (state !== this.lastState || (e.state === 'windup' && e.pt === 0 && e.t < 0.03)) this.actions++;
    this.lastState = state;
    i.key = `${state}${this.actions}`;
    switch (e.state) {
      case 'windup':
      case 'attack':
      case 'recover':
        i.clip = e.attack?.id ?? null;
        i.phase = e.attackPhase(t);
        if (e.state === 'windup') i.tremble = smoothstep(0.4, 1, i.phase);
        break;
      case 'stagger':
        i.clip = e.guardBroken ? 'broken' : 'stagger';
        i.phase = clamp(t / e.staggerFor, 0, 1);
        i.fade = 0.045;
        break;
      case 'spawn':
        i.clip = 'spawn';
        i.phase = clamp(t / e.def.spawnTime, 0, 1);
        break;
      case 'dead':
        i.clip = 'dead';
        i.phase = t / 0.62;
        i.fade = 0.05;
        break;
      default:
        i.clip = null;
        i.fade = 0.2;
    }
    // Frozen solid: the pose stays exactly as it was.
    if (e.status.frozen <= 0 || e.state === 'dead') this.animator.update(i, dt);
    const pose = this.animator.current;
    const { solver } = this.animator;
    placeRoot(this.root, i.x, i.z, i.yaw, style.scale * this.build, pose[P.lift], pose[P.tip], pose[P.tilt]);
    this.body.matrix.copy(this.root);
    this.body.matrixWorldNeedsUpdate = true;
    this.weapon.matrix.multiplyMatrices(this.root, solver.weapon);
    this.weapon.matrixWorldNeedsUpdate = true;
    if (this.trail && edge) {
      const { weaponBase, bladeDirection } = solver;
      this.trail.base.copy(weaponBase).addScaledVector(bladeDirection, edge[0]).applyMatrix4(this.root);
      this.trail.tip.copy(weaponBase).addScaledVector(bladeDirection, edge[1]).applyMatrix4(this.root);
    }
    this.body.castShadow = this.weapon.castShadow = this.look.solid;
    this.look.update(e, t, dt);
  }
}

/** His stick of dynamite is gone after the throw, until he takes out a new one. */
export class PowderManActor extends HumanEnemyActor {
  /** The burning end, for sparks. */
  readonly fuse = new THREE.Vector3();
  burning = false;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('powder', library, detail);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    this.weapon.visible = e.state === 'windup' || e.state === 'approach' || e.state === 'stagger';
    this.burning = e.state === 'windup';
    this.fuse.set(0.043, 0.252, 0.004).applyMatrix4(this.weapon.matrix);
  }
}

const HOOK = new THREE.Vector3(0, 1.1, 0.335);
const hook = new THREE.Vector3();
const swing = new THREE.Quaternion();
const axis = new THREE.Vector3();
const scale = new THREE.Vector3();

/** Carries a lantern that swings from the staff like a real one. */
export class LanternBearerActor extends HumanEnemyActor {
  /** Where the cursed light is, in the world. */
  readonly light = new THREE.Vector3();
  private readonly lantern: THREE.Mesh;
  private readonly last = new THREE.Vector3();
  private readonly speed = new THREE.Vector3();
  private readonly tilt = new THREE.Vector2();
  private readonly tiltSpeed = new THREE.Vector2();
  private fresh = true;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('lantern', library, detail);
    this.lantern = this.attach(library, 'soulLantern', detail);
  }

  override begin(e: Enemy): void {
    super.begin(e);
    this.fresh = true;
    this.tilt.set(0, 0);
    this.tiltSpeed.set(0, 0);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    hook.copy(HOOK).applyMatrix4(this.weapon.matrix);
    if (this.fresh) {
      this.last.copy(hook);
      this.speed.set(0, 0, 0);
      this.fresh = false;
    }
    if (dt > 0) {
      // A pendulum: it lags behind when the hook speeds up and swings on when it stops.
      const k = damp(20, dt);
      const vx = (hook.x - this.last.x) / dt;
      const vz = (hook.z - this.last.z) / dt;
      const ax = vx - this.speed.x;
      const az = vz - this.speed.z;
      this.speed.x += ax * k;
      this.speed.z += az * k;
      this.tiltSpeed.x += (-this.tilt.x * 42 - this.tiltSpeed.x * 2.2) * dt - ax * k * 1.3;
      this.tiltSpeed.y += (-this.tilt.y * 42 - this.tiltSpeed.y * 2.2) * dt - az * k * 1.3;
      this.tilt.x = clamp(this.tilt.x + this.tiltSpeed.x * dt, -1.1, 1.1);
      this.tilt.y = clamp(this.tilt.y + this.tiltSpeed.y * dt, -1.1, 1.1);
    }
    this.last.copy(hook);
    const angle = this.tilt.length();
    if (angle > 1e-4) swing.setFromAxisAngle(axis.set(-this.tilt.y / angle, 0, this.tilt.x / angle), angle);
    else swing.identity();
    const s = scale.setFromMatrixScale(this.weapon.matrix).x * 1.15;
    this.lantern.matrix.compose(hook, swing, scale.setScalar(s));
    this.lantern.matrixWorldNeedsUpdate = true;
    this.lantern.castShadow = this.look.solid;
    this.light.set(0, -0.37, 0).applyMatrix4(this.lantern.matrix);
  }
}
