import type { Rarity } from './items/types.ts';

/** The smithy behind the hall of a boss. Reasons for the numbers: docs/BALANCE.md */
export const FORGE = {
  /** Half of the size of the room. */
  room: 3.9,
  /** Seconds after the victory until the wall gives way. */
  reveals: 3.4,
  /** Metres from the anvil at which it can be used, and its size. */
  reach: 2.3,
  /** Gem shards for one weapon. */
  price: { rare: 45, epic: 100 },
  /** Whoever has brought Runa her pickaxe back pays only this share. */
  friend: 0.8,
  /** The weapon is made for this level of the next layer. */
  ahead: 4,
  /** Metres from which the hammer can be heard. */
  heard: 17,
  /** Seconds between two blows of the hammer. */
  beat: 1.2,
  /** Seconds of hammering before it is done. */
  works: 1.9,
} as const;

export type ForgeRarity = keyof typeof FORGE.price & Rarity;
export const FORGE_RARITIES: readonly ForgeRarity[] = ['rare', 'epic'];
