import * as THREE from 'three';
import { ANCIENT_ARM, RIGS } from '../../shared/rigs.ts';
import type { ModelLibrary } from '../models/library.ts';
import { createSkinned } from './skinnedModel.ts';

const BONES = RIGS.jungleAncientArm.bones;
const LAST = BONES.length - 1;
/** Points of the finely drawn way of an arm. */
const FINE = 40;

const m4 = new THREE.Matrix4();
const side = new THREE.Vector3();
const up = new THREE.Vector3();
const dir = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const fine = Array.from({ length: FINE + 1 }, () => new THREE.Vector3());
const far = new Float32Array(FINE + 1);

/** One of the great roots. It lies along any way that somebody draws for it, like a rope. */
export class RootArm {
  readonly mesh: THREE.SkinnedMesh;
  /** Its joints in the world. The last one is the middle of its knot. */
  readonly joints = BONES.map(() => new THREE.Vector3());
  /** Its side while it stands straight up. */
  readonly across = new THREE.Vector3(1, 0, 0);
  private readonly matrices = new Float32Array(BONES.length * 16);

  constructor(library: ModelLibrary, material: THREE.Material) {
    this.mesh = createSkinned(library.get('jungleAncientArm'), material, this.matrices);
    this.mesh.matrixAutoUpdate = false;
  }

  get knot(): THREE.Vector3 {
    return this.joints[LAST];
  }

  /**
   * Puts the joints along a way that begins at the knot. `pulled`: metres that it has gone back along this way,
   * into the ground or into the trunk.
   */
  static lay(way: readonly THREE.Vector3[], pulled: number, out: THREE.Vector3[]): void {
    const n = way.length - 1;
    for (let i = 0; i <= FINE; i++) {
      const u = (i / FINE) * n;
      const k = Math.min(n - 1, Math.floor(u));
      const t = u - k;
      const [a, b, c, d] = [way[Math.max(0, k - 1)], way[k], way[k + 1], way[Math.min(n, k + 2)]];
      const [t2, t3] = [t * t, t * t * t];
      fine[i]
        .set(0, 0, 0)
        .addScaledVector(a, -0.5 * t3 + t2 - 0.5 * t)
        .addScaledVector(b, 1.5 * t3 - 2.5 * t2 + 1)
        .addScaledVector(c, -1.5 * t3 + 2 * t2 + 0.5 * t)
        .addScaledVector(d, 0.5 * t3 - 0.5 * t2);
      far[i] = i === 0 ? 0 : far[i - 1] + fine[i].distanceTo(fine[i - 1]);
    }
    let at = 1;
    for (let i = LAST; i >= 0; i--) {
      const want = pulled + (LAST - i) * ANCIENT_ARM.gap;
      while (at < FINE && far[at] < want) at++;
      const step = far[at] - far[at - 1];
      out[i].lerpVectors(fine[at - 1], fine[at], step > 1e-5 ? (want - far[at - 1]) / step : 0);
    }
  }

  /** Turns the joints into bones. */
  show(): void {
    const { joints } = this;
    for (let i = 0; i <= LAST; i++) {
      dir.subVectors(joints[Math.min(LAST, i + 1)], joints[Math.max(0, i === LAST ? i - 1 : i)]);
      if (i > 0 && i < LAST) dir.add(side.subVectors(joints[i], joints[i - 1]));
      if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
      dir.normalize();
      side.crossVectors(UP, dir);
      if (side.lengthSq() < 0.01) side.copy(this.across).addScaledVector(dir, -dir.dot(this.across));
      side.normalize();
      up.crossVectors(dir, side);
      const j = joints[i];
      m4.makeBasis(side, up, dir).setPosition(j);
      const e = m4.elements;
      // The rest of every joint lies on the z axis.
      const z = i * ANCIENT_ARM.gap;
      for (let c = 0; c < 3; c++) e[12 + c] -= e[8 + c] * z;
      m4.toArray(this.matrices, i * 16);
    }
  }
}
