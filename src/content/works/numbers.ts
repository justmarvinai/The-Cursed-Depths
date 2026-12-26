/** Numbers of the machines. Reasons: docs/BALANCE.md */

export const WORK = {
  /** How close somebody has to stand to use a machine. */
  reach: 1.7,
  /** Seconds that a lever, a gate, a bridge and a plate need for their way. */
  lever: 0.4,
  gate: 0.9,
  bridge: 1.2,
  plate: 0.18,
  /** Seconds somebody works at a valve, at a box full of cogs, and at stones or ice with somebody in it. */
  valve: 1.6,
  box: 1.8,
  captive: 2.4,
  /** Machines further away than this from the hero rest, except platforms, bridges and gates. */
  active: 26,
} as const;

/** A jump over a gap: how far, how high, how long, and seconds until the next one. */
export const LEAP = {
  distance: 3.7,
  height: 1.05,
  time: 0.4,
  again: 0.12,
  invulnerable: 0.2,
  /** Metres in front of the feet in which the gap has to begin. */
  before: 1.5,
  /** Metres beyond the edge at which somebody comes down. */
  beyond: 0.45,
} as const;

/** The flight from a mushroom, a geyser or a spring. */
export const PAD = { reach: 0.75, time: 0.85, height: 3.1, rest: 0.5 } as const;

/** Slabs that fall after somebody has stepped on them: seconds until then, and until they are back. */
export const CRUMBLE = { holds: 0.75, gone: 2.6, back: 0.5 } as const;
/** Lids over a hole: they shake first. Share of a round in which they are open. */
export const HATCH = { warn: 0.55, open: 0.38, swing: 0.22 } as const;

/** A heavy stone. Seconds somebody has to lean against it, metres for each push, and seconds for that. */
export const STONE = { lean: 0.22, step: 1.5, time: 0.42, half: 0.7, slide: 6.5 } as const;

/** Traps. Damage counts like that of an enemy and grows with the depth. */
export const DART = {
  warn: 0.45,
  speed: 15,
  player: 11,
  enemy: 26,
  half: 0.28,
  gap: 0.13,
  count: 3,
} as const;
export const CRUSHER = { warn: 0.6, fall: 0.12, stays: 0.55, rise: 1.0, player: 24, enemy: 90 } as const;
export const BLADE = { player: 17, enemy: 55, half: 0.42, wide: 0.75, angle: 1.05 } as const;
export const THORNS = { warn: 0.55, up: 0.75, player: 14, enemy: 34 } as const;
export const BOULDER = { warn: 1.1, speed: 7.5, radius: 1.05, player: 23, enemy: 110 } as const;

export const WATER = {
  /** From this depth on somebody swims, and from this one on they only wade. */
  swims: 1.05,
  wades: 0.3,
  /** Share of the usual speed. */
  swim: 0.62,
  wade: 0.8,
  /** Seconds for the water to run off. */
  drains: 7,
  /** Seconds under water with one breath, and the share of all health that each second without air costs. */
  air: 9,
  chokes: 0.09,
  breath: 0.7,
} as const;

/** One hall and many enemies. */
export const SIEGE = {
  intro: 1.6,
  between: 3.2,
  /** Seconds between two enemies of a wave. */
  gap: 0.16,
  most: 22,
  /** Drops a potion after every so many waves. */
  potion: 2,
  stream: 0.7,
} as const;
