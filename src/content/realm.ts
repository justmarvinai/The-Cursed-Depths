import type { EnemyKind } from './enemies.ts';

/** Numbers of the open world. Reasons: docs/BALANCE.md */

export const PACK = {
  /** Enemies appear when the player comes this close, long before they are on screen. */
  wake: 27,
  /** Forgotten packs go back to sleep beyond this distance. */
  sleep: 36,
  /** They give up when the player is this far away from their home. */
  leash: 26,
  /** Metres they can see, in front and behind. */
  sight: 9,
  behind: 4.2,
  /** Full width of the view. */
  view: 3.6,
  /** Whoever notices the player calls everyone this close. */
  call: 8,
  /** Seconds between noticing the player and running. */
  startle: 0.45,
  /** Seconds without a way to the player until they give up. */
  lost: 5,
} as const;

/** Gold that enemies carry. Depth adds a share. */
export const GOLD = {
  enemy: { rat: 1, miner: 4, bat: 2, powder: 5, guard: 8, lantern: 8, foreman: 0 } satisfies Record<
    EnemyKind,
    number
  >,
  /** Chance that an enemy carries any. */
  chance: 0.55,
  elite: 6,
  perDepth: 0.12,
  /** Coins on the ground fly to the player from this close. */
  pull: 2.6,
  chest: [22, 34],
  rich: [70, 95],
  /** Share that is lost with every death. */
  lost: 0.25,
} as const;

export const CHEST = { reach: 1.7, open: 0.7, potion: 0.35 } as const;
export const CAMP = { reach: 2.3, safe: 9 } as const;
export const LEVER = { reach: 1.6, time: 0.6 } as const;
export const EXIT_REACH = 3;
export const GATE = { w: 2, d: 0.35, reach: 2.6 } as const;
export const CRACK = { w: 1.75, d: 0.6 } as const;
export const KEEPSAKE = { reach: 1.5, health: 5 } as const;
/** A grave seal that a boss has left behind. */
export const GRAVE_SEAL = { reach: 1.9, falls: 1.6 } as const;
export const AMBUSH = {
  /** Time to understand what is happening before the first enemy appears. */
  intro: 1.1,
  between: 1.2,
  gap: 0.25,
  most: 9,
} as const;

/** What gold buys at a camp. Prices of the steps, and what each step gives. */
export const UPGRADES = {
  blade: { price: [40, 80, 140, 220, 320], step: 0.06 },
  armour: { price: [40, 80, 140, 220, 320], step: 0.05 },
} as const;
export type Upgrade = keyof typeof UPGRADES;

/** Explored ground is remembered in squares of this size. */
export const FOG = { cell: 3, reach: 13 } as const;
