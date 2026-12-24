import type { Element } from '../hazards.ts';
import type { WeaponClass } from '../weapons.ts';

/** Where a piece belongs. Two accessories can be worn at once. */
export type Slot = 'weapon' | 'helmet' | 'chest' | 'gloves' | 'trousers' | 'boots' | 'accessory';
export type WornSlot = Exclude<Slot, 'accessory'> | 'accessory1' | 'accessory2';
export const WORN_SLOTS: readonly WornSlot[] = [
  'weapon',
  'helmet',
  'chest',
  'gloves',
  'trousers',
  'boots',
  'accessory1',
  'accessory2',
];
export const slotOf = (worn: WornSlot): Slot =>
  worn === 'accessory1' || worn === 'accessory2' ? 'accessory' : worn;

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

/** Leather is quick, chain is even, plate is safe but slow to dash. */
export type Family = 'leather' | 'chain' | 'plate';
export const FAMILIES: readonly Family[] = ['leather', 'chain', 'plate'];
export type Trinket = 'ring' | 'amulet' | 'charm';

/** Every number that equipment, attributes and camps can change. Shares, except health and armour. */
export type StatId =
  | 'damage'
  | 'attackSpeed'
  | 'critChance'
  | 'critDamage'
  | 'heavyDamage'
  | 'finisherDamage'
  | 'eliteDamage'
  | Element
  | 'health'
  | 'armour'
  | `resist${Capitalize<Element>}`
  | 'guard'
  | 'lowGuard'
  | 'moveSpeed'
  | 'dashCooldown'
  | 'potion'
  | 'goldFound'
  | 'xpFound'
  | 'critHeal'
  | 'killHeal';

export interface Bonus {
  stat: StatId;
  value: number;
}

export type BaseId = WeaponClass | `${Family}-${Exclude<Slot, 'weapon' | 'accessory'>}` | Trinket;

export type UniqueId =
  | 'boots-of-the-wind'
  | 'ring-of-blood'
  | 'gloves-of-rage'
  | 'helm-of-the-guardian'
  | 'foremans-maul'
  | 'canarys-cage'
  | 'miners-last-lamp'
  | 'powdermans-trousers'
  | 'wardens-vigil'
  | 'winterheart'
  | 'lunds-cleats'
  | 'pale-gloves'
  | 'halvars-avalanche'
  | 'ember-flask'
  | 'silkwalkers'
  | 'colossus-plate'
  | 'frost-amulet'
  | 'blade-of-the-gale'
  | 'colossus-fists'
  | 'salamander-hide'
  | 'ember-twins'
  | 'ashwalkers'
  | 'crown-of-cinders'
  | 'smelters-ring'
  | 'furnace-blade'
  | 'slag-greaves'
  | 'heart-and-root'
  | 'mooncap-hood'
  | 'rootwalkers-boots'
  | 'whisper'
  | 'thornmail'
  | 'gardeners-ring'
  | 'spore-heart'
  | 'thunderhorn'
  | 'shadow-blade'
  | 'hollow-mantle'
  | 'echo-ring'
  | 'gravebound-gauntlets'
  | 'lanternbearers-grace'
  | 'gravediggers-pick'
  | 'last-word';

/** One found piece. Plain data, so it can be saved as it is. */
export interface Item {
  id: number;
  base: BaseId;
  rarity: Rarity;
  /** 1 to 50, from the depth where it was found. */
  level: number;
  affixes: Bonus[];
  unique?: UniqueId;
  /** Groups of enemies that were beaten since it was found. Only the Gravedigger's Pick counts them. */
  packs?: number;
  /** Not looked at yet. */
  fresh?: boolean;
}
