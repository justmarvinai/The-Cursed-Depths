import * as THREE from 'three';
import { WARDEN } from '../../content/warden.ts';
import { clamp, damp, lerpAngle, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { FrostWarden } from '../../sim/entities/warden.ts';
import type { ModelLibrary } from '../models/library.ts';
import type { HumanInput } from './humanAnimator.ts';
import { HumanEnemyActor } from './humanEnemy.ts';
import { smoothTime } from './placement.ts';
import { P } from './pose.ts';
import { WARDEN_BARE_STYLE, WARDEN_STYLE } from './wardenStyle.ts';

const RAD = Math.PI / 180;
const HAND_L = 9;
const CHEST = 2;
/** Seconds until she has sunk down completely. */
const DEATH = 3.4;
/** The heart of the curse behind the ice of her breast, seen from the chest bone. */
const HEART = new THREE.Vector3(0, 0.03, 0.2);
/** The blade of the spear, in metres along the shaft. */
const POINT = new THREE.Vector3(0, 1.66, 0);

const m4 = new THREE.Matrix4();
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
const one = new THREE.Vector3(1, 1, 1);
const euler = new THREE.Euler();

/** The second boss: a shield that she throws away later, and a spear that points where the cold goes. */
export class WardenActor extends HumanEnemyActor {
  /** The point of the spear, where beams and splinters begin. */
  readonly point = new THREE.Vector3();
  readonly heart = new THREE.Vector3();
  /** Middle of the shield, for splinters. */
  readonly boss = new THREE.Vector3();
  /** Strength of the light around her. */
  glow = 0;
  /** 0 to 1: how much cold has gathered in the point of the spear. */
  charge = 0;
  /** Developer page only: shows her without the shield. */
  bare = false;
  private readonly shield: THREE.Mesh;
  private jolt = 0;
  private wasOpen = false;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('frostWarden', library, detail);
    this.shield = this.attach(library, 'frostShield', detail);
  }

  override begin(e: Enemy): void {
    super.begin(e);
    this.jolt = this.charge = 0;
    this.wasOpen = false;
  }

  /** Something hit the shield. */
  knock(): void {
    this.jolt = 1;
  }

  protected override direct(e: Enemy, t: number, i: HumanInput): void {
    const w = e instanceof FrostWarden ? e : null;
    i.gliding = false;
    switch (e.state) {
      case 'idle':
        i.clip = 'watch';
        i.phase = 0;
        break;
      case 'alert':
        i.clip = 'notice';
        i.phase = clamp(t / WARDEN.intro, 0, 1);
        i.fade = 0.3;
        break;
      case 'approach':
        if (!w || w.aside <= 0 || !w.shield) break;
        i.clip = 'aside';
        i.key += 'aside';
        i.phase = 1 - w.aside / Math.max(WARDEN.shield.aside, w.asideFor);
        i.striding = true;
        i.fade = 0.05;
        break;
      case 'windup':
        // The body already looks where the beam will begin.
        if (w && e.attack?.kind === 'beam')
          i.yaw = lerpAngle(i.yaw, w.beamStart, smoothstep(0.5, 0.9, i.phase));
        break;
      case 'attack':
        i.gliding = e.attack?.kind === 'charge' || e.attack?.kind === 'hop' || e.attack?.kind === 'pounce';
        if (w?.beam.on) i.yaw = w.beam.angle;
        break;
      case 'recover':
        if (w && e.attack?.kind === 'beam')
          i.yaw = lerpAngle(w.beam.angle, i.yaw, smoothstep(2.1, 2.7, i.phase));
        break;
      case 'stagger':
        i.clip = e.staggerFor > 1.7 ? 'broken' : 'stagger';
        break;
      case 'dead':
        i.phase = t / DEATH;
        break;
    }
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    const shielded = e instanceof FrostWarden ? e.shield : !this.bare;
    this.animator.change(shielded ? WARDEN_STYLE : WARDEN_BARE_STYLE);
    super.update(e, alpha, dt);
    const t = smoothTime(e, alpha);
    const { solver, current: pose } = this.animator;
    const phase = e.attackPhase(t);
    const cold = e.attack?.kind === 'beam' && e.state !== 'recover' ? smoothstep(0.15, 0.95, phase) : 0;
    this.charge += (cold - this.charge) * damp(cold > this.charge ? 20 : 6, dt);
    this.glow =
      e.state === 'dead' ? Math.max(0, 20 - t * 6) : e.state === 'idle' ? 5 : e.state === 'windup' ? 21 : 13;

    // ---- The shield stays upright whatever the arm does
    const dropped = e.state === 'dead';
    this.shield.visible = shielded && !dropped;
    this.shield.castShadow = this.look.solid;
    this.jolt = Math.max(0, this.jolt - dt * 7);
    const a = pose[P.offA] * RAD;
    const lean = (-pose[P.offE] - this.jolt * 9) * RAD;
    turn.setFromEuler(euler.set(lean, a, Math.sin(this.jolt * 9) * this.jolt * 0.09, 'YXZ'));
    at.set(0, 0.02, 0.1 - this.jolt * 0.05)
      .applyQuaternion(turn)
      .add(solver.joints[HAND_L]);
    // It never sinks into the ice.
    at.y = Math.max(at.y, 0.93);
    m4.compose(at, turn, one);
    this.shield.matrix.multiplyMatrices(this.root, m4);
    this.shield.matrixWorldNeedsUpdate = true;
    this.boss.set(0, 0, 0.1).applyMatrix4(this.shield.matrix);

    this.point.copy(POINT).applyMatrix4(this.weapon.matrix);
    this.heart
      .copy(HEART)
      .applyQuaternion(solver.rotations[CHEST])
      .add(solver.joints[CHEST])
      .applyMatrix4(this.root);
    const open = e instanceof FrostWarden && e.aside > 0;
    if (open && !this.wasOpen) this.jolt = 1;
    this.wasOpen = open;
  }
}
