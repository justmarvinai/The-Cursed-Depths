import * as THREE from 'three';
import { DASH, PLAYER } from '../../content/balance.ts';
import { clamp, lerp, lerpAngle, smoothstep } from '../../shared/math.ts';
import { CORPSE_TIME, type Enemy } from '../../sim/entities/enemy.ts';
import type { Player } from '../../sim/entities/player.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from '../scene/roomMesh.ts';
import { Cape, type CapeBody } from './cape.ts';
import { HumanAnimator, type HumanInput } from './humanAnimator.ts';
import { HERO_STYLE, MINER_STYLE } from './humanStyles.ts';
import { P } from './pose.ts';
import { RatAnimator, type RatMode } from './ratAnimator.ts';
import { createSkinned } from './skinnedModel.ts';

const RAD = Math.PI / 180;
const euler = new THREE.Euler();
const quaternion = new THREE.Quaternion();
const position = new THREE.Vector3();
const size = new THREE.Vector3();
const tip = new THREE.Matrix4();

const smoothTime = (e: { t: number; pt: number }, alpha: number): number => e.pt + (e.t - e.pt) * alpha;

/** Places a body: position and turn, then lift and fall. */
function placeRoot(
  out: THREE.Matrix4,
  x: number,
  z: number,
  yaw: number,
  scale: number,
  lift: number,
  pitch: number,
  roll: number,
): void {
  out.compose(
    position.set(x, groundHeight(x, z), z),
    quaternion.setFromEuler(euler.set(0, yaw, 0)),
    size.setScalar(scale),
  );
  if (lift !== 0 || pitch !== 0 || roll !== 0) {
    tip.compose(
      position.set(0, lift, 0),
      quaternion.setFromEuler(euler.set(pitch * RAD, 0, roll * RAD)),
      size.setScalar(1),
    );
    out.multiply(tip);
  }
}

export interface WeaponSample {
  base: THREE.Vector3;
  tip: THREE.Vector3;
}

export class HeroActor {
  readonly group = new THREE.Group();
  readonly material: SculptMaterial;
  readonly animator = new HumanAnimator(HERO_STYLE);
  readonly root = new THREE.Matrix4();
  /** Filled every frame while the blade cuts: where it was between the last frame and this one. */
  readonly trail: WeaponSample[] = Array.from({ length: 10 }, () => ({
    base: new THREE.Vector3(),
    tip: new THREE.Vector3(),
  }));
  trailCount = 0;
  private readonly body: THREE.SkinnedMesh;
  private readonly sword: THREE.Mesh;
  private readonly cape: Cape;
  private readonly capeBody: CapeBody;
  private readonly chest = new THREE.Matrix4();
  private readonly input: HumanInput = {
    x: 0,
    z: 0,
    yaw: 0,
    vx: 0,
    vz: 0,
    clip: null,
    phase: 0,
    key: '',
    fade: 0.1,
    tremble: 0,
    striding: false,
  };
  private readonly previous = { phase: 0, x: 0, z: 0, yaw: 0, attack: '' };
  private action = 0;
  private lastState = '';
  private flash = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.material = createSculptMaterial(detail, 0.85);
    this.body = createSkinned(library.get('hero'), this.material, this.animator.solver.matrices);
    this.body.matrixAutoUpdate = false;
    this.sword = new THREE.Mesh(
      library.get('longsword').geometry,
      createSculptMaterial(detail, 0.35, this.material.u),
    );
    this.sword.castShadow = true;
    castSimpleShadow(this.sword);
    this.sword.matrixAutoUpdate = false;
    this.sword.frustumCulled = false;
    const cloth = createSculptMaterial(detail, 0.5, this.material.u);
    cloth.side = THREE.DoubleSide;
    this.cape = new Cape(cloth, HERO_STYLE.scale);
    const capsule = (r: number) => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      r: r * HERO_STYLE.scale,
    });
    this.capeBody = {
      capsules: [
        capsule(0.215),
        capsule(0.2),
        capsule(0.125),
        capsule(0.125),
        capsule(0.105),
        capsule(0.105),
        capsule(0.12),
      ],
    };
    this.group.add(this.body, this.sword, this.cape.mesh);
  }

  reset(): void {
    this.animator.reset();
    this.cape.reset();
    this.lastState = '';
    this.flash = 0;
  }

  hurt(angle: number, yaw: number, heavy: boolean): void {
    this.flash = 1;
    this.animator.hit(angle, yaw, heavy ? 13 : 8);
  }

  /** Bones and place of the current pose, for the ghosts of a dash. */
  copyPose(matrices: Float32Array, root: THREE.Matrix4): void {
    matrices.set(this.animator.solver.matrices);
    root.copy(this.root);
  }

  /** World position of a joint of the last frame. */
  joint(index: number, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.animator.solver.joints[index]).applyMatrix4(this.root);
  }

  update(p: Player, alpha: number, dt: number): void {
    const x = lerp(p.px, p.x, alpha);
    const z = lerp(p.pz, p.z, alpha);
    const yaw = lerpAngle(p.pfacing, p.facing, alpha);
    const t = smoothTime(p, alpha);
    const i = this.input;
    i.x = x;
    i.z = z;
    i.yaw = yaw;
    i.vx = p.vx;
    i.vz = p.vz;
    i.fade = 0.12;
    i.tremble = 0;
    i.striding = p.state === 'attack' && Math.hypot(p.vx, p.vz) > 0.8;
    const fresh =
      p.state !== this.lastState ||
      (p.state === 'attack' && t < this.previous.phase - 1e-4 && p.attack?.id !== this.previous.attack);
    if (fresh) this.action++;
    this.lastState = p.state;
    switch (p.state) {
      case 'attack':
        i.clip = p.attack?.id ?? null;
        i.phase = p.attackPhase(t);
        i.fade = 0.055;
        if (i.striding && p.freeze <= 0) {
          i.vx = (p.x - p.px) * 60;
          i.vz = (p.z - p.pz) * 60;
        }
        break;
      case 'dash':
        i.clip = 'dash';
        i.phase = clamp(t / DASH.duration, 0, 1);
        i.fade = 0.05;
        i.vx = (p.x - p.px) * 60;
        i.vz = (p.z - p.pz) * 60;
        break;
      case 'stagger':
        i.clip = 'stagger';
        i.phase = clamp(t / PLAYER.heavyStagger, 0, 1);
        i.fade = 0.04;
        break;
      case 'dead':
        i.clip = 'dead';
        i.phase = t / 1.1;
        i.fade = 0.08;
        break;
      default:
        i.clip = null;
        i.phase = 0;
    }
    i.key = `${p.state}${p.attack?.id ?? ''}${this.action}`;
    this.animator.update(i, dt);
    const pose = this.animator.current;
    this.sampleTrail(i, p);

    placeRoot(this.root, x, z, yaw, HERO_STYLE.scale, pose[P.lift], pose[P.tip], pose[P.tilt]);
    this.body.matrix.copy(this.root);
    this.body.matrixWorldNeedsUpdate = true;
    this.sword.matrix.multiplyMatrices(this.root, this.animator.solver.weapon);
    this.sword.matrixWorldNeedsUpdate = true;
    this.updateCape(dt);
    this.flash = Math.max(0, this.flash - dt * 7);
    this.material.u.uFlash.value = this.flash * 0.75;
  }

  private updateCape(dt: number): void {
    const s = this.animator.solver;
    this.chest.fromArray(s.matrices, 2 * 16).premultiply(this.root);
    const pairs: [number, number][] = [
      [0, 2],
      [2, 3],
      [10, 11],
      [13, 14],
      [11, 12],
      [14, 15],
    ];
    pairs.forEach(([a, b], k) => {
      const c = this.capeBody.capsules[k];
      this.joint(a, c.a);
      this.joint(b, c.b);
    });
    const head = this.capeBody.capsules[6];
    this.joint(4, head.a);
    this.joint(7, head.b);
    this.cape.update(this.chest, this.capeBody, dt);
  }

  /** Re-poses the hero a few times between frames, so fast swings leave a round trail. */
  private sampleTrail(i: HumanInput, p: Player): void {
    const last = this.previous;
    this.trailCount = 0;
    const cutting = p.state === 'attack' && i.clip !== null && i.phase > 0.96 && last.phase < 2.3;
    if (cutting && i.clip && i.phase > last.phase && last.attack === i.clip) {
      const pose = this.animator.current.slice();
      const n = Math.min(this.trail.length, 2 + Math.ceil((i.phase - last.phase) * 9));
      for (let k = 1; k <= n; k++) {
        const u = k / n;
        const phase = lerp(last.phase, i.phase, u);
        if (phase < 0.96 || phase > 2.3) continue;
        this.animator.solveAt(i.clip, phase);
        placeRoot(
          this.root,
          lerp(last.x, i.x, u),
          lerp(last.z, i.z, u),
          lerpAngle(last.yaw, i.yaw, u),
          HERO_STYLE.scale,
          0,
          0,
          0,
        );
        const s = this.trail[this.trailCount++];
        const { weaponBase, bladeDirection } = this.animator.solver;
        s.base.copy(weaponBase).addScaledVector(bladeDirection, 0.42).applyMatrix4(this.root);
        s.tip.copy(weaponBase).addScaledVector(bladeDirection, 1.3).applyMatrix4(this.root);
      }
      this.animator.solver.solve(pose);
    }
    last.phase = p.state === 'attack' ? i.phase : 0;
    last.x = i.x;
    last.z = i.z;
    last.yaw = i.yaw;
    last.attack = i.clip ?? '';
  }
}

/** What every enemy body can do, whatever its anatomy. */
export interface EnemyActor {
  readonly group: THREE.Group;
  readonly material: SculptMaterial;
  begin(e: Enemy): void;
  hit(angle: number, yaw: number, power: number): void;
  update(e: Enemy, alpha: number, dt: number): void;
}

/** Parts all enemies share: flash when hit, glow when committed, crumbling to dust. */
class EnemyLook {
  readonly material: SculptMaterial;
  private flash = 0;
  private charge = 0;

  constructor(detail: THREE.Texture) {
    this.material = createSculptMaterial(detail, 1.15);
  }

  begin(e: Enemy): void {
    this.flash = this.charge = 0;
    const r = Math.sin(e.id * 12.9) * 0.5 + 0.5;
    const g = Math.sin(e.id * 7.3 + 2) * 0.5 + 0.5;
    this.material.u.uTint.value.setRGB(1.02 + r * 0.32, 1.04 + g * 0.26, 1.04 + (1 - r) * 0.28);
  }

  hit(): void {
    this.flash = 1;
  }

  /** Dust casts no shadow. */
  get solid(): boolean {
    return this.material.u.uDissolve.value < 0.3;
  }

  update(e: Enemy, t: number, dt: number): void {
    const u = this.material.u;
    this.flash = Math.max(0, this.flash - dt * 9);
    u.uFlash.value = this.flash * 0.85;
    let goal = 0;
    if (e.state === 'windup')
      goal = 0.25 + smoothstep(0.3, 1, e.attackPhase(t)) * (e.attack?.heavy ? 1.1 : 0.6);
    else if (e.state === 'attack') goal = 0.7;
    this.charge += (goal - this.charge) * Math.min(1, dt * 16);
    u.uCharge.value = this.charge;
    u.uDissolve.value = e.state === 'dead' ? smoothstep(0.42, CORPSE_TIME, t) : 0;
    u.uGlow.value =
      e.state === 'dead' ? Math.max(0, 1 - t * 2.4) : e.state === 'windup' ? 1 + this.charge : 1;
  }
}

export class MinerActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly animator = new HumanAnimator(MINER_STYLE);
  private readonly look: EnemyLook;
  private readonly body: THREE.SkinnedMesh;
  private readonly pick: THREE.Mesh;
  private readonly root = new THREE.Matrix4();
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
  /** The point of the pick in the world, for its trail. */
  readonly trail: WeaponSample = { base: new THREE.Vector3(), tip: new THREE.Vector3() };
  private windups = 0;
  private lastState = '';
  private build = 1;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    this.body = createSkinned(library.get('miner'), this.look.material, this.animator.solver.matrices);
    this.body.matrixAutoUpdate = false;
    this.pick = new THREE.Mesh(
      library.get('pickaxe').geometry,
      createSculptMaterial(detail, 0.5, this.look.material.u),
    );
    this.pick.castShadow = this.pick.receiveShadow = true;
    castSimpleShadow(this.pick);
    this.pick.matrixAutoUpdate = false;
    this.pick.frustumCulled = false;
    this.group.add(this.body, this.pick);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.animator.reset();
    this.look.begin(e);
    this.lastState = '';
    this.build = 0.96 + (Math.sin(e.id * 5.1) * 0.5 + 0.5) * 0.09;
  }

  hit(angle: number, yaw: number, power: number): void {
    this.look.hit();
    this.animator.hit(angle, yaw, power);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const t = smoothTime(e, alpha);
    const i = this.input;
    i.x = lerp(e.px, e.x, alpha);
    i.z = lerp(e.pz, e.z, alpha);
    i.yaw = lerpAngle(e.pfacing, e.facing, alpha);
    i.vx = e.state === 'approach' ? e.vx : 0;
    i.vz = e.state === 'approach' ? e.vz : 0;
    i.tremble = 0;
    i.fade = 0.13;
    if (e.state === 'windup' && this.lastState !== 'windup') this.windups++;
    this.lastState = e.state;
    switch (e.state) {
      case 'windup':
      case 'attack':
      case 'recover':
        i.clip = e.attack?.id ?? null;
        i.phase = e.attackPhase(t);
        i.key = `a${this.windups}`;
        if (e.state === 'windup') i.tremble = smoothstep(0.4, 1, i.phase);
        break;
      case 'stagger':
        i.clip = 'stagger';
        i.phase = clamp(t / e.def.staggerTime, 0, 1);
        i.key = `s${e.health}`;
        i.fade = 0.045;
        break;
      case 'spawn':
        i.clip = 'spawn';
        i.phase = clamp(t / e.def.spawnTime, 0, 1);
        i.key = 'spawn';
        break;
      case 'dead':
        i.clip = 'dead';
        i.phase = t / 0.62;
        i.key = 'dead';
        i.fade = 0.05;
        break;
      default:
        i.clip = null;
        i.key = 'walk';
        i.fade = 0.2;
    }
    this.animator.update(i, dt);
    const pose = this.animator.current;
    placeRoot(
      this.root,
      i.x,
      i.z,
      i.yaw,
      MINER_STYLE.scale * this.build,
      pose[P.lift],
      pose[P.tip],
      pose[P.tilt],
    );
    this.body.matrix.copy(this.root);
    this.body.matrixWorldNeedsUpdate = true;
    this.pick.matrix.multiplyMatrices(this.root, this.animator.solver.weapon);
    this.pick.matrixWorldNeedsUpdate = true;
    const { weaponBase, bladeDirection } = this.animator.solver;
    this.trail.base.copy(weaponBase).addScaledVector(bladeDirection, 0.25).applyMatrix4(this.root);
    this.trail.tip.copy(weaponBase).addScaledVector(bladeDirection, 0.95).applyMatrix4(this.root);
    this.body.castShadow = this.pick.castShadow = this.look.solid;
    this.look.update(e, t, dt);
  }
}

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
      phase = clamp(t / e.def.staggerTime, 0, 1);
    } else if (e.state === 'dead') {
      mode = 'dead';
      phase = t / 1.1;
    }
    const yaw = lerpAngle(e.pfacing, e.facing, alpha);
    this.animator.update({ vx: e.vx, vz: e.vz, yaw, mode, phase }, dt);
    const a = this.animator;
    placeRoot(
      this.body.matrix,
      lerp(e.px, e.x, alpha),
      lerp(e.pz, e.z, alpha),
      yaw,
      RAT_SCALE * this.build,
      a.lift,
      a.tip,
      a.roll,
    );
    this.body.matrixWorldNeedsUpdate = true;
    this.body.castShadow = this.look.solid;
    this.look.update(e, t, dt);
  }
}
