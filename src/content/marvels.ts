import type { PropKind } from './rooms/types.ts';

/** What only one stage has. The reasons for the numbers: docs/BALANCE.md */
export const MARVELS = ['gas', 'bud', 'ice', 'basin', 'mirror'] as const;
export type MarvelKind = (typeof MARVELS)[number];

/** By the look of a stage: mine, frost, lava, jungle, tombs. */
export const MARVEL_OF: Readonly<Record<number, MarvelKind>> = {
  1: 'gas',
  2: 'ice',
  3: 'basin',
  4: 'bud',
  5: 'mirror',
};
/** What the last levels of a stage already have from the one below. Nobody explains it there. */
export const OMEN_OF: Readonly<Record<number, MarvelKind>> = { 1: 'bud', 4: 'ice', 2: 'basin', 3: 'mirror' };
export const OMEN_FROM = 8;

/** How many of them a level has: in caves, and in levels with a task of their own. */
export const MARVEL_COUNT: Readonly<Record<MarvelKind, { caves: readonly [number, number]; task: number }>> =
  {
    gas: { caves: [2, 3], task: 1 },
    bud: { caves: [3, 5], task: 2 },
    ice: { caves: [2, 3], task: 1 },
    basin: { caves: [1, 2], task: 1 },
    mirror: { caves: [1, 2], task: 1 },
  };

/** The part that stands still. */
export const MARVEL_PROPS: Readonly<Partial<Record<MarvelKind, PropKind>>> = {
  gas: 'workCanary',
  basin: 'lavaBasin',
  mirror: 'tombMirror',
};

/** Firedamp: a cave holds its breath. One spark, and everything in it flies apart. */
export const GAS = {
  radius: [3.5, 4.4],
  /** Seconds from the spark to the bang: enough for a dash and a few steps. */
  fuse: 1.05,
  /** Shares of all health. */
  enemy: 0.55,
  elite: 0.22,
  player: 0.29,
  /** Share that is left at the edge. */
  rim: 0.65,
  knockback: 13,
  /** Seconds until it has seeped out of the rock again. */
  rests: 38,
} as const;

export const BUDS = ['thorns', 'nectar', 'sleep'] as const;
export type BudKind = (typeof BUDS)[number];
/** Blood blossoms: closed until somebody feeds them. */
export const BUD = {
  reach: 1.9,
  /** Share of the hero's health that it drinks, and below which nobody gives more. */
  costs: 0.07,
  least: 0.16,
  opens: 0.7,
  /** Shoots at the nearest enemy. */
  thorns: { lasts: 16, every: 0.42, range: 9.5, damage: 6.5, flies: 0.16, rests: 40 },
  /** Heals whoever stands close to it, once. */
  nectar: { lasts: 9, radius: 2.7, heals: 0.032, rests: Number.POSITIVE_INFINITY },
  /** Puts everybody to sleep, for a while. */
  sleep: { lasts: 1.4, radius: 6.5, seconds: 4.2, elite: 2, rests: 46 },
} as const;

/** Thin ice over black water. */
export const THIN_ICE = {
  radius: [2.5, 3.3],
  /** Seconds between the crack and the water. */
  cracks: 0.8,
  /** Shares of all health. The cold does the rest. */
  enemy: 0.4,
  elite: 0.14,
  player: 0.13,
  chill: 0.55,
  knockback: 5,
  /** Seconds in which the water is open, and how much colder everybody gets in it each second. */
  open: 9,
  bites: 0.2,
  /** Until it carries somebody again. */
  closes: 3,
} as const;

/** A basin of white-hot iron. Whoever holds the blade in it burns everything, and a little of themselves. */
export const BASIN = {
  reach: 2,
  lasts: 17,
  damage: 0.22,
  /** Share of the hero's health for each second, and where it stops. */
  costs: 0.009,
  least: 0.2,
  rests: 34,
} as const;

/** A black mirror. Behind it the living see nothing. */
export const MIRROR = {
  reach: 2.1,
  lasts: 16,
  pace: 0.14,
  /** The first blow after it. */
  strike: 1.2,
  /** Lost souls that only wait there, and what each of them gives. */
  souls: 6,
  near: 4,
  far: 13,
  takes: 1.25,
  heals: 0.03,
  shards: 3,
  gold: 60,
  rests: 45,
} as const;
