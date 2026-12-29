export type EliteModifier =
  'enraged' | 'swift' | 'shielded' | 'vampiric' | 'volatile' | 'splitting' | 'commander' | 'cursedGround';

export const ELITE_MODIFIERS: readonly EliteModifier[] = [
  'enraged',
  'swift',
  'shielded',
  'vampiric',
  'volatile',
  'splitting',
  'commander',
  'cursedGround',
];

/** What every elite has, and the numbers of each modifier. */
export const ELITE = {
  size: 1.25,
  health: 3.2,
  damage: 1.3,
  poise: 2.2,
  mass: 1.7,
  /** Staggers are shorter, so an elite cannot be held down forever. */
  stagger: 0.75,
  /**
   * Those who keep a door shut are bigger than other elites, and last longer. Compared to them.
   * The lighter their kind, the more they get, or a door would be easy whenever a small one keeps it.
   */
  guard: {
    /** Rats and the like never keep a door, however big. */
    from: 1.5,
    /** No kind is likelier than somebody of this cost. */
    most: 5,
    size: (cost: number): number => Math.min(1.32, Math.max(1.12, 1.5 - 0.085 * cost)),
    health: (cost: number): number => Math.min(2.8, Math.max(1.15, 6.6 / cost)),
  },
  /** Share of a wave's budget: normal cost times this. */
  cost: 3,
  enraged: { below: 0.5, pace: 1.45 },
  swift: { speed: 1.35 },
  shielded: { share: 0.25, returnsAfter: 12 },
  vampiric: { heal: 2.5 },
  volatile: { every: 2.3, fuse: 1.3, radius: 1.6, damage: 1 },
  /** Health of a copy compared to a normal enemy of its kind. */
  splitting: { copies: 2, size: 0.85, health: 0.8 },
  commander: { radius: 6.5, damage: 1.3 },
  cursedGround: { every: 1.15, radius: 1.35, life: 6.5 },
} as const;
