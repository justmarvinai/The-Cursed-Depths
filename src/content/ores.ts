/** Gems in the rock, and what they are good for. Reasons: docs/BALANCE.md */
export const ORE = {
  /** Veins in one level, one more in the deeper half. */
  count: [3, 4],
  /** Metres of detour that make a corner a dead end, and metres between two veins. */
  aside: 24,
  apart: 14,
  /** Shards in one vein, and the blows it takes. */
  shards: [4, 6],
  blows: 3,
  reach: 1.9,
  /** Seconds of one blow, and the moment in it at which the pickaxe meets the rock. */
  swing: 0.62,
  hit: 0.34,
} as const;
