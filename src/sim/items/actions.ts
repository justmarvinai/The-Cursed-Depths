import type { Appearance } from '../../content/appearance.ts';
import type { HeroClass } from '../../content/classes.ts';
import { COSMETIC, type CosmeticId, type WearSlot } from '../../content/cosmetics.ts';
import { type Cost, FORGE_COST, type Piece, rankCost, TIERS } from '../../content/gear.ts';
import { type Attribute, LEVEL } from '../../content/progress.ts';
import type { World } from '../world.ts';
import { type Build, deriveStats, type Stats } from './stats.ts';

/** What the player decides at fires, at the forge and in the menus. Each action checks itself and tells the world. */

/** What the hero could do with other gear. */
export function statsWith(world: World, change: Partial<Build>): Stats {
  const p = world.player;
  return deriveStats({ ...p.build, ...change });
}

/** Can this piece be worked on once more at a fire, and is there enough for it? */
export function canWork(world: World, piece: Piece): { cost: Cost | null; enough: boolean } {
  const { kit } = world.player;
  const cost = rankCost(piece, kit.gear[piece]);
  return { cost, enough: !!cost && kit.scraps >= cost.scraps && kit.cores >= cost.cores };
}

/** Scraps and cores make a piece harder. Only somebody with a fire can do that. */
export function workOn(world: World, piece: Piece): boolean {
  const { player: p } = world;
  const { cost, enough } = canWork(world, piece);
  if (!cost || !enough) return false;
  p.kit.scraps -= cost.scraps;
  p.kit.cores -= cost.cores;
  const { tier, rank } = p.kit.gear[piece];
  p.kit.gear[piece] = { tier, rank: rank + 1 };
  p.kit.version++;
  p.refresh();
  world.emit({ type: 'worked', piece, rank: rank + 1 });
  return true;
}

/** What the smith asks for the next pattern of this piece. Nothing if she does not have it. */
export function forgePrice(world: World, piece: Piece): number | null {
  const { kit } = world.player;
  const next = kit.gear[piece].tier + 1;
  return next > Math.min(kit.pattern, TIERS) ? null : FORGE_COST[piece];
}

/** Gems and the pattern of a boss turn a piece into one that belongs to the next stage. */
export function forge(world: World, piece: Piece): boolean {
  const { player: p, realm } = world;
  const price = forgePrice(world, piece);
  if (price === null || p.shards < price) return false;
  p.shards -= price;
  const tier = p.kit.gear[piece].tier + 1;
  p.kit.gear[piece] = { tier, rank: 0 };
  if (piece === 'weapon') p.kit.graves = 0;
  p.kit.version++;
  p.refresh();
  const { x, z } = realm?.data.forges[0] ?? p;
  world.emit({ type: 'forged', x, z, piece, tier });
  return true;
}

/** Puts on something useless, or takes it off. */
export function dressUp(world: World, slot: WearSlot, id: CosmeticId | null): boolean {
  const { kit } = world.player;
  if (id && (!kit.owned.has(id) || COSMETIC[id].slot !== slot)) return false;
  if (kit.wears[slot] === id) return false;
  kit.wears[slot] = id;
  kit.version++;
  world.emit({ type: 'dressed', slot, id });
  return true;
}

/** Somebody has to decide who goes down there. */
export function become(world: World, hero: HeroClass, look: Appearance): void {
  const { player: p } = world;
  p.kit.hero = hero;
  p.kit.look = look;
  p.kit.version++;
  p.refresh();
}

export function raise(world: World, attribute: Attribute): boolean {
  if (!world.player.growth.raise(attribute)) return false;
  world.player.refresh();
  world.player.kit.version++;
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
  world.player.kit.version++;
  world.emit({ type: 'attribute', attribute: null });
  return true;
}

export function gainXp(world: World, amount: number): void {
  const p = world.player;
  const real = Math.max(1, Math.round(amount));
  world.emit({ type: 'xp', amount: real });
  const levels = p.growth.gain(real);
  if (levels === 0 || p.state === 'dead') return;
  p.heal(world, p.maxHealth * LEVEL.heal * levels);
  p.kit.version++;
  world.emit({ type: 'levelUp', charLevel: p.growth.charLevel, x: p.x, z: p.z });
}
