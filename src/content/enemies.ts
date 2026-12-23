import type { EnemyDef, EnemyKind } from './enemyTypes.ts';
import { FOREMAN } from './foreman.ts';
import { FROST_ENEMIES } from './frostEnemies.ts';
import { MINE_ENEMIES } from './mineEnemies.ts';
import { FROST_WARDEN } from './warden.ts';

export type * from './enemyTypes.ts';

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  ...MINE_ENEMIES,
  ...FROST_ENEMIES,
  foreman: FOREMAN,
  frostWarden: FROST_WARDEN,
};
/** Everybody who lives in packs. Bosses stand alone. */
export const ENEMY_KINDS = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => ENEMIES[k].role !== 'boss');

const MINE = [
  ...(Object.keys(MINE_ENEMIES) as EnemyKind[]),
  'foreman',
] as const satisfies readonly EnemyKind[];
const FROST = [
  ...(Object.keys(FROST_ENEMIES) as EnemyKind[]),
  'frostWarden',
] as const satisfies readonly EnemyKind[];

/** Everybody who can turn up in a layer. Practice rooms and the village have none, there it is the mine. */
export const kindsOf = (layer = 1): readonly EnemyKind[] => (layer === 2 ? FROST : MINE);

/** No warning is ever shorter than this, whatever makes an enemy faster. */
export const MIN_WARNING = { light: 0.35, heavy: 0.7 } as const;
