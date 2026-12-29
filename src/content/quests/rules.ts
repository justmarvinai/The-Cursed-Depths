import type { Spot } from '../map.ts';
import type { QuestKind } from './types.ts';

/** Numbers of the sidequests. Reasons: docs/BALANCE.md */
export const QUEST = {
  /** How close somebody has to stand to talk, and when a talk is over. */
  talk: 2.4,
  leave: 4.6,
  /** A soul shows itself from here. */
  shows: 15,
  /** Seconds in which it goes home when everything is done. */
  goes: 3.2,
  /** Words stand there for this many seconds, and longer for every letter. */
  reads: { least: 1.6, letter: 0.055 },
  /** From here somebody says thank you, after this many seconds. */
  hears: 6.4,
  breath: 0.7,
  /** So many times further away nobody hears them any more, and after so many seconds they come. */
  further: 1.4,
  follows: 3,
} as const;

/** What a finished tale is worth. Gold and experience grow with the layer like everything else. */
export const REWARD: Readonly<
  Record<QuestKind, { xp: number; gold: number; shards: number; loot: 'chest' | 'rich' | null }>
> = {
  pickaxe: { xp: 20, gold: 0, shards: 0, loot: null },
  thief: { xp: 26, gold: 45, shards: 6, loot: null },
  lead: { xp: 30, gold: 40, shards: 6, loot: 'chest' },
  hold: { xp: 30, gold: 70, shards: 6, loot: 'chest' },
  search: { xp: 24, gold: 40, shards: 8, loot: 'chest' },
  lamps: { xp: 24, gold: 45, shards: 8, loot: 'chest' },
  melody: { xp: 22, gold: 30, shards: 12, loot: 'chest' },
  wager: { xp: 26, gold: 90, shards: 6, loot: null },
  letter: { xp: 24, gold: 60, shards: 10, loot: 'chest' },
  parts: { xp: 45, gold: 80, shards: 16, loot: 'rich' },
};

export const THIEF = {
  /** Comes out of the wall when the hero is this close to its place, and nobody fights. */
  wakes: 13,
  /** Appears this far behind the hero and creeps up. A little faster than somebody who walks. */
  behind: 9,
  creeps: 6.2,
  /** Seconds that he tries. Then he hides again for a while. */
  patience: 9,
  rests: 12,
  grabs: 0.95,
  /** Metres per second with the loot. The hero runs 5.4. Every hit and every rest makes him slower. */
  runs: 6.3,
  tires: 0.55,
  slowest: 4.6,
  /** In his hiding place he waits until the hero is this close. */
  flees: 7.5,
  /** Hits until he gives up, and seconds that each one stops him. */
  hits: 3,
  stops: 0.75,
  radius: 0.45,
  /** What he likes best. */
  gold: { share: 0.4, least: 25 },
  scraps: { share: 0.5, least: 6 },
} as const;

export const LEAD = {
  /** The way to the fire along the ground, in metres. */
  way: [34, 95],
  /** Follows in the footsteps of the hero, so far behind. */
  behind: 1.9,
  speed: 5.6,
  /** Waits if the hero is further away than this. */
  waits: 16,
  /** Does not go on while somebody fights within this distance. */
  fears: 9,
  /** At the fire. */
  home: 3.6,
  /** The curse does not like to let go: shares of the way at which somebody comes for the soul. */
  hunts: [0.3, 0.68],
  budget: (level: number): number => 4 + 0.75 * level,
  /** A mole finds something every so many metres, and digs it out in so many seconds. */
  digs: 13,
  dig: 1.1,
} as const;

export const HOLD = {
  radius: 4.3,
  /** Seconds that have to pass while the hero stands in the light. */
  time: 34,
  /** Outside it runs backwards this much faster or slower. */
  falls: 0.6,
  /** Seconds outside until everything starts again. */
  lost: 9,
  /** Share of the time at which each wave comes. */
  waves: [0.02, 0.27, 0.52, 0.76],
  budget: (level: number): number => 4 + 0.8 * level,
} as const;

export const SEARCH = { count: 3, reach: 1.5, hums: 9, apart: 20 } as const;

export const LAMPS = {
  count: 5,
  /** Walking past is enough. */
  reach: 1.7,
  /** Metres along the ground from one to the next. */
  gap: [9, 17],
  /** Seconds for a metre of the way, and to begin with. The hero needs 0.19 for a metre. */
  perMetre: 0.29,
  more: 4,
} as const;

export const MELODY = {
  /** Notes in each round. */
  rounds: [3, 4, 5],
  radius: 2.7,
  /** Seconds between two notes that are played to the hero, and before the first. */
  gap: 0.62,
  wait: 0.9,
  reach: 1.8,
  /** Half tones above the first one. Every mixture of these sounds well. */
  notes: [0, 4, 7, 12],
} as const;

/** Four voices in a half circle, and somebody in the middle of it. */
export const voices = (x: number, z: number): Spot[] =>
  MELODY.notes.map((_, i): Spot => {
    const a = ((i - 1.5) / 1.5) * 1.15;
    return [x + Math.sin(a) * MELODY.radius, z + 0.4 - Math.cos(a) * MELODY.radius];
  });

export const WAGER = {
  radius: 7,
  time: 40,
  kills: (level: number): number => 7 + Math.floor(level * 0.7),
  /** So many stand around at once. */
  most: 6,
  gap: 0.5,
} as const;

export const PARTS = {
  count: 3,
  reach: 1.6,
  /** Whoever takes a piece is not alone for long. */
  budget: (level: number): number => 4.5 + 0.8 * level,
} as const;

/** The strong one that carries the pickaxe of Runa. */
export const PICK = { size: 1.16, health: 2.4, budget: 4.2, away: 24 } as const;
