import type { PropKind } from './rooms/types.ts';

/** What something is made of. It decides how it breaks, sounds and lies there afterwards. */
export type Stuff = 'wood' | 'stone' | 'basalt' | 'marble' | 'ice' | 'clay' | 'ash' | 'plant' | 'root';

export interface Breakable {
  stuff: Stuff;
  /** Points of toughness. A quick blow takes 1, the last one of a combo 2, a heavy one 3. */
  tough: number;
  /** Something may be in it. */
  holds?: keyof typeof SPOILS;
  /** Metres around its middle that a blade can touch, if it is not solid or if it lies on its side. */
  reach?: number;
  /** A tall pillar: it falls away from the blow, onto whoever stands there. */
  falls?: boolean;
}

export const BLOW = { light: 1, finisher: 2, heavy: 3, blast: 9 } as const;

/**
 * Chances of what a broken thing holds. Most are empty. Some have a little gold, a few a piece of
 * equipment, very few a potion, and once in several levels somebody has hidden a great weapon.
 */
export const SPOILS = {
  box: { gold: 0.26, amount: [2, 6], piece: 0.055, potion: 0.006, treasure: 0.0045 },
  urn: { gold: 0.2, amount: [2, 5], piece: 0.028, potion: 0.003, treasure: 0.0025 },
  stone: { gold: 0.03, amount: [2, 5], piece: 0, potion: 0, treasure: 0 },
} as const;
/** The great weapon is a little ahead of the place where it lies. */
export const HIDDEN_WEAPON = { ahead: 2, legendary: 0.12 } as const;

/** What a falling pillar does to enemies: metres it reaches, half its width, damage, and seconds in the air. */
export const TOPPLE = { length: 2.9, half: 0.75, damage: 34, time: 0.62, knockback: 5 } as const;

const rock = (stuff: Stuff): Breakable => ({ stuff, tough: 3, holds: 'stone' });
const pillar = (stuff: Stuff): Breakable => ({ stuff, tough: 4, falls: true });

/** Everything that a blow can break. What carries a lamp or a roof is left out on purpose. */
export const BREAKABLES: Partial<Record<PropKind, Breakable>> = {
  crate: { stuff: 'wood', tough: 1, holds: 'box' },
  barrel: { stuff: 'wood', tough: 1, holds: 'box' },
  bucket: { stuff: 'wood', tough: 1, reach: 0.25 },
  stool: { stuff: 'wood', tough: 1 },
  bench: { stuff: 'wood', tough: 2 },
  table: { stuff: 'wood', tough: 2 },
  rockA: rock('stone'),
  rockB: rock('stone'),
  rockC: rock('stone'),
  minePillar: pillar('stone'),
  frostRockA: rock('ice'),
  frostRockB: rock('ice'),
  frostSpiresA: { stuff: 'ice', tough: 2 },
  frostSpiresB: { stuff: 'ice', tough: 2 },
  frostPillar: pillar('ice'),
  lavaRockA: rock('basalt'),
  lavaRockB: rock('basalt'),
  lavaColumnsA: { stuff: 'basalt', tough: 4, holds: 'stone' },
  lavaColumnsB: { stuff: 'basalt', tough: 4, holds: 'stone' },
  lavaColumnsC: { stuff: 'basalt', tough: 4, holds: 'stone' },
  lavaKneeler: { stuff: 'ash', tough: 1, holds: 'urn' },
  lavaPillar: pillar('basalt'),
  jungleRockA: rock('stone'),
  jungleRockB: rock('stone'),
  jungleRootA: { stuff: 'root', tough: 3 },
  jungleRootB: { stuff: 'root', tough: 3 },
  jungleStump: { stuff: 'root', tough: 3, holds: 'urn' },
  jungleCapA: { stuff: 'plant', tough: 1, holds: 'urn' },
  jungleFernA: { stuff: 'plant', tough: 1, reach: 0.4 },
  jungleFernB: { stuff: 'plant', tough: 1, reach: 0.4 },
  jungleLeaf: { stuff: 'plant', tough: 1, reach: 0.4 },
  junglePillar: pillar('stone'),
  tombUrnA: { stuff: 'clay', tough: 1, holds: 'urn' },
  tombUrnB: { stuff: 'clay', tough: 1, holds: 'urn' },
  tombRubbleA: { stuff: 'marble', tough: 3, holds: 'stone' },
  tombRubbleB: { stuff: 'marble', tough: 3, holds: 'stone' },
  tombStump: { stuff: 'marble', tough: 4, holds: 'stone' },
  tombMourner: { stuff: 'marble', tough: 4, holds: 'urn' },
  tombPillar: pillar('marble'),
};
