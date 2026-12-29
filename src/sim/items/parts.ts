import { COSMETIC, type CosmeticId, ON_SALE } from '../../content/cosmetics.ts';
import { TIERS } from '../../content/gear.ts';
import type { PartKind } from '../../content/parts.ts';
import type { Rng } from '../../shared/rng.ts';
import type { World } from '../world.ts';

/** Scraps or cores for the pouch. */
export function addParts(world: World, kind: PartKind, amount: number, x: number, z: number): void {
  const { kit } = world.player;
  if (kind === 'scrap') kit.scraps += amount;
  else kit.cores += amount;
  kit.version++;
  world.emit({ type: 'parts', kind, amount, x, z });
}

/** The pattern for the gear of the next stage. Nothing happens if there is none, or if somebody has it. */
export function addPattern(world: World, tier: number, x: number, z: number): void {
  const { kit } = world.player;
  if (tier > TIERS || tier <= kit.pattern) return;
  kit.pattern = tier;
  kit.version++;
  world.emit({ type: 'pattern', tier, x, z });
}

/** Something useless, and it is put on at once if there is room for it. Who would not? */
export function addWear(world: World, id: CosmeticId, x: number, z: number): boolean {
  const { kit } = world.player;
  if (kit.owned.has(id)) return false;
  kit.owned.add(id);
  const { slot } = COSMETIC[id];
  if (!kit.wears[slot]) kit.wears[slot] = id;
  kit.version++;
  world.emit({ type: 'wearFound', id, x, z });
  return true;
}

/** What somebody has hidden in a crate: a thing for the head that nobody needs, or cores if there is nothing new. */
export function addSurprise(world: World, rng: Rng, x: number, z: number): void {
  const left = ON_SALE.filter((id) => !world.player.kit.owned.has(id));
  if (left.length > 0) addWear(world, rng.pick(left), x, z);
  else addParts(world, 'core', 3, x, z);
}
