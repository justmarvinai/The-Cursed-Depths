/** Numbers of ice and cold, the rules that make the Frost Caverns different. Damage is before layer scaling. */

export const ICE = {
  /** How much longer the hero needs to reach full speed and to stop. */
  accel: 5,
  stop: 9,
  /** Share of the normal grip that strangers have, and those who live here. */
  grip: 0.22,
  native: 0.6,
  /** Share of the normal friction for somebody who is thrown. Sliding into rock hurts. */
  thrown: 0.36,
} as const;

/** Cold in the bones of the hero. It builds up from 0 to 1. */
export const CHILL = {
  /** Slower by this share with full chill. */
  slow: 0.38,
  /** Seconds until it begins to fade, and how much fades each second. */
  lasts: 2.2,
  fades: 0.4,
  /** At 1 the hero stands still in the ice. Every press of a button breaks some of it off. */
  frozen: 1.1,
  struggle: 0.16,
  /** Afterwards the cold has no hold for a while. */
  immune: 4.5,
  /** For attacks that say nothing else. */
  perHit: 0.22,
} as const;

/** A crack in the ground that breathes ice: hiss, then a jet along the floor. */
export const VENT = {
  rest: [2.2, 3.4],
  warn: 0.95,
  blow: 1.5,
  length: 5.4,
  half: 0.95,
  /** Chill for each second in the jet. */
  chill: 0.85,
  /** Metres a second it carries everybody along. */
  push: 3.4,
} as const;

/** Spears out of the wall. They strike when somebody walks past. Half width and half depth of their reach. */
export const WALL_SPEARS = { w: 0.75, d: 1.5 } as const;

/** What is left of a frozen miner. */
export const NOVA = { wait: 0.95, radius: 2.05, player: 9, enemy: 16, chill: 0.4, knockback: 6 } as const;

export const WEB = { flight: 0.65, radius: 1.55, lasts: 5.5, slow: 0.42, most: 3 } as const;

/** Ground that breaks open in a line. */
export interface ShockShape {
  /** Half of the width. */
  half: number;
  length: number;
  speed: number;
}

export interface ShotShape {
  speed: number;
  range: number;
  /** Half of the width. */
  half: number;
}
export const ICICLE: ShotShape = { speed: 16, range: 16, half: 0.24 };

/** Armour of ice. Only heavy attacks, finishers and fire get through. */
export const PLATES = {
  count: 2,
  /** Share of other damage that still gets through. */
  through: 0.3,
  /** Plates that one blow takes off. */
  heavy: 1,
  finisher: 0.5,
  /** Plates a burning body loses each second. */
  melts: 0.55,
  /** Seconds it stands there helpless when the last one breaks. */
  open: 2.8,
  /** Faster without the weight. */
  light: 1.3,
} as const;

/** The ice that a frost wraith puts around a friend. Nothing but a heavy attack gets through. */
export const WARD = { lasts: 11, reach: 10, again: [4.5, 6.5] } as const;

/** Cracks full of ice spikes that a golem sends through the ground. */
export const ICE_LINE = { half: 0.5, length: 6.4, speed: 10.5 } as const;
