import * as THREE from 'three';
import { UNIQUES } from '../../content/items/uniques.ts';
import type { ModelLibrary } from './library.ts';
import { castSimpleShadow } from './shadowRange.ts';

/** A piece of equipment on its own: on the ground, on the cart, or as a picture in the bag. */
export interface Display {
  geometry: THREE.BufferGeometry;
  center: THREE.Vector3;
  size: THREE.Vector3;
}

/** A special piece is shown like the ordinary one that it replaces. */
export const shownAs = (name: string): string => UNIQUES.find((u) => u.id === name)?.base ?? name;

const cache = new WeakMap<ModelLibrary, Map<string, Display>>();
/** Gloves are shaped on outstretched arms, boots on legs. On their own, the pair belongs together. */
const CLOSER: readonly [RegExp, number][] = [
  [/gloves/, 0.33],
  [/boots/, 0.015],
];

export function displayOf(library: ModelLibrary, name: string): Display {
  let known = cache.get(library);
  if (!known) {
    known = new Map();
    cache.set(library, known);
  }
  const before = known.get(name);
  if (before) return before;
  let { geometry } = library.get(name);
  const shift = CLOSER.find(([r]) => r.test(shownAs(name)))?.[1];
  if (shift) {
    const from = geometry;
    const position = from.getAttribute('position').clone() as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      position.setX(i, x - Math.sign(x) * shift);
    }
    geometry = new THREE.BufferGeometry();
    for (const [key, attribute] of Object.entries(from.attributes)) geometry.setAttribute(key, attribute);
    geometry.setAttribute('position', position);
    geometry.setIndex(from.getIndex());
    geometry.userData = { ...from.userData };
    geometry.setDrawRange(from.drawRange.start, from.drawRange.count);
  }
  const box = new THREE.Box3().setFromBufferAttribute(
    geometry.getAttribute('position') as THREE.BufferAttribute,
  );
  const display = {
    geometry,
    center: box.getCenter(new THREE.Vector3()),
    size: box.getSize(new THREE.Vector3()),
  };
  known.set(name, display);
  return display;
}

/** An empty place that can show any piece. */
export function displayMesh(library: ModelLibrary, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(library.get('ring').geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  castSimpleShadow(mesh);
  return mesh;
}
