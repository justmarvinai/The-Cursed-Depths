import type { Item, Rarity } from './types.ts';

/** Colours of the rarities: beams of light, frames and names all use the same ones. */
export const RARITY_COLOR: Readonly<Record<Rarity, number>> = {
  common: 0xcfc6b4,
  uncommon: 0x62d068,
  rare: 0x4f96ff,
  epic: 0xb56bff,
  legendary: 0xff9a2b,
};
/** Height of the beam of light in metres. Common things only glint. */
export const RARITY_BEAM: Readonly<Record<Rarity, number>> = {
  common: 0,
  uncommon: 1.7,
  rare: 3,
  epic: 4.4,
  legendary: 7,
};

/** In which layer a piece was made. It decides how it looks and what it is called. Its level tells it. */
export const makeOf = (item: Pick<Item, 'level' | 'unique'>): number =>
  item.unique ? 0 : Math.max(1, Math.ceil(item.level / 10));
/** Pieces of the Frost Caverns: cold metal, frost on everything, fur and crystals. */
export const isFrosted = (item: Pick<Item, 'level' | 'unique'>): boolean => makeOf(item) === 2;
