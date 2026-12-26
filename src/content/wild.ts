/** Numbers of poison, roots and clear water, the rules that make the Enchanted Jungle different. Damage is before layer scaling. */

/**
 * Poison in the blood of the hero. The green part of the health bar is what it will still take. It never kills on its
 * own, and clear water, a dewcup or a potion takes it out.
 */
export const VENOM = {
  /** Seconds until all of it has done its work. A new dose starts the clock again. */
  lasts: 6.5,
  tick: 0.5,
  /** Never more than this share of all health at once. */
  most: 0.4,
  /** For attacks that say nothing else. */
  perHit: 7,
} as const;

/** Green water that nobody should wade through. A dash carries over it. */
export const BOG = {
  dose: 3.4,
  every: 0.5,
  slow: 0.62,
  /** Metres at its edge that are only wet. */
  rim: 0.16,
} as const;

/** Clear water that glows from below. It washes the poison off: share of all health in one second. */
export const POND = { washes: 0.6, rim: 0.1 } as const;

/** Poison that lies on the ground or hangs in the air. */
export const TAINT = {
  dose: 3,
  every: 0.45,
  /** Seconds in which it spreads. Until then it does nothing. */
  grows: 0.25,
  /** Whoever is no plant and stands in it takes this much with every touch. */
  enemy: 7,
  most: 40,
} as const;

/** Vines on the ground. They wait for a foot. */
export const VINES = {
  radius: 1.05,
  warn: 0.62,
  /** Blows of a normal sword that they hold. */
  holds: 2,
  /** They can be cut before they catch anybody: blows they take, and seconds until they have grown again. */
  tough: 2,
  back: 26,
  /** Seconds they rest after they have closed. */
  rest: 3.4,
} as const;

/** Held by roots or vines. Every swing cuts them, whatever it hits. */
export const HOLD = {
  /** Seconds until they let go by themselves. */
  lasts: 3.2,
  /** What one press of the dash tears off, compared to a normal blow. */
  tears: 0.45,
  /** Seconds in which nothing can catch the hero again. */
  immune: 2.4,
} as const;

/** A plant with teeth. Only the hero wakes it, but it bites everybody. */
export const SNAPPER = {
  wakes: 1.2,
  radius: 1.55,
  warn: 0.78,
  /** Seconds it chews, and until it is open again. */
  shut: 3,
  opens: 0.7,
  player: 20,
  enemy: 62,
  knockback: 7,
} as const;

/** A mushroom full of spores. */
export const PUFF = {
  wakes: 1.75,
  warn: 0.85,
  /** Somebody has hit it. */
  struck: 0.16,
  cloud: { radius: 2.2, lasts: 4.6 },
  back: 15,
} as const;

/** A flower full of clear water. It opens under a blow: poison gone, and some health on top. */
export const DEWCUP = { radius: 2.5, heal: 0.07, back: 24 } as const;

/** A clump of poison on its way through the air. */
export const GLOB = {
  flight: 0.95,
  radius: 1.35,
  height: 3.6,
  puddle: { radius: 1.3, lasts: 4.2 },
  /** A blossom spits this many, one after the other, and seconds between them. */
  volley: 3,
  gap: 0.24,
  /** Metres that the others land away from the hero. */
  spread: 2.6,
} as const;

/** Seeds that turn into thornlings, unless somebody steps on them. */
export const SEED = {
  flight: 0.8,
  height: 2.8,
  hatches: 3.4,
  /** Close enough to crush it. */
  crush: 0.72,
  /** Metres from where they were thrown. */
  near: 2.6,
  far: 5,
} as const;

/** Good spores of a spore mother. They only help her own people. */
export const MEND = {
  radius: 2.7,
  lasts: 5,
  /** Share of the health for each second in it. Those with a name get less. */
  heal: 0.055,
  champion: 0.012,
  reach: 11,
  again: [6, 8.5],
} as const;
/** How many children she looks after at once, how many come with each throw, and seconds until the next. */
export const SOW = { most: 4, count: 2, again: [7, 10] } as const;

/** Those who cannot be seen while they wait. 1 is as good as gone. */
export const VEIL = {
  /** Seconds it takes to fade away and to appear. */
  fades: 0.55,
  shows: 0.12,
  /** Seconds a blow keeps them visible. */
  struck: 2.1,
  /** Metres between two rustling leaves while they walk. */
  rustle: 1.5,
} as const;

/** A bush that is none. The first blow against somebody who still pretends counts twice. */
export const BUSH = { sight: 3.3, sleeping: 2 } as const;

/** A beetle on its back. */
export const BELLY = { damage: 1.4 } as const;

/** Roots that reach for the feet of the hero from below. */
export const GRASP = { radius: 1.25, holds: 1.6 } as const;

/** A blossom that cannot reach anybody goes down and comes up again closer to the hero. Further away nobody is allowed to attack. */
export const BURROW = { far: 10, time: 1.6, from: 5.2, to: 8.5 } as const;
