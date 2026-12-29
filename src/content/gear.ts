import type { Element } from './hazards.ts';

/** Six pieces that a hero never loses. They get better, and they are never replaced. Reasons: docs/BALANCE.md */
export const PIECES = ['weapon', 'helmet', 'chest', 'gloves', 'trousers', 'boots'] as const;
export type Piece = (typeof PIECES)[number];
export const ARMOUR = ['helmet', 'chest', 'gloves', 'trousers', 'boots'] as const;
export type ArmourPiece = (typeof ARMOUR)[number];

/** Made for which stage (1 is what a hero brings along), and how often it was worked on at a campfire since then. */
export interface Made {
  tier: number;
  rank: number;
}
export type Gear = Record<Piece, Made>;

/** There is a pattern for every stage that has a boss above it. */
export const TIERS = 5;
export const RANKS = 5;

/** What a pattern of each tier brings along: the blows, and what the armour keeps out. */
export const TIER_ELEMENT: Readonly<Record<number, Element | null>> = {
  1: null,
  2: 'poison',
  3: 'frost',
  4: 'fire',
  5: 'shadow',
};

export const GEAR = {
  /** Work at the forge counts as much as so many steps at a fire. */
  forge: 4,
  /** Every step makes the weapon this much harder. */
  hit: 1.05,
  /** Armour of a whole set, and what every step adds. */
  armour: { base: 18, step: 8.2 },
  /** Share of each piece. */
  share: { helmet: 0.19, chest: 0.31, gloves: 0.14, trousers: 0.22, boots: 0.14 },
  /** What each piece gives besides armour, for every step. */
  helmet: { critChance: 0.0035 },
  chest: { health: 6.5 },
  gloves: { attackSpeed: 0.005 },
  trousers: { guard: 0.004 },
  boots: { moveSpeed: 0.0022, dashCooldown: 0.005 },
  /** Extra damage of the element of the weapon, and how much one piece of armour keeps out of the same one. */
  element: 0.1,
  resist: 0.08,
} as const;

/** Steps since the first day. A forged piece without any work is better than the old one with all of it. */
export const gradeOf = ({ tier, rank }: Made): number => (tier - 1) * (RANKS + GEAR.forge) + rank;
export const GRADES = (TIERS - 1) * (RANKS + GEAR.forge) + RANKS;

/** Scraps and cores for the first to the fifth step. A weapon and a chest need more. */
const STEP: readonly { scraps: number; cores: number }[] = [
  { scraps: 8, cores: 0 },
  { scraps: 13, cores: 0 },
  { scraps: 20, cores: 0 },
  { scraps: 28, cores: 1 },
  { scraps: 40, cores: 2 },
];
const WEIGHT: Readonly<Record<Piece, number>> = {
  weapon: 1.5,
  chest: 1.25,
  helmet: 1,
  gloves: 1,
  trousers: 1,
  boots: 1,
};
/** Deeper stages have more enemies, and their metal is harder. */
const DEARER = 0.12;

export interface Cost {
  scraps: number;
  cores: number;
}
/** What the next step at a fire costs, or null if this pattern has nothing left to give. */
export function rankCost(piece: Piece, { tier, rank }: Made): Cost | null {
  const step = STEP[rank];
  if (!step || rank >= RANKS) return null;
  return {
    scraps: Math.round(step.scraps * WEIGHT[piece] * (1 + DEARER * (tier - 1))),
    cores: step.cores === 0 ? 0 : step.cores + (piece === 'weapon' ? 1 : 0),
  };
}

/** Gem shards for each piece at the forge. */
export const FORGE_COST: Readonly<Record<Piece, number>> = {
  weapon: 34,
  helmet: 16,
  chest: 24,
  gloves: 14,
  trousers: 18,
  boots: 14,
};

export const firstGear = (tier = 1, rank = 0): Gear =>
  Object.fromEntries(PIECES.map((p) => [p, { tier, rank }])) as Gear;

/** What somebody wears who has come this far, and works on it whenever they rest. `depth` counts levels from the top. */
export function expectedGear(depth: number): Made {
  const tier = Math.min(TIERS, Math.max(1, Math.ceil(depth / 10)));
  const level = depth - (tier - 1) * 10;
  return { tier, rank: Math.min(RANKS, Math.floor(Math.max(0, level - 1) * 0.62)) };
}
