import * as THREE from 'three';
import { groundHeight } from '../scene/roomMesh.ts';

const RAD = Math.PI / 180;
const euler = new THREE.Euler();
const quaternion = new THREE.Quaternion();
const position = new THREE.Vector3();
const size = new THREE.Vector3();
const tip = new THREE.Matrix4();

export const smoothTime = (e: { t: number; pt: number }, alpha: number): number =>
  e.pt + (e.t - e.pt) * alpha;

/** Places a body: position and turn, then lift and fall. */
export function placeRoot(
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
