import type { PropKind } from './rooms/types.ts';

/** Things in the levels that answer when somebody touches them. Reasons for the numbers: docs/BALANCE.md */
export const BLESSINGS = ['hammer', 'wind', 'stone', 'vein', 'hearth'] as const;
export type BlessingId = (typeof BLESSINGS)[number];

/** What a small altar gives, once. */
export const BLESSING = {
  hammer: { time: 50, damage: 0.25 },
  wind: { time: 50, pace: 0.18, dash: 0.5 },
  /** Blows that do nothing. */
  stone: { time: 90, holds: 3 },
  /** Gold is worth twice as much, and some enemies carry a gem. */
  vein: { time: 80, gold: 1, shard: 0.2 },
  /** Whole at once, and a share of the health every second. */
  hearth: { time: 24, heals: 0.02 },
} as const satisfies Record<BlessingId, { time: number; [more: string]: number }>;

export const SHRINE = { reach: 2.1, solid: 0.55, chance: 0.55 } as const;

export type WishId = 'nothing' | 'gold' | 'gems' | 'heals' | 'blesses' | 'guests';
/** Somebody throws gold into the water, and something happens. Sometimes. */
export const WELL = {
  reach: 2.1,
  solid: 0.95,
  chance: 0.34,
  wishes: 3,
  /** Gold, worth more in every layer like everything else. */
  price: 24,
  /** Seconds until the coin meets the water. */
  falls: 1.1,
  odds: { nothing: 26, gold: 17, gems: 20, heals: 15, blesses: 12, guests: 10 } satisfies Record<
    WishId,
    number
  >,
  /** So many times the price comes back. */
  back: 3,
  shards: [3, 5],
  /** Whoever climbs out of the well was not asked for. */
  budget: (level: number): number => 3 + 0.5 * level,
} as const;

/** The alarm of the last shift. Everybody who hears it from close by stands still for a moment. */
export const GONG = {
  solid: 0.5,
  chance: 0.42,
  /** Metres around it in which enemies are dazed, and in which they wake up. */
  dazes: 8.5,
  wakes: 13,
  seconds: 2.2,
  /** Seconds until it can ring like this again. */
  rests: 22,
} as const;

/** What a crystal is made of, and how it sings. */
export type Voice = 'curse' | 'ice' | 'ember' | 'shard' | 'bloom';
export const CHIMES: Partial<Record<PropKind, { voice: Voice; reach: number }>> = {
  crystals: { voice: 'curse', reach: 0.6 },
  frostCrystals: { voice: 'ice', reach: 0.6 },
  lavaEmber: { voice: 'ember', reach: 0.5 },
  jungleBloom: { voice: 'bloom', reach: 0.5 },
  jungleLantern: { voice: 'bloom', reach: 0.5 },
  tombShardsA: { voice: 'shard', reach: 0.6 },
  tombShardsB: { voice: 'shard', reach: 0.6 },
};
export const CHIME = {
  /** Others that stand as close as this answer. Metres per second of the sound, and how much quieter they are. */
  hears: 9.5,
  speed: 15,
  quieter: 0.62,
  least: 0.14,
  /** Seconds until the same one can sing again. */
  rests: 1.6,
  /** Half tones that sound well in any mixture. */
  notes: [0, 2, 4, 7, 9, 12, 14, 16],
} as const;

/** One small animal for each stage, by the look of its layer. Nobody can hurt them. */
export const CRITTERS = ['mouse', 'hare', 'newt', 'frog', 'beetle'] as const;
export type CritterKind = (typeof CRITTERS)[number];
export const CRITTER = {
  /** Holes in the rock per level, and how many live in each. */
  holes: [8, 11],
  family: [1, 3],
  /** Metres from which they notice the hero, and somebody who fights. */
  sees: 3.4,
  hears: 6,
  /** Metres per second, and for how many seconds they run before they slip into a crack. */
  runs: { mouse: 5.8, hare: 7, newt: 4.6, frog: 4.4, beetle: 3.6 } satisfies Record<CritterKind, number>,
  hides: 1.5,
  /** Seconds until they dare to come out again, and only if nobody is so close. */
  shy: 26,
  far: 15,
} as const;
