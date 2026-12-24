import { AFFIXES } from '../content/items/affixes.ts';
import { BASES } from '../content/items/bases.ts';
import { BAG, LOOT, TRADER } from '../content/items/loot.ts';
import { type Bonus, type Item, RARITIES, slotOf, WORN_SLOTS } from '../content/items/types.ts';
import { POWERS, UNIQUES } from '../content/items/uniques.ts';
import { ATTRIBUTES, LEVEL } from '../content/progress.ts';
import { type Attributes, noAttributes, nothingWorn, type Worn } from '../sim/items/stats.ts';
import type { RunState } from '../sim/realm/state.ts';

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isRaw) : []);
const num = (v: unknown, or: number, lo: number, hi: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;

/** Never trusts a saved piece: unknown kinds are thrown away, too good values are cut. */
export function cleanItem(raw: unknown): Item | null {
  if (!isRaw(raw) || typeof raw.id !== 'number' || typeof raw.base !== 'string') return null;
  const base = BASES.get(raw.base);
  const rarity = RARITIES.find((r) => r === raw.rarity);
  if (!base || !rarity) return null;
  const affixes: Bonus[] = [];
  for (const a of list(raw.affixes)) {
    const def = AFFIXES.find((d) => d.stat === a.stat);
    if (def && typeof a.value === 'number')
      affixes.push({ stat: def.stat, value: num(a.value, 0, 0, def.to * 1.6) });
  }
  const unique = UNIQUES.find((u) => u.id === raw.unique && u.base === base.id);
  return {
    id: Math.floor(raw.id),
    base: base.id,
    rarity,
    level: Math.round(num(raw.level, 1, 1, 60)),
    affixes: affixes.slice(0, 4),
    ...(unique && { unique: unique.id }),
    ...(typeof raw.packs === 'number' &&
      unique?.id === 'gravediggers-pick' && { packs: Math.floor(num(raw.packs, 0, 0, POWERS.pick.most)) }),
    ...(raw.fresh === true && { fresh: true }),
  };
}

const items = (v: unknown): Item[] => list(v).flatMap((r) => cleanItem(r) ?? []);

function cleanWorn(raw: unknown): Worn | null {
  if (!isRaw(raw)) return null;
  const worn = nothingWorn();
  for (const slot of WORN_SLOTS) {
    const item = cleanItem(raw[slot]);
    if (item && BASES.get(item.base)?.slot === slotOf(slot)) worn[slot] = item;
  }
  // Without a weapon the game cannot be played: the hero gets the first things again.
  return worn.weapon ? worn : null;
}

type Belongings = Pick<
  RunState,
  'charLevel' | 'xp' | 'points' | 'attributes' | 'worn' | 'bag' | 'loot' | 'dry' | 'known' | 'trader'
>;

/** Numbers of layers and levels. */
const whole = (v: unknown): number => Math.floor(num(v, 1, 1, 10));

export function cleanBelongings(raw: Raw): Belongings {
  const attributes: Attributes = noAttributes();
  const learned = isRaw(raw.attributes) ? raw.attributes : {};
  for (const id of ATTRIBUTES) attributes[id] = Math.floor(num(learned[id], 0, 0, LEVEL.most));
  const cart = isRaw(raw.trader) ? raw.trader : null;
  return {
    charLevel: Math.floor(num(raw.charLevel, 1, 1, LEVEL.most)),
    xp: Math.floor(num(raw.xp, 0, 0, 1e6)),
    points: Math.floor(num(raw.points, 0, 0, LEVEL.most)),
    attributes,
    worn: cleanWorn(raw.worn),
    bag: items(raw.bag).slice(0, BAG),
    loot: list(raw.loot)
      .flatMap((f) => {
        const item = cleanItem(f.item);
        const at = { x: num(f.x, 0, -1e4, 1e4), z: num(f.z, 0, -1e4, 1e4) };
        return item ? [{ item, ...at, layer: whole(f.layer), level: whole(f.level) }] : [];
      })
      .slice(0, LOOT.most),
    dry: Math.floor(num(raw.dry, 0, 0, 999)),
    known: Array.isArray(raw.known)
      ? raw.known.filter((k): k is string => typeof k === 'string' && BASES.has(k))
      : [],
    trader: cart && {
      visit: Math.floor(num(cart.visit, 0, 0, 1e6)),
      met: cart.met === true,
      goods: list(cart.goods).flatMap((g) => {
        const item = cleanItem(g.item);
        const price = Math.round(num(g.price, 1, 1, 1e6));
        return item ? [{ item, price, ...(g.special === true && { special: true as const }) }] : [];
      }),
      potions: Math.floor(num(cart.potions, 0, 0, TRADER.potions)),
    },
  };
}
