import * as THREE from 'three';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';

const spot = new THREE.Vector3();
const size = new THREE.Vector3();
const turn = new THREE.Quaternion();
const angles = new THREE.Euler(0, 0, 0, 'YXZ');
const place = new THREE.Matrix4();

/** Many copies of one model in a single draw call. They are laid out anew for every picture. */
export class Herd {
  readonly mesh: THREE.InstancedMesh;
  private readonly most: number;
  private n = 0;

  constructor(
    library: ModelLibrary,
    name: string,
    material: THREE.Material,
    most: number,
    parent: THREE.Group,
    shadow = true,
  ) {
    this.most = most;
    this.mesh = new THREE.InstancedMesh(library.get(name).geometry, material, most);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    // One of them, so the shader is ready before the first is needed.
    this.mesh.setMatrixAt(0, place.makeScale(0, 0, 0));
    this.mesh.count = 1;
    if (shadow) castSimpleShadow(this.mesh);
    parent.add(this.mesh);
  }

  begin(): void {
    this.n = 0;
  }

  /** Angles in the order turn, lean forward, lean sideways. */
  put(
    x: number,
    y: number,
    z: number,
    turnY: number,
    wide: number,
    high = wide,
    leanX = 0,
    leanZ = 0,
    deep = wide,
  ): void {
    if (this.n >= this.most) return;
    turn.setFromEuler(angles.set(leanX, turnY, leanZ));
    this.mesh.setMatrixAt(this.n++, place.compose(spot.set(x, y, z), turn, size.set(wide, high, deep)));
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
