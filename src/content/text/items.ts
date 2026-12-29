import type { Attribute } from '../progress.ts';
import type { WeaponClass } from '../weapons.ts';

/** Words about weapons, levels and the trader. Classes, armour and powers: `hero.ts` */
export const ITEM_TEXT = {
  base: {
    longsword: 'Longsword',
    greatsword: 'Greatsword',
    daggers: 'Twin Daggers',
    hammer: 'War Hammer',
    twinhammers: 'Twin Hammers',
    spear: 'Spear',
  } satisfies Record<WeaponClass, string>,
  /** How a weapon feels, in one line. */
  style: {
    longsword: 'Even in everything. Three blows, wide enough for a small group.',
    greatsword: 'Slow, with the widest blows of all. Staggers almost everybody.',
    daggers: 'Fastest and shortest. The heavy attack throws both blades.',
    hammer: 'Slow. The ground shakes, and shields break.',
    twinhammers:
      'One in each hand. The heavy attack calls copies of light that circle around you, longer with every new pair. The same key calls them back early.',
    spear: 'Long, narrow thrusts. The heavy attack sweeps a full circle.',
  } satisfies Record<WeaponClass, string>,
  orbits: (seconds: number) => `Circles for ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`,
  inventory: 'Equipment',
  character: 'Character',
  charLevel: (level: number): string => `Level ${level}`,
  levelUp: 'You grow stronger',
  levelUpHint: (points: number, key: string): string =>
    `${points === 1 ? '1 point' : `${points} points`} to spend, press ${key}`,
  xp: (xp: number, needed: number): string => `${xp} of ${needed} experience`,
  attributes: 'Attributes',
  points: (n: number): string => (n === 1 ? '1 point to spend' : `${n} points to spend`),
  attribute: {
    strength: { name: 'Strength', effect: '+3% damage' },
    vitality: { name: 'Vitality', effect: '+5% health' },
    agility: { name: 'Agility', effect: '+0.8% movement speed' },
    dexterity: { name: 'Dexterity', effect: '+0.6% critical chance' },
    resistance: { name: 'Resistance', effect: '0.6% less damage taken' },
  } satisfies Record<Attribute, { name: string; effect: string }>,
  sheet: {
    hit: 'Damage per hit',
    perSecond: 'Damage per second',
    attackSpeed: 'Attack speed',
    critChance: 'Critical chance',
    critDamage: 'Critical damage',
    health: 'Health',
    armour: 'Armour',
    reduction: 'Damage held off',
    moveSpeed: 'Movement speed',
    steal: 'Life steal',
    dash: 'Dash every',
    seconds: (s: number): string => `${s.toFixed(1)} s`,
  },
  forget: 'Take all points back',
  forgetHint: 'Only next to a burning fire',
  turn: 'Drag to turn',

  trader: {
    title: 'The Trader',
    greetings: [
      '“You are not dead. Good. The dead haggle badly.”',
      '“How I got in? The mole knows. I only follow.”',
      '“Scraps, cores, potions. And a hat. You look like somebody who needs a hat.”',
      '“Swords? No more swords. Everybody has one. Nobody has a hen.”',
      '“Fair prices. The other shops down here have closed.”',
      '“Do not feed the mole. It bites, then it sulks.”',
    ],
    goods: 'On the cart',
    wears: 'Things nobody needs',
    scraps: (n: number): string => `${n} scraps`,
    core: 'A core',
    potion: 'Healing potion',
    potionFull: 'You carry all you can',
    owned: 'Yours already',
    left: (n: number): string => `${n} left`,
    none: 'Sold out',
    tooPoor: 'Not enough gold',
    leave: 'Goodbye',
  },
} as const;
