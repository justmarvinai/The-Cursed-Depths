/** Traps, explosives, status effects and potions. Damage values are before layer scaling. */

export const BLAST = {
  /** Enemies take more than the player: luring them into explosions is a tactic. */
  dynamite: { radius: 1.75, player: 16, enemy: 30, knockback: 11 },
  charge: { radius: 1.6, player: 13, enemy: 22, knockback: 9 },
  keg: { radius: 2.7, player: 26, enemy: 48, knockback: 14 },
  /** A magma tick. Others of its kind are not spared either. */
  magma: { radius: 1.7, player: 15, enemy: 34, knockback: 9 },
  /** Share of the damage that is left at the rim. */
  rim: 0.6,
  chainDelay: 0.14,
} as const;

export const DYNAMITE = {
  flight: 0.75,
  /** Seconds it lies on the ground before it goes off. */
  fuse: 0.65,
  height: 2.4,
  /** Knocked back by the player: flies fast and hits much harder. */
  returned: { speed: 15, range: 8, damage: 2 },
  hitRadius: 0.5,
  /** Seconds until the bundle of a dead fuse rat goes off. */
  left: 0.95,
} as const;

/** A crack that a dowser sends through the ground. Rock and pillars stop it. */
export const CRACK_LINE = { half: 0.55, length: 10.5, speed: 12 } as const;

export const KEG = {
  radius: 0.42,
  fuse: 1,
  /** Metres it rolls after a hit. */
  roll: { light: 0.9, finisher: 2, heavy: 3.6 },
} as const;

export const SPIKES = {
  warn: 0.6,
  active: 0.22,
  hold: 0.55,
  rest: 0.9,
  player: 14,
  enemy: 24,
} as const;

export const CART = {
  every: [8, 13],
  warn: 1.6,
  speed: 13,
  radius: 0.95,
  player: 22,
  enemy: 60,
  knockback: 12,
} as const;

/**
 * Mine carts that stand around. Somebody pushes one, or strikes it hard, and it rolls: along its rails, or
 * straight on until something stops it.
 */
export const STANDING_CART = {
  reach: 1.75,
  /** Half its width, and metres from its middle to its front. */
  half: 0.62,
  nose: 0.85,
  /** A cart this close to rails stands on them. */
  rails: 0.7,
  /** With less room than this in both directions it cannot be pushed. */
  shortest: 2.2,
  /** Metres per second: at the start, at most, and so slow that it tips over. */
  start: 3,
  top: 11,
  slow: 3.2,
  /** It gets faster for so many seconds, by so much, and then slower again. On rails it stays fast. */
  gains: 0.75,
  gain: 14,
  drag: 2.6,
  /** What breaks in front of it, and how close something solid has to be. */
  breaks: 0.55,
  touch: 0.14,
  crash: 1.1,
  /** Pushes the hero out of its way. */
  nudge: 4.5,
  /** What lies in it: gold always, the rest by chance. */
  holds: { gold: [6, 13], gems: 0.3, piece: 0.12, potion: 0.03 },
} as const;

/** The hero leans against a cart: seconds until it moves, and until the hero stands straight again. */
export const PUSH = { gives: 0.3, time: 0.62 } as const;

export const ROCKFALL = {
  every: [3.4, 6],
  warn: 1.25,
  radius: 1.45,
  player: 18,
  enemy: 34,
  knockback: 5,
} as const;

/** An enemy thrown against a wall takes damage and is dazed. */
export const WALL_SLAM = { speed: 5, damage: 8, dazed: 0.55 } as const;

export type Element = 'frost' | 'fire' | 'poison' | 'shadow';
export const ELEMENTS: readonly Element[] = ['frost', 'fire', 'poison', 'shadow'];

export const STATUS = {
  frost: { perHit: 0.28, slow: 0.7, lasts: 3, frozen: 1.2, immune: 2.5 },
  fire: { lasts: 3, perSecond: 4, tick: 0.5, spread: 2.4 },
  poison: { stacks: 5, lasts: 5, perSecond: 1.3, tick: 0.5 },
  shadow: { lasts: 6, burst: 1.6 },
  /** Bodies of ice: the cold hardly touches them, but fire does. */
  cold: { chill: 0.4, burn: 1.6 },
  /** Bodies of fire: they hardly feel flames, but the cold of the caverns goes deep. */
  hot: { chill: 1.5, burn: 0.3 },
  /** Leaves and wood: poison is nothing new to them, but they burn like straw. */
  plant: { chill: 1, burn: 1.7, poison: 0.4 },
  /** Cursed ground under the player. */
  mire: { slow: 0.55 },
} as const;

/** `camp`: a fire gives back so many, not more. The others on the belt have to be found. */
export const POTION = { start: 1, camp: 1, most: 3, heal: 0.35, time: 0.9, walk: 0.4, reach: 0.75 } as const;
