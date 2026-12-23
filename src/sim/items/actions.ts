import { baseOf } from '../../content/items/bases.ts';
import { RESALE } from '../../content/items/loot.ts';
import { STARTING_GEAR } from '../../content/items/start.ts';
import type { Item, WornSlot } from '../../content/items/types.ts';
import { type Attribute, LEVEL } from '../../content/progress.ts';
import type { WeaponClass } from '../../content/weapons.ts';
import type { World } from '../world.ts';
import { priceOf } from './roll.ts';
import { type Build, deriveStats, type Stats, strengthOf, toughnessOf } from './stats.ts';

/** What the player decides in the inventory. Each action checks itself and tells the world. */

export function equip(world: World, id: number, slot?: WornSlot): boolean {
  const { gear } = world.player;
  const item = gear.find(id);
  if (!item || !gear.wear(id, slot)) return false;
  world.player.refresh();
  world.emit({ type: 'equip', slot: baseOf(item.base).slot, rarity: item.rarity, off: false });
  return true;
}

export function takeOff(world: World, slot: WornSlot): boolean {
  const item = world.player.gear.worn[slot];
  if (!item || !world.player.gear.takeOff(slot)) return false;
  world.player.refresh();
  world.emit({ type: 'equip', slot: baseOf(item.base).slot, rarity: item.rarity, off: true });
  return true;
}

export const scrapOf = (item: Item): number => Math.max(1, Math.round(priceOf(item) * RESALE.broken));

/** Breaks pieces from the bag down for a little gold. */
export function breakDown(world: World, ids: readonly number[]): number {
  let gold = 0;
  let count = 0;
  for (const id of ids) {
    const item = world.player.gear.take(id);
    if (!item) continue;
    gold += scrapOf(item);
    count++;
  }
  if (count === 0) return 0;
  world.player.gold += gold;
  world.emit({ type: 'broken', count, gold });
  return gold;
}

/** Back onto the ground, for somebody who cannot throw anything away. */
export function letFall(world: World, id: number): boolean {
  const item = world.player.gear.take(id);
  if (!item) return false;
  delete item.fresh;
  const p = world.player;
  world.loot.drop(world, item, p.x + Math.sin(p.facing) * 1.5, p.z + Math.cos(p.facing) * 1.5);
  return true;
}

export function raise(world: World, attribute: Attribute): boolean {
  if (!world.player.growth.raise(attribute)) return false;
  world.player.refresh();
  world.player.gear.version++;
  world.emit({ type: 'attribute', attribute });
  return true;
}

/** Only next to a burning fire can the hero think everything over again. In practice rooms always. */
export function canForget(world: World): boolean {
  const { realm } = world;
  const { attributes } = world.player.growth;
  if (Object.values(attributes).every((n) => n === 0)) return false;
  return (
    !realm || (realm.near?.use === 'camp' && realm.camps.some((c) => c.done && c.spot.id === realm.near?.id))
  );
}

export function forget(world: World): boolean {
  if (!canForget(world)) return false;
  world.player.growth.forget();
  world.player.refresh();
  world.player.gear.version++;
  world.emit({ type: 'attribute', attribute: null });
  return true;
}

export function gainXp(world: World, amount: number): void {
  const p = world.player;
  const real = Math.max(1, Math.round(amount * p.stats.xpFound));
  world.emit({ type: 'xp', amount: real });
  const levels = p.growth.gain(real);
  if (levels === 0 || p.state === 'dead') return;
  p.heal(world, p.maxHealth * LEVEL.heal * levels);
  p.gear.version++;
  world.emit({ type: 'levelUp', charLevel: p.growth.charLevel, x: p.x, z: p.z });
}

export function dressForStart(world: World): void {
  const { gear } = world.player;
  for (const { slot, item } of STARTING_GEAR) {
    gear.worn[slot] = { ...item, id: world.loot.nextId++, affixes: [] };
    world.loot.known.add(item.base);
  }
  world.player.refresh();
}

/** A plain weapon of the chosen kind, for practice. */
export function lendWeapon(world: World, weapon: WeaponClass): void {
  const { gear } = world.player;
  gear.worn.weapon = { id: world.loot.nextId++, base: weapon, rarity: 'common', level: 1, affixes: [] };
  gear.version++;
  world.player.refresh();
}

/** What the hero would be able to do with this piece on, or without one in this slot. */
export function statsWith(world: World, slot: WornSlot, item: Item | null): Stats {
  const p = world.player;
  const build: Build = {
    worn: { ...p.gear.worn, [slot]: item },
    attributes: p.growth.attributes,
    blade: p.blade,
    armour: p.plating,
    keepsakes: p.keepsakes,
  };
  return deriveStats(build);
}

/** Damage times toughness grows with this piece on. Marks good finds. */
export function isBetter(world: World, item: Item): boolean {
  const worth = (s: Stats): number => strengthOf(s) * toughnessOf(s, world.floor);
  const then = statsWith(world, world.player.gear.placeFor(item), item);
  return worth(then) > worth(world.player.stats) * 1.01;
}
