import * as THREE from 'three';
import type { Rig } from '../../shared/rigs.ts';

const RAD = Math.PI / 180;
const m4 = new THREE.Matrix4();
const euler = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1);

/** Skeleton for animals: every bone has a turn in degrees, and children follow their parents. */
export class BoneChain {
  readonly matrices: Float32Array;
  /** Wanted turn of each bone. */
  readonly angles: THREE.Vector3[];
  private readonly shown: THREE.Vector3[];
  private readonly rest: THREE.Vector3[];
  private readonly joints: THREE.Vector3[];
  private readonly rotations: THREE.Quaternion[];
  private readonly parents: readonly number[];

  constructor(rig: Rig, parents: readonly number[]) {
    this.parents = parents;
    this.matrices = new Float32Array(rig.bones.length * 16);
    this.rest = rig.bones.map((b) => new THREE.Vector3(b.at[0], b.at[1], b.at[2]));
    this.joints = this.rest.map((v) => v.clone());
    this.rotations = this.rest.map(() => new THREE.Quaternion());
    this.angles = this.rest.map(() => new THREE.Vector3());
    this.shown = this.rest.map(() => new THREE.Vector3());
  }

  /** Where a bone is at the moment, seen from the feet of the body. */
  jointOf(bone: number): THREE.Vector3 {
    return this.joints[bone];
  }

  turnOf(bone: number): THREE.Quaternion {
    return this.rotations[bone];
  }

  restOf(bone: number): THREE.Vector3 {
    return this.rest[bone];
  }

  /** Puts a bone somewhere else than its turn says. For feet that stand on the ground. */
  write(bone: number, joint: THREE.Vector3, turn: THREE.Quaternion): void {
    m4.compose(joint, turn, ONE);
    const s = m4.elements;
    const o = bone * 16;
    const r = this.rest[bone];
    for (let c = 0; c < 12; c++) this.matrices[o + c] = s[c];
    for (let c = 0; c < 3; c++)
      this.matrices[o + 12 + c] = s[12 + c] - (s[c] * r.x + s[4 + c] * r.y + s[8 + c] * r.z);
    this.matrices[o + 15] = 1;
  }

  relax(): void {
    for (const v of this.angles) v.set(0, 0, 0);
  }

  /** Moves the visible turns towards the wanted ones. 1 jumps there at once. */
  ease(k: number): void {
    for (let i = 0; i < this.angles.length; i++) this.shown[i].lerp(this.angles[i], k);
  }

  solve(root: THREE.Vector3): void {
    const { joints: J, rotations: R, rest, parents } = this;
    for (let i = 0; i < parents.length; i++) {
      const parent = parents[i];
      const v = this.shown[i];
      R[i].setFromEuler(euler.set(v.x * RAD, v.y * RAD, v.z * RAD, 'YXZ'));
      if (parent < 0) J[i].copy(rest[i]).add(root);
      else {
        R[i].premultiply(R[parent]);
        J[i].copy(rest[i]).sub(rest[parent]).applyQuaternion(R[parent]).add(J[parent]);
      }
      this.write(i, J[i], R[i]);
    }
  }
}
