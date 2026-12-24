import { ANCIENT } from './ancientRoot.ts';
import { COLOSSUS } from './colossus.ts';
import type { BossKind, EnemyKind } from './enemyTypes.ts';
import { BOSS } from './foreman.ts';
import { DIGGER } from './gravedigger.ts';
import type { UniqueId } from './items/types.ts';
import { UNQUIET } from './unquietOne.ts';
import { WARDEN } from './warden.ts';

type Each = readonly [number, number, number];

/** What every boss needs, whatever else it can do. */
export interface BossPlan {
  /** Shares of the health at which the next phase begins. */
  phases: readonly [number, number];
  /** Walking and attacking get faster with each phase. */
  speed: Each;
  pace: Each;
  /** Runs when the player is further away than this. */
  sprint: { from: number; speed: number };
  /** Seconds to show its face before the fight begins. */
  intro: number;
  /** The gate behind it opens this long after its death. */
  outro: number;
  /** The treasure falls when the body hits the ground. */
  spoils: number;
  /** Seconds after which it thinks of something else because the player keeps away. */
  patience: number;
  /** Whoever stands behind it for this long gets an answer. */
  crowded: { time: number; reach: number };
  /** Share of the health lost in one go before it makes room, and how fast it forgets. */
  sore: { limit: number; forgets: number };
  /** Extra damage while it is dazed. */
  open: number;
  /** The spinning attack: speed, seconds for one turn, and how well it follows. */
  spin: { speed: number; turn: number; steer: number };
  /** Poise comes back this fast, and it cannot be thrown off balance again for this long. */
  poise: { back: number; rest: number };
  /** The cry between two phases pushes the player away. */
  push: { reach: number; speed: number };
  /** Frost builds up this much slower than on others. */
  chill: number;
  gold: number;
  /** Everybody who wins gets this. After the last one there is something better: the end. */
  prize: UniqueId | null;
}

export const BOSS_PLANS: Readonly<Record<BossKind, BossPlan>> = {
  foreman: BOSS,
  frostWarden: WARDEN,
  flameColossus: COLOSSUS,
  ancientRoot: ANCIENT,
  gravedigger: DIGGER,
  unquietOne: UNQUIET,
};

export const isBoss = (kind: EnemyKind): kind is BossKind => kind in BOSS_PLANS;
export const planOf = (kind: EnemyKind): BossPlan => {
  // A hand is part of the giant it belongs to.
  if (kind === 'colossusHand') return COLOSSUS;
  if (kind === 'rootNode') return ANCIENT;
  if (kind === 'bossEcho') return UNQUIET;
  if (!isBoss(kind)) throw new Error(`"${kind}" is not a boss`);
  return BOSS_PLANS[kind];
};
