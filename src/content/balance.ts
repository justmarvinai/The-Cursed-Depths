/** Every tunable number of the shared rules. Reasons and history: docs/BALANCE.md */

export const FLOOR_FACTOR = [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3.2] as const;
/** Where each layer begins and how fast it gets harder. Each one goes on where the one before ends. */
export const STRENGTH = {
  health: [
    { base: 1, rise: 1.2 },
    { base: 3.3, rise: 0.62 },
    { base: 10.6, rise: 0.3 },
    { base: 14.2, rise: 0.255 },
    { base: 24.5, rise: 0.24 },
    { base: 37.5, rise: 0.25 },
  ],
  damage: [
    { base: 1.33, rise: 1.18 },
    { base: 4.8, rise: 0.15 },
    { base: 8.5, rise: 0.06 },
    { base: 9.1, rise: 0.06 },
    { base: 12.4, rise: 0.035 },
    { base: 16.6, rise: 0.15 },
  ],
} as const;

const scale = (what: keyof typeof STRENGTH, layer: number, floor: number): number => {
  const { base, rise } = STRENGTH[what][layer - 1] ?? STRENGTH[what][STRENGTH[what].length - 1];
  return base * (1 + rise * (FLOOR_FACTOR[floor - 1] - 1));
};
export const enemyHealthScale = (layer: number, floor: number): number => scale('health', layer, floor);
export const enemyDamageScale = (layer: number, floor: number): number => scale('damage', layer, floor);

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

/** The last blow of a combo opens a guard for this share of the time that a heavy attack opens it. */
export const GUARD = { finisher: 0.45 } as const;

export const HIT_STOP = {
  light: 0.04,
  finisher: 0.065,
  heavy: 0.09,
  playerHurt: 0.07,
  eliteKill: 0.14,
} as const;

export const TOKENS = {
  /** How many may attack at the same time, up to these depths. Throwers have their own share. */
  melee: [
    [1, 3],
    [99, 4],
  ],
  ranged: [
    [3, 2],
    [99, 3],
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

/**
 * Chances of a potion. They are rare since 0.11.6: a potion is worth keeping. `keeper` is one of the strong
 * enemies that hold a door shut, `task` the end of a level with a task of its own. A boss always leaves one.
 */
export const DROPS = { normal: 0.004, elite: 0.05, keeper: 0.2, champion: 0.5, task: 0.3 } as const;
