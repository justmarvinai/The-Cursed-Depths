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
  /** Whoever walks stops so far in front of an edge. Cracks that nobody can step over are gaps as well. */
  edge: 0.3,
  /** Metres beyond the edge at which somebody comes down. */
  beyond: 0.45,
} as const;

/** The flight from a mushroom, a geyser or a spring. */
export const PAD = { reach: 0.75, time: 0.85, height: 3.1, rest: 0.5 } as const;

/** Slabs that fall after somebody has stepped on them: seconds until then, and until they are back. */
export const CRUMBLE = { holds: 0.65, gone: 3, back: 0.5 } as const;
/** Lids over a hole: they shake first. Share of a round in which they are open. */
export const HATCH = { warn: 0.45, open: 0.38, swing: 0.22, lap: 0.2 } as const;

/** A heavy stone. Seconds somebody has to lean against it, metres for each push, and seconds for that. */
export const STONE = { lean: 0.22, step: 1.5, time: 0.42, half: 0.7, slide: 6.5 } as const;

/** Traps. Damage counts like that of an enemy and grows with the depth. */
export const DART = {
  warn: 0.45,
  /** Whoever steps on a plate hears it click and has less time. */
  snap: 0.3,
  speed: 15,
  player: 12,
  enemy: 26,
  half: 0.28,
  gap: 0.13,
  count: 3,
} as const;
export const CRUSHER = { warn: 0.5, fall: 0.12, stays: 0.5, rise: 0.7, player: 24, enemy: 90 } as const;
export const BLADE = { player: 17, enemy: 55, half: 0.42, wide: 0.75, angle: 1.05 } as const;
/** They hurt as long as they are up, not only when they come. */
export const THORNS = { warn: 0.45, up: 0.7, player: 15, enemy: 34 } as const;
export const BOULDER = { warn: 1.0, speed: 8.5, radius: 1.05, player: 23, enemy: 110 } as const;

/**
 * A room full of traps or riddles. Whoever fails in it stands at its entrance again: seconds until then, the share of
 * all health that a fall costs, and the share that somebody has at least after a trap has brought them down.
 */
export const TRIAL = { time: { void: 0.75, trap: 1.25, riddle: 0.75 }, cost: 0.06, wakes: 0.5 } as const;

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

/** A blizzard. Chill for each second out in it, metres that a fire keeps warm, and what a whole coat of ice costs. */
export const STORM = { cold: 0.115, warm: 5, thaws: 0.7, bites: 0.08, gusts: 2.5 } as const;

/** Lava behind somebody who runs: metres until it wakes, seconds of grace, and the share of all health it takes. */
export const TIDE = {
  wakes: 3.5,
  grace: 1.5,
  /** Whoever is further ahead than this, in metres, sees it hurry. */
  lead: 17,
  hurries: 1.7,
  sinks: 9,
  /** On top of what a fall costs. */
  costs: 0.06,
} as const;

/** The one who repeats every step. */
export const ECHO = { ticks: 10, reach: 0.5, rest: 1.5, costs: 0.12, step: 1.5 } as const;

/** One hall and many enemies. */
export const SIEGE = {
  intro: 1.6,
  between: 3.2,
  /** Seconds between two enemies of a wave. */
  gap: 0.13,
  most: 24,
  /** Whoever falls goes on so many waves before the one that beat them. The way back is long enough. */
  back: 0,
  /** Drops a potion after every so many waves. */
  potion: 2,
  stream: 0.7,
  /** Seconds between two stones from the ceiling, in a wave that shakes it. */
  drops: [0.8, 1.5],
} as const;

/** A ride: cart, raft, sled or boat. */
export const RIDE = {
  /** How close somebody has to stand to climb on. */
  reach: 2.3,
  /** Metres in a second gained and lost in each second, and metres in front of the end where it slows down. */
  pull: 5.5,
  brake: 7,
  brakes: 9,
  /** Share of the speed that is left after a crash. */
  slows: 0.5,
  /** From rail to rail: seconds, height, and seconds until the next jump while the key is held. */
  hop: { time: 0.26, height: 0.55, again: 0.34 },
  /** Without rails: metres in a second to the side, and how fast that changes. */
  free: { speed: 7.2, pull: 26 },
  /** Seconds that somebody ducks, and how many of them may be left when they duck again. */
  duck: { time: 0.72, again: 0.1 },
  /** A blow from the vehicle: seconds until the next one, its whole length, and when it hits. */
  swing: { every: 0.42, time: 0.4, from: 0.07, until: 0.27 },
  /** Damage like that of an enemy. `fall_share` is a share of all health for the end of a broken line. */
  hits: { block: 17, fall: 18, beam: 16, flyer: 11, gate: 19, chase: 21, fall_share: 0.18 },
  /** Metres in front of the hero at which a stone from the ceiling falls, and how much faster wings are. */
  sees: { fall: 21, flies: 0.75 },
  gold: { crate: 5, heap: 7 },
  /** Whoever jumps on from behind: seconds until the first bite and between two, share of all health. */
  boarder: { first: 1.3, every: 1.1, share: 0.05 },
  /** Something large behind the vehicle: metres to it at the start, and its share of the usual speed. */
  chase: { gap: 13, speed: 0.96 },
  /** Seconds in the air after the end of a broken line. */
  falls: 0.95,
  /** Height of a flight over a crevice. */
  leap: 1.5,
  /** Metres between two joints of the rails. Each of them can be heard. */
  joint: 3.4,
  /** How fast it turns into the direction of its way. Slower is softer, but its nose must not point into the rock. */
  turns: 13,
} as const;
/** Metres: how far a blow from a vehicle reaches, and how near something has to be to hit it or to be picked up. */
export const RIDE_REACH = { ahead: 3.4, side: 2.6, touches: 1.05, takes: 1.25 } as const;
