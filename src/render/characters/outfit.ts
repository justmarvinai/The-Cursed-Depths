import * as THREE from 'three';
import { baseOf } from '../../content/items/bases.ts';
import { FAMILIES, type Item, type Rarity, type WornSlot } from '../../content/items/types.ts';
import { UNIQUES } from '../../content/items/uniques.ts';
import { WEAPON_CLASSES } from '../../content/weapons.ts';
import {
  createSculptMaterial,
  type SculptMaterial,
  type SculptUniforms,
} from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { createSkinned } from './skinnedModel.ts';

/** Better pieces are made of better metal. The shift is small, the shape of the piece stays the message. */
export const RARITY_TINT: Readonly<Record<Rarity, readonly [number, number, number]>> = {
  common: [0.8, 0.76, 0.72],
  uncommon: [1, 1, 1],
  rare: [0.84, 0.98, 1.24],
  epic: [1.06, 0.84, 1.3],
  legendary: [1.36, 1.12, 0.78],
};

/** Every model is named like the piece itself. Special pieces have their own. */
export const modelOf = (library: ModelLibrary, item: Pick<Item, 'base' | 'unique'>): string =>
  item.unique && library.has(item.unique) ? item.unique : item.base;

export type Outfit = Readonly<Record<WornSlot, Item | null>>;
type Part = 'helmet' | 'chest' | 'gloves' | 'trousers' | 'boots';
const PARTS: readonly Part[] = ['helmet', 'chest', 'gloves', 'trousers', 'boots'];

/** Everything the hero can put on. All pieces exist from the start and share one skeleton. */
export class Wardrobe {
  readonly group = new THREE.Group();
  /** The weapon in the right hand, and the second dagger in the left. */
  weapon: THREE.Mesh;
  readonly offhand: THREE.Mesh;
  /** What covers the head: the hood or a helmet. The ghosts of a dash need it. */
  head: THREE.SkinnedMesh;
  readonly body: THREE.SkinnedMesh;
  readonly blade: SculptMaterial;
  private readonly hood: THREE.SkinnedMesh;
  private readonly parts: Record<Part, Map<string, THREE.SkinnedMesh>>;
  private readonly weapons = new Map<string, THREE.Mesh>();
  private readonly tints: Record<Part, THREE.Color>;
  private readonly worn: THREE.SkinnedMesh[] = [];
  private readonly library: ModelLibrary;

  constructor(library: ModelLibrary, detail: THREE.Texture, skin: SculptMaterial, matrices: Float32Array) {
    this.library = library;
    this.body = createSkinned(library.get('hero'), skin, matrices);
    const { skeleton } = this.body;
    const wear = (name: string, material: THREE.Material): THREE.SkinnedMesh => {
      const mesh = createSkinned(library.get(name), material, matrices, skeleton);
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };
    this.hood = this.head = wear('hood', skin);
    this.group.add(this.body);
    const parts = {} as Record<Part, Map<string, THREE.SkinnedMesh>>;
    const tints = {} as Record<Part, THREE.Color>;
    for (const part of PARTS) {
      const tint = new THREE.Color(1, 1, 1);
      const material = createSculptMaterial(detail, 0, { ...skin.u, uTint: { value: tint } });
      const names: string[] = FAMILIES.map((f) => `${f}-${part}`);
      for (const u of UNIQUES) if (baseOf(u.base).slot === part && library.has(u.id)) names.push(u.id);
      parts[part] = new Map(names.map((n) => [n, wear(n, material)]));
      tints[part] = tint;
    }
    this.parts = parts;
    this.tints = tints;
    const u: SculptUniforms = {
      ...skin.u,
      uRim: { value: 0.35 },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uAura: { value: new THREE.Color(0, 0, 0) },
    };
    this.blade = createSculptMaterial(detail, 0.35, u);
    const hold = (name: string): THREE.Mesh => {
      const mesh = new THREE.Mesh(library.get(name).geometry, this.blade);
      mesh.castShadow = true;
      castSimpleShadow(mesh);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };
    for (const name of WEAPON_CLASSES) this.weapons.set(name, hold(name));
    for (const q of UNIQUES)
      if (baseOf(q.base).slot === 'weapon' && library.has(q.id)) this.weapons.set(q.id, hold(q.id));
    this.weapon = this.weapons.get('longsword') as THREE.Mesh;
    this.offhand = hold('daggers');
    for (const m of [this.body, this.hood, ...PARTS.flatMap((p) => [...parts[p].values()])])
      m.matrixAutoUpdate = false;
  }

  /** Puts on what is worn. Without a weapon the hands stay empty. */
  dress(outfit: Outfit): void {
    for (const m of this.worn) m.visible = false;
    this.worn.length = 0;
    this.worn.push(this.body);
    this.head = this.hood;
    for (const part of PARTS) {
      const item = outfit[part];
      const mesh = item && this.parts[part].get(modelOf(this.library, item));
      if (!item || !mesh) continue;
      this.tints[part].setRGB(...RARITY_TINT[item.rarity]);
      if (part === 'helmet') this.head = mesh;
      else this.worn.push(mesh);
    }
    this.worn.push(this.head);
    for (const m of this.worn) m.visible = true;
    for (const w of this.weapons.values()) w.visible = false;
    const { weapon } = outfit;
    const held = weapon && this.weapons.get(modelOf(this.library, weapon));
    if (weapon && held) {
      this.weapon = held;
      this.blade.u.uTint.value.setRGB(...RARITY_TINT[weapon.rarity]);
    }
    this.weapon.visible = !!held;
    this.offhand.visible = !!weapon && baseOf(weapon.base).weapon === 'daggers';
  }

  /** Moves everything that hangs on the skeleton. */
  place(root: THREE.Matrix4): void {
    for (const m of this.worn) {
      m.matrix.copy(root);
      m.matrixWorldNeedsUpdate = true;
    }
  }
}
