import { STAGE } from '../realm.ts';
import type { Rarity, Slot, StatId } from './types.ts';

export interface AffixDef {
  stat: StatId;
  /** Value on a piece of level 1 and of level 50. */
  from: number;
  to: number;
  slots: readonly Slot[];
  weight: number;
  /** First layer in which it can appear. Resistance against ice is worthless in the Old Mine. */
  layer?: number;
  /** Only one of the same group on one piece. */
  group?: string;
  /** Whole numbers, like health. The others are shares. */
  whole?: boolean;
}

const ARMOUR: readonly Slot[] = ['helmet', 'chest', 'gloves', 'trousers', 'boots'];
const ANY: readonly Slot[] = [...ARMOUR, 'weapon', 'accessory'];
const HANDS: readonly Slot[] = ['weapon', 'gloves', 'accessory'];

export const AFFIXES: readonly AffixDef[] = [
  { stat: 'attackSpeed', from: 0.03, to: 0.12, slots: HANDS, weight: 1 },
  { stat: 'critChance', from: 0.02, to: 0.08, slots: [...HANDS, 'helmet'], weight: 1 },
  { stat: 'critDamage', from: 0.08, to: 0.3, slots: [...HANDS, 'helmet'], weight: 1 },
  { stat: 'damage', from: 0.04, to: 0.18, slots: [...HANDS, 'chest'], weight: 1.2 },
  { stat: 'frost', from: 0.04, to: 0.15, slots: ['weapon', 'accessory'], weight: 0.45, group: 'element' },
  { stat: 'fire', from: 0.04, to: 0.15, slots: ['weapon', 'accessory'], weight: 0.6, group: 'element' },
  { stat: 'poison', from: 0.04, to: 0.15, slots: ['weapon', 'accessory'], weight: 0.45, group: 'element' },
  { stat: 'shadow', from: 0.04, to: 0.15, slots: ['weapon', 'accessory'], weight: 0.6, group: 'element' },
  { stat: 'heavyDamage', from: 0.06, to: 0.25, slots: [...HANDS, 'chest'], weight: 0.9 },
  { stat: 'finisherDamage', from: 0.06, to: 0.25, slots: [...HANDS, 'trousers'], weight: 0.9 },
  { stat: 'eliteDamage', from: 0.04, to: 0.15, slots: ['weapon', 'helmet', 'accessory'], weight: 0.7 },
  { stat: 'health', from: 5, to: 60, slots: [...ARMOUR, 'accessory'], weight: 1.4, whole: true },
  { stat: 'armour', from: 4, to: 50, slots: [...ARMOUR, 'accessory'], weight: 1.2, whole: true },
  { stat: 'resistFire', from: 0.05, to: 0.25, slots: [...ARMOUR, 'accessory'], weight: 0.5, group: 'resist' },
  {
    stat: 'resistShadow',
    from: 0.05,
    to: 0.25,
    slots: [...ARMOUR, 'accessory'],
    weight: 0.5,
    group: 'resist',
  },
  {
    stat: 'resistFrost',
    from: 0.05,
    to: 0.25,
    slots: [...ARMOUR, 'accessory'],
    weight: 0.5,
    group: 'resist',
    layer: STAGE.frost,
  },
  {
    stat: 'resistPoison',
    from: 0.05,
    to: 0.25,
    slots: [...ARMOUR, 'accessory'],
    weight: 0.5,
    group: 'resist',
    layer: STAGE.jungle,
  },
  { stat: 'lowGuard', from: 0.05, to: 0.15, slots: ['helmet', 'chest', 'accessory'], weight: 0.6 },
  { stat: 'moveSpeed', from: 0.02, to: 0.08, slots: ['boots', 'trousers', 'accessory'], weight: 1.2 },
  { stat: 'dashCooldown', from: 0.03, to: 0.12, slots: ['boots', 'trousers', 'accessory'], weight: 1.1 },
  { stat: 'potion', from: 0.05, to: 0.2, slots: ['trousers', 'chest', 'accessory'], weight: 0.6 },
  { stat: 'goldFound', from: 0.06, to: 0.25, slots: ANY, weight: 0.5 },
  { stat: 'xpFound', from: 0.03, to: 0.1, slots: ['helmet', 'accessory'], weight: 0.4 },
  { stat: 'critHeal', from: 1, to: 5, slots: ['weapon', 'gloves', 'accessory'], weight: 0.5, whole: true },
  { stat: 'killHeal', from: 1, to: 6, slots: ['weapon', 'chest', 'accessory'], weight: 0.6, whole: true },
];

/** Number of random bonuses, and how good they are. */
export const AFFIX_COUNT: Readonly<Record<Rarity, number>> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 3,
};
export const AFFIX_POWER: Readonly<Record<Rarity, number>> = {
  common: 1,
  uncommon: 1,
  rare: 1.08,
  epic: 1.18,
  legendary: 1.25,
};
/** The first levels bring the biggest steps, so good finds are felt early. */
export const AFFIX_CURVE = 0.6;
/** Two swords with the same bonus still differ by up to this share. */
export const AFFIX_SPREAD = 0.15;
