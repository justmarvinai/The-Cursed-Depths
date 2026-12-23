import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { type Rig, SPIDER_LEGS, type SpiderProportions } from '../../shared/rigs.ts';

export type SpiderMode = 'move' | 'spawn' | 'crouch' | 'jump' | 'stuck' | 'stab' | 'web' | 'stagger' | 'dead';

export interface SpiderInput {
  /** Place of the body in the world. */
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  mode: SpiderMode;
  /** 0 to 1 inside the mode. For stab and web 0 to 3, like all blows. */
  phase: number;
}

const RAD = Math.PI / 180;
const BODY = 0;
const BELLY = 1;
const HEAD = 2;
const JAW = 3;
const LEGS = 5;
const ONE = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

const m4 = new THREE.Matrix4();
const euler = new THREE.Euler();
const dir = new THREE.Vector3();
const bend = new THREE.Vector3();
const side = new THREE.Vector3();
const q = new THREE.Quaternion();
const at = new THREE.Vector3();
const knee = new THREE.Vector3();
const goal = new THREE.Vector3();

const [ax, ay, az] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** Turn that carries the direction and the plane of a leg part. */
function plane(out: THREE.Quaternion, along: THREE.Vector3, normal: THREE.Vector3): THREE.Quaternion {
  ay.copy(along).normalize();
  az.copy(normal).addScaledVector(ay, -normal.dot(ay)).normalize();
  ax.crossVectors(ay, az);
  return out.setFromRotationMatrix(m4.makeBasis(ax, ay, az));
}

interface Leg {
  side: 1 | -1;
  pair: number;
  /** Direction from the body, seen from above. */
  angle: number;
  upper: number;
  lower: number;
  hip: THREE.Vector3;
  kneeAt: THREE.Vector3;
  restUpper: THREE.Quaternion;
  restLower: THREE.Quaternion;
  /** Where the foot stands in the world, and where its last step began. */
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  step: number;
  /** What is shown, seen from the body. */
  foot: THREE.Vector3;
}

/** Eight legs that really stand on the ground. Each one lifts only when the body has moved on without it. */
export class SpiderAnimator {
  readonly matrices: Float32Array;
  lift = 0;
  tip = 0;
  roll = 0;
  footfalls = 0;
  private readonly rest: THREE.Vector3[];
  private readonly legs: Leg[] = [];
  private readonly p: SpiderProportions;
  private readonly scale: number;
  private readonly bodyTurn = new THREE.Vector3();
  private readonly bellyTurn = new THREE.Vector3();
  private readonly headTurn = new THREE.Vector3();
  private readonly bodyAt = new THREE.Vector3();
  private readonly shown = {
    body: new THREE.Vector3(),
    belly: new THREE.Vector3(),
    head: new THREE.Vector3(),
  };
  private readonly rotation = new THREE.Quaternion();
  private jaws = 0;
  private time = Math.random() * 40;
  private react = 0;
  private reactSpeed = 0;
  private fresh = true;

  /** `scale` is the size of the drawn body, because the feet are planted in the world. */
  constructor(rig: Rig, p: SpiderProportions, scale: number) {
    this.p = p;
    this.scale = scale;
    this.matrices = new Float32Array(rig.bones.length * 16);
    this.rest = rig.bones.map((b) => new THREE.Vector3(b.at[0], b.at[1], b.at[2]));
    for (const s of [-1, 1] as const)
      SPIDER_LEGS.forEach((deg, pair) => {
        const i = LEGS + ((s < 0 ? 0 : 4) + pair) * 2;
        const angle = deg * RAD * s;
        const hip = this.rest[i];
        const kneeAt = this.rest[i + 1];
        const foot = new THREE.Vector3(Math.sin(angle) * p.foot, 0, Math.cos(angle) * p.foot);
        const normal = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
        this.legs.push({
          side: s,
          pair,
          angle,
          hip,
          kneeAt,
          upper: hip.distanceTo(kneeAt),
          lower: kneeAt.distanceTo(foot),
          restUpper: plane(new THREE.Quaternion(), kneeAt.clone().sub(hip), normal).invert(),
          restLower: plane(new THREE.Quaternion(), foot.clone().sub(kneeAt), normal).invert(),
          x: 0,
          z: 0,
          fromX: 0,
          fromZ: 0,
          step: 1,
          foot,
        });
      });
  }

  reset(): void {
    this.fresh = true;
    this.react = this.reactSpeed = 0;
  }

  hit(power: number): void {
    this.reactSpeed += power;
  }

  update(input: SpiderInput, dt: number): void {
    const { p, scale } = this;
    this.time += dt;
    const t = this.time;
    this.reactSpeed += (-this.react * 320 - this.reactSpeed * 19) * dt;
    this.react += this.reactSpeed * dt;
    const speed = Math.hypot(input.vx, input.vz);
    const run = smoothstep(0.2, 2.5, speed);
    const { mode, phase } = input;

    // ---- What the body does
    const [body, belly, head] = [this.bodyTurn, this.bellyTurn, this.headTurn];
    this.lift = this.tip = this.roll = 0;
    let height = Math.sin(t * 2.3) * 0.008 + Math.sin(t * 17) * 0.006 * run;
    let forward = 0;
    /** How far the feet reach out, and how much they leave the ground. */
    let spread = 1;
    let loose = 0;
    let fold = 0;
    let stab = 0;
    this.jaws = 8 + Math.max(0, noise3(t * 2.4, 3, 1)) * 26;
    body.set(noise3(t * 0.8, 1, 1) * 5, noise3(t * 0.7, 2, 5) * 7, noise3(t * 0.9, 4, 2) * 5);
    belly.set(Math.sin(t * 2.3) * 3 - 4 * run, Math.sin(t * 9) * 5 * run, 0);
    head.set(noise3(t * 1.4, 6, 2) * 9, noise3(t * 1.1, 8, 2) * 14, 0);
    switch (mode) {
      case 'crouch': {
        const k = smoothstep(0, 0.55, phase);
        const shake = noise3(t * 24, 2, 2) * 5 * smoothstep(0.4, 1, phase);
        height -= 0.16 * k;
        forward = -0.12 * k;
        body.set(-20 * k + shake, shake, 0);
        belly.set(26 * k, shake * 2, 0);
        head.set(16 * k, 0, 0);
        spread = 1 - 0.08 * k;
        this.jaws = 14 + 40 * k;
        break;
      }
      case 'jump':
        this.lift = Math.sin(phase * Math.PI) * 1.5 + 0.06;
        this.tip = lerp(-34, 30, smoothstep(0, 1, phase));
        belly.set(-14, 0, 0);
        loose = 1;
        fold = lerp(0.5, -0.25, smoothstep(0.35, 0.9, phase));
        this.jaws = 60;
        break;
      case 'stuck': {
        const hold = 1 - smoothstep(0.55, 0.95, phase);
        const pull = Math.sin(phase * 34) * hold * smoothstep(0.12, 0.3, phase);
        height -= 0.13 * hold * (1 - Math.exp(-phase * 30));
        body.set(9 * hold + pull * 4, pull * 7, pull * 5);
        belly.set(10 * hold + pull * 8, -pull * 9, 0);
        spread = 1 + 0.14 * hold;
        this.jaws = 30 * hold;
        break;
      }
      case 'stab': {
        const wind = smoothstep(0, 0.7, phase) * (1 - smoothstep(1, 1.35, phase));
        const hit = smoothstep(0.95, 1.4, phase) * (1 - smoothstep(2, 2.8, phase));
        stab = wind - hit * 1.2;
        body.set(-26 * wind + 13 * hit, 0, 0);
        forward = -0.1 * wind + 0.14 * hit;
        belly.set(18 * wind - 8 * hit, 0, 0);
        head.set(14 * wind - 8 * hit, 0, 0);
        this.jaws = 50 * wind + 20;
        break;
      }
      case 'web': {
        // The belly comes up over the back like the tail of a scorpion and snaps forward.
        const wind = smoothstep(0, 0.75, phase) * (1 - smoothstep(1, 1.4, phase));
        const hit = smoothstep(0.98, 1.5, phase) * (1 - smoothstep(2.1, 3, phase));
        height += -0.12 * wind - 0.05 * hit;
        forward = -0.12 * wind + 0.08 * hit;
        body.set(16 * wind - 12 * hit + noise3(t * 22, 1, 3) * 4 * wind, 0, 0);
        belly.set(66 * wind + 96 * hit, Math.sin(t * 30) * 6 * wind, 0);
        head.set(-16 * wind, 0, 0);
        spread = 1 + 0.06 * wind;
        this.jaws = 40 * wind + 12;
        break;
      }
      case 'spawn':
        this.lift = lerp(-0.85, 0, smoothstep(0, 0.65, phase));
        this.tip = lerp(-38, 0, smoothstep(0.3, 0.9, phase));
        loose = 1 - smoothstep(0.45, 0.85, phase);
        fold = 0.35 * loose + Math.sin(t * 26) * 0.08 * loose;
        this.jaws = 46;
        break;
      case 'stagger': {
        const k = 1 - phase;
        height -= 0.06 * Math.sin(phase * Math.PI);
        body.set(-32 * k, Math.sin(phase * 18) * 14 * k, Math.sin(phase * 14 + 0.6) * 26 * k);
        forward = -0.12 * k;
        belly.set(14 * k, 0, 0);
        this.jaws = 55 * k + 8;
        break;
      }
      case 'dead': {
        const k = smoothstep(0, 0.35, phase);
        this.roll = 176 * k;
        this.lift = Math.sin(clamp(phase * 2.8, 0, 1) * Math.PI) * 0.45 + 0.5 * smoothstep(0.05, 0.32, phase);
        loose = 1;
        // Every spider closes its hands when it dies.
        fold =
          lerp(0.2, 1.05, smoothstep(0.25, 0.85, phase)) +
          Math.sin(t * 34) * 0.05 * (1 - smoothstep(0.5, 0.9, phase));
        this.jaws = 4;
        break;
      }
    }
    body.x += this.react * 55;
    height -= Math.abs(this.react) * 0.12;

    const ease = this.fresh ? 1 : damp(mode === 'stab' || mode === 'web' || mode === 'stuck' ? 34 : 18, dt);
    this.shown.body.lerp(body, ease);
    this.shown.belly.lerp(belly, ease);
    this.shown.head.lerp(head, ease);
    this.bodyAt.lerp(at.set(0, height, forward), ease);

    // ---- Feet
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    let lifted = 0;
    for (const l of this.legs) if (l.step < 1) lifted++;
    const jumped = this.fresh || mode === 'jump' || mode === 'spawn' || mode === 'dead';
    for (const l of this.legs) {
      const r = p.foot * spread;
      // The legs lean into the way, so they land in front and not where the body already is.
      const hx = Math.sin(l.angle) * r;
      const hz = Math.cos(l.angle) * r;
      const wantX = input.x + (cos * hx + sin * hz) * scale + input.vx * 0.09;
      const wantZ = input.z + (-sin * hx + cos * hz) * scale + input.vz * 0.09;
      if (jumped) {
        l.x = wantX;
        l.z = wantZ;
        l.step = 1;
      } else {
        const off = Math.hypot(wantX - l.x, wantZ - l.z);
        const group = (l.pair + (l.side > 0 ? 1 : 0)) % 2;
        const turn = Math.floor(t * (3 + run * 5)) % 2 === group;
        if (l.step >= 1 && ((off > 0.17 && turn && lifted < 5) || off > 0.55)) {
          l.step = 0;
          l.fromX = l.x;
          l.fromZ = l.z;
          lifted++;
        }
        if (l.step < 1) {
          l.step = Math.min(1, l.step + dt / lerp(0.16, 0.085, run));
          const k = smoothstep(0, 1, l.step);
          l.x = lerp(l.fromX, wantX, k);
          l.z = lerp(l.fromZ, wantZ, k);
          if (l.step >= 1) this.footfalls++;
        }
      }
      const dx = (l.x - input.x) / scale;
      const dz = (l.z - input.z) / scale;
      goal.set(cos * dx - sin * dz, Math.sin(l.step * Math.PI) * 0.17, sin * dx + cos * dz);
      if (loose > 0) {
        // In the air the legs belong to the body: folded below it, or thrown out to all sides.
        const wide = p.foot * (1 - fold * 0.82);
        const down = fold > 0 ? lerp(0, -0.18, fold) : -fold * 0.9;
        goal.lerp(at.set(Math.sin(l.angle) * wide, down, Math.cos(l.angle) * wide), loose);
      }
      if (l.pair === 0 && stab !== 0) {
        const up = Math.max(0, stab);
        const out = Math.max(0, -stab);
        goal.lerp(
          at.set(l.side * lerp(0.34, 0.13, out), lerp(0.05, 0.86, up), lerp(0.55, 1.02, out)),
          Math.min(1, Math.abs(stab) * 1.4),
        );
      }
      if (this.fresh || jumped) l.foot.lerp(goal, this.fresh ? 1 : damp(26, dt));
      else l.foot.lerp(goal, damp(46, dt));
    }
    this.fresh = false;
    this.solve();
  }

  private write(i: number, joint: THREE.Vector3, turn: THREE.Quaternion): void {
    m4.compose(joint, turn, ONE);
    const s = m4.elements;
    const o = i * 16;
    const r = this.rest[i];
    for (let c = 0; c < 12; c++) this.matrices[o + c] = s[c];
    for (let c = 0; c < 3; c++)
      this.matrices[o + 12 + c] = s[12 + c] - (s[c] * r.x + s[4 + c] * r.y + s[8 + c] * r.z);
    this.matrices[o + 15] = 1;
  }

  private child(i: number, turn: THREE.Vector3): void {
    at.copy(this.rest[i])
      .sub(this.rest[BODY])
      .applyQuaternion(this.rotation)
      .add(this.bodyAt)
      .add(this.rest[BODY]);
    q.setFromEuler(euler.set(turn.x * RAD, turn.y * RAD, turn.z * RAD, 'YXZ')).premultiply(this.rotation);
    this.write(i, at, q);
  }

  private solve(): void {
    const { body, belly, head } = this.shown;
    this.rotation.setFromEuler(euler.set(body.x * RAD, body.y * RAD, body.z * RAD, 'YXZ'));
    this.write(BODY, at.copy(this.rest[BODY]).add(this.bodyAt), this.rotation);
    this.child(BELLY, belly);
    this.child(HEAD, head);
    for (const k of [0, 1]) {
      side.set(head.x, head.y + (k === 0 ? -1 : 1) * this.jaws * 0.6, 0);
      this.child(JAW + k, side);
    }
    for (const l of this.legs) {
      const i = LEGS + ((l.side < 0 ? 0 : 4) + l.pair) * 2;
      const hip = at
        .copy(l.hip)
        .sub(this.rest[BODY])
        .applyQuaternion(this.rotation)
        .add(this.bodyAt)
        .add(this.rest[BODY]);
      dir.copy(l.foot).sub(hip);
      const d = clamp(dir.length(), Math.abs(l.upper - l.lower) + 0.02, (l.upper + l.lower) * 0.998);
      dir.normalize();
      bend.copy(UP).addScaledVector(dir, -UP.dot(dir));
      if (bend.lengthSq() < 1e-4) bend.set(Math.sin(l.angle), 0, Math.cos(l.angle));
      bend.normalize();
      const along = (d * d + l.upper ** 2 - l.lower ** 2) / (2 * d);
      const high = Math.sqrt(Math.max(0, l.upper ** 2 - along * along));
      knee.copy(hip).addScaledVector(dir, along).addScaledVector(bend, high);
      side.crossVectors(bend, dir);
      const foot = goal.copy(hip).addScaledVector(dir, d);
      const upper = plane(q, dir.copy(knee).sub(hip), side).multiply(l.restUpper);
      this.write(i, hip, upper);
      const lower = plane(q, dir.copy(foot).sub(knee), side).multiply(l.restLower);
      this.write(i + 1, knee, lower);
    }
  }
}
