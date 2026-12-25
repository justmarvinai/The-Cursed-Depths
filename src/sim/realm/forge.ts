import { FORGE, type ForgeRarity } from '../../content/forge.ts';
import type { BaseId, Item } from '../../content/items/types.ts';
import { Rng } from '../../shared/rng.ts';
import { rollItem } from '../items/roll.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

/** Runa works for less if she has her old pickaxe to thank somebody for. */
export const forgePrice = (world: World, rarity: ForgeRarity): number =>
  Math.round(FORGE.price[rarity] * (world.player.pick ? FORGE.friend : 1));

/** The weapon is meant for the layer that comes next. */
export const forgeLevel = (world: World): number => world.layer * 10 + FORGE.ahead;

/**
 * Gems become a weapon. It lies in the bag at once, so nothing can get lost while the hammer still falls.
 * Returns nothing if there are not enough gems or the bag is full.
 */
export function forgeWeapon(world: World, base: BaseId, rarity: ForgeRarity): Item | null {
  const { player: p, realm } = world;
  const price = forgePrice(world, rarity);
  if (!realm || p.shards < price || p.gear.full) return null;
  const id = world.loot.nextId++;
  const rng = new Rng(hash(`${realm.seed}/forge/${world.layer}/${base}/${id}`), 23);
  const item = rollItem(rng, id, forgeLevel(world), 'boss', { base, rarity });
  if (!p.gear.add(item)) return null;
  p.shards -= price;
  world.loot.known.add(base);
  const anvil = realm.data.forges[0];
  const { x, z } = anvil ?? p;
  world.emit({ type: 'forged', x, z, rarity, base });
  return item;
}
