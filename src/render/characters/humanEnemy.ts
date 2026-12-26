import * as THREE from 'three';
import type { EnemyKind } from '../../content/enemies.ts';
import { BOSS } from '../../content/foreman.ts';
import { clamp, damp, lerp, lerpAngle, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow, drawSimplyInCrowds } from '../models/shadowRange.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { GUARD_STYLE, LANTERN_STYLE, POWDER_STYLE } from './enemyStyles.ts';
import { FOREMAN_STYLE } from './foremanStyle.ts';
import {
  FROSTLING_STYLE,
  FROZEN_MINER_STYLE,
  GOLEM_STYLE,
  HUNTER_STYLE,
  WRAITH_STYLE,
} from './frostStyles.ts';
import { GRAVEDIGGER_STYLE } from './gravediggerStyle.ts';
import { HumanAnimator, type HumanInput } from './humanAnimator.ts';
import { type HumanStyle, MINER_STYLE } from './humanStyles.ts';
import { MOTHER_STYLE, WALKER_STYLE } from './jungleStyles.ts';
import { DEMON_STYLE, PRIEST_STYLE, SLAGGER_STYLE } from './lavaStyles.ts';
import { DOWSER_STYLE, DRILLER_STYLE } from './mineStyles.ts';
import { placeRoot, smoothTime, type WeaponSample } from './placement.ts';
import { P } from './pose.ts';
import { createSkinned } from './skinnedModel.ts';
import {
  CASTER_STYLE,
  DELVER_STYLE,
  GUARDIAN_STYLE,
  LAMPLIGHTER_STYLE,
  SHADE_STYLE,
  SINGER_STYLE,
} from './tombStyles.ts';
import { WARDEN_STYLE } from './wardenStyle.ts';

interface HumanSpec {
  style: HumanStyle;
  model: string;
  /** Some have nothing but their hands. */
  weapon?: string;
  /** Part of the weapon that leaves an arc, in metres along it. */
  edge?: readonly [number, number];
  /** Larger than the model of the weapon. */
  weaponSize?: number;
}

const SPECS: Partial<Record<EnemyKind, HumanSpec>> = {
  miner: { style: MINER_STYLE, model: 'miner', weapon: 'pickaxe', edge: [0.25, 0.95] },
  powder: { style: POWDER_STYLE, model: 'powderMan', weapon: 'dynamite' },
  guard: { style: GUARD_STYLE, model: 'timberGuard', weapon: 'mineDoor' },
  driller: { style: DRILLER_STYLE, model: 'driller', weapon: 'handDrill' },
  dowser: { style: DOWSER_STYLE, model: 'dowser', weapon: 'dowsingRod' },
  lantern: { style: LANTERN_STYLE, model: 'lanternBearer', weapon: 'crook' },
  frostling: { style: FROSTLING_STYLE, model: 'frostling' },
  frozenMiner: { style: FROZEN_MINER_STYLE, model: 'frostMiner', weapon: 'frostPick', edge: [0.3, 0.98] },
  iceHunter: { style: HUNTER_STYLE, model: 'frostHunter', weapon: 'frostCrossbow' },
  iceGolem: { style: GOLEM_STYLE, model: 'frostGolem', edge: [-0.2, 0.22] },
  frostWraith: { style: WRAITH_STYLE, model: 'frostWraith' },
  fireDemon: { style: DEMON_STYLE, model: 'lavaDemon' },
  lavaGolem: { style: SLAGGER_STYLE, model: 'lavaGolem', edge: [-0.2, 0.26] },
  cinderPriest: { style: PRIEST_STYLE, model: 'lavaPriest', weapon: 'lavaCenser' },
  rootwalker: { style: WALKER_STYLE, model: 'jungleRootwalker', weapon: 'jungleLash', edge: [0.9, 2.4] },
  sporeMother: { style: MOTHER_STYLE, model: 'jungleMother' },
  foreman: {
    style: FOREMAN_STYLE,
    model: 'foreman',
    weapon: 'foremans-maul',
    edge: [0.95, 1.55],
    weaponSize: 1.3,
  },
  frostWarden: { style: WARDEN_STYLE, model: 'frostWarden', weapon: 'wardens-vigil', edge: [1.08, 1.68] },
  delver: { style: DELVER_STYLE, model: 'tombDelver', weapon: 'pickaxe', edge: [0.25, 0.95] },
  shade: { style: SHADE_STYLE, model: 'tombShade', edge: [-0.15, 0.24] },
  shardCaster: { style: CASTER_STYLE, model: 'tombCaster' },
  tombGuardian: {
    style: GUARDIAN_STYLE,
    model: 'tombGuardian',
    weapon: 'tombGlaive',
    edge: [0.95, 1.8],
  },
  graveSinger: { style: SINGER_STYLE, model: 'tombSinger' },
  gravedigger: { style: GRAVEDIGGER_STYLE, model: 'tombGravedigger', weapon: 'last-word', edge: [1.1, 1.74] },
  unquietOne: { style: LAMPLIGHTER_STYLE, model: 'tombLamplighter', weapon: 'tombPole', edge: [0.7, 1.28] },
};

const size = new THREE.Vector3();

const RAD = Math.PI / 180;

/** Every enemy with two arms and two legs. */
export class HumanEnemyActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly animator: HumanAnimator;
  readonly trail?: WeaponSample;
  readonly look: EnemyLook;
  protected readonly weapon: THREE.Mesh;
  readonly root = new THREE.Matrix4();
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
    drawSimplyInCrowds(this.body, () => this.look.simple);
    this.body.matrixAutoUpdate = false;
    this.weapon = spec.weapon ? this.attach(library, spec.weapon, detail) : new THREE.Mesh();
    if (spec.edge) this.trail = { base: new THREE.Vector3(), tip: new THREE.Vector3() };
    this.group.add(this.body);
  }

  /** Bodies with moves of their own change what is shown here. */
  protected direct(_e: Enemy, _t: number, _i: HumanInput): void {}

  /** Something the body carries. It shares flash, glow and dust with the body. */
  protected attach(library: ModelLibrary, model: string, detail: THREE.Texture): THREE.Mesh {
    const mesh = new THREE.Mesh(
      library.get(model).geometry,
      createSculptMaterial(detail, 0.5, this.look.material.u),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    castSimpleShadow(mesh);
    drawSimplyInCrowds(mesh, () => this.look.simple);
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
        i.phase = e.arrival > 0 ? clamp(t / e.arrival, 0, 1) : 1;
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
    i.striding = false;
    if (e.state === 'attack' && e.attack?.kind === 'rush') {
      // Runs with the legs, everything else holds still.
      const speed = e.attack.lunge / e.attack.active;
      i.phase = 1 + Math.min(1, t * 3.5);
      i.striding = true;
      i.vx = Math.sin(i.yaw) * speed;
      i.vz = Math.cos(i.yaw) * speed;
    }
    this.direct(e, t, i);
    // Frozen solid: the pose stays exactly as it was.
    if (e.status.frozen <= 0 || e.state === 'dead') this.animator.update(i, dt);
    const pose = this.animator.current;
    const { solver } = this.animator;
    placeRoot(
      this.root,
      i.x,
      i.z,
      i.yaw + pose[P.spin] * RAD,
      style.scale * this.build,
      pose[P.lift],
      pose[P.tip],
      pose[P.tilt],
    );
    this.body.matrix.copy(this.root);
    this.body.matrixWorldNeedsUpdate = true;
    this.weapon.matrix.multiplyMatrices(this.root, solver.weapon);
    if (this.spec.weaponSize) this.weapon.matrix.scale(size.setScalar(this.spec.weaponSize));
    this.weapon.matrixWorldNeedsUpdate = true;
    if (this.trail && edge) {
      const { weaponBase, bladeDirection } = solver;
      this.trail.base.copy(weaponBase).addScaledVector(bladeDirection, edge[0]).applyMatrix4(this.root);
      this.trail.tip.copy(weaponBase).addScaledVector(bladeDirection, edge[1]).applyMatrix4(this.root);
    }
    this.body.castShadow = this.look.solid;
    this.weapon.castShadow = this.look.solid && !this.look.throng;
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

const spin = new THREE.Matrix4();

/** The screw in front of his machine turns, faster and faster before he runs. */
export class DrillerActor extends HumanEnemyActor {
  /** The point of the screw, for sparks. */
  readonly point = new THREE.Vector3();
  /** 0 to 1: how wildly it turns. */
  power = 0;
  private readonly bit: THREE.Mesh;
  private angle = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('driller', library, detail);
    this.bit = this.attach(library, 'drillBit', detail);
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const busy = e.state === 'windup' || e.state === 'attack';
    const goal = e.state === 'dead' || e.state === 'stagger' ? 0 : busy ? 1 : 0.16;
    this.power += (goal - this.power) * damp(goal > this.power ? 5 : 3.5, dt);
    if (e.status.frozen <= 0) this.angle += this.power * dt * 34;
    this.bit.matrix.multiplyMatrices(this.weapon.matrix, spin.makeRotationY(this.angle));
    this.bit.matrixWorldNeedsUpdate = true;
    this.bit.castShadow = this.look.solid && !this.look.throng;
    this.point.set(0, 1, 0).applyMatrix4(this.weapon.matrix);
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

/** Where the bell hangs on his belt, seen from the hips. */
const BELT = new THREE.Vector3(0.35, 0.02, 0.17);
const DEATH = 2.6;
const hang = new THREE.Vector3();
const bellTurn = new THREE.Quaternion();
const bellSize = new THREE.Vector3(1, 1, 1);
const HANDLE = new THREE.Vector3(0, -0.06, 0);
const grasp = new THREE.Vector3();

/** The first boss: works while nobody is there, runs, and carries a bell. */
export class ForemanActor extends HumanEnemyActor {
  private readonly bell: THREE.Mesh;
  private readonly bellMatrix = new THREE.Matrix4();
  /** Counts the strokes while he works, for sparks and sound. */
  strokes = 0;
  /** Strength of the cursed light around him. */
  glow = 0;
  private worked = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('foreman', library, detail);
    this.bell = this.attach(library, 'handBell', detail);
  }

  protected override direct(e: Enemy, t: number, i: HumanInput): void {
    switch (e.state) {
      case 'idle': {
        i.clip = 'work';
        i.phase = (t / 1.5) % 1;
        const n = Math.floor(t / 1.5 + 0.3);
        if (n > this.worked) this.strokes++;
        this.worked = n;
        break;
      }
      case 'alert':
        this.worked = 0;
        i.clip = 'notice';
        i.phase = clamp(t / BOSS.intro, 0, 1);
        i.fade = 0.3;
        break;
      case 'attack':
        // Runs with the legs, everything else holds still.
        if (e.attack?.kind !== 'charge') break;
        i.phase = 1 + Math.min(1, t * 2);
        i.striding = true;
        i.vx = Math.sin(i.yaw) * BOSS.run.speed;
        i.vz = Math.cos(i.yaw) * BOSS.run.speed;
        break;
      case 'stagger':
        i.clip = e.staggerFor > 2 ? 'broken' : 'stagger';
        break;
      case 'dead':
        i.phase = t / DEATH;
        break;
    }
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    const { solver } = this.animator;
    const t = smoothTime(e, alpha);
    this.glow = e.state === 'dead' ? Math.max(0, 26 - t * 7) : e.state === 'windup' ? 24 : 15;
    const phase = e.attack?.kind === 'call' ? e.attackPhase(t) : 9;
    // From the belt into the hand, and back.
    const held = smoothstep(0.34, 0.46, phase) * smoothstep(2.62, 2.5, phase);
    const [hips, hand] = [0, 9];
    hang.copy(BELT).applyQuaternion(solver.rotations[hips]).add(solver.joints[hips]);
    if (held > 0)
      hang.lerp(grasp.copy(HANDLE).applyQuaternion(solver.rotations[hand]).add(solver.joints[hand]), held);
    bellTurn.identity();
    if (held > 0.5) {
      const ring = phase > 0.9 && phase < 2.2 ? Math.sin((phase - 1) * 17.5) : 0;
      bellTurn.setFromAxisAngle(size.set(0, 0, 1), ring * 0.8);
    } else bellTurn.setFromAxisAngle(size.set(0, 0, 1), this.animator.current[P.hipYaw] * 0.006);
    this.bellMatrix.compose(hang, bellTurn, bellSize.setScalar(1 + held * 0.25));
    this.bell.matrix.multiplyMatrices(this.root, this.bellMatrix);
    this.bell.matrixWorldNeedsUpdate = true;
    this.bell.castShadow = this.look.solid;
  }
}
