import type { ShotShape } from './frost.ts';

/** Numbers of lava and fire, the rules that make the Lava Chambers different. Damage is before layer scaling. */

/** Melted rock. A dash carries over it, everything else burns. */
export const LAVA = {
  /** Damage of one touch, and seconds between two. */
  player: 13,
  every: 0.5,
  /** Share of the normal speed for whoever wades. */
  slow: 0.5,
  /** Metres of dark crust at the edge that still carry. */
  rim: 0.14,
  /** Thrown into it: one big hurt, then they jump back to the shore. */
  enemy: 34,
  climb: 0.75,
} as const;

/** Fire on the clothes of the hero. A dash puts it out. */
export const BLAZE = { lasts: 2.2, perSecond: 2.4, tick: 0.5 } as const;

/** Ground that burns for a while. */
export const FIRE = {
  player: 3.4,
  every: 0.5,
  /** Seconds in which it grows and dies down. Until it has grown it does not hurt. */
  grows: 0.18,
  most: 48,
} as const;

/** Flames out of a wall. All of them share one clock, so rows of them run like a wave. */
export const JET = {
  period: 3.9,
  warn: 0.85,
  blow: 1.15,
  length: 4.7,
  half: 0.62,
  player: 13,
  enemy: 26,
  every: 0.55,
  knockback: 5,
} as const;

/** The ground swells, then a column of lava shoots out of it. */
export const GEYSER = {
  rest: [2.4, 4.4],
  warn: 1.2,
  blow: 0.55,
  radius: 1.5,
  player: 17,
  enemy: 40,
  knockback: 9,
  /** Burning ground it leaves behind. */
  fire: { radius: 1.15, lasts: 2 },
} as const;

/** Basalt that floats on the lava. It carries the hero for a moment. */
export const SLAB = {
  radius: 1.15,
  /** Seconds it holds after the first step on it. */
  holds: 0.95,
  /** Seconds until it comes up again. */
  back: 4.5,
  /** Metres beyond its middle where it still carries. */
  carries: 1.05,
} as const;

/** A dead tick is a bomb that flies where the blow has sent it. */
export const TICK_BOMB = { wait: 0.62 } as const;

export const FIREBALL: ShotShape = { speed: 10.5, range: 15, half: 0.32 };
/** How many a demon throws at once, and the angle between them. */
export const FAN = { count: 3, spread: 0.29 } as const;

/** Gone in a cloud of smoke, and back somewhere else. */
export const BLINK = {
  /** Closer than this feels cornered. */
  near: 3.3,
  again: 5.5,
  time: 0.6,
  /** Metres from the hero where it comes back. */
  from: 5.8,
  to: 9,
  fire: { radius: 0.8, lasts: 2.2 },
} as const;

/** A piece of lava that a golem throws. */
export const LUMP = {
  flight: 0.95,
  radius: 1.5,
  height: 3.4,
  pool: { radius: 1.3, lasts: 3 },
} as const;
/** What the fists of a golem leave behind. */
export const SLAM_POOL = { ahead: 1.9, radius: 1.55, lasts: 3.4 } as const;

/** Fire that a salamander leaves behind when it darts. */
export const TRAIL = { gap: 0.95, radius: 0.7, lasts: 2 } as const;

/** A priest sets the weapon of a friend on fire. */
export const KINDLE = { lasts: 10, damage: 1.25, reach: 10, again: [3.6, 5.4] } as const;
/** A priest calls somebody back who has fallen not long ago. */
export const RAISE = { within: 14, reach: 11, health: 0.55 } as const;

/** Two hounds go to opposite sides. The second one attacks at the same time if it is close enough. */
export const HUNT = { joins: 7.5 } as const;
