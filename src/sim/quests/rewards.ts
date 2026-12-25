import { XP } from '../../content/progress.ts';
import { REWARD } from '../../content/quests/rules.ts';
import type { Tale } from '../../content/quests/types.ts';
import { gainXp } from '../items/actions.ts';
import type { World } from '../world.ts';

/** Gems for the pouch. */
export function addShards(world: World, amount: number, x: number, z: number): void {
  world.player.shards += amount;
  world.emit({ type: 'shards', amount, x, z });
}

/** Gold, experience, gems and something to wear for whoever has helped. */
export function reward(world: World, { kind }: Tale, x: number, z: number): void {
  const { realm, layer, floor } = world;
  if (!realm) return;
  const { xp, gold, shards, loot } = REWARD[kind];
  gainXp(world, xp * XP.layer[layer - 1] * (1 + XP.perDepth * (floor - 1)));
  if (gold > 0) realm.scatter(world, x, z + 0.6, gold);
  if (shards > 0) addShards(world, shards, x, z);
  if (loot) world.loot.from(world, world.lootRng, loot, x, z, floor);
}
