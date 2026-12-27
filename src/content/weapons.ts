import type { Rarity } from './items/types.ts';

const DEG = Math.PI / 180;

export type AttackWeight = 'light' | 'finisher' | 'heavy';

export interface AttackDef {
  id: string;
  weight: AttackWeight;
  /** Seconds. */
  windup: number;
  active: number;
  recovery: number;
  /** Share of the recovery after which the next attack may start. */
  chainAt: number;
  /** Share of the recovery after which walking cancels the rest. */
  moveAt: number;
  /** Share of the weapon's base damage. */
  damage: number;
  /** The blade sweeps from one angle to the other, relative to facing. */
  sweepFrom: number;
  sweepTo: number;
  reach: number;
  /** Metres stepped forward. Shortened automatically when a target is close. */
  lunge: number;
  /** Share of the running speed kept while attacking, so a fight never stops the player. */
  walk: number;
  knockback: number;
  poise: number;
  guardBreak: boolean;
  /** The blow shakes the ground: a circle in front of the player. Its centre is hit by the weapon itself. */
  impact?: { ahead: number; radius: number /** Share of the attack's damage. */; damage: number };
  /** The weapon leaves the hands and comes back. */
  throws?: { count: number; spread: number; range: number; speed: number };
  /** Copies of the weapons fly around the hero, so many times in a second. Each of them hits whoever it passes. */
  orbit?: { turns: number };
}

export type WeaponClass =
  'shortsword' | 'longsword' | 'greatsword' | 'daggers' | 'hammer' | 'twinhammers' | 'spear';
export const WEAPON_CLASSES: readonly WeaponClass[] = [
  'shortsword',
  'longsword',
  'greatsword',
  'daggers',
  'hammer',
  'twinhammers',
  'spear',
];

export interface WeaponDef {
  id: WeaponClass;
  /** Added to the chance of a critical hit. */
  crit?: number;
  /** Metres that the step forward leaves between the hero and the enemy. */
  keep?: number;
  baseDamage: number;
  comboReset: number;
  combo: readonly AttackDef[];
  heavy: AttackDef;
  /** Seconds after a heavy attack until the next one. Attack speed does not change it. */
  heavyCooldown: number;
  /** Seconds that the copies stay. The better the piece, the longer. The pause begins when they are gone. */
  orbits?: Readonly<Record<Rarity, number>>;
}

export const LONGSWORD: WeaponDef = {
  id: 'longsword',
  baseDamage: 8.5,
  heavyCooldown: 3.2,
  comboReset: 0.65,
  combo: [
    {
      id: 'slash',
      weight: 'light',
      windup: 0.09,
      active: 0.08,
      recovery: 0.17,
      chainAt: 0.35,
      moveAt: 0.7,
      damage: 1,
      sweepFrom: -68 * DEG,
      sweepTo: 62 * DEG,
      reach: 2.35,
      lunge: 0.55,
      walk: 0.8,
      knockback: 2.2,
      poise: 10,
      guardBreak: false,
    },
    {
      id: 'backslash',
      weight: 'light',
      windup: 0.1,
      active: 0.08,
      recovery: 0.19,
      chainAt: 0.35,
      moveAt: 0.7,
      damage: 1.1,
      sweepFrom: 62 * DEG,
      sweepTo: -58 * DEG,
      reach: 2.35,
      lunge: 0.55,
      walk: 0.8,
      knockback: 2.4,
      poise: 10,
      guardBreak: false,
    },
    {
      id: 'finisher',
      weight: 'finisher',
      windup: 0.17,
      active: 0.1,
      recovery: 0.3,
      chainAt: 0.7,
      moveAt: 0.75,
      damage: 1.7,
      sweepFrom: -85 * DEG,
      sweepTo: 70 * DEG,
      reach: 2.55,
      lunge: 0.95,
      walk: 0.68,
      knockback: 6,
      poise: 22,
      guardBreak: false,
    },
  ],
  heavy: {
    id: 'heavy',
    weight: 'heavy',
    windup: 0.38,
    active: 0.12,
    recovery: 0.36,
    chainAt: 0.75,
    moveAt: 0.8,
    damage: 2.1,
    sweepFrom: -115 * DEG,
    sweepTo: 105 * DEG,
    reach: 2.75,
    lunge: 0.9,
    walk: 0.55,
    knockback: 10,
    poise: 60,
    guardBreak: true,
  },
};

const light = (id: string, more: Partial<AttackDef>): AttackDef => ({
  id,
  weight: 'light',
  windup: 0.09,
  active: 0.08,
  recovery: 0.17,
  chainAt: 0.35,
  moveAt: 0.7,
  damage: 1,
  sweepFrom: -60 * DEG,
  sweepTo: 60 * DEG,
  reach: 2.3,
  lunge: 0.5,
  walk: 0.8,
  knockback: 2.2,
  poise: 10,
  guardBreak: false,
  ...more,
});
const last = (id: string, more: Partial<AttackDef>): AttackDef =>
  light(id, { weight: 'finisher', chainAt: 0.7, moveAt: 0.75, knockback: 6, poise: 22, walk: 0.68, ...more });
const strong = (id: string, more: Partial<AttackDef>): AttackDef =>
  light(id, {
    weight: 'heavy',
    chainAt: 0.75,
    moveAt: 0.8,
    knockback: 10,
    poise: 60,
    walk: 0.55,
    guardBreak: true,
    ...more,
  });

/** Quick and close. The heavy attack is a leap that ends behind the enemy's guard. */
export const SHORTSWORD: WeaponDef = {
  id: 'shortsword',
  baseDamage: 6.8,
  heavyCooldown: 2.6,
  comboReset: 0.6,
  combo: [
    light('short1', {
      windup: 0.07,
      active: 0.07,
      recovery: 0.13,
      sweepFrom: -55 * DEG,
      sweepTo: 50 * DEG,
      reach: 2.1,
      walk: 0.88,
    }),
    light('short2', {
      windup: 0.07,
      active: 0.07,
      recovery: 0.13,
      sweepFrom: 52 * DEG,
      sweepTo: -50 * DEG,
      reach: 2.1,
      walk: 0.88,
    }),
    light('short3', {
      windup: 0.08,
      active: 0.07,
      recovery: 0.14,
      damage: 1.1,
      sweepFrom: -22 * DEG,
      sweepTo: 22 * DEG,
      reach: 2.25,
      lunge: 0.8,
      walk: 0.88,
    }),
    last('short4', {
      windup: 0.12,
      active: 0.08,
      recovery: 0.25,
      damage: 1.7,
      sweepFrom: 75 * DEG,
      sweepTo: -75 * DEG,
      reach: 2.2,
      lunge: 0.7,
      walk: 0.78,
    }),
  ],
  heavy: strong('shortHeavy', {
    windup: 0.22,
    active: 0.16,
    recovery: 0.3,
    damage: 2,
    sweepFrom: -28 * DEG,
    sweepTo: 28 * DEG,
    reach: 2.1,
    lunge: 2.7,
    walk: 0.5,
    knockback: 7,
  }),
};

/** Slow, but one swing meets everyone. Hard to interrupt with it, easy to be caught by. */
export const GREATSWORD: WeaponDef = {
  id: 'greatsword',
  keep: 0.8,
  baseDamage: 15.3,
  heavyCooldown: 4.2,
  comboReset: 0.85,
  combo: [
    light('great1', {
      windup: 0.24,
      active: 0.12,
      recovery: 0.32,
      chainAt: 0.4,
      sweepFrom: -105 * DEG,
      sweepTo: 95 * DEG,
      reach: 3.05,
      lunge: 0.7,
      walk: 0.62,
      knockback: 4.5,
      poise: 26,
    }),
    last('great2', {
      windup: 0.3,
      active: 0.13,
      recovery: 0.42,
      damage: 1.5,
      sweepFrom: 110 * DEG,
      sweepTo: -100 * DEG,
      reach: 3.15,
      lunge: 1,
      walk: 0.55,
      knockback: 8,
      poise: 45,
    }),
  ],
  heavy: strong('greatHeavy', {
    windup: 0.55,
    active: 0.2,
    recovery: 0.48,
    damage: 2.4,
    sweepFrom: -170 * DEG,
    sweepTo: 170 * DEG,
    reach: 3.25,
    lunge: 1.1,
    walk: 0.45,
    knockback: 12,
    poise: 90,
  }),
};

/** Fastest of all, and the shortest. The heavy attack throws both blades. */
export const DAGGERS: WeaponDef = {
  id: 'daggers',
  baseDamage: 5.3,
  crit: 0.1,
  heavyCooldown: 3.4,
  comboReset: 0.5,
  combo: [
    light('dagger1', {
      windup: 0.05,
      active: 0.06,
      recovery: 0.1,
      sweepFrom: -50 * DEG,
      sweepTo: 40 * DEG,
      reach: 1.7,
      walk: 0.95,
      knockback: 1.2,
      poise: 6,
    }),
    light('dagger2', {
      windup: 0.05,
      active: 0.06,
      recovery: 0.1,
      sweepFrom: 50 * DEG,
      sweepTo: -40 * DEG,
      reach: 1.7,
      walk: 0.95,
      knockback: 1.2,
      poise: 6,
    }),
    light('dagger3', {
      windup: 0.05,
      active: 0.06,
      recovery: 0.1,
      sweepFrom: -45 * DEG,
      sweepTo: 45 * DEG,
      reach: 1.75,
      walk: 0.95,
      knockback: 1.2,
      poise: 6,
    }),
    light('dagger4', {
      windup: 0.05,
      active: 0.06,
      recovery: 0.11,
      damage: 1.1,
      sweepFrom: 45 * DEG,
      sweepTo: -45 * DEG,
      reach: 1.75,
      walk: 0.95,
      knockback: 1.4,
      poise: 6,
    }),
    last('dagger5', {
      windup: 0.11,
      active: 0.08,
      recovery: 0.22,
      damage: 2,
      sweepFrom: -80 * DEG,
      sweepTo: 80 * DEG,
      reach: 1.9,
      lunge: 0.9,
      walk: 0.85,
      knockback: 4.5,
      poise: 16,
    }),
  ],
  heavy: strong('daggerHeavy', {
    windup: 0.2,
    active: 0.08,
    recovery: 0.34,
    damage: 1.65,
    sweepFrom: -40 * DEG,
    sweepTo: 40 * DEG,
    reach: 1.5,
    lunge: 0,
    walk: 0.7,
    knockback: 5,
    poise: 45,
    throws: { count: 2, spread: 0.1, range: 8.5, speed: 21 },
  }),
};

/** The ground shakes. Nothing breaks a guard better. */
export const HAMMER: WeaponDef = {
  id: 'hammer',
  baseDamage: 19.5,
  heavyCooldown: 4.6,
  comboReset: 0.9,
  combo: [
    light('hammer1', {
      windup: 0.28,
      active: 0.1,
      recovery: 0.34,
      chainAt: 0.45,
      sweepFrom: -70 * DEG,
      sweepTo: 60 * DEG,
      reach: 2.25,
      lunge: 0.6,
      walk: 0.6,
      knockback: 5.5,
      poise: 32,
    }),
    last('hammer2', {
      windup: 0.36,
      active: 0.1,
      recovery: 0.46,
      damage: 1.4,
      sweepFrom: -26 * DEG,
      sweepTo: 26 * DEG,
      reach: 2.3,
      lunge: 0.8,
      walk: 0.5,
      knockback: 7,
      poise: 50,
      impact: { ahead: 1.6, radius: 1.8, damage: 0.55 },
    }),
  ],
  heavy: strong('hammerHeavy', {
    windup: 0.62,
    active: 0.12,
    recovery: 0.55,
    damage: 2.3,
    sweepFrom: -30 * DEG,
    sweepTo: 30 * DEG,
    reach: 2.4,
    lunge: 1.2,
    walk: 0.4,
    knockback: 13,
    poise: 120,
    impact: { ahead: 1.7, radius: 3.1, damage: 0.6 },
  }),
};

/** The copies of the twin hammers: metres from the hero, metres above the ground, and seconds until they are there. */
export const HAMMER_ORBIT = { radius: 1.75, height: 1.05, flies: 0.24 } as const;

/** A hammer in each hand: quicker than a greatsword, heavier than any small blade. */
export const TWIN_HAMMERS: WeaponDef = {
  id: 'twinhammers',
  baseDamage: 11.8,
  heavyCooldown: 6,
  orbits: { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 },
  comboReset: 0.75,
  combo: [
    light('twin1', {
      windup: 0.16,
      active: 0.09,
      recovery: 0.22,
      chainAt: 0.4,
      sweepFrom: -72 * DEG,
      sweepTo: 48 * DEG,
      reach: 2,
      lunge: 0.55,
      walk: 0.76,
      knockback: 3,
      poise: 15,
    }),
    light('twin2', {
      windup: 0.16,
      active: 0.09,
      recovery: 0.22,
      chainAt: 0.4,
      sweepFrom: 72 * DEG,
      sweepTo: -48 * DEG,
      reach: 2,
      lunge: 0.55,
      walk: 0.76,
      knockback: 3,
      poise: 15,
    }),
    light('twin3', {
      windup: 0.17,
      active: 0.09,
      recovery: 0.23,
      chainAt: 0.4,
      damage: 1.15,
      sweepFrom: -60 * DEG,
      sweepTo: 60 * DEG,
      reach: 2.05,
      lunge: 0.6,
      walk: 0.72,
      knockback: 3.4,
      poise: 18,
    }),
    last('twin4', {
      windup: 0.26,
      active: 0.09,
      recovery: 0.36,
      damage: 1.7,
      sweepFrom: -34 * DEG,
      sweepTo: 34 * DEG,
      reach: 2.1,
      lunge: 0.85,
      walk: 0.6,
      knockback: 6.5,
      poise: 34,
      impact: { ahead: 1.35, radius: 1.5, damage: 0.4 },
    }),
  ],
  // The hands are free again at once. What the copies touch counts as a small part of a blow.
  heavy: strong('twinCall', {
    windup: 0.24,
    active: 0.08,
    recovery: 0.26,
    chainAt: 0.45,
    moveAt: 0.45,
    damage: 0.26,
    sweepFrom: -180 * DEG,
    sweepTo: 180 * DEG,
    reach: 2.35,
    lunge: 0,
    walk: 0.8,
    // Whoever is touched should stay within reach.
    knockback: 0.6,
    poise: 8,
    orbit: { turns: 1.5 },
  }),
};

/** Keeps everything at a distance. Narrow thrusts need good aim, the heavy attack clears a circle. */
export const SPEAR: WeaponDef = {
  id: 'spear',
  keep: 1.7,
  baseDamage: 8.5,
  heavyCooldown: 3.4,
  comboReset: 0.65,
  combo: [
    light('spear1', {
      windup: 0.11,
      active: 0.07,
      recovery: 0.18,
      sweepFrom: -11 * DEG,
      sweepTo: 11 * DEG,
      reach: 3.4,
      lunge: 0.35,
    }),
    light('spear2', {
      windup: 0.1,
      active: 0.07,
      recovery: 0.18,
      sweepFrom: 11 * DEG,
      sweepTo: -11 * DEG,
      reach: 3.4,
      lunge: 0.35,
    }),
    last('spear3', {
      windup: 0.18,
      active: 0.09,
      recovery: 0.3,
      damage: 1.9,
      sweepFrom: -13 * DEG,
      sweepTo: 13 * DEG,
      reach: 3.9,
      lunge: 1,
    }),
  ],
  heavy: strong('spearHeavy', {
    windup: 0.36,
    active: 0.18,
    recovery: 0.36,
    damage: 1.9,
    sweepFrom: -178 * DEG,
    sweepTo: 178 * DEG,
    reach: 3.2,
    lunge: 0.3,
    knockback: 9,
  }),
};

export const WEAPONS: Readonly<Record<WeaponClass, WeaponDef>> = {
  shortsword: SHORTSWORD,
  longsword: LONGSWORD,
  greatsword: GREATSWORD,
  daggers: DAGGERS,
  hammer: HAMMER,
  twinhammers: TWIN_HAMMERS,
  spear: SPEAR,
};

/**
 * What each class does besides damage. A basic blow no longer stops anybody but the smallest, so every weapon
 * needs its own way through a crowd. Bosses feel `boss` of it.
 */
export const EDGE = {
  boss: 0.5,
  /** Walks and turns slower, and takes longer for its own blows. */
  shortsword: { id: 'slow', pace: 0.68, attack: 0.82, lasts: 2.2 },
  /** Wounds that go on bleeding: share of a normal hit per second for each of them. */
  longsword: { id: 'bleed', each: 0.12, wounds: 3, lasts: 4, tick: 0.5 },
  /** Whoever has less than this share of its life left after a blow falls at once. Never a boss. */
  greatsword: { id: 'fell', below: 0.18, elite: 0.09 },
  /** Share of the hero's own health for each blow that draws blood. Others in the same swing count less. */
  daggers: { id: 'leech', light: 0.0025, last: 0.008, others: 0.4 },
  /** Takes more from everybody. */
  hammer: { id: 'sunder', more: 0.16, lasts: 5 },
  /** Its own blows are weaker. */
  twinhammers: { id: 'weaken', less: 0.2, lasts: 4 },
  /** The point of the spear, from this share of its reach on. */
  spear: { id: 'point', from: 0.6, damage: 0.35 },
} as const;
export type EdgeId = (typeof EDGE)[WeaponClass]['id'];

/** One in each hand. */
export const isPair = (id: WeaponClass | undefined): boolean => id === 'daggers' || id === 'twinhammers';
