/** Experience, levels and attributes. Reasons: docs/BALANCE.md */

export type Attribute = 'strength' | 'vitality' | 'agility' | 'dexterity' | 'resistance';
export const ATTRIBUTES: readonly Attribute[] = [
  'strength',
  'vitality',
  'agility',
  'dexterity',
  'resistance',
];

/** What one point gives. */
export const PER_POINT: Readonly<Record<Attribute, number>> = {
  strength: 0.03,
  vitality: 0.05,
  agility: 0.008,
  dexterity: 0.006,
  resistance: 0.006,
};
/** From here on a point in strength or vitality is worth half. The others have a fixed limit in `CAPS`. */
export const SOFT_LIMIT = 20;
export const SOFT: readonly Attribute[] = ['strength', 'vitality'];

export const LEVEL = {
  most: 50,
  points: 1,
  /** Share of the health that comes back. */
  heal: 0.15,
} as const;
/** Experience needed to leave a level. */
export const xpFor = (charLevel: number): number => Math.round(30 * charLevel ** 1.28);

export const XP = {
  /** For each point of an enemy's cost. */
  perCost: 0.44,
  elite: 3,
  champion: 14,
  /** Added for every depth. */
  perDepth: 0.05,
  /** A hero leaves the first layer with level 11, the fifth with 33. The rest up to 50 is for the layers to come. */
  layer: [1, 1.8, 2.2, 2.7, 3.2, 3.6],
  place: 12,
  keepsake: 15,
  secret: 15,
  /**
   * For everything together that the door of a special level asks for: fires in a storm, riddles, a ride. It makes
   * up for the enemies that live in caves and not there. Grows with the layer and the depth, as they do.
   */
  trial: 170,
  seal: 60,
  boss: 450,
} as const;

/** Upper limits, so nothing runs away. */
export const CAPS = {
  attackSpeed: 0.6,
  critChance: 0.6,
  reduction: 0.6,
  resist: 0.6,
  moveSpeed: 0.2,
  dashCooldown: 0.4,
} as const;

/** Share of a blow that armour holds off. The deeper, the more of it is needed. */
export const armourShare = (armour: number, depth: number): number => armour / (armour + 60 + 14 * depth);

/** Levels of a hero at the end of each layer, measured with travellers. */
const LEVELS = [1, 11, 18, 23.5, 28.5, 33, 37] as const;
export function expectedLevel(depth: number): number {
  const i = Math.max(0, Math.min(LEVELS.length - 2, Math.floor(depth / 10)));
  return LEVELS[i] + (LEVELS[i + 1] - LEVELS[i]) * Math.max(0, Math.min(1, depth / 10 - i));
}
