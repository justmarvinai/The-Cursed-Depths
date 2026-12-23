import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../shared/math.ts';
import { COLOSSUS_ARM, RIGS } from '../../shared/rigs.ts';
import { ColossusHand } from '../../sim/entities/colossusHand.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { SHOULDERS } from './colossusActor.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { createSkinned } from './skinnedModel.ts';

const RAD = Math.PI / 180;
const BONES = RIGS.lavaColossusArm.bones;
const REST = BONES.map((b) => new THREE.Vector3(...b.at));
const { segments, fingers } = COLOSSUS_ARM;
const FIRST_ROCK = 1 + fingers.length * 2;
/** Height of a hand that hangs over its target, and of one that lies on the rock. */
const HIGH = 4;
const LOW = 0.42;
/** Height of a hand that stands on its edge. */
const EDGE = 1.02;

/** How a hand is held: angles in degrees, `curl` from 0 for flat to 1 for a fist. */
interface Hold {
  y: number;
  pitch: number;
  yaw: number;
  roll: number;
  curl: number;
  spread: number;
}

const m4 = new THREE.Matrix4();
const local = new THREE.Matrix4();
const palm = new THREE.Matrix4();
const joint = new THREE.Matrix4();
const q = new THREE.Quaternion();
const euler = new THREE.Euler();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const scale = new THREE.Vector3();
const [p0, p1, p2, p3] = [0, 1, 2, 3].map(() => new THREE.Vector3());
const line = Array.from({ length: segments + 1 }, () => new THREE.Vector3());
const along = new THREE.Vector3();
const ahead = new THREE.Vector3(0, 0, 1);

function curve(out: THREE.Vector3, t: number): void {
  const s = 1 - t;
  out
    .set(0, 0, 0)
    .addScaledVector(p0, s * s * s)
    .addScaledVector(p1, 3 * s * s * t)
    .addScaledVector(p2, 3 * s * t * t)
    .addScaledVector(p3, t * t * t);
}

/** One arm of the Colossus. Everything is calculated for the left one. The right one is its mirror image. */
export class ColossusArmActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  /** Middle of the palm in the world. */
  readonly palm = new THREE.Vector3();
  /** 0 to 1: how certain it is that this hand comes down. */
  threat = 0;
  private readonly mesh: THREE.SkinnedMesh;
  private readonly matrices = new Float32Array(BONES.length * 16);
  private readonly now: Hold = { y: -3, pitch: 0, yaw: 0, roll: 0, curl: 0.4, spread: 0 };
  private readonly goal: Hold = { ...this.now };
  /** Where the hand was when this movement began, in the space of the left hand. */
  private readonly from = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, curl: 0 };
  private x = 0;
  private z = 0;
  private side = 1;
  private mode = '';
  private time = 0;
  private fresh = true;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    this.mesh = createSkinned(library.get('lavaColossusArm'), this.look.material, this.matrices);
    this.mesh.matrixAutoUpdate = false;
    this.group.add(this.mesh);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.look.begin(e);
    this.look.material.u.uTint.value.setRGB(1.12, 1.08, 1.06);
    this.side = e instanceof ColossusHand ? e.side : 1;
    this.fresh = true;
    this.threat = 0;
    this.mode = '';
    this.time = this.side * 3;
    this.mesh.matrix.makeScale(this.side, 1, 1);
    this.mesh.matrixWorldNeedsUpdate = true;
  }

  hit(): void {
    this.look.hit();
  }

  /** Where the hand wants to be. Everything that can hurt follows the rules exactly, the rest is free. */
  private direct(h: ColossusHand, x: number, z: number, u: number): number {
    const { goal: g, from } = this;
    const own = h.owner;
    const breath = Math.sin(this.time * 1.25);
    this.x = x;
    this.z = z;
    switch (h.mode) {
      case 'rest': {
        Object.assign(g, {
          y: 1.0 + breath * 0.14,
          pitch: 16,
          yaw: -8,
          roll: 10,
          curl: 0.42 + breath * 0.05,
          spread: 0.2,
        });
        this.idle(h);
        return own.state === 'attack' ? 14 : 6;
      }
      case 'aim': {
        const comes = smoothstep(0, 0.52, u);
        this.x = lerp(from.x, x, comes);
        this.z = lerp(from.z, z, comes);
        const sure = smoothstep(0.7, 0.98, u);
        const nervous = sure * Math.sin(this.time * 52) * 1.6;
        if (h.job === 'slam')
          Object.assign(g, {
            y: lerp(from.y, HIGH, smoothstep(0, 0.45, u)) + sure * 0.55,
            pitch: lerp(from.pitch, -20, comes) - sure * 12 + nervous,
            yaw: 0,
            roll: lerp(from.roll, 0, comes) + nervous,
            curl: 0.12 - sure * 0.1,
            spread: 1,
          });
        else {
          const wide = h.job === 'clap' ? 0.5 : 1;
          this.x += sure * 0.9 * wide;
          Object.assign(g, {
            y: lerp(from.y, EDGE + 0.15, comes) + Math.sin(comes * Math.PI) * 1.8,
            pitch: lerp(from.pitch, 4, comes) + nervous,
            yaw: -sure * 16 * wide,
            roll: lerp(from.roll, -88, comes),
            curl: 0.16,
            spread: 0.5,
          });
        }
        return 60;
      }
      case 'strike':
        if (h.job === 'slam')
          Object.assign(g, {
            y: lerp(HIGH + 0.55, LOW, u * u),
            pitch: lerp(-32, 8, u),
            yaw: 0,
            roll: 0,
            curl: 0.05,
            spread: 1,
          });
        else
          Object.assign(g, {
            y: EDGE,
            pitch: 2,
            yaw: h.job === 'swipe' ? lerp(-16, 18, u) : 0,
            roll: h.job === 'swipe' ? -82 : -88,
            curl: h.job === 'swipe' ? 0.24 : 0.05,
            spread: 0.6,
          });
        return 90;
      case 'stuck': {
        // It pulls, and nothing moves. The harder it pulls, the sooner it will be free.
        const pulls = Math.max(0, Math.sin(this.time * 7)) * smoothstep(0.25, 0.9, u);
        if (h.job === 'clap')
          Object.assign(g, {
            y: EDGE - 0.1 + pulls * 0.12,
            pitch: 3,
            yaw: 0,
            roll: -82,
            curl: 0.1,
            spread: 0.3,
          });
        else
          Object.assign(g, {
            y: LOW + pulls * 0.2,
            pitch: 6 - pulls * 7,
            yaw: 0,
            roll: pulls * 4,
            curl: 0.42,
            spread: 0.9,
          });
        return 30;
      }
      case 'lift':
        Object.assign(g, {
          y: lerp(from.y, 1, u) + Math.sin(u * Math.PI) * 2.5,
          pitch: lerp(from.pitch, 16, u) + Math.sin(u * Math.PI) * 24,
          yaw: 0,
          roll: lerp(from.roll, 10, u),
          curl: 0.55,
          spread: 0.3,
        });
        return 40;
      case 'limp':
        Object.assign(g, { y: LOW + 0.03, pitch: 4, yaw: -16, roll: -9, curl: 0.3, spread: 0.1 });
        return 9;
    }
    return 10;
  }

  /** What both hands do while the rest of the body is busy. */
  private idle(h: ColossusHand): void {
    const { goal: g } = this;
    const own = h.owner;
    const t = own.t;
    if (own.state === 'idle') g.y = -3.4;
    else if (own.state === 'alert') {
      // They break through the surface first and hold on to the rock.
      const out = smoothstep(0.1, 0.7, t);
      g.y = lerp(-3.4, 0.7, out) + Math.sin(out * Math.PI) * 3.4;
      g.curl = lerp(0, 0.6, smoothstep(0.6, 0.9, t));
      this.z += smoothstep(0.3, 0.8, t) * (1 - smoothstep(2.4, 3, t)) * 2.6;
      const cries = smoothstep(2.35, 2.7, t) * (1 - smoothstep(3.6, 4.1, t));
      this.raise(cries);
    } else if (own.state === 'dead') {
      const sinks = smoothstep(0.8, 3, t);
      this.raise((1 - smoothstep(0.4, 1.2, t)) * 0.7);
      g.y -= sinks * 5;
    } else if (own.attack && own.state !== 'approach') {
      const p = own.attackPhase(own.t);
      const up = smoothstep(0, 0.6, p) * (1 - smoothstep(1, 1.35, p));
      switch (own.attack.kind) {
        case 'wall':
          this.raise(up);
          this.z += smoothstep(1, 1.4, p) * (1 - smoothstep(2, 3, p)) * 2.2;
          break;
        case 'tide':
          g.y -= up * 1.4;
          this.raise(smoothstep(1, 1.3, p) * (1 - smoothstep(2, 3, p)));
          break;
        case 'roar':
          this.raise(smoothstep(0.85, 1.05, p) * (1 - smoothstep(2, 2.8, p)));
          break;
        case 'nova': {
          const gathers = smoothstep(0, 0.4, p) * (1 - smoothstep(0.93, 1, p));
          this.x -= gathers * 2.2;
          g.y += gathers * 1.4;
          g.curl = lerp(g.curl, 1, gathers);
          this.raise(smoothstep(0.93, 1.05, p) * (1 - smoothstep(1.7, 2.3, p)));
          break;
        }
      }
    }
  }

  /** Fists to the ceiling. */
  private raise(share: number): void {
    const { goal: g } = this;
    this.x += share * 1.2;
    g.y = lerp(g.y, 6.4, share);
    g.pitch = lerp(g.pitch, -58, share);
    g.curl = lerp(g.curl, 0.75, share);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    if (!(e instanceof ColossusHand)) return;
    this.time += dt;
    const { now, goal, from } = this;
    const since = lerp(e.psince, e.since, alpha);
    if (e.mode !== this.mode) {
      this.mode = e.mode;
      Object.assign(from, {
        x: this.x,
        y: now.y,
        z: this.z,
        pitch: now.pitch,
        roll: now.roll,
        curl: now.curl,
      });
    }
    const u = e.lasts > 0 ? clamp(since / e.lasts, 0, 1) : 1;
    const oldX = this.x;
    const oldZ = this.z;
    const speed = this.direct(e, lerp(e.px, e.x, alpha) * this.side, lerp(e.pz, e.z, alpha), u);
    const k = this.fresh ? 1 : damp(speed, dt);
    for (const key of ['y', 'pitch', 'yaw', 'roll', 'curl', 'spread'] as const)
      now[key] += (goal[key] - now[key]) * k;
    // A hand that cannot hurt anybody never jumps. One that can is exactly where the rules say.
    if (!this.fresh && (e.mode === 'rest' || e.mode === 'lift' || e.mode === 'limp')) {
      const slide = damp(e.mode === 'limp' ? 9 : 7, dt);
      this.x = oldX + (this.x - oldX) * slide;
      this.z = oldZ + (this.z - oldZ) * slide;
    }
    this.fresh = false;
    this.solve(e);

    this.look.update(e, e.t, dt);
    const { u: uniform } = this.look.material;
    const threat = e.mode === 'aim' ? 0.25 + smoothstep(0.2, 1, u) * 0.75 : e.mode === 'strike' ? 1 : 0;
    this.threat += (threat - this.threat) * damp(threat > this.threat ? 16 : 7, dt);
    uniform.uCharge.value = this.threat * 1.15;
    const own = e.owner;
    uniform.uGlow.value =
      own.state === 'dead' ? Math.max(0, 1.2 - own.t * 0.42) : own.open ? 0.6 : 1 + this.threat * 0.8;
    uniform.uDissolve.value = own.state === 'dead' ? smoothstep(3, 4.3, own.t) : 0;
    this.mesh.castShadow = this.look.solid;
  }

  private put(i: number): void {
    const r = REST[i];
    local
      .makeTranslation(-r.x, -r.y, -r.z)
      .premultiply(m4)
      .toArray(this.matrices, i * 16);
  }

  private solve(e: ColossusHand): void {
    const h = this.now;
    // On its edge the fingers reach over the middle, so the hand stands a little further back.
    const back = smoothstep(20, 80, -h.roll) * 0.7;
    palm.compose(
      v.set(this.x, h.y, this.z - back),
      q.setFromEuler(euler.set(h.pitch * RAD, h.yaw * RAD, h.roll * RAD, 'YXZ')),
      one,
    );
    m4.copy(palm);
    this.put(0);
    this.palm.set(this.x * this.side, h.y, this.z - back);
    fingers.forEach((_, i) => {
      const thumb = i === 3;
      const wide = thumb ? -h.spread * 14 : (1 - i) * h.spread * 9;
      const bend = h.curl * (thumb ? 46 : 74) + Math.sin(this.time * 1.7 + i) * 1.6;
      const root = REST[1 + i * 2];
      const tip = REST[2 + i * 2];
      joint.compose(root, q.setFromEuler(euler.set(bend * RAD, wide * RAD, 0, 'YXZ')), one).premultiply(palm);
      m4.copy(joint);
      this.put(1 + i * 2);
      local.compose(v.copy(tip).sub(root), q.setFromEuler(euler.set(bend * 1.05 * RAD, 0, 0)), one);
      m4.multiplyMatrices(joint, local);
      this.put(2 + i * 2);
    });

    // ---- The arm bends from the shoulder over its elbow to the wrist
    const shoulder = SHOULDERS.get(e.owner)?.[this.side < 0 ? 0 : 1];
    if (shoulder) p0.set(shoulder.x * this.side, shoulder.y, shoulder.z);
    p3.set(0, 0.05, -1.05).applyMatrix4(palm);
    along.set(0, 0.32, -1).transformDirection(palm);
    const far = p0.distanceTo(p3);
    const bow = clamp(far * 0.36, 1, 4);
    p1.copy(p0).add(v.set(0.75, 0.55, 0.35).multiplyScalar(bow));
    p2.copy(p3).addScaledVector(along, bow);
    p2.y = Math.max(p2.y, 0.7);
    for (let i = 0; i <= segments; i++) curve(line[i], 1 - i / segments);
    for (let i = 0; i < segments; i++) {
      const a = line[i];
      const b = line[i + 1];
      v.addVectors(a, b).multiplyScalar(0.5);
      along.subVectors(a, b);
      const long = along.length();
      if (long > 1e-4) q.setFromUnitVectors(ahead, along.multiplyScalar(1 / long));
      const size = clamp(0.68 + long * 0.32, 0.8, 1.3);
      m4.compose(v, q, scale.set(size, size, size * clamp(long, 0.85, 1.3)));
      this.put(FIRST_ROCK + i);
    }
  }
}
