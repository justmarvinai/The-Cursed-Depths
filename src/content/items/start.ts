import type { Item, WornSlot } from './types.ts';

/** What the hero wears when they climb down. Simple things, but nobody goes into a mine in a shirt. */
export const STARTING_GEAR: readonly { slot: WornSlot; item: Omit<Item, 'id'> }[] = [
  { slot: 'weapon', item: { base: 'longsword', rarity: 'common', level: 1, affixes: [] } },
  { slot: 'chest', item: { base: 'chain-chest', rarity: 'common', level: 1, affixes: [] } },
  { slot: 'gloves', item: { base: 'leather-gloves', rarity: 'common', level: 1, affixes: [] } },
  { slot: 'trousers', item: { base: 'chain-trousers', rarity: 'common', level: 1, affixes: [] } },
  { slot: 'boots', item: { base: 'leather-boots', rarity: 'common', level: 1, affixes: [] } },
];
