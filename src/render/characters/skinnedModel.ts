import * as THREE from 'three';
import type { LoadedModel } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';

/** A skinned mesh whose bones are written directly by our own solvers. Clothes share the skeleton of the body. */
export function createSkinned(
  model: LoadedModel,
  material: THREE.Material,
  matrices: Float32Array,
  shared?: THREE.Skeleton,
): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(model.geometry, material);
  const skeleton = shared ?? new THREE.Skeleton(model.bones.map(() => new THREE.Bone()));
  mesh.bindMode = THREE.DetachedBindMode;
  mesh.bind(skeleton, new THREE.Matrix4());
  if (!shared) {
    skeleton.computeBoneTexture();
    skeleton.update = () => {
      skeleton.boneMatrices?.set(matrices);
      if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;
    };
  }
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  castSimpleShadow(mesh);
  return mesh;
}
