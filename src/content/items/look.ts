import type { Rarity } from './types.ts';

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
