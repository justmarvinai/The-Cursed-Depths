import * as THREE from 'three';
import type { HumanProportions, V3 } from '../../shared/rigs.ts';
import { P, type Pose } from './pose.ts';

const RAD = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (v: V3): THREE.Vector3 => new THREE.Vector3(v[0], v[1], v[2]);

/** Bone order of the rig in src/shared/rigs.ts. */
const B = {
  hips: 0,
  spine: 1,
  chest: 2,
  head: 3,
  armR: 4,
  elbowR: 5,
  handR: 6,
  armL: 7,
  elbowL: 8,
  handL: 9,
  legR: 10,
  kneeR: 11,
  footR: 12,
  legL: 13,
  kneeL: 14,
  footL: 15,
};
const BONES = 16;

interface Limb {
  root: THREE.Vector3;
  mid: THREE.Vector3;
  end: THREE.Vector3;
  upper: number;
  lower: number;
  /** Rest directions and bend plane. */
  restUpper: THREE.Quaternion;
  restLower: THREE.Quaternion;
}

const m4 = new THREE.Matrix4();
const ax = new THREE.Vector3();
const ay = new THREE.Vector3();
const az = new THREE.Vector3();
const tmp = new THREE.Vector3();
const dir = new THREE.Vector3();
const pole = new THREE.Vector3();
const bend = new THREE.Vector3();
const elbow = new THREE.Vector3();
const target = new THREE.Vector3();
const euler = new THREE.Euler();
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

/** Rotation whose y axis is `y` and whose x axis is as close as possible to `x`. */
function basis(out: THREE.Quaternion, y: THREE.Vector3, x: THREE.Vector3): THREE.Quaternion {
  ay.copy(y).normalize();
  ax.copy(x).addScaledVector(ay, -x.dot(ay));
  if (ax.lengthSq() < 1e-8) ax.set(ay.y, -ay.x, 0).addScaledVector(ay, 0);
  ax.normalize();
  az.crossVectors(ax, ay);
  return out.setFromRotationMatrix(m4.makeBasis(ax, ay, az));
}

export interface FootTarget {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

/** Turns a pose and two foot positions into bone matrices. Allocates nothing. */
export class HumanSolver {
  readonly matrices = new Float32Array(BONES * 16);
  readonly weapon = new THREE.Matrix4();
  readonly weaponBase = new THREE.Vector3();
  readonly bladeDirection = new THREE.Vector3();
  /** The second weapon, only filled when `dual` is on. */
  readonly offWeapon = new THREE.Matrix4();
  readonly offBase = new THREE.Vector3();
  readonly offDirection = new THREE.Vector3();
  dual = false;
  readonly footR: FootTarget = { x: -0.15, y: 0, z: 0, yaw: 0, pitch: 0 };
  readonly footL: FootTarget = { x: 0.15, y: 0, z: 0, yaw: 0, pitch: 0 };
  /** Positions of all joints in the last solved pose. The cape reads them. */
  readonly joints: THREE.Vector3[] = [];
  readonly rotations: THREE.Quaternion[] = [];

  private readonly rest: THREE.Vector3[];
  private readonly armR: Limb;
  private readonly armL: Limb;
  private readonly legR: Limb;
  private readonly legL: Limb;
  private readonly restHandR = new THREE.Quaternion();
  private readonly restHandL = new THREE.Quaternion();
  private readonly fistR = new THREE.Vector3();
  private readonly fistL = new THREE.Vector3();
  /** Distance between the hands on the weapon. */
  gripLength: number;
  private readonly footHeight: number;

  constructor(p: HumanProportions, gripLength: number) {
    this.gripLength = gripLength;
    const mirror = (v: V3): THREE.Vector3 => new THREE.Vector3(-v[0], v[1], v[2]);
    this.rest = [
      v3(p.hips),
      v3(p.spine),
      v3(p.chest),
      v3(p.head),
      mirror(p.arm),
      mirror(p.elbow),
      mirror(p.hand),
      v3(p.arm),
      v3(p.elbow),
      v3(p.hand),
      mirror(p.leg),
      mirror(p.knee),
      mirror(p.foot),
      v3(p.leg),
      v3(p.knee),
      v3(p.foot),
    ];
    for (let i = 0; i < BONES; i++) {
      this.joints.push(this.rest[i].clone());
      this.rotations.push(new THREE.Quaternion());
    }
    this.footHeight = p.foot[1];
    this.armR = this.limb(B.armR);
    this.armL = this.limb(B.armL);
    this.legR = this.limb(B.legR, new THREE.Vector3(0, 0, 1));
    this.legL = this.limb(B.legL, new THREE.Vector3(0, 0, 1));
    const grip = new THREE.Vector3(0, 0.28, 1);
    for (const [q, fist, i] of [
      [this.restHandR, this.fistR, B.handR],
      [this.restHandL, this.fistL, B.handL],
    ] as const) {
      const down = this.rest[i]
        .clone()
        .sub(this.rest[i - 1])
        .normalize();
      basis(q, grip, down).invert();
      fist.copy(down).multiplyScalar(0.082);
    }
  }

  private limb(i: number, forward?: THREE.Vector3): Limb {
    const [root, mid, end] = [this.rest[i], this.rest[i + 1], this.rest[i + 2]];
    const line = end.clone().sub(root).normalize();
    const out = forward?.clone() ?? mid.clone().sub(root);
    out.addScaledVector(line, -out.dot(line));
    const n = new THREE.Vector3().crossVectors(line, out).normalize();
    return {
      root,
      mid,
      end,
      upper: root.distanceTo(mid),
      lower: mid.distanceTo(end),
      restUpper: basis(new THREE.Quaternion(), mid.clone().sub(root), n).invert(),
      restLower: basis(new THREE.Quaternion(), end.clone().sub(mid), n).invert(),
    };
  }

  private child(i: number, parent: number): THREE.Vector3 {
    return this.joints[i]
      .copy(this.rest[i])
      .sub(this.rest[parent])
      .applyQuaternion(this.rotations[parent])
      .add(this.joints[parent]);
  }

  /** Two-bone inverse kinematics. `pole` says which way the joint bends. */
  private reach(limb: Limb, i: number, goal: THREE.Vector3): void {
    const root = this.joints[i];
    dir.copy(goal).sub(root);
    const max = (limb.upper + limb.lower) * 0.998;
    const dist = Math.min(Math.max(dir.length(), 0.08), max);
    dir.normalize();
    bend.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    const along = (dist * dist + limb.upper ** 2 - limb.lower ** 2) / (2 * dist);
    const side = Math.sqrt(Math.max(0, limb.upper ** 2 - along * along));
    elbow.copy(root).addScaledVector(dir, along).addScaledVector(bend, side);
    this.joints[i + 1].copy(elbow);
    this.joints[i + 2].copy(root).addScaledVector(dir, dist);
    const n = target.crossVectors(dir, bend);
    basis(this.rotations[i], tmp.copy(elbow).sub(root), n).multiply(limb.restUpper);
    basis(this.rotations[i + 1], tmp.copy(this.joints[i + 2]).sub(elbow), n).multiply(limb.restLower);
  }

  solve(p: Pose): void {
    const J = this.joints;
    const R = this.rotations;
    J[B.hips].copy(this.rest[B.hips]);
    J[B.hips].x += p[P.hipX];
    J[B.hips].y += p[P.hipY];
    J[B.hips].z += p[P.hipZ];
    R[B.hips].setFromEuler(euler.set(p[P.hipPitch] * RAD, p[P.hipYaw] * RAD, p[P.hipRoll] * RAD, 'YXZ'));
    qa.setFromEuler(
      euler.set(p[P.chestPitch] * 0.5 * RAD, p[P.chestYaw] * 0.5 * RAD, p[P.chestRoll] * 0.5 * RAD, 'YXZ'),
    );
    this.child(B.spine, B.hips);
    R[B.spine].copy(R[B.hips]).multiply(qa);
    this.child(B.chest, B.spine);
    R[B.chest].copy(R[B.spine]).multiply(qa);
    this.child(B.head, B.chest);
    // The eyes stay on the target while the body twists below them.
    qb.setFromEuler(euler.set(p[P.headPitch] * RAD, p[P.headYaw] * RAD, p[P.headRoll] * RAD, 'YXZ'));
    R[B.head].copy(R[B.chest]).slerp(qb, 0.82);
    this.child(B.armR, B.chest);
    this.child(B.armL, B.chest);
    this.child(B.legR, B.hips);
    this.child(B.legL, B.hips);

    // ---- Weapon arm
    const cx = J[B.chest].x * 0.6;
    const cz = J[B.chest].z * 0.6;
    const a = p[P.handA] * RAD;
    const goal = this.goalR.set(
      cx + Math.sin(a) * p[P.handR],
      p[P.handH] + p[P.hipY],
      cz + Math.cos(a) * p[P.handR],
    );
    pole.set(-0.75, -0.75, -0.35).applyAxisAngle(UP, a * 0.35);
    this.reach(this.armR, B.armR, goal);
    const bA = p[P.bladeA] * RAD;
    const bE = p[P.bladeE] * RAD;
    const blade = this.bladeDirection.set(
      Math.sin(bA) * Math.cos(bE),
      Math.sin(bE),
      Math.cos(bA) * Math.cos(bE),
    );
    dir.copy(J[B.handR]).sub(J[B.elbowR]).normalize();
    if (Math.abs(dir.dot(blade)) > 0.97) dir.y -= 0.35;
    basis(R[B.handR], blade, dir).multiply(this.restHandR);
    this.weaponBase.copy(this.fistR).applyQuaternion(R[B.handR]).add(J[B.handR]);
    const roll = p[P.bladeRoll] * RAD;
    tmp.set(Math.cos(bA), 0, -Math.sin(bA)).multiplyScalar(Math.cos(roll));
    ax.set(-Math.sin(bA) * Math.sin(bE), Math.cos(bE), -Math.cos(bA) * Math.sin(bE)).multiplyScalar(
      Math.sin(roll),
    );
    tmp.add(ax);
    basis(qa, blade, tmp);
    this.weapon.compose(this.weaponBase, qa, this.one);

    // ---- Left arm, free or on the grip
    const la = p[P.leftA] * RAD;
    const free = this.goalL.set(
      cx + Math.sin(la) * p[P.leftR],
      p[P.leftH] + p[P.hipY],
      cz + Math.cos(la) * p[P.leftR],
    );
    const k = p[P.grip];
    pole.set(0.75, -0.75, -0.35).applyAxisAngle(UP, la * 0.35);
    if (k > 0) {
      // Two passes, because the palm sits in front of the wrist.
      tmp.copy(this.weaponBase).addScaledVector(blade, -this.gripLength);
      const palm = this.palm.copy(tmp);
      dir.copy(palm).sub(J[B.armL]).normalize();
      basis(qb, blade, dir).multiply(this.restHandL);
      palm.sub(tmp.copy(this.fistL).applyQuaternion(qb));
      free.lerp(palm, k);
    }
    this.reach(this.armL, B.armL, free);
    R[B.handL].copy(R[B.elbowL]);
    if (k > 0) {
      dir.copy(J[B.handL]).sub(J[B.elbowL]).normalize();
      basis(qb, blade, dir).multiply(this.restHandL);
      R[B.handL].slerp(qb, k);
    }
    if (this.dual) this.secondBlade(p);

    // ---- Legs
    for (const [limb, i, f] of [
      [this.legR, B.legR, this.footR],
      [this.legL, B.legL, this.footL],
    ] as const) {
      pole.set(Math.sin(f.yaw), 0.05, Math.cos(f.yaw)).applyAxisAngle(UP, 0);
      this.reach(limb, i, this.goalF.set(f.x, f.y + this.footHeight, f.z));
      R[i + 2].setFromEuler(euler.set(f.pitch, f.yaw, 0, 'YXZ'));
    }

    // ---- Matrices: move to the joint, turn, undo the rest position
    const e = this.matrices;
    for (let i = 0; i < BONES; i++) {
      m4.compose(J[i], R[i], this.one);
      const r = this.rest[i];
      const s = m4.elements;
      const o = i * 16;
      for (let c = 0; c < 12; c++) e[o + c] = s[c];
      for (let c = 0; c < 3; c++) e[o + 12 + c] = s[12 + c] - (s[c] * r.x + s[4 + c] * r.y + s[8 + c] * r.z);
      e[o + 15] = 1;
    }
  }

  private secondBlade(p: Pose): void {
    const hand = this.rotations[B.handL];
    const at = this.joints[B.handL];
    const a = p[P.offA] * RAD;
    const e = p[P.offE] * RAD;
    const blade = this.offDirection.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    dir.copy(at).sub(this.joints[B.elbowL]).normalize();
    if (Math.abs(dir.dot(blade)) > 0.97) dir.y -= 0.35;
    basis(hand, blade, dir).multiply(this.restHandL);
    this.offBase.copy(this.fistL).applyQuaternion(hand).add(at);
    // The bent edge looks away from the body, and `offRoll` lifts it.
    const roll = p[P.offRoll] * RAD;
    tmp.set(-Math.cos(a), 0, Math.sin(a)).multiplyScalar(Math.cos(roll));
    ax.set(-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)).multiplyScalar(
      Math.sin(roll),
    );
    basis(qa, blade, tmp.add(ax));
    this.offWeapon.compose(this.offBase, qa, this.one);
  }

  private readonly goalR = new THREE.Vector3();
  private readonly goalL = new THREE.Vector3();
  private readonly goalF = new THREE.Vector3();
  private readonly palm = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
}
