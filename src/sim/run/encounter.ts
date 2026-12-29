import type { ChampionId } from '../../content/champions.ts';
import { ELITE, ELITE_MODIFIERS, type EliteModifier } from '../../content/elites.ts';
import { ENEMIES, ENEMY_KINDS, type EnemyKind } from '../../content/enemies.ts';
import { HORDE } from '../../content/realm.ts';
import type { Rng } from '../../shared/rng.ts';

/** Several of the same kind who come together. */
export interface Group {
  kind: EnemyKind;
  count: number;
  elite?: EliteModifier;
  champion?: ChampionId;
}

export interface EncounterOrder {
  budget: number;
  /** Kinds that may appear. */
  kinds: readonly EnemyKind[];
  /** Must be part of it, for example a kind the player meets for the first time. */
  lead?: EnemyKind;
  elite?: boolean;
  /** Hordes may have more of the same kind. 1 is normal. Heavy ones never become more. */
  crowd?: number;
  /** Somebody of this kind is there already and leads them. A heavy one brings no second heavy one. */
  leader?: EnemyKind;
}

export const groupCost = (g: Group): number => {
  const def = ENEMIES[g.kind];
  return def.cost * g.count * (g.elite ? ELITE.cost : 1);
};

/**
 * Spends a budget on a mixed group that makes sense together:
 * somebody in front, few throwers, one support at most, and no crowd of a single kind.
 */
export function planEncounter(rng: Rng, order: EncounterOrder): Group[] {
  const groups: Group[] = [];
  const count = new Map<EnemyKind, number>();
  const has = (k: EnemyKind): number => count.get(k) ?? 0;
  const heavy = (k: EnemyKind): boolean => ENEMIES[k].cost >= HORDE.heavy;
  // Two giants side by side are a wall for everybody with a short reach.
  const alone = order.leader !== undefined && heavy(order.leader) && order.kinds.some((k) => !heavy(k));
  const fits = (k: EnemyKind): boolean => !(alone && heavy(k));
  const most = (k: EnemyKind): number =>
    heavy(k) ? ENEMIES[k].most : Math.round(ENEMIES[k].most * (order.crowd ?? 1));
  if (order.leader) count.set(order.leader, 1);
  let left = order.budget;
  const add = (kind: EnemyKind, elite?: EliteModifier): void => {
    const g: Group = { kind, count: elite ? 1 : ENEMIES[kind].packSize, ...(elite ? { elite } : {}) };
    groups.push(g);
    count.set(kind, has(kind) + g.count);
    left -= groupCost(g);
  };

  if (order.lead) add(order.lead);
  if (order.elite) {
    const able = order.kinds.filter(
      (k) => !ENEMIES[k].plain && ENEMIES[k].cost * ELITE.cost <= order.budget * 0.75,
    );
    const kind = able.length > 0 ? rng.pick(able) : 'rat';
    // Bodies that hardly walk make poor use of modifiers that need walking.
    const fitting = ELITE_MODIFIERS.filter(
      (m) => !(kind === 'powder' && m === 'vampiric') && !(kind === 'bat' && m === 'cursedGround'),
    );
    add(kind, rng.pick(fitting));
  }
  if (!groups.some((g) => ENEMIES[g.kind].front)) {
    const front = order.kinds.filter(
      (k) => fits(k) && ENEMIES[k].front && ENEMIES[k].cost * ENEMIES[k].packSize <= left,
    );
    if (front.length > 0) add(rng.pick(front));
  }
  for (let guard = 0; guard < 60; guard++) {
    const able = ENEMY_KINDS.filter((k) => {
      const def = ENEMIES[k];
      return (
        order.kinds.includes(k) &&
        fits(k) &&
        def.cost * def.packSize <= left + 0.01 &&
        has(k) + def.packSize <= most(k)
      );
    });
    if (able.length === 0) break;
    // What is already there often becomes less likely, so groups stay mixed.
    const weights = able.map((k) => ENEMIES[k].weight / (1 + has(k) / ENEMIES[k].packSize));
    let roll = rng.range(
      0,
      weights.reduce((a, b) => a + b, 0),
    );
    let pick = able[0];
    for (let i = 0; i < able.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        pick = able[i];
        break;
      }
    }
    add(pick);
  }
  return groups;
}
