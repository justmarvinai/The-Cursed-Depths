/** Numbers of the levels. Reasons: docs/BALANCE.md */

/** Levels in one layer. The last one belongs to the boss. */
export const LEVELS = 10;

export const LEVEL = {
  /** How many of the caves from level 3 on have a treasure chamber behind bars, at least. */
  vaults: 0.6,
  /** Caves in one level, the handmade ones included. */
  cells: (level: number): number => (level < 3 ? 5 : 6),
  /** Tunnels between the beginning and the door, at least. */
  apart: (level: number): number => (level < 3 ? 2 : 3),
  /** Strong ones that keep the door shut, those with a name included. One of them always stands in front of it. */
  strong: (level: number): number => (level < 2 ? 2 : level < 4 ? 3 : level < 7 ? 4 : 5),
  /** What a group in a cave costs. There are many of them, and they get more with every level. */
  budget: (level: number): number => 4.9 + 0.05 * level,
  /** Levels made of chambers have fewer groups, so each of them is larger. */
  chamber: (level: number): number => 7.4 + 0.42 * level,
  /** Share of that for the company of a strong one. The strong one itself comes on top. */
  escort: 0.7,
  /** Groups in one cave, and in a handmade place that visits this level. */
  packs: 2,
  guests: 2,
  /** Nobody walks farther than this along the ground without meeting somebody. */
  reach: (level: number): number => 17 - 0.4 * level,
  /** Around the beginning, a fire and the trader nobody lives this close. */
  calm: 15,
  /** Share of the budget for a group that only fills a corner, and how many of them there can be. */
  few: [0.45, 0.8],
  most: 24,
  /**
   * Smaller groups in between, since 0.11.4. Nobody walks farther than `reach` without meeting one of them, they
   * keep `calm` metres away from every fire, `aside` metres even behind a wall, and `few` is their share of the
   * usual budget.
   */
  prowlers: {
    reach: 11,
    calm: 12.5,
    aside: 8,
    few: [0.32, 0.6],
    most: 30,
  },
  /** Cracked pillars in one cell. */
  pillars: [1, 3],
  /** Every so many levels the trader waits behind the door. */
  trader: 2,
} as const;
