import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../shared/math.ts';
import { RIGS } from '../../shared/rigs.ts';
import { Colossus } from '../../sim/entities/colossus.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { smoothTime } from './placement.ts';
import { createSkinned } from './skinnedModel.ts';

const RAD = Math.PI / 180;
const BONES = RIGS.lavaColossus.bones;
const [ROOT, BELLY, CHEST, HEAD, JAW, SHOULDER_R, SHOULDER_L] = [0, 1, 2, 3, 4, 5, 6];
const REST = BONES.map((b) => new THREE.Vector3(...b.at));
const PARENT = [-1, ROOT, BELLY, CHEST, HEAD, CHEST, CHEST];

/** Angles in degrees, lengths in metres. Positive pitch bends towards the platform. */
interface Pose {
  up: number;
  ahead: number;
  root: number;
  belly: number;
  chest: number;
  turn: number;
  roll: number;
  nod: number;
  look: number;
  jaw: number;
  /** How far the shoulders are pulled up, and how far they swing forwards. */
  right: number;
  left: number;
  rightOut: number;
  leftOut: number;
}
/** Metres it stands deeper in the lake until it climbs out in the end. */
const DEEP = -1.35;
const CALM: Pose = {
  up: 0,
  ahead: 0,
  root: 3,
  belly: 3,
  chest: 7,
  turn: 0,
  roll: 0,
  nod: 9,
  look: 0,
  jaw: 4,
  right: 0,
  left: 0,
  rightOut: 0,
  leftOut: 0,
};
/** Below the surface. Only its fires can be seen, like lamps on an island. */
const ASLEEP: Partial<Pose> = { up: -4.85, root: 6, belly: 10, chest: 16, nod: 24, jaw: 0 };
const ROAR: Partial<Pose> = {
  up: 0.25,
  root: -5,
  belly: -9,
  chest: -20,
  nod: -26,
  jaw: 40,
  right: 0.35,
  left: 0.35,
  rightOut: -24,
  leftOut: -24,
};
const FALLEN: Pose = {
  ...CALM,
  up: -1.05,
  ahead: -3.1,
  root: 40,
  belly: 14,
  chest: 16,
  nod: -14,
  jaw: 18,
  right: 0.2,
  left: 0.2,
  rightOut: 18,
  leftOut: 18,
};
const KEYS = Object.keys(CALM) as (keyof Pose)[];

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const euler = new THREE.Euler();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);

/** Both shoulders of a giant in the world, for its arms: right, then left. */
export const SHOULDERS = new WeakMap<Colossus, readonly [THREE.Vector3, THREE.Vector3]>();

/** The third boss, without its arms. It stands in the lake, so it has no legs. */
export class ColossusActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  /** Fires in its shoulders and in its head, from left to right on the screen. */
  readonly cores = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  readonly mouth = new THREE.Vector3();
  readonly door = new THREE.Vector3();
  readonly pipes = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** 0 to 1: how much fire it has gathered for its nova. */
  heat = 0;
  /** 0 to 1: fire in its throat. */
  breath = 0;
  /** Strength of the light around it. */
  glow = 0;
  private readonly body: THREE.SkinnedMesh;
  private readonly matrices = new Float32Array(BONES.length * 16);
  private readonly world = BONES.map(() => new THREE.Matrix4());
  private readonly shoulders = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private readonly pose: Pose = { ...CALM };
  private readonly goal: Pose = { ...CALM };
  private hero = { x: 0, z: 0 };
  private depth = DEEP;
  private jolt = 0;
  private time = 0;
  private fresh = true;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    this.body = createSkinned(library.get('lavaColossus'), this.look.material, this.matrices);
    this.body.matrixAutoUpdate = false;
    this.group.add(this.body);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.look.begin(e);
    this.look.material.u.uTint.value.setRGB(1.12, 1.08, 1.06);
    this.fresh = true;
    this.jolt = this.heat = this.breath = this.glow = 0;
  }

  /** Its face follows the hero. */
  watch(x: number, z: number): void {
    this.hero.x = x;
    this.hero.z = z;
  }

  hit(_angle: number, _yaw: number, power: number): void {
    this.look.hit();
    this.jolt = Math.min(1, this.jolt + power * 0.02);
  }

  private set(part: Partial<Pose>, share = 1): void {
    const { goal } = this;
    for (const k of KEYS) {
      const to = part[k];
      if (to !== undefined) goal[k] = lerp(goal[k], to, share);
    }
  }

  /** What the body wants to do right now. Returns how fast it gets there. */
  private direct(e: Enemy, t: number): number {
    const giant = e instanceof Colossus ? e : null;
    Object.assign(this.goal, CALM);
    const { goal } = this;
    const dx = clamp(this.hero.x - e.x, -9, 9);
    goal.turn = dx * 1.7;
    goal.look = dx * 3.4;
    // The face is turned up a little, or nobody could see it from above.
    goal.nod = -14 + clamp(9 - (this.hero.z - e.z), -4, 5) * 2;
    goal.chest += Math.sin(this.time * 1.1) * 1.6;
    goal.up = Math.sin(this.time * 1.1 - 0.6) * 0.07;
    switch (e.state) {
      case 'idle':
        this.set(ASLEEP);
        goal.up += Math.sin(this.time * 0.7) * 0.08;
        goal.turn = goal.look = 0;
        return 3;
      case 'alert': {
        // Two hands come first, then it pulls itself out of the lake.
        const rises = smoothstep(0.7, 2.3, t);
        this.set(ASLEEP, 1 - rises);
        goal.up = lerp(-4.85, 0, rises) + Math.sin(rises * Math.PI) * 0.4;
        goal.chest += Math.sin(rises * Math.PI) * 22;
        this.set(ROAR, smoothstep(2.35, 2.75, t) * (1 - smoothstep(3.6, 4.1, t)));
        if (t > 2.6 && t < 3.7) this.shiver(2.2);
        return 14;
      }
      case 'dead': {
        // Its fires go out while it sinks back.
        const sinks = smoothstep(0.9, 3.8, t);
        this.set({ root: -8, belly: -12, chest: -20, nod: -34, jaw: 34 }, smoothstep(0, 0.5, t));
        this.set({ roll: 12, look: 24, up: -7.2, root: -20 }, sinks);
        if (t < 1.4) this.shiver(3);
        return 9;
      }
      case 'stagger':
        break;
    }
    const attack = e.attack;
    if (attack && (e.state === 'windup' || e.state === 'attack' || e.state === 'recover'))
      this.act(attack.kind, e.attackPhase(t), giant);
    if (giant) {
      const lean = lerp(giant.plean, giant.lean, 0.5);
      // Only the fall: it never rises out of the middle of a blow.
      this.set(FALLEN, smoothstep(0, 1, lean));
      if (lean > 0.5) {
        goal.chest += Math.sin(this.time * 5.1) * 1.2;
        goal.look = Math.sin(this.time * 1.7) * 8;
        goal.turn = 0;
      }
    }
    return e.state === 'attack' ? 26 : e.state === 'stagger' ? 14 : 9;
  }

  private act(kind: string, p: number, giant: Colossus | null): void {
    const { goal } = this;
    // The hand that is busy: -1 for its right one, on the left of the screen.
    const busy = giant?.hands.find((h) => h.mode === 'aim' || h.mode === 'strike');
    const s = busy?.side ?? 1;
    const wind = smoothstep(0, 0.7, p) * (1 - smoothstep(1, 1.6, p));
    const blow = smoothstep(1, 1.7, p) * (1 - smoothstep(2.2, 3, p));
    switch (kind) {
      case 'handSlam':
        this.set({ belly: -5, chest: -12, roll: -s * 7, nod: 2 }, wind);
        this.set({ belly: 10, chest: 26, roll: s * 5, nod: 14 }, blow);
        goal[s > 0 ? 'left' : 'right'] = wind * 0.75 - blow * 0.35;
        goal[s > 0 ? 'leftOut' : 'rightOut'] = wind * -16 + blow * 26;
        break;
      case 'handSwipe':
        goal.turn = lerp(goal.turn, s * 24, wind);
        goal.turn = lerp(goal.turn, -s * 30, blow);
        this.set({ chest: 16, roll: s * 5 }, Math.max(wind, blow));
        goal[s > 0 ? 'leftOut' : 'rightOut'] = wind * -22 + blow * 30;
        break;
      case 'handClap':
        this.set({ belly: -6, chest: -15, nod: 4, rightOut: -30, leftOut: -30, jaw: 16 }, wind);
        this.set({ belly: 10, chest: 24, rightOut: 34, leftOut: 34 }, blow);
        break;
      case 'rain':
        this.set({ belly: -8, chest: -16, nod: -38, jaw: 38, right: 0.3, left: 0.3 }, smoothstep(0, 0.8, p));
        if (p > 1 && p < 2) this.shiver(2.5);
        this.set(CALM, smoothstep(2.1, 3, p));
        break;
      case 'spit':
        this.set(
          { belly: -9, chest: -17, nod: -20, jaw: 12, right: 0.25, left: 0.25 },
          smoothstep(0, 0.85, p) * (1 - smoothstep(0.95, 1.05, p)),
        );
        this.set(
          { belly: 9, chest: 20, nod: 2, jaw: 40 },
          smoothstep(0.95, 1.12, p) * (1 - smoothstep(2.2, 3, p)),
        );
        break;
      case 'wall':
        this.set(
          { belly: -8, chest: -18, nod: -8, right: 0.9, left: 0.9, rightOut: -24, leftOut: -24 },
          wind,
        );
        this.set({ belly: 14, chest: 30, nod: 6, jaw: 30, rightOut: 30, leftOut: 30 }, blow);
        break;
      case 'tide':
        this.set({ up: -0.7, belly: 10, chest: 20, nod: 24, right: -0.2, left: -0.2 }, wind);
        this.set({ up: 0.35, belly: -8, chest: -18, nod: -20, jaw: 34, right: 0.8, left: 0.8 }, blow);
        break;
      case 'nova':
        this.set(
          { up: -0.45, belly: 16, chest: 30, nod: 32, right: 0.5, left: 0.5, rightOut: 34, leftOut: 34 },
          smoothstep(0, 0.35, p) * (1 - smoothstep(0.93, 1, p)),
        );
        if (p > 0.3 && p < 1) this.shiver(1 + p * 4);
        this.set(
          { up: 0.5, belly: -12, chest: -26, nod: -34, jaw: 44, rightOut: -40, leftOut: -40 },
          smoothstep(0.93, 1.05, p) * (1 - smoothstep(1.7, 2.3, p)),
        );
        break;
      case 'roar':
        this.set({ up: -0.3, belly: 10, chest: 20, nod: 24 }, wind);
        this.set(ROAR, smoothstep(0.85, 1.05, p) * (1 - smoothstep(2, 2.8, p)));
        if (p > 1 && p < 2) this.shiver(2.4);
        break;
    }
  }

  private shiver(power: number): void {
    this.goal.look += Math.sin(this.time * 47) * power;
    this.goal.roll += Math.sin(this.time * 39 + 1) * power * 0.4;
  }

  update(e: Enemy, alpha: number, dt: number): void {
    this.time += dt;
    const t = smoothTime(e, alpha);
    const speed = this.direct(e, t);
    const { pose, goal } = this;
    const k = this.fresh ? 1 : damp(speed, dt);
    for (const key of KEYS) pose[key] += (goal[key] - pose[key]) * k;
    const giant = e instanceof Colossus ? e : null;
    // On the platform it lies as it is. In the third phase it has climbed out.
    const depth = DEEP * (giant ? (giant.phase > 1 ? 0 : 1 - giant.lean) : 1);
    this.depth += (depth - this.depth) * (this.fresh ? 1 : damp(3, dt));
    this.fresh = false;
    this.jolt = Math.max(0, this.jolt - dt * 4);
    this.solve(lerp(e.px, e.x, alpha), lerp(e.pz, e.z, alpha));

    const attack = e.attack?.kind;
    const phase = attack ? e.attackPhase(t) : 0;
    const heat = attack === 'nova' ? smoothstep(0, 0.95, phase) * (1 - smoothstep(1.1, 1.6, phase)) : 0;
    this.heat += (heat - this.heat) * damp(12, dt);
    const breath =
      attack === 'spit' || attack === 'rain' || attack === 'roar'
        ? smoothstep(0.1, 0.9, phase) * (1 - smoothstep(2, 2.5, phase))
        : 0;
    this.breath += (breath - this.breath) * damp(14, dt);
    this.look.update(e, t, dt);
    const { u } = this.look.material;
    // A giant that glows from head to foot says nothing. The parts that will strike say it.
    u.uCharge.value = this.heat * 1.5 + this.breath * 0.25;
    const empty = giant?.spentOut || (giant && giant.lean > 0.6 && giant.phase > 1) ? 0.35 : 1;
    const asleep = e.state === 'idle' ? 0.75 : 1;
    if (e.state === 'dead') u.uGlow.value = Math.max(0, 1.2 - t * 0.42);
    else u.uGlow.value = (1 + this.heat * 1.8 + (giant?.phase ?? 0) * 0.14) * empty * asleep;
    u.uDissolve.value = e.state === 'dead' ? smoothstep(3, 4.3, t) : 0;
    this.body.castShadow = this.look.solid;
    this.glow =
      e.state === 'dead'
        ? Math.max(0, 40 - t * 12)
        : e.state === 'idle'
          ? 16
          : (30 + this.heat * 60 + this.breath * 16) * empty;
  }

  private bone(i: number, pitch: number, yaw: number, roll: number, lift = 0): void {
    const parent = PARENT[i];
    v.copy(REST[i]);
    if (parent >= 0) v.sub(REST[parent]);
    v.y += lift;
    m4.compose(v, q.setFromEuler(euler.set(pitch * RAD, yaw * RAD, roll * RAD, 'YXZ')), one);
    if (parent >= 0) this.world[i].multiplyMatrices(this.world[parent], m4);
    else this.world[i].copy(m4);
  }

  private solve(x: number, z: number): void {
    const p = this.pose;
    const j = Math.sin(this.time * 60) * this.jolt;
    this.bone(ROOT, p.root, p.turn * 0.3, p.roll * 0.3);
    this.world[ROOT].elements[12] = x;
    this.world[ROOT].elements[13] = p.up + this.depth;
    this.world[ROOT].elements[14] = z + p.ahead;
    this.bone(BELLY, p.belly, p.turn * 0.3, p.roll * 0.4);
    this.bone(CHEST, p.chest + j * 2, p.turn * 0.4, p.roll * 0.5);
    this.bone(HEAD, p.nod - p.chest * 0.55 - p.belly * 0.4, p.look - p.turn * 0.5, p.roll * -0.4 + j * 3);
    this.bone(JAW, p.jaw, 0, 0);
    this.bone(SHOULDER_R, p.rightOut * 0.35, -p.rightOut * 0.4, -p.right * 24, p.right * 0.5);
    this.bone(SHOULDER_L, p.leftOut * 0.35, p.leftOut * 0.4, p.left * 24, p.left * 0.5);
    for (let i = 0; i < BONES.length; i++) {
      const r = REST[i];
      m4.makeTranslation(-r.x, -r.y, -r.z)
        .premultiply(this.world[i])
        .toArray(this.matrices, i * 16);
    }
    const at = (out: THREE.Vector3, bone: number, dx: number, dy: number, dz: number): void => {
      out.set(dx, dy, dz).applyMatrix4(this.world[bone]);
    };
    at(this.shoulders[0], SHOULDER_R, 0, 0, 0);
    at(this.shoulders[1], SHOULDER_L, 0, 0, 0);
    at(this.cores[0], SHOULDER_R, 0, 0.72, 0.05);
    at(this.cores[1], HEAD, 0, 1.05, -0.05);
    at(this.cores[2], SHOULDER_L, 0, 0.72, 0.05);
    at(this.mouth, HEAD, 0, -0.2, 0.95);
    at(this.door, BELLY, 0, 0.3, 1.1);
    at(this.pipes[0], CHEST, 0.9, 2.85, -1.7);
    at(this.pipes[1], CHEST, -0.85, 3.05, -1.95);
  }

  /** Tells the arms where they begin. */
  carry(e: Colossus): void {
    SHOULDERS.set(e, this.shoulders);
  }
}
