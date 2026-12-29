import { DASH, PLAYER } from '../../content/balance.ts';
import { CLASS, type HeroClass } from '../../content/classes.ts';
import { ARMOUR, GEAR, type Gear, gradeOf, TIER_ELEMENT } from '../../content/gear.ts';
import { ELEMENTS, type Element } from '../../content/hazards.ts';
import { POWERS, type PowerId } from '../../content/powers.ts';
import { type Attribute, armourShare, CAPS, PER_POINT, SOFT, SOFT_LIMIT } from '../../content/progress.ts';
import { KEEPSAKE } from '../../content/realm.ts';
import { WEAPONS, type WeaponDef } from '../../content/weapons.ts';
import { powersOf } from './kit.ts';

export type Attributes = Record<Attribute, number>;

/** What the player can do right now, from their class, their gear and what they have learned. */
export interface Stats {
  weapon: WeaponDef;
  /** Damage of a normal hit before the attack's own share. */
  hit: number;
  attackSpeed: number;
  critChance: number;
  critDamage: number;
  heavyDamage: number;
  finisherDamage: number;
  /** Extra damage as a share of the hit. Any value above zero also brings the effect itself. */
  elements: Record<Element, number>;
  maxHealth: number;
  armour: number;
  /** Share of all damage that is held off, armour not included. */
  guard: number;
  resist: Record<Element, number>;
  moveSpeed: number;
  dashCooldown: number;
  /** Share of the damage against one enemy that comes back as health. */
  steal: number;
  powers: ReadonlySet<PowerId>;
}

export interface Build {
  hero: HeroClass;
  gear: Gear;
  attributes: Attributes;
  /** Keepsakes found, and groups that the pick has counted. */
  keepsakes: number;
  graves: number;
}

export const noAttributes = (): Attributes => ({
  strength: 0,
  vitality: 0,
  agility: 0,
  dexterity: 0,
  resistance: 0,
});

/** Strength and vitality above the soft limit count half. */
export const attributeBonus = (id: Attribute, points: number): number =>
  PER_POINT[id] *
  (SOFT.includes(id) ? Math.min(points, SOFT_LIMIT) + Math.max(0, points - SOFT_LIMIT) * 0.5 : points);

/** How much harder a weapon has become because of everybody it has buried. */
export const gravesGain = (graves: number): number =>
  1 + POWERS.pick.each * Math.min(POWERS.pick.most, graves);

export function deriveStats({ hero, gear, attributes, keepsakes, graves }: Build): Stats {
  const own = CLASS[hero];
  const weapon = WEAPONS[own.weapon];
  const powers = powersOf(hero, gear);
  const of = (id: Attribute): number => attributeBonus(id, attributes[id]);
  const steps = { ...Object.fromEntries(ARMOUR.map((p) => [p, gradeOf(gear[p])])) } as Record<
    (typeof ARMOUR)[number],
    number
  >;
  const elements = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<Element, number>;
  const resist = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<Element, number>;
  const edge = TIER_ELEMENT[gear.weapon.tier];
  if (edge) elements[edge] = GEAR.element;
  let armour = 0;
  for (const p of ARMOUR) {
    armour += GEAR.share[p] * (GEAR.armour.base + GEAR.armour.step * steps[p]);
    const keeps = TIER_ELEMENT[gear[p].tier];
    if (keeps) resist[keeps] = Math.min(CAPS.resist, resist[keeps] + GEAR.resist);
  }
  const quick = GEAR.boots.dashCooldown * steps.boots + own.dashCooldown;
  return {
    weapon,
    hit:
      weapon.baseDamage *
      GEAR.hit ** gradeOf(gear.weapon) *
      (1 + of('strength')) *
      (powers.has('pick') ? gravesGain(graves) : 1),
    attackSpeed: 1 + Math.min(CAPS.attackSpeed, GEAR.gloves.attackSpeed * steps.gloves),
    critChance: Math.min(
      CAPS.critChance,
      PLAYER.critChance +
        (weapon.crit ?? 0) +
        own.critChance +
        GEAR.helmet.critChance * steps.helmet +
        of('dexterity'),
    ),
    critDamage: PLAYER.critDamage + own.critDamage,
    heavyDamage: own.heavyDamage,
    finisherDamage: own.finisherDamage,
    elements,
    maxHealth: Math.round(
      ((PLAYER.maxHealth + GEAR.chest.health * steps.chest) * own.health + keepsakes * KEEPSAKE.health) *
        (1 + of('vitality')),
    ),
    armour: Math.round(armour * own.armour),
    guard: 1 - (1 - GEAR.trousers.guard * steps.trousers) * (1 - of('resistance')),
    resist,
    moveSpeed: 1 + own.pace + Math.min(CAPS.moveSpeed, GEAR.boots.moveSpeed * steps.boots + of('agility')),
    dashCooldown: DASH.cooldown * (1 - Math.min(CAPS.dashCooldown, quick)),
    steal: own.steal,
    powers,
  };
}

/** Share of a blow that is held off. */
export function reductionOf(s: Stats, depth: number, element: Element | null = null): number {
  const through = (1 - armourShare(s.armour, depth)) * (1 - s.guard);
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
