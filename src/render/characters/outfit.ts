import * as THREE from 'three';
import { type Appearance, EYES, HAIR_COLOURS, SKINS } from '../../content/appearance.ts';
import type { HeroClass } from '../../content/classes.ts';
import { CLASS } from '../../content/classes.ts';
import { COSMETICS, WEAR_SLOTS } from '../../content/cosmetics.ts';
import { ARMOUR, type ArmourPiece, RANKS } from '../../content/gear.ts';
import { STAGE } from '../../content/realm.ts';
import { ALL_TRIMS, ARMS, armourModel, FAMILY, tintOf, trimModel } from '../../content/wardrobe.ts';
import { isPair, WEAPON_CLASSES } from '../../content/weapons.ts';
import type { Kit } from '../../sim/items/kit.ts';
import {
  createSculptMaterial,
  type SculptMaterial,
  type SculptUniforms,
} from '../materials/sculptMaterial.ts';
import { createSkinMaterial, type SkinMaterial } from '../materials/skinMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { shapeModel } from './bodyShape.ts';
import { createSkinned } from './skinnedModel.ts';

/** Who the hero is and what they have on. */
export type Attire = Pick<Kit, 'hero' | 'look' | 'gear' | 'wears'>;

/** The material of a piece shows for which stage it was made. */
export const showMake = (u: SculptUniforms, tier: number): void => {
  u.uRime.value = tier === STAGE.frost ? 1 : 0;
  u.uCinder.value = tier === STAGE.lava ? 1 : 0;
  u.uVerdant.value = tier === STAGE.jungle ? 1 : 0;
  u.uBuried.value = tier === STAGE.tombs ? 1 : 0;
};

/** Weapons of a later stage have a shape of their own. The ones without are made of what the stage is made of. */
export const armOf = (library: ModelLibrary, hero: HeroClass, tier: number): string => {
  const name = ARMS[hero][tier - 1];
  return library.has(name) ? name : ARMS[hero][0];
};
/** Those shapes already look like their stage. */
const ownLook = (name: string): boolean => !(WEAPON_CLASSES as readonly string[]).includes(name);

const own = (): Pick<SculptUniforms, 'uTint' | 'uRime' | 'uCinder' | 'uVerdant' | 'uBuried'> => ({
  uTint: { value: new THREE.Color(1, 1, 1) },
  uRime: { value: 0 },
  uCinder: { value: 0 },
  uVerdant: { value: 0 },
  uBuried: { value: 0 },
});

/** Whoever goes down there with bare arms. */
export const BARE: ReadonlySet<HeroClass> = new Set(['barbarian', 'viking']);
/** Those who wear a tabard and a mantle over it all. */
const MANTLE: ReadonlySet<HeroClass> = new Set(['knight', 'assassin', 'lancer', 'templar']);
/** A cape would only be in the way of the others. */
export const CAPED: ReadonlySet<HeroClass> = new Set(['knight', 'viking', 'lancer', 'templar']);
/** Helmets that leave the face free. A beard hangs out of them. */
const OPEN: ReadonlySet<HeroClass> = new Set(['barbarian', 'viking', 'lancer']);

/** Everything the hero can put on. All pieces share one skeleton. */
export class Wardrobe {
  readonly group = new THREE.Group();
  /** The weapon in the right hand, and the second one of a pair in the left. */
  weapon: THREE.Mesh;
  offhand: THREE.Mesh;
  /** What covers the head: hair or a helmet. The ghosts of a dash need it. */
  head: THREE.SkinnedMesh;
  readonly body: THREE.SkinnedMesh;
  readonly blade: SculptMaterial;
  readonly skin: SkinMaterial;
  private readonly hair: SculptMaterial;
  private readonly meshes = new Map<string, THREE.SkinnedMesh>();
  private readonly weapons = new Map<string, THREE.Mesh>();
  private readonly seconds = new Map<string, THREE.Mesh>();
  private readonly looks: Record<ArmourPiece, SculptMaterial>;
  private readonly trimLook: SculptMaterial;
  private readonly suit: SculptMaterial;
  /** Tabard, mantle and cape: all of one colour. */
  private readonly cloth: SculptMaterial;
  private readonly matrices: Float32Array;
  private readonly worn: THREE.SkinnedMesh[] = [];
  private readonly library: ModelLibrary;

  constructor(
    library: ModelLibrary,
    detail: THREE.Texture,
    suit: SculptMaterial,
    cloth: SculptMaterial,
    matrices: Float32Array,
  ) {
    this.library = library;
    this.cloth = cloth;
    this.matrices = matrices;
    this.suit = suit;
    this.body = createSkinned(library.get('hero'), suit, matrices);
    this.group.add(this.body);
    this.meshes.set('hero', this.body);
    this.body.matrixAutoUpdate = false;
    this.skin = createSkinMaterial(detail, suit.u);
    this.hair = createSculptMaterial(detail, 0.35, { ...suit.u, ...own(), uRim: { value: 0.35 } });
    this.looks = Object.fromEntries(
      ARMOUR.map((p) => [p, createSculptMaterial(detail, 0, { ...suit.u, ...own() })]),
    ) as Record<ArmourPiece, SculptMaterial>;
    this.trimLook = createSculptMaterial(detail, 0.2, { ...suit.u, uRim: { value: 0.2 } });
    this.blade = createSculptMaterial(detail, 0.35, {
      ...{ ...suit.u, ...own() },
      ...{ uRim: { value: 0.35 }, uAura: { value: new THREE.Color(0, 0, 0) } },
    });
    this.head = this.body;
    this.body.visible = false;
    this.learn();
    this.weapon = this.weapons.get('longsword') as THREE.Mesh;
    this.offhand = this.seconds.get('daggers') as THREE.Mesh;
  }

  /** Makes a mesh of a model, as soon as somebody has loaded it. */
  private wear(name: string, material: THREE.Material): void {
    if (this.meshes.has(name) || !this.library.has(name)) return;
    if (material === this.skin) this.mark(this.library.get(name).geometry);
    const mesh = createSkinned(this.library.get(name), material, this.matrices, this.body.skeleton);
    mesh.visible = mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.meshes.set(name, mesh);
  }

  /** Faces are painted by place, so the shader has to know where every point was before it was bent. */
  private mark(geometry: THREE.BufferGeometry): void {
    const { userData } = geometry;
    if (userData.painted) return;
    const flat = (userData.flat ?? geometry.getAttribute('position').array) as Float32Array;
    geometry.setAttribute('aDetail', new THREE.BufferAttribute(Float32Array.from(flat), 3));
    userData.painted = true;
  }

  private hold(name: string): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(name).geometry, this.blade);
    mesh.castShadow = true;
    castSimpleShadow(mesh);
    mesh.matrixAutoUpdate = mesh.frustumCulled = mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  /** More models have arrived. Says whether there was anything new among them. */
  learn(): boolean {
    const { library } = this;
    const known = this.group.children.length;
    this.wear('heroBare', this.suit);
    this.wear('heroArms', this.skin);
    this.wear('heroCloth', this.cloth);
    this.wear('heroClasp', this.suit);
    for (const name of library.names(/^head-/)) this.wear(name, this.skin);
    for (const name of library.names(/^(hair|beard)-/)) this.wear(name, this.hair);
    for (const family of Object.values(FAMILY))
      for (const piece of ARMOUR) this.wear(`${family}-${piece}`, this.looks[piece]);
    for (const name of ALL_TRIMS) this.wear(name, this.trimLook);
    for (const id of COSMETICS) this.wear(id, this.trimLook);
    for (const [hero, names] of Object.entries(ARMS) as [HeroClass, readonly string[]][])
      for (const name of names) {
        if (!library.has(name) || this.weapons.has(name)) continue;
        this.weapons.set(name, this.hold(name));
        if (isPair(CLASS[hero].weapon)) this.seconds.set(name, this.hold(name));
      }
    return this.group.children.length > known;
  }

  private show(name: string | null, look: Appearance): THREE.SkinnedMesh | null {
    const mesh = name === null ? undefined : this.meshes.get(name);
    if (!mesh) return null;
    shapeModel(mesh.geometry, look);
    mesh.visible = true;
    this.worn.push(mesh);
    return mesh;
  }

  /** Puts on what is worn. */
  dress({ hero, look, gear, wears }: Attire): void {
    for (const m of this.worn) m.visible = false;
    this.worn.length = 0;
    const bare = BARE.has(hero) && this.meshes.has('heroBare');
    this.show(bare ? 'heroBare' : 'hero', look);
    if (bare) this.show('heroArms', look);
    if (MANTLE.has(hero)) {
      this.show('heroCloth', look);
      this.show('heroClasp', look);
    }
    this.colour(look);

    for (const piece of ARMOUR) {
      if (piece === 'helmet') continue;
      const { tier, rank } = gear[piece];
      const { u } = this.looks[piece];
      u.uTint.value.setRGB(...tintOf(rank / RANKS));
      showMake(u, tier);
      this.show(armourModel(hero, piece), look);
      this.show(trimModel(tier, piece), look);
    }
    this.top({ hero, look, gear, wears });
    for (const slot of WEAR_SLOTS) this.show(wears[slot], look);

    for (const w of this.weapons.values()) w.visible = false;
    for (const w of this.seconds.values()) w.visible = false;
    const { tier, rank } = gear.weapon;
    const name = armOf(this.library, hero, tier);
    this.weapon = this.weapons.get(name) ?? this.weapon;
    this.weapon.visible = true;
    const second = this.seconds.get(name);
    if (second) this.offhand = second;
    this.offhand.visible = !!second;
    this.blade.u.uTint.value.setRGB(...tintOf(rank / RANKS));
    showMake(this.blade.u, ownLook(name) ? 1 : tier);
  }

  /** Head, hair and helmet. A hat takes the place of the helmet, and hair would grow through both. */
  private top({ hero, look, gear, wears }: Attire): void {
    const face = this.show(`head-${look.body}-${look.face}`, look);
    const helmet = look.helmet && !wears.hat;
    this.head = face ?? this.body;
    if (helmet) {
      const { tier, rank } = gear.helmet;
      const { u } = this.looks.helmet;
      u.uTint.value.setRGB(...tintOf(rank / RANKS));
      showMake(u, tier);
      this.head = this.show(armourModel(hero, 'helmet'), look) ?? this.head;
      this.show(trimModel(tier, 'helmet'), look);
    } else if (look.hair !== 'none') {
      const hair = this.show(`hair-${wears.hat && look.hair !== 'long' ? 'cropped' : look.hair}`, look);
      this.head = hair ?? this.head;
    }
    if (look.beard !== 'none' && look.beard !== 'stubble' && (!helmet || OPEN.has(hero)))
      this.show(`beard-${look.beard}`, look);
  }

  /** The colours of the face. */
  private colour(look: Appearance): void {
    const { skin, hair } = this;
    skin.s.uSkin.value.setHex(SKINS[look.skin]);
    skin.s.uIris.value.setHex(EYES[look.eyes]);
    skin.s.uHair.value.setHex(HAIR_COLOURS[look.hairColour]);
    skin.s.uFace.value.set(
      look.body === 'female' ? 1 : 0,
      look.beard === 'none' ? 0 : look.beard === 'stubble' ? 1 : 0.7,
    );
    skin.show(look.mark);
    hair.u.uTint.value.setHex(HAIR_COLOURS[look.hairColour]).multiplyScalar(3.2);
  }

  /** Moves everything that hangs on the skeleton. */
  place(root: THREE.Matrix4): void {
    for (const m of this.worn) {
      m.matrix.copy(root);
      m.matrixWorldNeedsUpdate = true;
    }
  }
}
