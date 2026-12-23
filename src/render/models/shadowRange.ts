import type * as THREE from 'three';

/** Says which part of the index buffer is what: first the full model, then its simple versions. */
export function markShadowRange(
  geometry: THREE.BufferGeometry,
  full: number,
  shadow = (geometry.getIndex()?.count ?? 0) - full,
  crowd = 0,
): void {
  Object.assign(geometry.userData, { full, shadow, crowd });
  geometry.setDrawRange(0, full);
}

const part = (geometry: THREE.BufferGeometry, name: string): number =>
  (geometry.userData[name] as number | undefined) ?? 0;

export const fullCount = (geometry: THREE.BufferGeometry): number =>
  part(geometry, 'full') || (geometry.getIndex()?.count ?? 0);

/** Lets a mesh cast its shadow with the simple triangles. Nobody can see the difference in a soft shadow. */
export function castSimpleShadow(mesh: THREE.Mesh): void {
  const g = mesh.geometry;
  const full = fullCount(g);
  const rest = part(g, 'shadow');
  if (rest <= 0) return;
  mesh.onBeforeShadow = () => g.setDrawRange(full, rest);
  mesh.onAfterShadow = () => g.setDrawRange(0, full);
}

/** Draws a figure with fewer triangles while `when` says so. From the height of the camera it looks the same. */
export function drawSimplyInCrowds(mesh: THREE.Mesh, when: () => boolean): void {
  const g = mesh.geometry;
  const full = fullCount(g);
  const crowd = part(g, 'crowd');
  if (crowd <= 0) return;
  const start = full + part(g, 'shadow');
  mesh.onBeforeRender = () => {
    if (when()) g.setDrawRange(start, crowd);
  };
  mesh.onAfterRender = () => g.setDrawRange(0, full);
}
