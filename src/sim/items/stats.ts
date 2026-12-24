import { DASH, PLAYER } from '../../content/balance.ts';
import { ELEMENTS, type Element } from '../../content/hazards.ts';
import { baseOf, growth, QUALITY } from '../../content/items/bases.ts';
import type { Bonus, Item, StatId, UniqueId, WornSlot } from '../../content/items/types.ts';
import { WORN_SLOTS } from '../../content/items/types.ts';
import { POWERS, uniqueOf } from '../../content/items/uniques.ts';
import { type Attribute, armourShare, CAPS, PER_POINT, SOFT, SOFT_LIMIT } from '../../content/progress.ts';
import { KEEPSAKE, upgradeGain } from '../../content/realm.ts';
import { WEAPONS, type WeaponDef, weaponOf } from '../../content/weapons.ts';

export type Worn = Record<WornSlot, Item | null>;
export type Attributes = Record<Attribute, number>;

/** What the player can do right now, from everything they wear, learned and bought. */
export interface Stats {
  weapon: WeaponDef;
  /** Damage of a normal hit before the attack's own share. */
  hit: number;
  attackSpeed: number;
  critChance: number;
  critDamage: number;
  heavyDamage: number;
  finisherDamage: number;
  eliteDamage: number;
  /** Extra damage as a share of the hit. Any value above zero also brings the effect itself. */
  elements: Record<Element, number>;
  maxHealth: number;
  armour: number;
  /** Share of all damage that is held off, armour not included. */
  guard: number;
  lowGuard: number;
  resist: Record<Element, number>;
  moveSpeed: number;
  dashCooldown: number;
  potion: number;
  goldFound: number;
  xpFound: number;
  critHeal: number;
  killHeal: number;
  powers: ReadonlySet<UniqueId>;
}

export interface Build {
  worn: Worn;
  attributes: Attributes;
  /** Steps bought at camps, and keepsakes found. */
  blade: number;
  armour: number;
  keepsakes: number;
}

export const noAttributes = (): Attributes => ({
  strength: 0,
  vitality: 0,
  agility: 0,
  dexterity: 0,
  resistance: 0,
});
export const nothingWorn = (): Worn =>
  Object.fromEntries(WORN_SLOTS.map((s) => [s, null])) as unknown as Worn;

/** Strength and vitality above the soft limit count half. */
export const attributeBonus = (id: Attribute, points: number): number =>
  PER_POINT[id] *
  (SOFT.includes(id) ? Math.min(points, SOFT_LIMIT) + Math.max(0, points - SOFT_LIMIT) * 0.5 : points);

/** Everything a piece gives, in the order in which it is shown. */
export const bonusesOf = (item: Item): Bonus[] => [
  ...baseOf(item.base).built,
  ...(item.unique ? uniqueOf(item.unique).fixed : []),
  ...item.affixes,
];
/** Armour of the piece itself, without bonuses. */
export const armourOf = (item: Item): number =>
  Math.round(baseOf(item.base).armour * growth(item.level) * QUALITY[item.rarity]);
/** How much harder the Gravedigger's Pick has become. */
export const gravesGain = (item: Item): number =>
  1 + POWERS.pick.each * Math.min(POWERS.pick.most, item.packs ?? 0);
/** Damage of a normal hit with this weapon alone. */
export const hitOf = (item: Item): number => {
  const { weapon } = baseOf(item.base);
  const edge = item.unique === 'blade-of-the-gale' ? POWERS.gale.edge : gravesGain(item);
  return weapon ? WEAPONS[weapon].baseDamage * growth(item.level) * QUALITY[item.rarity] * edge : 0;
};

export function deriveStats({ worn, attributes, blade, armour, keepsakes }: Build): Stats {
  const sum: Partial<Record<StatId, number>> = {};
  const free: Partial<Record<StatId, number>> = {};
  const powers = new Set<UniqueId>();
  let plates = 0;
  for (const slot of WORN_SLOTS) {
    const item = worn[slot];
    if (!item) continue;
    plates += armourOf(item);
    if (item.unique) {
      powers.add(item.unique);
      // What makes a unique special is not held back by the limits.
      for (const b of uniqueOf(item.unique).fixed) free[b.stat] = (free[b.stat] ?? 0) + b.value;
    }
    for (const b of [...baseOf(item.base).built, ...item.affixes]) sum[b.stat] = (sum[b.stat] ?? 0) + b.value;
  }
  const get = (id: StatId, own = 0, cap = Number.POSITIVE_INFINITY): number =>
    Math.min(cap, (sum[id] ?? 0) + own) + (free[id] ?? 0);
  const weapon = weaponOf(
    (worn.weapon ? baseOf(worn.weapon.base).weapon : null) ?? 'longsword',
    worn.weapon?.rarity,
  );
  const bare = worn.weapon ? hitOf(worn.weapon) : weapon.baseDamage * 0.7;
  const of = (id: Attribute): number => attributeBonus(id, attributes[id]);
  const perElement = (name: (e: Element) => StatId, cap?: number): Record<Element, number> =>
    Object.fromEntries(ELEMENTS.map((e) => [e, get(name(e), 0, cap)])) as Record<Element, number>;
  const resist = (e: Element): StatId => `resist${e[0].toUpperCase()}${e.slice(1)}` as StatId;
  return {
    weapon,
    hit: bare * (1 + get('damage', of('strength') + upgradeGain('blade', blade))),
    attackSpeed: 1 + get('attackSpeed', 0, CAPS.attackSpeed),
    critChance: Math.min(
      CAPS.critChance,
      PLAYER.critChance + (weapon.crit ?? 0) + get('critChance', of('dexterity')),
    ),
    critDamage: PLAYER.critDamage + get('critDamage'),
    heavyDamage: get('heavyDamage'),
    finisherDamage: get('finisherDamage'),
    eliteDamage: get('eliteDamage'),
    elements: perElement((e) => e),
    maxHealth: Math.round(
      (PLAYER.maxHealth + keepsakes * KEEPSAKE.health + get('health')) * (1 + of('vitality')),
    ),
    armour: plates + get('armour'),
    guard: 1 - (1 - get('guard')) * (1 - of('resistance')) * (1 - upgradeGain('armour', armour)),
    lowGuard: get('lowGuard'),
    resist: perElement(resist, CAPS.resist),
    moveSpeed: 1 + get('moveSpeed', of('agility'), CAPS.moveSpeed),
    dashCooldown: DASH.cooldown * (1 - Math.min(CAPS.dashCooldown, get('dashCooldown'))),
    potion: 1 + get('potion'),
    goldFound: 1 + get('goldFound'),
    xpFound: 1 + get('xpFound'),
    critHeal: get('critHeal'),
    killHeal: get('killHeal'),
    powers,
  };
}

/** Share of a blow that is held off. `health` is the share of health that is left. */
export function reductionOf(s: Stats, depth: number, health = 1, element: Element | null = null): number {
  const low = health < 0.3 ? s.lowGuard : 0;
  const through = (1 - armourShare(s.armour, depth)) * (1 - s.guard) * (1 - low);
  const all = Math.min(CAPS.reduction, 1 - through);
  return element ? 1 - (1 - all) * (1 - s.resist[element]) : all;
}

/** Average damage per second against one enemy that stands still, for comparisons. */
export function strengthOf(s: Stats): number {
  let time = 0;
  let damage = 0;
  for (const a of s.weapon.combo) {
    time += a.windup + a.active + a.recovery * a.chainAt;
    damage += a.damage * (a.weight === 'finisher' ? 1 + s.finisherDamage : 1);
  }
  const element = ELEMENTS.reduce((n, e) => n + s.elements[e], 0);
  return (
    ((s.hit * damage) / time) *
    s.attackSpeed *
    (1 + s.critChance * (s.critDamage - 1)) *
    // An element is worth more than its number: it slows, burns or marks.
    (1 + element * 1.5)
  );
}

/** Damage that has to be dealt until the player falls, for comparisons. */
export const toughnessOf = (s: Stats, depth: number): number => s.maxHealth / (1 - reductionOf(s, depth));
