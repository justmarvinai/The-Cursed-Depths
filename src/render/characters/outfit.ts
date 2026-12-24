import * as THREE from 'three';
import { baseOf } from '../../content/items/bases.ts';
import { BURIED, BURNT, FROSTED, GROWN, makeOf } from '../../content/items/look.ts';
import { FAMILIES, type Item, type Rarity, type WornSlot } from '../../content/items/types.ts';
import { UNIQUES } from '../../content/items/uniques.ts';
import { isPair, WEAPON_CLASSES } from '../../content/weapons.ts';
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

/** Is there one of these for each hand? */
export const inBothHands = (item: Pick<Item, 'base'>): boolean => isPair(baseOf(item.base).weapon);

/** What the craftsmen of a deeper layer add to every piece, whatever family it is from: fur and ice, horns and basalt, leaves and mushrooms, bones and candles. */
const TRIMS: Readonly<Record<number, string>> = {
  [FROSTED]: 'frostTrim',
  [BURNT]: 'lavaTrim',
  [GROWN]: 'jungleTrim',
  [BURIED]: 'tombTrim',
};
export const trimOf = (
  library: ModelLibrary,
  item: Pick<Item, 'base' | 'unique' | 'level'> | null | undefined,
): string | null => {
  const kind = item && TRIMS[makeOf(item)];
  if (!kind) return null;
  const name = `${kind}-${baseOf(item.base).slot}`;
  return library.has(name) ? name : null;
};

/** The material of a piece shows in which layer it was made. */
export const showMake = (u: SculptUniforms, make: number): void => {
  u.uRime.value = make === FROSTED ? 1 : 0;
  u.uCinder.value = make === BURNT ? 1 : 0;
  u.uVerdant.value = make === GROWN ? 1 : 0;
  u.uBuried.value = make === BURIED ? 1 : 0;
};

/** Everything the hero can put on. All pieces exist from the start and share one skeleton. */
export class Wardrobe {
  readonly group = new THREE.Group();
  /** The weapon in the right hand, and the second one of a pair in the left. */
  weapon: THREE.Mesh;
  offhand: THREE.Mesh;
  /** What covers the head: the hood or a helmet. The ghosts of a dash need it. */
  head: THREE.SkinnedMesh;
  readonly body: THREE.SkinnedMesh;
  readonly blade: SculptMaterial;
  private readonly hood: THREE.SkinnedMesh;
  private readonly parts: Record<Part, Map<string, THREE.SkinnedMesh>>;
  private readonly weapons = new Map<string, THREE.Mesh>();
  private readonly seconds = new Map<string, THREE.Mesh>();
  private readonly looks: Record<Part, SculptMaterial>;
  private readonly trimLook: SculptMaterial;
  private readonly trims = new Map<string, THREE.SkinnedMesh>();
  private readonly matrices: Float32Array;
  private readonly worn: THREE.SkinnedMesh[] = [];
  private readonly library: ModelLibrary;

  constructor(library: ModelLibrary, detail: THREE.Texture, skin: SculptMaterial, matrices: Float32Array) {
    this.library = library;
    this.matrices = matrices;
    this.body = createSkinned(library.get('hero'), skin, matrices);
    this.hood = this.head = this.wear('hood', skin);
    this.group.add(this.body);
    const parts = {} as Record<Part, Map<string, THREE.SkinnedMesh>>;
    const looks = {} as Record<Part, SculptMaterial>;
    for (const part of PARTS) {
      const tint = new THREE.Color(1, 1, 1);
      const look = createSculptMaterial(detail, 0, {
        ...skin.u,
        uTint: { value: tint },
        uRime: { value: 0 },
        uCinder: { value: 0 },
        uVerdant: { value: 0 },
        uBuried: { value: 0 },
      });
      parts[part] = new Map(FAMILIES.map((f) => [`${f}-${part}`, this.wear(`${f}-${part}`, look)]));
      looks[part] = look;
    }
    this.parts = parts;
    this.looks = looks;
    this.trimLook = createSculptMaterial(detail, 0.2, { ...skin.u, uRim: { value: 0.2 } });
    const u: SculptUniforms = {
      ...skin.u,
      uRim: { value: 0.35 },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uAura: { value: new THREE.Color(0, 0, 0) },
      uRime: { value: 0 },
      uCinder: { value: 0 },
      uVerdant: { value: 0 },
      uBuried: { value: 0 },
    };
    this.blade = createSculptMaterial(detail, 0.35, u);
    for (const name of WEAPON_CLASSES) {
      this.weapons.set(name, this.hold(name));
      if (isPair(name)) this.seconds.set(name, this.hold(name));
    }
    this.weapon = this.weapons.get('longsword') as THREE.Mesh;
    this.offhand = this.seconds.get('daggers') as THREE.Mesh;
    this.body.matrixAutoUpdate = false;
    this.learn();
  }

  private wear(name: string, material: THREE.Material): THREE.SkinnedMesh {
    const mesh = createSkinned(this.library.get(name), material, this.matrices, this.body.skeleton);
    mesh.visible = mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return mesh;
  }

  private hold(name: string): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(name).geometry, this.blade);
    mesh.castShadow = true;
    castSimpleShadow(mesh);
    mesh.matrixAutoUpdate = mesh.frustumCulled = mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  /** The models of a deeper layer have arrived. */
  learn(): void {
    const { library } = this;
    for (const { id, base } of UNIQUES) {
      if (!library.has(id)) continue;
      const { slot } = baseOf(base);
      if (slot === 'weapon') {
        if (this.weapons.has(id)) continue;
        this.weapons.set(id, this.hold(id));
        if (inBothHands({ base })) this.seconds.set(id, this.hold(id));
      } else if (slot !== 'accessory' && !this.parts[slot].has(id))
        this.parts[slot].set(id, this.wear(id, this.looks[slot]));
    }
    for (const kind of Object.values(TRIMS))
      for (const part of PARTS) {
        const name = `${kind}-${part}`;
        if (library.has(name) && !this.trims.has(name)) this.trims.set(name, this.wear(name, this.trimLook));
      }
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
      const { u } = this.looks[part];
      u.uTint.value.setRGB(...RARITY_TINT[item.rarity]);
      showMake(u, makeOf(item));
      const trim = this.trims.get(trimOf(this.library, item) ?? '');
      if (trim) this.worn.push(trim);
      if (part === 'helmet') this.head = mesh;
      else this.worn.push(mesh);
    }
    this.worn.push(this.head);
    for (const m of this.worn) m.visible = true;
    for (const w of this.weapons.values()) w.visible = false;
    for (const w of this.seconds.values()) w.visible = false;
    const { weapon } = outfit;
    const held = weapon && this.weapons.get(modelOf(this.library, weapon));
    if (weapon && held) {
      this.weapon = held;
      this.blade.u.uTint.value.setRGB(...RARITY_TINT[weapon.rarity]);
      showMake(this.blade.u, makeOf(weapon));
    }
    this.weapon.visible = !!held;
    const second = weapon && inBothHands(weapon) && this.seconds.get(modelOf(this.library, weapon));
    if (second) this.offhand = second;
    this.offhand.visible = !!second;
  }

  /** Moves everything that hangs on the skeleton. */
  place(root: THREE.Matrix4): void {
    for (const m of this.worn) {
      m.matrix.copy(root);
      m.matrixWorldNeedsUpdate = true;
    }
  }
}
