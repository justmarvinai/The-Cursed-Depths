import type { ShotShape } from './frost.ts';

/** Numbers of the void, of darkness and light, the rules that make the Forgotten Tombs different. Damage is before layer scaling. */

/**
 * Ground that is not there. Whoever walks on at its edge falls, and a blow or a dash carries people over it.
 * The hero wakes on the last firm ground with less health, never dead.
 */
export const VOID = {
  /** Whoever is thrown faster than this, in m/s, does not stop at the edge. */
  thrown: 1.1,
  /** Seconds the hero hesitates at the edge before the next step goes into nothing. */
  brink: 0.2,
  /** Metres per second with which somebody who was pushed to the edge steps back from it. */
  regain: 1.6,
  /** Metres beyond the edge that still carry. */
  rim: 0.1,
  /** Seconds until the hero is back, and the share of all health it costs. */
  time: 0.75,
  cost: 0.14,
  mercy: 1.1,
  /** How far from every edge a spot has to be to come back to. */
  firm: 0.75,
  /** Ordinary enemies are gone. Those with a name or a power climb out again after this many seconds, with this much less. */
  climb: 1.3,
  elite: 0.3,
  champion: 0.07,
} as const;

/** A crack in the floor that tears open under somebody's feet. */
export const RIFT = {
  /** Half of its length, half of its width when it is open. */
  half: 2.6,
  wide: 0.62,
  wakes: 1.15,
  warn: 0.8,
  open: 1.5,
  rest: 2.6,
  player: 21,
  enemy: 62,
  knockback: 8,
} as const;

/** A place that has forgotten where down is. It pulls everybody in, and then it bursts. */
export const WELL = {
  rest: [3.2, 5.4],
  warn: 1,
  pull: 2.3,
  radius: 5,
  /** Metres in a second near its middle, and at its rim. */
  hero: [4.1, 1.6],
  others: [6, 2.4],
  /** Who lives here knows these places: they keep this far away, and hold on to the ground. Whoever is thrown does not. */
  shy: 1.4,
  braced: 0.1,
  burst: 1.85,
  player: 22,
  enemy: 58,
  knockback: 11,
} as const;

/** Clouds of darkness that wander through the halls. In them everybody sees only as far as the lantern reaches. */
export const DARK = {
  speed: 1.5,
  /** Seconds they stand still at each end of their way. */
  waits: 2.5,
  /** Metres at the edge of a cloud in which it gets dark. */
  edge: 1.6,
  /** Seconds until the eyes have noticed. */
  falls: 0.5,
} as const;

/**
 * Halls that belong to the shadow. In them, and in every cloud, the lantern of the hero burns down. When it goes out,
 * the shadow bites. Every light in the hall keeps it away, and when enough of them burn at the same time, it leaves
 * this hall for good.
 */
export const SHADOW = {
  /** Candles that have to burn at the same time. */
  needs: (level: number): number => (level < 5 ? 3 : 4),
  /** Shadowed halls in one level. */
  halls: (level: number): number => (level < 3 ? 1 : level < 7 ? 2 : 3),
  /** Metres between two candles of one hall, at least. */
  apart: 7,
  /** A candle in the shadow shines this far, and burns this long. Before it goes out it gets smaller. */
  radius: 5.8,
  least: 3.4,
  lasts: 38,
  /** Metres at the edge of a hall in which it gets dark. */
  edge: 3,
} as const;

/** The lantern on the belt of the hero. */
export const LANTERN = {
  /** Seconds it burns in the dark, seconds to fill it elsewhere, and next to a light. */
  burns: 17,
  fills: 5,
  light: 1.5,
  /** Metres that it keeps the shadow away: full, and with the last bit of oil. */
  reach: [4.5, 1.9],
  /** From here on it flickers. */
  low: 0.32,
  /** Without light: seconds until the first bite, between two of them, and the share of all health that each takes. */
  mercy: 1.1,
  tick: 0.8,
  bite: 0.05,
} as const;

/** A grave candle. A blow lights it. Darkness does not come near it, and the dead are weaker in its light. */
export const CANDLE = {
  radius: 4.6,
  lasts: 16,
  /** Whoever belongs to the tomb takes this much more in its light. */
  weak: 1.25,
  /** Seconds between lighting one and the mark being gone from the hero. */
  most: 0.9,
} as const;

/** Dread: a shadow on the hero. The next heavy blow uses it up and hurts this much more. */
export const DREAD = { lasts: 6, burst: 0.3 } as const;

/** What leaves the bodies of those whom the curse has brought down here from the layers above. */
export const WISP = {
  /** Seconds until it sets off, and until it goes out by itself. */
  wait: 0.5,
  lasts: 4.2,
  speed: 4.6,
  /** How fast it changes its direction. */
  turn: 2.1,
  half: 0.34,
  damage: 8,
  most: 5,
} as const;

/** Those who come from another layer and belong to the curse now. */
export const CORRUPT = { speed: 1.1 } as const;

/** The crystals of a shard caster. */
export const SHARD: ShotShape = { speed: 12.5, range: 16, half: 0.26 };
export const SHARDS = { count: 4, gap: 0.3 } as const;

/** A shade walks as a shadow on the ground and gets up behind the hero. */
export const STALK = {
  /** Metres behind the hero, and how fast it gets there. */
  behind: 1.7,
  speed: 13,
  /** Light burns it: seconds it lies open then. */
  burned: 1.7,
  again: [2.6, 4.4],
} as const;

/** A guardian turns a light blow against whoever struck it. */
export const PARRY = { again: 2.6, push: 5 } as const;

/** Somebody who has watched the hero for a long time: they step aside when a heavy blow comes. */
export const EVADE = { again: 4.2, sees: 3.6, metres: 2.5, chance: 0.7 } as const;

/** Two bodies share every wound. */
export const BOND = {
  lasts: 9,
  reach: 12,
  /** Each of them takes this much of a blow against one of them. */
  share: 0.4,
  again: [4, 6],
} as const;
