import type { PowerId } from './powers.ts';
import type { WeaponClass } from './weapons.ts';

/** Who the hero is. Each class has a weapon and armour of its own, for the whole game. */
export const CLASSES = ['knight', 'assassin', 'barbarian', 'viking', 'lancer', 'templar'] as const;
export type HeroClass = (typeof CLASSES)[number];

export interface ClassDef {
  weapon: WeaponClass;
  /** Shares of what everybody has. */
  health: number;
  armour: number;
  pace: number;
  critChance: number;
  critDamage: number;
  heavyDamage: number;
  finisherDamage: number;
  dashCooldown: number;
  /** Share of the damage that a blow against one enemy gives back as health. */
  steal: number;
  /** What this class can do from the first day on. */
  trait: PowerId;
  /** What the weapon and the whole armour can do, made with the pattern of each boss: for the second stage and so on. */
  weaponPowers: readonly PowerId[];
  setPowers: readonly PowerId[];
  /** How hard it is to play, 1 to 3, for whoever has to choose. */
  demands: number;
}

const usual = {
  health: 1,
  armour: 1,
  pace: 0,
  critChance: 0,
  critDamage: 0,
  heavyDamage: 0,
  finisherDamage: 0,
  dashCooldown: 0,
  steal: 0.02,
} as const;

export const CLASS: Readonly<Record<HeroClass, ClassDef>> = {
  knight: {
    ...usual,
    weapon: 'longsword',
    health: 1.08,
    armour: 1.3,
    trait: 'guardian',
    weaponPowers: ['root', 'gale', 'powder', 'shadowBlade'],
    setPowers: ['thorns', 'colossus', 'hide', 'grace'],
    demands: 1,
  },
  assassin: {
    ...usual,
    weapon: 'daggers',
    health: 1.05,
    armour: 1.15,
    pace: 0.06,
    critChance: 0.05,
    dashCooldown: 0.12,
    finisherDamage: 0.2,
    steal: 0.055,
    trait: 'wind',
    weaponPowers: ['whisper', 'pale', 'twins', 'echo'],
    setPowers: ['spores', 'silk', 'ashwalkers', 'hollow'],
    demands: 3,
  },
  barbarian: {
    ...usual,
    weapon: 'greatsword',
    health: 1.15,
    armour: 0.85,
    heavyDamage: 0.1,
    trait: 'rage',
    weaponPowers: ['mooncap', 'avalanche', 'furnace', 'lastWord'],
    setPowers: ['garden', 'heart', 'hide', 'blood'],
    demands: 2,
  },
  viking: {
    ...usual,
    weapon: 'twinhammers',
    health: 1.1,
    armour: 1.15,
    steal: 0.03,
    finisherDamage: 0.1,
    trait: 'crown',
    weaponPowers: ['thunder', 'pale', 'fists', 'gravebound'],
    setPowers: ['mooncap', 'heart', 'ember', 'echo'],
    demands: 2,
  },
  lancer: {
    ...usual,
    weapon: 'spear',
    health: 1.05,
    armour: 1.1,
    dashCooldown: 0.1,
    steal: 0.025,
    trait: 'canary',
    weaponPowers: ['spores', 'vigil', 'fists', 'gravebound'],
    setPowers: ['garden', 'silk', 'ashwalkers', 'hollow'],
    demands: 3,
  },
  templar: {
    ...usual,
    weapon: 'hammer',
    health: 1.1,
    armour: 1.35,
    pace: -0.03,
    trait: 'maul',
    weaponPowers: ['root', 'winter', 'fists', 'pick'],
    setPowers: ['firm', 'colossus', 'slag', 'grace'],
    demands: 1,
  },
};

const BY_WEAPON = new Map(CLASSES.map((c) => [CLASS[c].weapon, c]));
export const classOf = (weapon: WeaponClass): HeroClass => BY_WEAPON.get(weapon) ?? 'knight';

/**
 * Health that a blow gives back, as a multiple of `steal`, by how many it has met. Two are worth more than one,
 * but a crowd is no fountain: everybody after the second adds less and less.
 */
export const STEAL_CURVE: readonly number[] = [0, 1, 1.75, 2, 2.2, 2.35, 2.45, 2.5];
export const stealFor = (hits: number): number => STEAL_CURVE[Math.min(hits, STEAL_CURVE.length - 1)];
