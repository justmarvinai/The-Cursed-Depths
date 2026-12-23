import type { EliteModifier } from './elites.ts';
import type { EnemyKind } from './enemyTypes.ts';

export type ChampionId =
  'grettle' | 'oldFuse' | 'weaver' | 'brakeman' | 'hollowAnna' | 'wardenKrail' | 'ashwing' | 'jost';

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
};
