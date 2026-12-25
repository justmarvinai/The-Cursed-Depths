import * as THREE from 'three';
import { TOPPLE } from '../../content/breakables.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';

/** So many pillars can fall at the same time. */
const MOST = 3;

/** Pillars on their way down. As long as they stand, and when they lie there in pieces, others draw them. */
export class Toppling {
  readonly group = new THREE.Group();
  private readonly meshes: THREE.Mesh[] = [];
  private readonly library: ModelLibrary;
  private readonly axis = new THREE.Vector3();
  private readonly fall = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(library: ModelLibrary, material: THREE.Material) {
    this.library = library;
    this.group.name = 'toppling';
    for (let i = 0; i < MOST; i++) {
      const mesh = new THREE.Mesh(library.get('minePillar').geometry, material);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      castSimpleShadow(mesh);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
  }

  update(world: World): void {
    const falling = world.realm?.brittle.falling ?? [];
    this.meshes.forEach((mesh, i) => {
      const f = falling[i];
      mesh.visible = f !== undefined && this.library.has(f.kind);
      if (!f || !mesh.visible) return;
      const { geometry } = this.library.get(f.kind);
      if (mesh.geometry !== geometry) {
        mesh.geometry = geometry;
        castSimpleShadow(mesh);
      }
      const [dx, dz] = [dirX(f.angle), dirZ(f.angle)];
      // It hesitates, then its own weight takes over.
      const u = Math.min(1, f.t / TOPPLE.time);
      const angle = (0.12 * u + 0.88 * u ** 3) * (Math.PI / 2 - 0.12);
      this.fall.setFromAxisAngle(this.axis.set(dz, 0, -dx), angle);
      this.turn.setFromAxisAngle(this.up, (f.turn * Math.PI) / 180);
      mesh.quaternion.copy(this.fall).multiply(this.turn);
      const slip = Math.sin(angle) * 0.3;
      mesh.position.set(f.x + dx * slip, groundHeight(f.x, f.z) + slip * 0.5, f.z + dz * slip);
    });
  }
}
