import * as THREE from 'three';
import { DIGGER } from '../../content/gravedigger.ts';
import { clamp, damp, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { Gravedigger } from '../../sim/entities/gravedigger.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import type { HumanInput } from './humanAnimator.ts';
import { HumanEnemyActor } from './humanEnemy.ts';
import { smoothTime } from './placement.ts';

const HIPS = 0;
const CHEST = 2;
/** Seconds until he lies still. */
const DEATH = 3;
/** Seconds of one spadeful while nobody is there. */
const SPADEFUL = 2.4;
/** What he carries lies across his back, seen from the chest. */
const BACK = new THREE.Vector3(0.02, 0.12, -0.345);
const ACROSS = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.06, 0.36));
/** The hook for the lantern, seen from the hips. */
const HOOK = new THREE.Vector3(0.34, 0.03, 0.1);
/** The point of the spade, in metres along it. */
const POINT = new THREE.Vector3(0, 1.72, 0);
const FLAME = new THREE.Vector3(0, -0.18, 0);

const m4 = new THREE.Matrix4();
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
const swing = new THREE.Quaternion();
const axis = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const size = new THREE.Vector3();

/** The boss of the tombs: digs while nobody is there, carries a coffin until it gets in his way, and a light until the end. */
export class GravediggerActor extends HumanEnemyActor {
  /** Middle of the flame in his lantern. */
  readonly flame = new THREE.Vector3();
  /** Point of the spade, where earth flies. */
  readonly point = new THREE.Vector3();
  /** Where the coffin is right now, for the moment in which it falls. */
  readonly load = new THREE.Matrix4();
  /** For the workshop: shows him in his own grave. */
  below = false;
  /** 0 to 1: how bright his lantern burns. */
  shine = 1;
  /** Counts the spadefuls while he works, for earth and sound. */
  strokes = 0;
  private worked = 0;
  private readonly coffin: THREE.Mesh;
  private readonly lamp: THREE.Mesh;
  private readonly lampLook: SculptMaterial;
  private readonly last = new THREE.Vector3();
  private readonly speed = new THREE.Vector3();
  private readonly tilt = new THREE.Vector2();
  private readonly tiltSpeed = new THREE.Vector2();

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('gravedigger', library, detail);
    this.coffin = this.attach(library, 'tombDiggerCoffin', detail);
    this.lamp = this.attach(library, 'tombDiggerLamp', detail);
    // It goes out while he does not.
    this.lampLook = createSculptMaterial(detail, 0.5);
    this.lamp.material = this.lampLook;
  }

  override begin(e: Enemy): void {
    super.begin(e);
    this.worked = 0;
    this.shine = 1;
    this.last.set(0, 0, 0);
    this.tilt.set(0, 0);
    this.tiltSpeed.set(0, 0);
  }

  protected override direct(e: Enemy, t: number, i: HumanInput): void {
    i.gliding = false;
    switch (e.state) {
      case 'idle': {
        i.clip = 'work';
        i.phase = (t / SPADEFUL) % 1;
        const n = Math.floor(t / SPADEFUL + 0.36);
        if (n > this.worked) this.strokes++;
        this.worked = n;
        break;
      }
      case 'alert':
        this.worked = 0;
        i.clip = 'notice';
        i.phase = clamp(t / DIGGER.intro, 0, 1);
        i.fade = 0.3;
        break;
      case 'attack':
        i.gliding = e.attack?.kind === 'hop' || e.attack?.kind === 'pounce';
        if (e.attack?.kind !== 'charge') break;
        // Runs with the legs, everything else holds still.
        i.phase = 1 + Math.min(1, t * 2);
        i.striding = true;
        i.vx = Math.sin(i.yaw) * DIGGER.run.speed;
        i.vz = Math.cos(i.yaw) * DIGGER.run.speed;
        break;
      case 'stagger':
        i.clip = this.below || (e instanceof Gravedigger && e.buried) ? 'buried' : 'stagger';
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
    const digger = e instanceof Gravedigger ? e : null;

    // ---- What he carries
    this.coffin.visible = digger?.coffin !== false;
    this.coffin.castShadow = this.look.solid;
    turn.copy(solver.rotations[CHEST]);
    at.copy(BACK).applyQuaternion(turn).add(solver.joints[CHEST]);
    m4.compose(at, turn.multiply(ACROSS), one);
    this.load.multiplyMatrices(this.root, m4);
    this.coffin.matrix.copy(this.load);
    this.coffin.matrixWorldNeedsUpdate = true;

    // ---- The lantern hangs straight down, more or less
    at.copy(HOOK).applyQuaternion(solver.rotations[HIPS]).add(solver.joints[HIPS]).applyMatrix4(this.root);
    if (dt > 0 && this.last.lengthSq() > 0) {
      const k = damp(16, dt);
      const vx = clamp((at.x - this.last.x) / dt, -14, 14);
      const vz = clamp((at.z - this.last.z) / dt, -14, 14);
      const ax = vx - this.speed.x;
      const az = vz - this.speed.z;
      this.speed.x += ax * k;
      this.speed.z += az * k;
      this.tiltSpeed.x += (-this.tilt.x * 46 - this.tiltSpeed.x * 2.6) * dt - ax * k * 0.9;
      this.tiltSpeed.y += (-this.tilt.y * 46 - this.tiltSpeed.y * 2.6) * dt - az * k * 0.9;
      this.tilt.x = clamp(this.tilt.x + this.tiltSpeed.x * dt, -1.2, 1.2);
      this.tilt.y = clamp(this.tilt.y + this.tiltSpeed.y * dt, -1.2, 1.2);
    }
    this.last.copy(at);
    const lean = this.tilt.length();
    if (lean > 1e-4) swing.setFromAxisAngle(axis.set(-this.tilt.y / lean, 0, this.tilt.x / lean), lean);
    else swing.identity();
    size.setScalar(size.setFromMatrixScale(this.root).x * 1.12);
    this.lamp.matrix.compose(this.last, swing, size);
    this.lamp.matrixWorldNeedsUpdate = true;
    // Its own shadow would fall over the whole hall.
    this.lamp.castShadow = false;
    this.flame.copy(FLAME).applyMatrix4(this.lamp.matrix);
    this.point.copy(POINT).applyMatrix4(this.weapon.matrix);

    // ---- Its light: his hand covers it, and it dies with him
    const covered = digger !== null && digger.dimmed > 0;
    const hush =
      e.attack?.kind === 'dim' && e.state === 'windup' ? 1 - smoothstep(0.55, 1, e.attackPhase(t)) : 1;
    const goal = e.state === 'dead' ? Math.max(0, 1 - t / 2.4) : covered ? 0 : hush;
    this.shine += (goal - this.shine) * damp(goal < this.shine ? 14 : 5, dt);
    this.lampLook.u.uGlow.value = this.shine * (1 + Math.sin(t * 31) * 0.04 + Math.sin(t * 17) * 0.05);
    this.lampLook.u.uDissolve.value = this.look.material.u.uDissolve.value;
  }
}
