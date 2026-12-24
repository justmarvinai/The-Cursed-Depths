import { POTION } from '../content/hazards.ts';
import { BASES, baseOf } from '../content/items/bases.ts';
import { type Item, type Slot, WORN_SLOTS } from '../content/items/types.ts';
import { LEVEL, xpFor } from '../content/progress.ts';
import { UPGRADES } from '../content/realm.ts';
import { Rng } from '../shared/rng.ts';
import { gainXp, statsWith } from '../sim/items/actions.ts';
import { rollItem } from '../sim/items/roll.ts';
import { strengthOf, toughnessOf } from '../sim/items/stats.ts';
import type { World } from '../sim/world.ts';

/** So many pieces lie on the way for each part of the body. Players keep the best. */
const FINDS = 4;

/** Levels of a hero at the end of each layer, measured with travellers. */
const LEVELS = [1, 11, 18, 23.5, 28.5, 33, 37] as const;
const levelAt = (depth: number): number => {
  const i = Math.min(LEVELS.length - 2, Math.floor(depth / 10));
  return Math.round(LEVELS[i] + (LEVELS[i + 1] - LEVELS[i]) * (depth / 10 - i));
};
const stepsAt = (depth: number): number => Math.min(UPGRADES.blade.price.length, Math.floor(depth / 2));

/**
 * For testing: gives the hero what somebody has who played all the way to this place. The kind of weapon and
 * armour stays, so everybody can try their own way of fighting. Better pieces are not taken away.
 */
export function readyFor(world: World, depth: number): void {
  const { player: p, realm, loot } = world;
  const rng = new Rng(world.seed + depth, 5);
  // Everything at once, or every level would come with a flash of light of its own.
  let missing = -p.growth.xp;
  for (let l = p.growth.charLevel; l < Math.min(LEVEL.most, levelAt(depth)); l++) missing += xpFor(l);
  if (missing > 0) gainXp(world, missing);
  if (realm) {
    realm.upgrades.blade = Math.max(realm.upgrades.blade, stepsAt(depth));
    realm.upgrades.armour = Math.max(realm.upgrades.armour, stepsAt(depth));
    p.blade = realm.upgrades.blade;
    p.plating = realm.upgrades.armour;
  }
  const family = (p.gear.worn.chest && baseOf(p.gear.worn.chest.base).family) ?? 'chain';
  const level = Math.max(1, depth - 1);
  for (const place of WORN_SLOTS) {
    const worn = p.gear.worn[place];
    if (worn && worn.level >= level - 1 && worn.rarity !== 'common') continue;
    const slot = place.startsWith('accessory') ? 'accessory' : (place as Slot);
    const weapon = p.gear.worn.weapon && baseOf(p.gear.worn.weapon.base).id;
    const base = slot === 'weapon' ? weapon : slot === 'accessory' ? undefined : `${family}-${slot}`;
    const known = [...BASES.values()].find((b) => b.id === base);
    const finds = Array.from({ length: FINDS }, () =>
      rollItem(rng, loot.nextId++, level, 'rich', {
        slot,
        rarity: slot === 'weapon' ? 'epic' : 'rare',
        ...(known && { base: known.id }),
      }),
    );
    const worth = (item: Item): number => {
      const stats = statsWith(world, place, item);
      return strengthOf(stats) * toughnessOf(stats, depth);
    };
    p.gear.worn[place] = finds.reduce((best, item) => (worth(item) > worth(best) ? item : best));
  }
  p.gear.version++;
  p.refresh();
  p.heal(world, 9999);
  p.potions = POTION.most;
}
