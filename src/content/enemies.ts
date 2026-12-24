import { ANCIENT_ROOT, ROOT_NODE } from './ancientRoot.ts';
import { COLOSSUS_HAND, FLAME_COLOSSUS } from './colossus.ts';
import type { EnemyDef, EnemyKind } from './enemyTypes.ts';
import { FOREMAN } from './foreman.ts';
import { FROST_ENEMIES } from './frostEnemies.ts';
import { GRAVEDIGGER } from './gravedigger.ts';
import { JUNGLE_ENEMIES } from './jungleEnemies.ts';
import { LAVA_ENEMIES } from './lavaEnemies.ts';
import { MINE_ENEMIES } from './mineEnemies.ts';
import { TOMB_ENEMIES } from './tombEnemies.ts';
import { BOSS_ECHO, UNQUIET_ONE } from './unquietOne.ts';
import { FROST_WARDEN } from './warden.ts';

export type * from './enemyTypes.ts';

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  ...MINE_ENEMIES,
  ...FROST_ENEMIES,
  ...LAVA_ENEMIES,
  ...JUNGLE_ENEMIES,
  ...TOMB_ENEMIES,
  foreman: FOREMAN,
  frostWarden: FROST_WARDEN,
  flameColossus: FLAME_COLOSSUS,
  colossusHand: COLOSSUS_HAND,
  ancientRoot: ANCIENT_ROOT,
  rootNode: ROOT_NODE,
  gravedigger: GRAVEDIGGER,
  unquietOne: UNQUIET_ONE,
  bossEcho: BOSS_ECHO,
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
const LAVA = [
  ...(Object.keys(LAVA_ENEMIES) as EnemyKind[]),
  'flameColossus',
] as const satisfies readonly EnemyKind[];

const JUNGLE = [
  ...(Object.keys(JUNGLE_ENEMIES) as EnemyKind[]),
  'ancientRoot',
  'rootNode',
] as const satisfies readonly EnemyKind[];

/** Those whom the curse has brought down to the tomb from the layers above. */
export const CORRUPTED = [
  ...(['miner', 'guard', 'lantern'] as const),
  ...(['frozenMiner', 'iceHunter'] as const),
  ...(['ashHound', 'fireDemon'] as const),
  ...(['rootwalker', 'bladeMantis'] as const),
] as const satisfies readonly EnemyKind[];
const TOMB = [
  ...(Object.keys(TOMB_ENEMIES) as EnemyKind[]),
  ...CORRUPTED,
  'gravedigger',
  'unquietOne',
  'bossEcho',
] as const satisfies readonly EnemyKind[];

/** Everybody who can turn up in a layer. Practice rooms and the village have none, there it is the mine. */
export const kindsOf = (look = 1): readonly EnemyKind[] =>
  [MINE, FROST, LAVA, JUNGLE, TOMB][look - 1] ?? MINE;

/** Does somebody belong to the tomb? */
export const isTomb = (kind: EnemyKind): boolean =>
  kind in TOMB_ENEMIES || kind === 'gravedigger' || kind === 'unquietOne' || kind === 'bossEcho';

/** Is somebody made of leaves and roots, or has lived among them for too long? */
export const isWild = (kind: EnemyKind): boolean =>
  kind in JUNGLE_ENEMIES || kind === 'ancientRoot' || kind === 'rootNode';

/** No warning is ever shorter than this, whatever makes an enemy faster. */
export const MIN_WARNING = { light: 0.35, heavy: 0.7 } as const;
