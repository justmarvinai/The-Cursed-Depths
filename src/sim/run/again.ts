import type { ChampionId } from '../../content/champions.ts';
import type { EliteModifier } from '../../content/elites.ts';
import type { EnemyKind } from '../../content/enemies.ts';
import type { World } from '../world.ts';
import type { Group } from './encounter.ts';

/** Somebody of a wave who is still on the way into the hall. */
export interface Comer {
  kind: EnemyKind;
  x: number;
  z: number;
  elite?: EliteModifier;
  champion?: ChampionId;
}

/**
 * Who was left of a wave when the hero fell. The next try only meets those: whoever was beaten stays beaten.
 * Copies, and what somebody has called out of the ground, do not count.
 */
export function leftOver(world: World, pending: readonly Comer[]): Group[] {
  const all: Group[] = pending.map(({ kind, elite, champion }) => ({
    ...{ kind, count: 1 },
    ...(elite ? { elite } : {}),
    ...(champion ? { champion } : {}),
  }));
  for (const e of world.enemies) {
    if (e.home || e.raised || e.state === 'dead' || e.def.role === 'boss' || e.size < 1) continue;
    const champion = e.elite?.champion;
    const elite = champion ? undefined : e.elite?.modifiers[0];
    all.push({
      ...{ kind: e.def.kind, count: 1 },
      ...(elite ? { elite } : {}),
      ...(champion ? { champion } : {}),
    });
  }
  return all;
}
