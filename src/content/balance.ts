/** Every tunable number of the shared rules. Reasons and history: docs/BALANCE.md */

/** Levels of one stage. The last one belongs to the boss. */
const FLOORS = 10;
/** Everything ends in the last chamber. It is harder than any boss before it. */
const LAST = { layer: 6, danger: 15 } as const;

/**
 * How hard a level is meant to be. The first stage goes from 1 to 9 and its boss is a 10, the second one from 2 to
 * 10, the third one from 3 to 11, and so on. Every new stage begins with a short rest.
 */
export const dangerOf = (layer: number, floor: number): number =>
  layer >= LAST.layer ? LAST.danger : layer + Math.max(1, Math.min(FLOORS, floor)) - 1;

/**
 * How much a hero has grown since the first step, with the gear and the level that people have when they come here:
 * at the first and at the last level of each stage. A test compares it with real heroes of all classes.
 */
export const GROWTH = {
  strength: [
    [1, 1.43],
    [2.09, 2.93],
    [3.65, 5.02],
    [6.3, 8.52],
    [10.6, 14.5],
    [14.5, 14.5],
  ],
  toughness: [
    [1, 1.9],
    [2.64, 3.75],
    [4.48, 5.4],
    [6.29, 7.26],
    [8.18, 9.54],
    [9.54, 9.54],
  ],
} as const;

/**
 * What enemies are on top of that. Danger 1 is a fair fight that forgives a lot. With every step they last longer
 * and hit harder, however good the gear is.
 */
export const DANGER = {
  health: (danger: number): number => 1.15 + 0.13 * (danger - 1),
  damage: (danger: number): number => 1.1 + 0.07 * (danger - 1),
  /**
   * What the numbers do not know, measured with travellers of all classes. Those of the jungle heal, hide and
   * poison, so there they hit a little less. Those of the ice only stand in the way, and heroes have more powers
   * with every stage.
   */
  kinds: { health: [1, 0.95, 1.12, 1.05, 1.05, 1], damage: [1, 0.9, 1.2, 1.08, 1.04, 1] },
} as const;

const grown = (what: keyof typeof GROWTH, layer: number, floor: number): number => {
  const [from, to] = GROWTH[what][layer - 1] ?? GROWTH[what][GROWTH[what].length - 1];
  return from + ((to - from) * (floor - 1)) / (FLOORS - 1);
};
export const enemyHealthScale = (layer: number, floor: number): number =>
  grown('strength', layer, floor) *
  DANGER.health(dangerOf(layer, floor)) *
  (DANGER.kinds.health[layer - 1] ?? 1);
export const enemyDamageScale = (layer: number, floor: number): number =>
  grown('toughness', layer, floor) *
  DANGER.damage(dangerOf(layer, floor)) *
  (DANGER.kinds.damage[layer - 1] ?? 1);

export const PLAYER = {
  radius: 0.42,
  maxHealth: 100,
  runSpeed: 5.2,
  /** Seconds to reach full speed. Short on purpose: input must feel instant. */
  accelTime: 0.06,
  stopTime: 0.08,
  turnRate: 22,
  /** Damage rolls vary by this share in both directions. */
  damageSpread: 0.12,
  critChance: 0.05,
  critDamage: 1.6,
  /** A press this early still counts once the action becomes possible. */
  bufferTime: 0.15,
  /** Pause after a heavy attack that a blow has broken off before it could land. */
  brokenHeavy: 0.8,
  mercyTime: 0.5,
  heavyStagger: 0.28,
} as const;

/** A hero who was pushed into a gap between things and cannot get out steps back to open ground. */
export const WEDGED = {
  /** Seconds of trying in vain. */
  after: 0.7,
  /** Less than this, in metres, counts as not getting anywhere. */
  moves: 0.15,
  /** Ground with this much room around it is open. */
  open: 0.7,
} as const;

export const DASH = {
  distance: 2.5,
  duration: 0.2,
  invulnerable: 0.15,
  cooldown: 1.2,
} as const;

export const HIT_STOP = {
  light: 0.04,
  finisher: 0.065,
  heavy: 0.09,
  playerHurt: 0.07,
  eliteKill: 0.14,
} as const;

export const TOKENS = {
  /** How many may attack at the same time, up to this danger. Throwers have their own share. */
  melee: [
    [3, 3],
    [8, 4],
    [12, 5],
    [99, 6],
  ],
  ranged: [
    [3, 2],
    [9, 3],
    [99, 4],
  ],
  /** Two enemies never start their attacks closer together than this. */
  minGap: 0.2,
} as const;

/** Endless practice waves. Milestone 3 replaces this with real floors. */
export const WAVES = {
  introDelay: 1.4,
  /** After walking into another room: time to look around. */
  arriveDelay: 2.4,
  breakTime: 2.4,
  healBetween: 0.1,
  maxActive: 10,
  spawnGap: 0.28,
  budget: (wave: number): number => 3.5 + wave * 1.6,
  /** Every room is one depth further down. Nobody finds equipment in practice, so it has to be gentle. */
  perDepth: 5,
  /** From this wave on, every second wave brings an elite. */
  eliteFrom: 5,
  /** The fight moves to another room after this many waves, with a potion as reward. */
  perRoom: 4,
} as const;

/** Chance that a killed enemy leaves a potion. */
export const DROPS = { normal: 0.015, elite: 0.2 } as const;
