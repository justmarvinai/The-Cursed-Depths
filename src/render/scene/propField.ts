import * as THREE from 'three';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';

export interface Batch {
  matrix: Float32Array;
  /** Brightness of each piece, or none if all are normal. */
  shade: Float32Array | null;
  count: number;
  /** 1 for every piece that is not there any more. */
  hidden?: Uint8Array;
}

/** A single object that was put somewhere, so it can be taken away again. */
export interface Piece {
  model: string;
  index: number;
}

/** One kind of object that stands in many places. */
class Kind {
  mesh: THREE.InstancedMesh;
  readonly batches: Batch[] = [];
  private capacity = 24;
  /** Not drawn yet. The first picture prepares the shader, even if nothing of this kind is near. */
  private fresh = true;
  private shades: Float32Array<ArrayBuffer> = new Float32Array(0);
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.Material;
  private readonly group: THREE.Group;
  private readonly flat: boolean;
  private readonly name: string;

  constructor(
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    group: THREE.Group,
    flat: boolean,
  ) {
    this.geometry = geometry;
    this.material = material;
    this.group = group;
    this.flat = flat;
    this.name = name;
    this.mesh = this.create();
    this.mesh.name = name;
  }

  private create(): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, this.capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const old = this.shades;
    this.shades = new Float32Array(this.capacity * 3).fill(1);
    this.shades.set(old);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(this.shades, 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.receiveShadow = true;
    // Flat things receive shadows. Casting them would only cost time.
    mesh.castShadow = !this.flat;
    if (!this.flat) castSimpleShadow(mesh);
    mesh.frustumCulled = false;
    // Drawn together with the floor, so warnings are painted over it.
    if (PAVED.has(this.name)) mesh.renderOrder = -10;
    this.group.add(mesh);
    return mesh;
  }

  private grow(): void {
    const old = this.mesh;
    this.capacity *= 2;
    this.mesh = this.create();
    this.mesh.name = old.name;
    this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    this.group.remove(old);
    old.dispose();
  }

  /** Copies everything inside the rectangle to the graphics card. */
  fill(x0: number, z0: number, x1: number, z1: number): void {
    let n = 0;
    for (const b of this.batches)
      for (let i = 0; i < b.count; i++) {
        if (b.hidden?.[i] === 1) continue;
        const o = i * 16;
        const x = b.matrix[o + 12];
        const z = b.matrix[o + 14];
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        if (n >= this.capacity) this.grow();
        const to = this.mesh.instanceMatrix.array as Float32Array;
        for (let k = 0; k < 16; k++) to[n * 16 + k] = b.matrix[o + k];
        this.shades.fill(b.shade ? b.shade[i] : 1, n * 3, n * 3 + 3);
        n++;
      }
    this.mesh.count = n;
    this.mesh.visible = n > 0 || this.fresh;
    this.fresh = false;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.dispose();
  }
}

/** Kinds that lie flat on the ground. */
const FLAT = new Set([
  'pebbleA',
  'pebbleB',
  'pebbleC',
  'sleeper',
  'grass',
  'grassTall',
  'frostDrift',
  'frostNet',
  'frostPane',
  'lavaAsh',
  'jungleGrass',
  'jungleMoss',
  'junglePads',
  'tombSlab',
  'wreckWood',
  'wreckClay',
  'wreckCart',
]);
/** Kinds that are part of the floor. */
const PAVED = new Set(['tombSlab']);
/** Kinds one can look through. */
const CLEAR = new Set(['frostPane']);
/** Kinds that move in the wind. */
const LEAVES = new Set([
  'grass',
  'grassTall',
  'fir',
  'firSmall',
  'jungleGrass',
  'jungleFernA',
  'jungleFernB',
  'jungleLeaf',
]);

/**
 * Everything that stands or lies in the world and never moves. Only what is near the camera is sent
 * to the graphics card, all objects of one kind in one go.
 */
export class PropField {
  readonly group = new THREE.Group();
  private readonly kinds = new Map<string, Kind>();
  private readonly loose = new Map<string, { matrix: number[]; shade: number[] }>();
  /** Everything that `put` has brought here, by its model. */
  private readonly singles = new Map<string, Batch>();
  private readonly library: ModelLibrary;
  private readonly material: THREE.Material;
  private readonly leaves: THREE.Material;
  private readonly glass: THREE.Material;
  private lastX = Number.NaN;
  private lastZ = 0;

  constructor(
    library: ModelLibrary,
    material: THREE.Material,
    leaves: THREE.Material,
    glass: THREE.Material,
  ) {
    this.library = library;
    this.material = material;
    this.leaves = leaves;
    this.glass = glass;
    this.group.name = 'props';
    // Plants and panes of ice need shaders of their own, and some levels have them only in their last corner.
    // One empty kind of each, so that they are prepared while loading.
    for (const name of ['grass', 'frostPane']) if (library.has(name)) this.kind(name);
  }

  /** Adds a single object. Call `seal` when all are in place. */
  put(model: string, matrix: THREE.Matrix4, shade = 1): Piece {
    let list = this.loose.get(model);
    if (!list) {
      list = { matrix: [], shade: [] };
      this.loose.set(model, list);
    }
    list.matrix.push(...matrix.elements);
    list.shade.push(shade);
    return { model, index: list.shade.length - 1 };
  }

  /** Takes a single object away, or brings it back. */
  hide({ model, index }: Piece, hidden: boolean): void {
    const batch = this.singles.get(model);
    if (!batch) return;
    batch.hidden ??= new Uint8Array(batch.count);
    batch.hidden[index] = hidden ? 1 : 0;
    this.refresh();
  }

  seal(): void {
    for (const [model, { matrix, shade }] of this.loose) {
      const count = shade.length;
      const batch = { matrix: new Float32Array(matrix), shade: new Float32Array(shade), count };
      this.kind(model).batches.push(batch);
      this.singles.set(model, batch);
    }
    this.loose.clear();
  }

  add(model: string, matrix: Float32Array, shade: Float32Array | null, count: number): Batch {
    const batch: Batch = { matrix, shade, count };
    if (count === 0) return batch;
    this.kind(model).batches.push(batch);
    this.refresh();
    return batch;
  }

  /** Something has changed. The next picture shows it. */
  refresh(): void {
    this.lastX = Number.NaN;
  }

  private kind(model: string): Kind {
    let kind = this.kinds.get(model);
    if (!kind) {
      const { geometry } = this.library.get(model);
      const material = LEAVES.has(model) ? this.leaves : CLEAR.has(model) ? this.glass : this.material;
      kind = new Kind(model, geometry, material, this.group, FLAT.has(model));
      this.kinds.set(model, kind);
    }
    return kind;
  }

  /** `w` and `d` are half of the visible width and depth. */
  update(x: number, z: number, w: number, d: number): void {
    if (Math.abs(x - this.lastX) < 1 && Math.abs(z - this.lastZ) < 1) return;
    this.lastX = x;
    this.lastZ = z;
    // Tall things below the picture still reach into it, and shadows come from the left.
    for (const k of this.kinds.values()) k.fill(x - w - 4, z - d - 3, x + w + 3, z + d + 5);
  }

  dispose(): void {
    for (const k of this.kinds.values()) k.dispose();
  }
}
