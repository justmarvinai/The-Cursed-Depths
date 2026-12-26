import type { Rarity } from './types.ts';

export type LootSource =
  'enemy' | 'crate' | 'chest' | 'elite' | 'champion' | 'rich' | 'trial' | 'boss' | 'trader';

/** Out of 100: common, uncommon, rare, epic, legendary. */
export const ODDS: Readonly<Record<LootSource, Readonly<Record<Rarity, number>>>> = {
  enemy: { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 },
  crate: { common: 66, uncommon: 26, rare: 7, epic: 1, legendary: 0 },
  chest: { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 },
  elite: { common: 25, uncommon: 38, rare: 25, epic: 10, legendary: 2 },
  champion: { common: 0, uncommon: 0, rare: 74, epic: 20, legendary: 6 },
  rich: { common: 0, uncommon: 43, rare: 42, epic: 12, legendary: 3 },
  /** For the whole task of a special level, where fewer strong ones and chests are. */
  trial: { common: 0, uncommon: 10, rare: 52, epic: 31, legendary: 7 },
  boss: { common: 0, uncommon: 0, rare: 35, epic: 45, legendary: 20 },
  trader: { common: 10, uncommon: 35, rare: 35, epic: 17, legendary: 3 },
};
/** Chance for a piece at all, and how many. */
export const EQUIPMENT: Readonly<Record<Exclude<LootSource, 'trader'>, { chance: number; count: number }>> = {
  enemy: { chance: 0.01, count: 1 },
  /** Whether anything is in it is decided in `breakables.ts`. */
  crate: { chance: 1, count: 1 },
  chest: { chance: 0.6, count: 1 },
  elite: { chance: 0.5, count: 1 },
  champion: { chance: 1, count: 2 },
  rich: { chance: 1, count: 2 },
  /** One of them is always a weapon. */
  trial: { chance: 1, count: 2 },
  /** On top of the piece that only this boss has. */
  boss: { chance: 1, count: 2 },
};
/** After this many pieces without a rare one, the next is at least rare. */
export const PATIENCE = 12;
/** Uniques of the current layer are this much more likely than older ones. */
export const LAYER_FAVOUR = 3;
/** A kind of weapon that was never found is this much more likely, so everybody can try them all. */
export const NEW_KIND = 2.5;
/** So is the kind the hero carries. Nobody should walk through a whole layer with an old favourite. */
export const IN_HAND = 4;

export const BAG = 24;
/** Metres. Loot lies still for a moment, so it can be admired. */
export const LOOT = { reach: 1.05, rest: 0.55, most: 40 } as const;

/** Gold for a piece of level 1. Every level adds a share. */
export const PRICE: Readonly<Record<Rarity, number>> = {
  common: 22,
  uncommon: 48,
  rare: 115,
  epic: 270,
  legendary: 560,
};
export const PRICE_GROWTH = 0.12;
/** Share of the price that the trader pays, and that is left of a broken piece. */
export const RESALE = { trader: 0.25, broken: 0.1 } as const;

export const TRADER = {
  /** He stays for this many rests, then he and his goods are somewhere else. */
  stays: 3,
  goods: 5,
  /** Half size of the cart with the mole in front of it. */
  w: 1.75,
  d: 0.62,
  reach: 2.4,
  safe: 8,
  /** Potions on the cart, and their price. */
  potions: 2,
  potion: 25,
} as const;
