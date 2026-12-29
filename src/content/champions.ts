import type { EliteModifier } from './elites.ts';
import type { EnemyKind } from './enemyTypes.ts';

export type ChampionId =
  | 'grettle'
  | 'oldFuse'
  | 'weaver'
  | 'brakeman'
  | 'hollowAnna'
  | 'wardenKrail'
  | 'ashwing'
  | 'jost'
  // The Frost Caverns
  | 'whitetooth'
  | 'halvar'
  | 'gnawer'
  | 'silkMother'
  | 'brannok'
  | 'lund'
  | 'paleSister'
  | 'colossus'
  // The Lava Chambers
  | 'emberjaw'
  | 'twotail'
  | 'abel'
  | 'vesna'
  | 'cinder'
  | 'motherAsh'
  | 'kilnheart'
  | 'slagfist'
  // The Enchanted Jungle
  | 'bristle'
  | 'mossback'
  | 'ladyNettle'
  | 'quietOne'
  | 'ramhorn'
  | 'grannyMorel'
  | 'sickle'
  | 'hollowKing'
  // The Origin of the Curse
  | 'leftHand'
  | 'gunnar'
  | 'hushed'
  | 'lapidary'
  | 'doorkeeper'
  | 'firstVoice'
  | 'nobody'
  | 'sexton';

export interface ChampionDef {
  kind: EnemyKind;
  modifiers: readonly [EliteModifier, EliteModifier];
  /** Compared to a normal enemy of its kind. */
  size: number;
  health: number;
  damage: number;
}

/** What all champions have in common. */
export const CHAMPION = {
  poise: 3,
  mass: 2.2,
  /** They call for help when their health falls below these shares. */
  calls: [0.66, 0.33],
  /** How many answer each call. */
  help: 3,
  /** Only small enemies answer: their price in a pack is below this. */
  light: 2.6,
  /** Seconds of slow time when one falls. */
  slow: 0.5,
} as const;

/**
 * Named enemies. Each one lives in a corner of its own, guards good loot, and stays dead once it is beaten.
 * Health and damage come on top of the depth it lives in.
 */
export const CHAMPIONS: Readonly<Record<ChampionId, ChampionDef>> = {
  grettle: { kind: 'rat', modifiers: ['swift', 'commander'], size: 2.3, health: 26, damage: 1.7 },
  oldFuse: { kind: 'powder', modifiers: ['volatile', 'shielded'], size: 1.35, health: 8, damage: 1.2 },
  weaver: { kind: 'crawler', modifiers: ['splitting', 'swift'], size: 1.75, health: 13, damage: 1.35 },
  brakeman: { kind: 'driller', modifiers: ['enraged', 'vampiric'], size: 1.35, health: 8, damage: 1.25 },
  hollowAnna: {
    kind: 'dowser',
    modifiers: ['cursedGround', 'shielded'],
    size: 1.35,
    health: 11,
    damage: 1.25,
  },
  wardenKrail: { kind: 'guard', modifiers: ['vampiric', 'commander'], size: 1.35, health: 6.5, damage: 1.25 },
  ashwing: { kind: 'bat', modifiers: ['volatile', 'swift'], size: 1.95, health: 17, damage: 1.45 },
  jost: { kind: 'miner', modifiers: ['enraged', 'splitting'], size: 1.42, health: 10, damage: 1.35 },
  whitetooth: { kind: 'frostling', modifiers: ['swift', 'commander'], size: 1.9, health: 27, damage: 1.6 },
  halvar: { kind: 'iceHunter', modifiers: ['shielded', 'swift'], size: 1.3, health: 11, damage: 1.25 },
  gnawer: { kind: 'frostling', modifiers: ['splitting', 'volatile'], size: 2.1, health: 32, damage: 1.7 },
  silkMother: { kind: 'frostSpider', modifiers: ['commander', 'swift'], size: 1.7, health: 17, damage: 1.35 },
  brannok: { kind: 'frozenMiner', modifiers: ['enraged', 'splitting'], size: 1.42, health: 11, damage: 1.35 },
  lund: { kind: 'iceHunter', modifiers: ['volatile', 'commander'], size: 1.3, health: 13, damage: 1.3 },
  paleSister: {
    kind: 'frostWraith',
    modifiers: ['cursedGround', 'shielded'],
    size: 1.35,
    health: 12,
    damage: 1.3,
  },
  colossus: { kind: 'iceGolem', modifiers: ['vampiric', 'commander'], size: 1.3, health: 6.5, damage: 1.2 },
  emberjaw: { kind: 'salamander', modifiers: ['swift', 'commander'], size: 1.55, health: 11, damage: 1.3 },
  twotail: { kind: 'salamander', modifiers: ['enraged', 'splitting'], size: 1.5, health: 11, damage: 1.3 },
  abel: { kind: 'fireDemon', modifiers: ['shielded', 'swift'], size: 1.32, health: 13, damage: 1.25 },
  vesna: { kind: 'ashHound', modifiers: ['commander', 'swift'], size: 1.55, health: 17, damage: 1.35 },
  cinder: { kind: 'ashHound', modifiers: ['enraged', 'splitting'], size: 1.6, health: 18, damage: 1.35 },
  motherAsh: {
    kind: 'cinderPriest',
    modifiers: ['cursedGround', 'shielded'],
    size: 1.35,
    health: 13,
    damage: 1.3,
  },
  kilnheart: {
    kind: 'lavaGolem',
    modifiers: ['volatile', 'commander'],
    size: 1.28,
    health: 5.5,
    damage: 1.2,
  },
  // His shell and his shield are already two walls, so there is less behind them.
  slagfist: { kind: 'lavaGolem', modifiers: ['vampiric', 'shielded'], size: 1.3, health: 1.9, damage: 1 },
  bristle: { kind: 'thornling', modifiers: ['commander', 'swift'], size: 2, health: 32, damage: 1.5 },
  mossback: { kind: 'rootwalker', modifiers: ['shielded', 'enraged'], size: 1.35, health: 10, damage: 1.25 },
  ladyNettle: {
    kind: 'spittingBloom',
    modifiers: ['cursedGround', 'commander'],
    size: 1.45,
    health: 15,
    damage: 1.3,
  },
  quietOne: { kind: 'bladeMantis', modifiers: ['swift', 'shielded'], size: 1.35, health: 15, damage: 1.25 },
  ramhorn: {
    kind: 'hornedBeetle',
    modifiers: ['volatile', 'commander'],
    size: 1.3,
    health: 6.2,
    damage: 1.2,
  },
  grannyMorel: {
    kind: 'sporeMother',
    modifiers: ['commander', 'cursedGround'],
    size: 1.4,
    health: 13,
    damage: 1.3,
  },
  sickle: { kind: 'bladeMantis', modifiers: ['enraged', 'splitting'], size: 1.4, health: 15, damage: 1.3 },
  hollowKing: {
    kind: 'rootwalker',
    modifiers: ['vampiric', 'commander'],
    size: 1.42,
    health: 12,
    damage: 1.3,
  },
  leftHand: { kind: 'graveHand', modifiers: ['swift', 'commander'], size: 2.4, health: 34, damage: 1.5 },
  gunnar: { kind: 'delver', modifiers: ['volatile', 'enraged'], size: 1.35, health: 11, damage: 1.25 },
  hushed: { kind: 'shade', modifiers: ['swift', 'shielded'], size: 1.35, health: 16, damage: 1.25 },
  lapidary: {
    kind: 'shardCaster',
    modifiers: ['cursedGround', 'commander'],
    size: 1.38,
    health: 15,
    damage: 1.3,
  },
  doorkeeper: {
    kind: 'tombGuardian',
    modifiers: ['vampiric', 'commander'],
    size: 1.3,
    health: 6,
    damage: 1.2,
  },
  firstVoice: {
    kind: 'graveSinger',
    modifiers: ['commander', 'cursedGround'],
    size: 1.4,
    health: 14,
    damage: 1.3,
  },
  nobody: { kind: 'shade', modifiers: ['enraged', 'splitting'], size: 1.4, health: 16, damage: 1.3 },
  sexton: { kind: 'delver', modifiers: ['vampiric', 'commander'], size: 1.42, health: 12, damage: 1.3 },
};
