import type * as THREE from 'three';

/** Says that everything after `full` in the index buffer is the simple version for shadows. */
export function markShadowRange(geometry: THREE.BufferGeometry, full: number): void {
  geometry.userData.full = full;
  geometry.setDrawRange(0, full);
}

export const fullCount = (geometry: THREE.BufferGeometry): number =>
  (geometry.userData.full as number | undefined) ?? geometry.getIndex()?.count ?? 0;

/** Lets a mesh cast its shadow with the simple triangles. Nobody can see the difference in a soft shadow. */
export function castSimpleShadow(mesh: THREE.Mesh): void {
  const g = mesh.geometry;
  const full = fullCount(g);
  const rest = (g.getIndex()?.count ?? 0) - full;
  if (rest <= 0) return;
  mesh.onBeforeShadow = () => g.setDrawRange(full, rest);
  mesh.onAfterShadow = () => g.setDrawRange(0, full);
}
