import {
  AFFIX_COUNT,
  AFFIX_CURVE,
  AFFIX_POWER,
  AFFIX_SPREAD,
  AFFIXES,
  type AffixDef,
} from '../../content/items/affixes.ts';
import { BASES, baseOf, SLOT_WEIGHT } from '../../content/items/bases.ts';
import {
  IN_HAND,
  LAYER_FAVOUR,
  type LootSource,
  NEW_KIND,
  ODDS,
  PATIENCE,
  PRICE,
  PRICE_GROWTH,
} from '../../content/items/loot.ts';
import {
  type BaseId,
  type Bonus,
  type Item,
  RARITIES,
  type Rarity,
  type Slot,
  type StatId,
  type UniqueId,
} from '../../content/items/types.ts';
import { UNIQUES, uniqueOf } from '../../content/items/uniques.ts';
import { clamp } from '../../shared/math.ts';
import type { Rng } from '../../shared/rng.ts';

function weighted<T>(rng: Rng, list: readonly T[], weight: (t: T) => number): T {
  let sum = 0;
  for (const t of list) sum += weight(t);
  let r = rng.next() * sum;
  for (const t of list) {
    r -= weight(t);
    if (r < 0) return t;
  }
  return list[list.length - 1];
}

const layerOf = (level: number): number => Math.ceil(level / 10);

/** Value of a bonus on a piece of this level. `luck` runs from -1 to 1. */
export function affixValue(def: AffixDef, level: number, rarity: Rarity, luck: number): number {
  const t = clamp((level - 1) / 49, 0, 1) ** AFFIX_CURVE;
  const v = (def.from + (def.to - def.from) * t) * AFFIX_POWER[rarity] * (1 + luck * AFFIX_SPREAD);
  return def.whole ? Math.max(1, Math.round(v)) : Math.round(v * 1000) / 1000;
}

function rollAffixes(
  rng: Rng,
  slot: Slot,
  level: number,
  rarity: Rarity,
  taken: readonly StatId[] = [],
): Bonus[] {
  const out: Bonus[] = [];
  const groups = new Set<string>();
  const used = new Set<StatId>(taken);
  for (let i = 0; i < AFFIX_COUNT[rarity]; i++) {
    const pool = AFFIXES.filter(
      (a) =>
        a.slots.includes(slot) &&
        !used.has(a.stat) &&
        !(a.group && groups.has(a.group)) &&
        (a.layer ?? 1) <= layerOf(level),
    );
    if (pool.length === 0) break;
    const def = weighted(rng, pool, (a) => a.weight);
    used.add(def.stat);
    if (def.group) groups.add(def.group);
    out.push({ stat: def.stat, value: affixValue(def, level, rarity, rng.range(-1, 1)) });
  }
  return out;
}

export function rollRarity(rng: Rng, source: LootSource, dry = 0): Rarity {
  const odds = ODDS[source];
  const list = dry >= PATIENCE ? RARITIES.filter((r) => r !== 'common' && r !== 'uncommon') : RARITIES;
  return weighted(rng, list, (r) => odds[r]);
}

export function makeUnique(rng: Rng, id: number, unique: UniqueId, level: number): Item {
  const def = uniqueOf(unique);
  const { slot } = baseOf(def.base);
  const affixes = rollAffixes(
    rng,
    slot,
    level,
    'legendary',
    def.fixed.map((b) => b.stat),
  );
  return { id, base: def.base, rarity: 'legendary', level, affixes, unique, fresh: true };
}

export interface RollOptions {
  slot?: Slot;
  base?: BaseId;
  rarity?: Rarity;
  /** Pieces since the last rare one. */
  dry?: number;
  /** Kinds that were already found. New kinds of weapons are more likely. */
  known?: ReadonlySet<BaseId>;
  /** The kind of weapon the hero carries. It is found more often than the others. */
  hand?: BaseId;
}

/** A new piece of equipment. The same random numbers always make the same piece. */
export function rollItem(
  rng: Rng,
  id: number,
  level: number,
  source: LootSource,
  options: RollOptions = {},
): Item {
  const rarity = options.rarity ?? rollRarity(rng, source, options.dry);
  if (rarity === 'legendary' && !options.base) {
    const layer = layerOf(level);
    const pool = UNIQUES.filter(
      (u) => u.layer <= layer && (!options.slot || baseOf(u.base).slot === options.slot),
    );
    if (pool.length > 0)
      return makeUnique(
        rng,
        id,
        weighted(rng, pool, (u) => (u.layer === layer ? LAYER_FAVOUR : 1)).id,
        level,
      );
  }
  const base = options.base
    ? baseOf(options.base)
    : weighted(
        rng,
        [...BASES.values()].filter((b) => !options.slot || b.slot === options.slot),
        // Every slot has its own number of bases, so the weight is shared among them.
        (b) =>
          ((b.weight * SLOT_WEIGHT[b.slot]) / (b.slot === 'weapon' ? 6 : 3)) *
          (b.slot === 'weapon' && options.known && !options.known.has(b.id) ? NEW_KIND : 1) *
          (b.id === options.hand ? IN_HAND : 1),
      );
  // Without a unique for this slot a legendary roll becomes the best epic piece.
  const real = rarity === 'legendary' ? 'epic' : rarity;
  return {
    id,
    base: base.id,
    rarity: real,
    level,
    affixes: rollAffixes(rng, base.slot, level, real),
    fresh: true,
  };
}

/** What the trader asks for. */
export const priceOf = (item: Item): number =>
  Math.round((PRICE[item.rarity] * (1 + PRICE_GROWTH * (item.level - 1))) / 5) * 5;
