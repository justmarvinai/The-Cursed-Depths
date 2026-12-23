import { ELITE, ELITE_MODIFIERS, type EliteModifier } from '../../content/elites.ts';
import { ENEMIES, ENEMY_KINDS, type EnemyKind } from '../../content/enemies.ts';
import type { Rng } from '../../shared/rng.ts';

export interface Group {
  kind: EnemyKind;
  count: number;
  elite?: EliteModifier;
}

export interface EncounterOrder {
  budget: number;
  /** Kinds that may appear. */
  kinds: readonly EnemyKind[];
  /** Must be part of it, for example a kind the player meets for the first time. */
  lead?: EnemyKind;
  elite?: boolean;
}

/** How likely a kind is chosen when it is affordable. */
const WEIGHT: Record<EnemyKind, number> = {
  rat: 1,
  miner: 1.25,
  bat: 0.85,
  powder: 0.75,
  guard: 0.6,
  lantern: 0.4,
  foreman: 0,
};
/** These hold the player's attention. Throwers and supports never come without them. */
const FRONT: readonly EnemyKind[] = ['rat', 'miner', 'guard'];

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
  const count: Record<EnemyKind, number> = {
    rat: 0,
    miner: 0,
    bat: 0,
    powder: 0,
    guard: 0,
    lantern: 0,
    foreman: 0,
  };
  let left = order.budget;
  const add = (kind: EnemyKind, elite?: EliteModifier): void => {
    const g: Group = { kind, count: elite ? 1 : ENEMIES[kind].packSize, ...(elite ? { elite } : {}) };
    groups.push(g);
    count[kind] += g.count;
    left -= groupCost(g);
  };

  if (order.lead) add(order.lead);
  if (order.elite) {
    const able = order.kinds.filter(
      (k) => k !== 'lantern' && ENEMIES[k].cost * ELITE.cost <= order.budget * 0.75,
    );
    const kind = able.length > 0 ? rng.pick(able) : 'rat';
    // Bodies that hardly walk make poor use of modifiers that need walking.
    const fitting = ELITE_MODIFIERS.filter(
      (m) => !(kind === 'powder' && m === 'vampiric') && !(kind === 'bat' && m === 'cursedGround'),
    );
    add(kind, rng.pick(fitting));
  }
  if (!groups.some((g) => FRONT.includes(g.kind))) {
    const front = FRONT.filter(
      (k) => order.kinds.includes(k) && ENEMIES[k].cost * ENEMIES[k].packSize <= left,
    );
    if (front.length > 0) add(rng.pick(front));
  }
  for (let guard = 0; guard < 60; guard++) {
    const able = ENEMY_KINDS.filter((k) => {
      const def = ENEMIES[k];
      return (
        order.kinds.includes(k) &&
        def.cost * def.packSize <= left + 0.01 &&
        count[k] + def.packSize <= def.most
      );
    });
    if (able.length === 0) break;
    // What is already there often becomes less likely, so groups stay mixed.
    const weights = able.map((k) => WEIGHT[k] / (1 + count[k] / ENEMIES[k].packSize));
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
