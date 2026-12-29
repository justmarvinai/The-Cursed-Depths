/**
 * What gear is made better with. Everybody carries scraps, and only the strong ones a core. Gems come out of the
 * rock and out of quests. Reasons: docs/BALANCE.md
 */
export type PartKind = 'scrap' | 'core';
export type PartSource =
  'enemy' | 'heavy' | 'crate' | 'chest' | 'rich' | 'elite' | 'champion' | 'trial' | 'boss';

interface Spill {
  /** Whether there is anything at all. */
  chance: number;
  scraps: readonly [number, number];
  /** Whole ones for sure, and the chance of one more. */
  cores: number;
  luck: number;
}
export const SPILL: Readonly<Record<PartSource, Spill>> = {
  enemy: { chance: 0.09, scraps: [1, 2], cores: 0, luck: 0 },
  /** Whoever is worth more than one ordinary enemy also carries more. */
  heavy: { chance: 0.28, scraps: [1, 3], cores: 0, luck: 0 },
  crate: { chance: 1, scraps: [1, 3], cores: 0, luck: 0 },
  chest: { chance: 1, scraps: [5, 8], cores: 0, luck: 0.25 },
  rich: { chance: 1, scraps: [9, 13], cores: 1, luck: 0.35 },
  elite: { chance: 1, scraps: [3, 5], cores: 0, luck: 0.34 },
  champion: { chance: 1, scraps: [9, 12], cores: 2, luck: 0 },
  /** For the whole task of a special level, where fewer enemies live. */
  trial: { chance: 1, scraps: [20, 26], cores: 2, luck: 0.5 },
  boss: { chance: 1, scraps: [28, 34], cores: 5, luck: 0 },
};
/** From this cost on an enemy is a heavy one. */
export const HEAVY_COST = 2.4;
/** So many scraps lie in one heap. */
export const HEAP = 4;

export const TRADER = {
  /** He stays for this many rests, then he and his goods are somewhere else. */
  stays: 3,
  /** Half size of the cart with the mole in front of it. */
  w: 1.75,
  d: 0.62,
  reach: 2.4,
  safe: 8,
  /** What lies on the cart, how much of it, and what it costs. Deeper down everything costs more. */
  potions: { stock: 2, price: 25 },
  scraps: { stock: 5, price: 16, bundle: 5 },
  cores: { stock: 2, price: 85 },
  dearer: 0.35,
  /** Different things without any use. */
  wears: 3,
} as const;
