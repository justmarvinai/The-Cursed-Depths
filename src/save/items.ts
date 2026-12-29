import {
  type Appearance,
  BEARDS,
  BODIES,
  BUILDS,
  EYES,
  FACES,
  HAIR_COLOURS,
  HAIRS,
  MARKS,
  PLAIN_LOOK,
  SKINS,
} from '../content/appearance.ts';
import { CLASSES, type HeroClass } from '../content/classes.ts';
import {
  COSMETIC,
  COSMETICS,
  type CosmeticId,
  noWears,
  WEAR_SLOTS,
  type Wears,
} from '../content/cosmetics.ts';
import { type Gear, PIECES, RANKS, TIERS } from '../content/gear.ts';
import { TRADER } from '../content/parts.ts';
import { POWERS } from '../content/powers.ts';
import { ATTRIBUTES, LEVEL } from '../content/progress.ts';
import { type Attributes, noAttributes } from '../sim/items/stats.ts';
import type { RunState } from '../sim/realm/state.ts';

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isRaw) : []);
const num = (v: unknown, or: number, lo: number, hi: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
const whole = (v: unknown, or: number, lo: number, hi: number): number => Math.floor(num(v, or, lo, hi));
/** One of the words that exist, or the usual one. */
const one = <T extends string>(all: readonly T[], v: unknown, or: T): T => all.find((a) => a === v) ?? or;

type Belongings = Pick<
  RunState,
  | 'charLevel'
  | 'xp'
  | 'points'
  | 'attributes'
  | 'hero'
  | 'look'
  | 'chosen'
  | 'gear'
  | 'scraps'
  | 'cores'
  | 'pattern'
  | 'graves'
  | 'owned'
  | 'wears'
  | 'trader'
>;

export function cleanLook(raw: unknown): Appearance {
  if (!isRaw(raw)) return PLAIN_LOOK;
  const p = PLAIN_LOOK;
  return {
    body: one(BODIES, raw.body, p.body),
    build: one(BUILDS, raw.build, p.build),
    face: whole(raw.face, p.face, 0, FACES - 1),
    skin: whole(raw.skin, p.skin, 0, SKINS.length - 1),
    hair: one(HAIRS, raw.hair, p.hair),
    hairColour: whole(raw.hairColour, p.hairColour, 0, HAIR_COLOURS.length - 1),
    beard: one(BEARDS, raw.beard, p.beard),
    eyes: whole(raw.eyes, p.eyes, 0, EYES.length - 1),
    mark: one(MARKS, raw.mark, p.mark),
    helmet: raw.helmet !== false,
  };
}

function cleanGear(raw: unknown): Gear {
  const all = isRaw(raw) ? raw : {};
  return Object.fromEntries(
    PIECES.map((p) => {
      const made = isRaw(all[p]) ? all[p] : {};
      return [p, { tier: whole(made.tier, 1, 1, TIERS), rank: whole(made.rank, 0, 0, RANKS) }];
    }),
  ) as Gear;
}

const cleanWear = (v: unknown): CosmeticId | null => COSMETICS.find((c) => c === v) ?? null;

export function cleanBelongings(raw: Raw): Belongings {
  const attributes: Attributes = noAttributes();
  const learned = isRaw(raw.attributes) ? raw.attributes : {};
  for (const id of ATTRIBUTES) attributes[id] = whole(learned[id], 0, 0, LEVEL.most);
  const gear = cleanGear(raw.gear);
  const owned = COSMETICS.filter((c) => Array.isArray(raw.owned) && raw.owned.includes(c));
  const wears: Wears = noWears();
  const worn = isRaw(raw.wears) ? raw.wears : {};
  for (const slot of WEAR_SLOTS) {
    const id = cleanWear(worn[slot]);
    if (id && COSMETIC[id].slot === slot && owned.includes(id)) wears[slot] = id;
  }
  const cart = isRaw(raw.trader) ? raw.trader : null;
  const stock = isRaw(cart?.stock) ? cart.stock : {};
  return {
    charLevel: whole(raw.charLevel, 1, 1, LEVEL.most),
    xp: whole(raw.xp, 0, 0, 1e6),
    points: whole(raw.points, 0, 0, LEVEL.most),
    attributes,
    hero: one(CLASSES, raw.hero, 'knight'),
    look: cleanLook(raw.look),
    chosen: raw.chosen !== false,
    gear,
    scraps: whole(raw.scraps, 0, 0, 99999),
    cores: whole(raw.cores, 0, 0, 9999),
    // Whoever wears something has seen how it is made.
    pattern: whole(raw.pattern, 1, Math.max(...PIECES.map((p) => gear[p].tier)), TIERS),
    graves: whole(raw.graves, 0, 0, POWERS.pick.most),
    owned,
    wears,
    trader: cart && {
      visit: whole(cart.visit, 0, 0, 1e6),
      met: cart.met === true,
      stock: {
        potions: whole(stock.potions, 0, 0, TRADER.potions.stock),
        scraps: whole(stock.scraps, 0, 0, TRADER.scraps.stock),
        cores: whole(stock.cores, 0, 0, TRADER.cores.stock),
      },
      wears: Array.isArray(cart.wears) ? cart.wears.flatMap((w) => cleanWear(w) ?? []) : [],
    },
  };
}

/** Until 0.11.6 everybody carried what they had found. This is what each kind of it is worth now. */
const WORTH: Readonly<Record<string, readonly [scraps: number, cores: number]>> = {
  common: [2, 0],
  uncommon: [3, 0],
  rare: [5, 0],
  epic: [6, 1],
  legendary: [8, 2],
};
const WIELDED: Readonly<Record<string, HeroClass>> = {
  shortsword: 'knight',
  longsword: 'knight',
  daggers: 'assassin',
  greatsword: 'barbarian',
  twinhammers: 'viking',
  spear: 'lancer',
  hammer: 'templar',
  warhammer: 'templar',
};

/** Who waited at the end of each stage then. */
const BOSS_OF = ['foreman', 'ancientRoot', 'warden', 'flameColossus', 'gravedigger'] as const;

/** Pieces of the old kind that somebody holds. */
const pieces = (v: unknown): Raw[] => (isRaw(v) ? Object.values(v).filter(isRaw) : list(v));

/**
 * 0.12 gave every class one weapon and one armour. Whoever has played before belongs to the weapon in their hand,
 * wears what is made for the stage in which they stand, and everything they carried becomes scraps and cores.
 */
export function melt(data: Raw): void {
  const worn = isRaw(data.worn) ? data.worn : {};
  const weapon = isRaw(worn.weapon) ? worn.weapon : null;
  const base = typeof weapon?.base === 'string' ? weapon.base : '';
  data.hero = WIELDED[base] ?? 'knight';
  // Nobody has asked them yet who they are.
  data.chosen = false;
  const stage = whole(data.layer, 1, 1, TIERS);
  const rank = Math.min(3, Math.floor((whole(data.level, 1, 1, 10) - 1) / 3));
  data.gear = Object.fromEntries(PIECES.map((p) => [p, { tier: stage, rank }]));
  // Whoever has beaten the boss of their stage has earned what he knew.
  const beaten = isRaw(data.bosses) ? data.bosses[BOSS_OF[stage - 1]] : null;
  data.pattern = isRaw(beaten) && beaten.won === true ? Math.min(TIERS, stage + 1) : stage;
  data.graves = whole(weapon?.packs, 0, 0, POWERS.pick.most);
  let [scraps, cores] = [0, 0];
  const count = (piece: unknown): void => {
    if (!isRaw(piece)) return;
    const [s, c] = WORTH[String(piece.rarity)] ?? WORTH.common;
    scraps += s;
    cores += c;
  };
  for (const p of [...pieces(data.worn), ...pieces(data.bag)]) count(p);
  // What the thief holds is still in his bag. It was a piece, now it is scraps.
  const tales = isRaw(data.quests) ? data.quests : {};
  for (const tale of Object.values(tales))
    if (isRaw(tale) && isRaw(tale.item)) {
      tale.scraps = (WORTH[String(tale.item.rarity)] ?? WORTH.common)[0] * 2;
      delete tale.item;
    }
  data.scraps = Math.min(scraps, 120);
  data.cores = Math.min(cores, 12);
  data.owned = [];
  data.wears = {};
  data.trader = null;
}
