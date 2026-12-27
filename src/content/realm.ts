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
  /** Metres beyond its home at which somebody without a way back digs itself in and comes up there again. */
  astray: 2.5,
} as const;

/**
 * The stages from top to bottom. Since 0.11.5 the jungle comes right behind the mine. Nothing else in the code
 * counts on a number: whoever means the jungle writes `STAGE.jungle`.
 */
export const STAGE = { mine: 1, jungle: 2, frost: 3, lava: 4, tombs: 5, origin: 6 } as const;
/** How many layers can be played so far. */
export const LAYERS = 6;
/** Every layer above the last one hides a seal, and the last one has a place for each of them. */
export const SEAL_COUNT = LAYERS - 1;

/** How crowded the depths are. */
export const HORDE = {
  /** All groups of the map are this much bigger. Grows with the depth. */
  crowd: (depth: number): number => 1.95 + 0.045 * depth,
  /** Special fights grow less: there nobody can walk away. */
  waves: (depth: number): number => 1.42 + 0.025 * depth,
  /** Kinds that cost this much never become more in a crowd. A wall of shields is no fun, however large the hall. */
  heavy: 3.5,
  /** Only so many stand around. The others lie in the ground below. */
  standing: 11,
  /** Reinforcements come when this share of those who stood around is left. */
  refill: 0.5,
  /** How many climb out at once, seconds until the next, and the most that fight at a time. */
  group: 5,
  gap: 2,
  most: 18,
  /** Metres around the player where they come up. */
  near: 4.2,
  far: 7.5,
} as const;

/** Gold that enemies carry. Depth adds a share. */
export const GOLD = {
  /** Chance that an enemy carries any. */
  chance: 0.17,
  elite: 5,
  champion: 18,
  perDepth: 0.12,
  /** What everything is worth in each layer. */
  layer: [0.45, 1, 1.5, 2, 2.5, 3],
  /** Coins on the ground fly to the player from this close. */
  pull: 2.6,
  chest: [22, 34],
  rich: [70, 95],
  /** For the whole task of a special level, a share with every step. Fewer enemies live there to take it from. */
  trial: 320,
  /** Share that is lost with every death. */
  lost: 0.25,
} as const;

export const CHEST = { reach: 1.7, open: 0.7, potion: 0.07, richPotion: 0.3 } as const;
export const CAMP = { reach: 2.3, safe: 9 } as const;
export const LEVER = { reach: 1.6, time: 0.6 } as const;
export const EXIT_REACH = 3;
/** The door to the next level: half its width and depth, how close somebody has to stand, and the seconds it takes. */
export const DOOR = { w: 2.3, d: 0.4, reach: 2.7, opens: 1.1 } as const;
/** The way out of the dark behind a door: metres before and after it, and seconds. */
export const ENTRANCE = { behind: 1, ahead: 3.2, most: 1.8, shuts: 0.7 } as const;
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
  most: 13,
} as const;

export const STEPS = 5;
/** Costs of a step: 40 gold for the first step, 300 for the fifth, 2240 for number 25. */
const stepPrice = (step: number): number => Math.round((40 * step ** 1.25) / 10) * 10;
/** What gold buys at a camp: what each step gives in each layer, and the prices. Every layer adds five steps. */
const GAINS = {
  blade: [0.06, 0.06, 0.06, 0.06, 0.06, 0.06],
  armour: [0.05, 0.025, 0.02, 0.015, 0.012, 0.01],
} as const;
const upgrade = (step: readonly number[]) => ({
  step,
  price: Array.from({ length: step.length * STEPS }, (_, i) => stepPrice(i + 1)),
});
export const UPGRADES = { blade: upgrade(GAINS.blade), armour: upgrade(GAINS.armour) };
export type Upgrade = keyof typeof UPGRADES;
/** What so many steps give together. */
export const upgradeGain = (upgrade: Upgrade, steps: number): number =>
  UPGRADES[upgrade].step.reduce<number>(
    (sum, gain, i) => sum + gain * Math.max(0, Math.min(STEPS, steps - i * STEPS)),
    0,
  );

/** Explored ground is remembered in squares of this size. */
export const FOG = { cell: 3, reach: 13 } as const;
