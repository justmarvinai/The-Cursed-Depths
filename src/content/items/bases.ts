import { WEAPON_CLASSES, type WeaponClass } from '../weapons.ts';
import {
  type BaseId,
  type Bonus,
  FAMILIES,
  type Family,
  type Rarity,
  type Slot,
  type Trinket,
} from './types.ts';

export interface BaseDef {
  id: BaseId;
  slot: Slot;
  weapon?: WeaponClass;
  family?: Family;
  /** Armour of a common piece of level 1. */
  armour: number;
  /** Comes with every piece of this kind and does not grow. */
  built: readonly Bonus[];
  /** Chance compared to other bases of its kind. */
  weight: number;
}

/** A piece of level 1 is worth 1, and every level adds this share. */
export const GROWTH = 0.075;
export const growth = (level: number): number => 1 + GROWTH * (level - 1);

/** Better work: the same sword is a little sharper. */
export const QUALITY: Readonly<Record<Rarity, number>> = {
  common: 1,
  uncommon: 1.05,
  rare: 1.1,
  epic: 1.16,
  legendary: 1.22,
};

const ARMOUR: Readonly<Record<Exclude<Slot, 'weapon' | 'accessory'>, number>> = {
  helmet: 4,
  chest: 7,
  gloves: 3,
  trousers: 5,
  boots: 3,
};
const FAMILY: Readonly<Record<Family, { armour: number; built: readonly Bonus[] }>> = {
  leather: {
    armour: 0.6,
    built: [
      { stat: 'moveSpeed', value: 0.01 },
      { stat: 'critChance', value: 0.01 },
    ],
  },
  chain: { armour: 1, built: [{ stat: 'health', value: 4 }] },
  // A negative value makes the dash return later.
  plate: { armour: 1.5, built: [{ stat: 'dashCooldown', value: -0.03 }] },
};
const TRINKETS: Readonly<Record<Trinket, readonly Bonus[]>> = {
  ring: [{ stat: 'critDamage', value: 0.08 }],
  amulet: [{ stat: 'health', value: 10 }],
  charm: [{ stat: 'goldFound', value: 0.08 }],
};

const bases: BaseDef[] = [];
for (const id of WEAPON_CLASSES)
  bases.push({ id, slot: 'weapon', weapon: id, armour: 0, built: [], weight: 1 });
for (const family of FAMILIES)
  for (const [slot, armour] of Object.entries(ARMOUR) as [keyof typeof ARMOUR, number][])
    bases.push({
      id: `${family}-${slot}`,
      slot,
      family,
      armour: armour * FAMILY[family].armour,
      built: FAMILY[family].built,
      weight: 1,
    });
for (const [id, built] of Object.entries(TRINKETS) as [Trinket, readonly Bonus[]][])
  bases.push({ id, slot: 'accessory', armour: 0, built, weight: 1 });

export const BASES: ReadonlyMap<string, BaseDef> = new Map(bases.map((b) => [b.id, b]));
export const baseOf = (id: BaseId): BaseDef => {
  const b = BASES.get(id);
  if (!b) throw new Error(`Unknown item "${id}"`);
  return b;
};

/** How often a kind of piece is found. Weapons a little more often, they change most. */
export const SLOT_WEIGHT: Readonly<Record<Slot, number>> = {
  weapon: 1.7,
  helmet: 1,
  chest: 1,
  gloves: 1,
  trousers: 1,
  boots: 1,
  accessory: 1.3,
};
