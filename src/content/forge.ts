/** Runa's smithy in the first level of each stage. What it costs: `gear.ts`. Reasons: docs/BALANCE.md */
export const FORGE = {
  /** Metres from the anvil at which it can be used. */
  reach: 2.3,
  /** Nobody follows the hero to her fire. */
  safe: 9,
  /** Metres from which the hammer can be heard. */
  heard: 17,
  /** Seconds between two blows of the hammer. */
  beat: 1.2,
  /** Seconds of hammering before it is done. */
  works: 1.9,
} as const;
