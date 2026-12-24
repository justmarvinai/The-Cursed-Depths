import * as THREE from 'three';
import type { EchoJob } from '../../content/unquietOne.ts';
import { clamp, damp, lerp, smoothstep } from '../../shared/math.ts';
import { COLOSSUS_ARM, RIGS } from '../../shared/rigs.ts';
import { Echo, type EchoMode } from '../../sim/entities/echo.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { FOREMAN_STYLE } from './foremanStyle.ts';
import { HumanAnimator, type HumanInput } from './humanAnimator.ts';
import type { HumanStyle } from './humanStyles.ts';
import { placeRoot } from './placement.ts';
import { P } from './pose.ts';
import { RootArm } from './rootArm.ts';
import { layClub } from './rootPartActor.ts';
import { createSkinned } from './skinnedModel.ts';
import { WARDEN_BARE_STYLE } from './wardenStyle.ts';

const RAD = Math.PI / 180;
const m4 = new THREE.Matrix4();
const local = new THREE.Matrix4();
const joint = new THREE.Matrix4();
const q = new THREE.Quaternion();
const euler = new THREE.Euler();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const scale = new THREE.Vector3();

/** Where an echo is on its way: the mode, and how much of it is over. */
interface Moment {
  mode: EchoMode;
  u: number;
  since: number;
  x: number;
  z: number;
  yaw: number;
  /** Where the blow will fall. */
  toX: number;
  toZ: number;
}

interface Ghost {
  readonly parts: readonly THREE.Object3D[];
  reset(): void;
  update(m: Moment, dt: number): void;
}

/** The first two bosses, who had two arms and two legs. */
class GhostWarrior implements Ghost {
  readonly parts: readonly THREE.Object3D[];
  private readonly animator: HumanAnimator;
  private readonly body: THREE.SkinnedMesh;
  private readonly weapon: THREE.Mesh;
  private readonly root = new THREE.Matrix4();
  private readonly style: HumanStyle;
  private readonly clip: string;
  private readonly weaponSize: number;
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
    gliding: true,
  };

  constructor(
    library: ModelLibrary,
    material: SculptMaterial,
    arms: SculptMaterial,
    style: HumanStyle,
    model: string,
    weapon: string,
    weaponSize: number,
    clip: string,
  ) {
    this.style = style;
    this.clip = clip;
    this.weaponSize = weaponSize;
    this.animator = new HumanAnimator(style);
    this.body = createSkinned(library.get(model), material, this.animator.solver.matrices);
    this.weapon = new THREE.Mesh(library.get(weapon).geometry, arms);
    this.weapon.frustumCulled = false;
    this.body.matrixAutoUpdate = this.weapon.matrixAutoUpdate = false;
    castSimpleShadow(this.weapon);
    this.parts = [this.body, this.weapon];
  }

  reset(): void {
    this.animator.reset();
  }

  update(m: Moment, dt: number): void {
    const { input: i, animator, style } = this;
    i.x = m.x;
    i.z = m.z;
    i.yaw = m.yaw;
    i.clip = this.clip;
    i.key = 'blow';
    // It stands there as if it could not believe that it has missed.
    i.phase =
      m.mode === 'aim'
        ? m.u
        : m.mode === 'fall'
          ? 1 + m.u
          : 2 + Math.min(0.34, m.since * 0.8) * (m.mode === 'lies' ? 1 : 1);
    i.tremble = m.mode === 'aim' ? smoothstep(0.4, 1, m.u) : 0;
    animator.update(i, dt);
    const pose = animator.current;
    placeRoot(
      this.root,
      i.x,
      i.z,
      i.yaw + pose[P.spin] * RAD,
      style.scale * 1.08,
      pose[P.lift],
      pose[P.tip],
      pose[P.tilt],
    );
    this.body.matrix.copy(this.root);
    this.weapon.matrix
      .multiplyMatrices(this.root, animator.solver.weapon)
      .scale(scale.setScalar(this.weaponSize));
    this.body.matrixWorldNeedsUpdate = this.weapon.matrixWorldNeedsUpdate = true;
  }
}

const BONES = RIGS.lavaColossusArm.bones;
const REST = BONES.map((b) => new THREE.Vector3(...b.at));
const { segments, fingers } = COLOSSUS_ARM;
const FIRST_ROCK = 1 + fingers.length * 2;
const ahead = new THREE.Vector3(0, 0, 1);
const along = new THREE.Vector3();
const last = new THREE.Vector3();
const next = new THREE.Vector3();

/** One hand of the Colossus. It comes straight out of the dark below the ceiling. */
class GhostHand implements Ghost {
  readonly parts: readonly THREE.Object3D[];
  private readonly mesh: THREE.SkinnedMesh;
  private readonly matrices = new Float32Array(BONES.length * 16);
  private readonly palm = new THREE.Matrix4();
  private time = 0;

  constructor(library: ModelLibrary, material: SculptMaterial) {
    this.mesh = createSkinned(library.get('lavaColossusArm'), material, this.matrices);
    this.mesh.matrixAutoUpdate = false;
    this.parts = [this.mesh];
  }

  reset(): void {}

  private put(i: number): void {
    const r = REST[i];
    local
      .makeTranslation(-r.x, -r.y, -r.z)
      .premultiply(m4)
      .toArray(this.matrices, i * 16);
  }

  update(m: Moment, dt: number): void {
    this.time += dt;
    const { palm } = this;
    let y = 0.42;
    let pitch = 5;
    let curl = 0.08;
    let spread = 1;
    if (m.mode === 'aim') {
      const comes = smoothstep(0, 0.5, m.u);
      const sure = smoothstep(0.7, 1, m.u);
      y = lerp(9, 4.3, comes) + sure * 0.6;
      pitch = lerp(-60, -22, comes) - sure * 12 + sure * Math.sin(this.time * 50) * 1.5;
      curl = lerp(0.7, 0.1, comes);
    } else if (m.mode === 'fall') {
      y = lerp(4.9, 0.42, m.u * m.u);
      pitch = lerp(-34, 6, m.u);
    } else {
      const pulls = Math.max(0, Math.sin(this.time * 6)) * smoothstep(0.4, 1.4, m.since) * 0.16;
      y += pulls + (m.mode === 'lift' ? m.u * 3 : 0);
      pitch -= pulls * 40;
      curl = 0.36;
      spread = 0.9;
    }
    palm.compose(v.set(m.x, y, m.z), q.setFromEuler(euler.set(pitch * RAD, m.yaw + Math.PI, 0, 'YXZ')), one);
    m4.copy(palm);
    this.put(0);
    fingers.forEach((_, i) => {
      const thumb = i === 3;
      const wide = thumb ? -spread * 14 : (1 - i) * spread * 9;
      const bend = curl * (thumb ? 46 : 74) + Math.sin(this.time * 1.7 + i) * 1.6;
      const root = REST[1 + i * 2];
      const tip = REST[2 + i * 2];
      joint.compose(root, q.setFromEuler(euler.set(bend * RAD, wide * RAD, 0, 'YXZ')), one).premultiply(palm);
      m4.copy(joint);
      this.put(1 + i * 2);
      local.compose(v.copy(tip).sub(root), q.setFromEuler(euler.set(bend * 1.05 * RAD, 0, 0)), one);
      m4.multiplyMatrices(joint, local);
      this.put(2 + i * 2);
    });
    // The arm: out of the wrist, then up into the dark
    last.set(0, 0.05, -1.05).applyMatrix4(palm);
    along.set(0, 0.5, -1).transformDirection(palm);
    for (let i = segments - 1; i >= 0; i--) {
      const far = segments - 1 - i;
      along.lerp(UP, 0.22 + far * 0.1).normalize();
      next.copy(last).addScaledVector(along, 1.05);
      v.addVectors(last, next).multiplyScalar(0.5);
      q.setFromUnitVectors(ahead, next.copy(along).negate());
      next.copy(last).addScaledVector(along, 1.05);
      m4.compose(v, q, scale.setScalar(1 - far * 0.05));
      this.put(FIRST_ROCK + i);
      last.copy(next);
    }
    this.mesh.matrixWorldNeedsUpdate = true;
  }
}
const UP = new THREE.Vector3(0, 1, 0);

/** A root of the great tree. It falls the way it has always fallen. */
class GhostRoot implements Ghost {
  readonly parts: readonly THREE.Object3D[];
  private readonly arm: RootArm;
  private readonly hole = { x: 0, z: 0 };
  private time = 0;

  constructor(library: ModelLibrary, material: SculptMaterial) {
    this.arm = new RootArm(library, material);
    this.parts = [this.arm.mesh];
  }

  reset(): void {}

  update(m: Moment, dt: number): void {
    this.time += dt;
    let down = 0;
    let gone = 0;
    let shake = 0;
    if (m.mode === 'aim') {
      gone = 1 - smoothstep(0, 0.6, m.u);
      shake = smoothstep(0.66, 0.9, m.u) * 0.05;
      down = -0.09 * smoothstep(0.62, 0.95, m.u);
    } else if (m.mode === 'fall') down = lerp(-0.09, 1, m.u * m.u);
    else {
      down = 1 - Math.sin(clamp(m.since / 0.22, 0, 1) * Math.PI) * 0.07;
      gone = m.mode === 'lift' ? smoothstep(0, 1, m.u) : 0;
    }
    this.hole.x = m.toX - Math.sin(m.yaw) * 3.2;
    this.hole.z = m.toZ - Math.cos(m.yaw) * 3.2;
    layClub(this.arm, this.hole, m.toX, m.toZ, down, gone, shake, this.time);
  }
}

/** Somebody who has already lost. Four bodies, and only one of them is there at a time. */
export class EchoActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  job: EchoJob = 'foreman';
  /** Strength of its light. */
  glow = 0;
  private readonly ghosts: Record<EchoJob, Ghost>;
  private readonly moment: Moment = { mode: 'rest', u: 0, since: 0, x: 0, z: 0, yaw: 0, toX: 0, toZ: 0 };
  private mode: EchoMode = 'rest';
  private shown = 0;
  private flash = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    const { material } = this.look;
    material.u.uSpectre.value = 1;
    const arms = createSculptMaterial(detail, 0.5, material.u);
    this.ghosts = {
      foreman: new GhostWarrior(
        library,
        material,
        arms,
        FOREMAN_STYLE,
        'foreman',
        'foremans-maul',
        1.3,
        'bossLeap',
      ),
      warden: new GhostWarrior(
        library,
        material,
        arms,
        WARDEN_BARE_STYLE,
        'frostWarden',
        'wardens-vigil',
        1,
        'wardenLunge',
      ),
      hand: new GhostHand(library, material),
      root: new GhostRoot(library, material),
    };
    for (const g of Object.values(this.ghosts))
      for (const part of g.parts) {
        part.visible = false;
        part.castShadow = part.receiveShadow = false;
        this.group.add(part);
      }
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.look.begin(e);
    if (e instanceof Echo) this.job = e.job;
    this.mode = 'rest';
    this.shown = this.flash = this.glow = 0;
  }

  hit(): void {
    this.flash = 1;
  }

  update(e: Enemy, alpha: number, dt: number): void {
    if (!(e instanceof Echo)) return;
    const { moment: m, ghosts } = this;
    const { u } = this.look.material;
    const here = e.mode !== 'rest';
    for (const [job, g] of Object.entries(ghosts))
      for (const part of g.parts) part.visible = here && job === this.job;
    if (!here) {
      this.mode = 'rest';
      this.shown = this.glow = 0;
      return;
    }
    const ghost = ghosts[this.job];
    if (this.mode === 'rest') ghost.reset();
    this.mode = e.mode;
    m.mode = e.mode;
    m.since = lerp(e.psince, e.since, alpha);
    m.u = e.lasts > 0 ? clamp(m.since / e.lasts, 0, 1) : 1;
    m.x = lerp(e.px, e.x, alpha);
    m.z = lerp(e.pz, e.z, alpha);
    m.yaw = e.facing;
    m.toX = e.to.x;
    m.toZ = e.to.z;
    ghost.update(m, dt);
    // It grows out of the dark, is there for the blow, and then it can be struck.
    const goal = m.mode === 'aim' ? 0.25 + smoothstep(0, 0.8, m.u) * 0.55 : m.mode === 'lift' ? 1 - m.u : 1;
    this.shown += (goal - this.shown) * damp(16, dt);
    this.flash = Math.max(0, this.flash - dt * 8);
    u.uSpectre.value = 1;
    u.uVeil.value = clamp(1 - this.shown, 0, 1) * 0.8;
    u.uFlash.value = this.flash * 0.45;
    u.uCharge.value = m.mode === 'aim' ? 0.2 + smoothstep(0.3, 1, m.u) * 0.9 : m.mode === 'fall' ? 1 : 0;
    u.uDissolve.value = m.mode === 'lift' ? smoothstep(0, 1, m.u) : 0;
    u.uGlow.value = 1;
    this.glow = this.shown * (m.mode === 'lift' ? 1 - m.u : 1) * 15;
    // Whoever may be struck now glows softly.
    const pulse = m.mode === 'lies' ? 0.4 + Math.sin(m.since * 8) * 0.2 : 0;
    u.uAura.value.setRGB(0.55 * pulse, 0.42 * pulse, 0.75 * pulse);
  }
}
