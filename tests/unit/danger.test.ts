import { describe, expect, it } from 'vitest';
import {
  DANGER,
  dangerOf,
  enemyDamageScale,
  enemyHealthScale,
  GROWTH,
  TOKENS,
} from '../../src/content/balance.ts';
import { CLASSES } from '../../src/content/classes.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { expectedGear, firstGear } from '../../src/content/gear.ts';
import type { PackSpot } from '../../src/content/map.ts';
import { ATTRIBUTES, expectedLevel, LEVEL } from '../../src/content/progress.ts';
import { HORDE } from '../../src/content/realm.ts';
import {
  deriveStats,
  noAttributes,
  reductionOf,
  type Stats,
  strengthOf,
  toughnessOf,
} from '../../src/sim/items/stats.ts';
import { shareOf } from '../../src/sim/realm/packs.ts';
import { TASTES } from '../tools/styles.ts';

const LAYERS = [1, 2, 3, 4, 5];
const FLOORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** People of all classes who come to a level with the usual gear. */
function statsAt(depth: number): Stats[] {
  const { tier, rank } = expectedGear(depth);
  const points = (expectedLevel(depth) - 1) * LEVEL.points;
  return CLASSES.map((hero) => {
    const attributes = noAttributes();
    const likes = ATTRIBUTES.filter((a) => TASTES[hero].attributes.includes(a));
    for (const a of likes) attributes[a] = Math.round(points / likes.length);
    return deriveStats({
      ...{ hero, attributes, gear: firstGear(tier, rank) },
      keepsakes: Math.min(9, Math.floor(depth / 2)),
      graves: 0,
    });
  });
}

/** What they are worth, compared with the first step. */
const heroesAt = (depth: number): { strength: number; toughness: number }[] =>
  statsAt(depth).map((s) => ({ strength: strengthOf(s), toughness: toughnessOf(s, depth) }));

const mean = (list: readonly number[]): number =>
  Math.exp(list.reduce((sum, v) => sum + Math.log(v), 0) / list.length);

describe('The difficulty of a level', () => {
  it('goes from 1 to 9 in the first stage, from 2 to 10 in the second one, and so on', () => {
    for (const layer of LAYERS)
      expect(FLOORS.map((f) => dangerOf(layer, f))).toEqual(FLOORS.map((f) => layer + f - 1));
    // Nothing is as hard as the end.
    expect(dangerOf(6, 1)).toBe(15);
  });

  it('means that enemies last longer and hit harder than a hero has grown, with every step', () => {
    for (const layer of LAYERS)
      for (const what of ['health', 'damage'] as const) {
        const now = FLOORS.map((f) => DANGER[what](dangerOf(layer, f)));
        for (let i = 1; i < now.length; i++) expect(now[i]).toBeGreaterThan(now[i - 1]);
      }
    // In plain numbers no level is easier than the one before it. Between two stages the hero gets new gear first.
    for (const layer of LAYERS)
      for (let f = 2; f <= 10; f++) {
        expect(enemyHealthScale(layer, f)).toBeGreaterThan(enemyHealthScale(layer, f - 1));
        expect(enemyDamageScale(layer, f)).toBeGreaterThan(enemyDamageScale(layer, f - 1));
      }
  });

  it('is measured with real heroes of all classes', () => {
    const first = heroesAt(1);
    const [strength, toughness] = [mean(first.map((h) => h.strength)), mean(first.map((h) => h.toughness))];
    for (const layer of LAYERS)
      for (const [i, floor] of [1, 10].entries()) {
        const here = heroesAt((layer - 1) * 10 + floor);
        const share = (all: readonly number[], base: number, meant: number): number =>
          mean(all) / base / meant;
        const s = share(
          here.map((h) => h.strength),
          strength,
          GROWTH.strength[layer - 1][i],
        );
        const t = share(
          here.map((h) => h.toughness),
          toughness,
          GROWTH.toughness[layer - 1][i],
        );
        for (const v of [s, t]) {
          expect(v, `layer ${layer}, level ${floor}`).toBeGreaterThan(0.88);
          expect(v, `layer ${layer}, level ${floor}`).toBeLessThan(1.14);
        }
      }
  });

  it('leaves nobody of any class with less than two thirds of their health after one blow of a boss', () => {
    const bosses = [
      ['foreman', 1, 10],
      ['ancientRoot', 2, 10],
      ['frostWarden', 3, 10],
      ['flameColossus', 4, 10],
      ['gravedigger', 5, 10],
      ['unquietOne', 6, 1],
    ] as const;
    for (const [kind, layer, floor] of bosses) {
      const { attacks, damage } = ENEMIES[kind];
      const depth = (layer - 1) * 10 + floor;
      for (const s of statsAt(depth))
        for (const a of attacks) {
          const load = a.damage * damage * enemyDamageScale(layer, floor);
          const share = (load * (1 - reductionOf(s, depth, a.element ?? null))) / s.maxHealth;
          expect(share, `${kind}: ${a.id}`).toBeLessThan(0.35);
        }
    }
  });

  it('brings larger groups, and more of them attack at the same time', () => {
    for (let d = 2; d <= 15; d++) {
      expect(HORDE.crowd(d)).toBeGreaterThan(HORDE.crowd(d - 1));
      expect(HORDE.waves(d)).toBeGreaterThan(HORDE.waves(d - 1));
    }
    for (const list of [TOKENS.melee, TOKENS.ranged])
      for (let i = 1; i < list.length; i++) expect(list[i][1]).toBeGreaterThan(list[i - 1][1]);
  });
});

describe('Groups next to each other', () => {
  const at = (x: number, budget: number, more: Partial<PackSpot> = {}): PackSpot => ({
    ...{ id: `p${x}`, x, z: 0, radius: 3, budget, kinds: ['rat'] },
    ...more,
  });

  it('share their numbers when all of them would come at once', () => {
    const alone = at(0, 15);
    expect(shareOf(alone, [alone, at(30, 15)])).toBe(1);
    const close = [alone, at(8, 15), at(-9, 15)];
    const together = close.reduce((sum, p) => sum + p.budget * shareOf(p, close), 0);
    expect(shareOf(alone, close)).toBeLessThan(0.5);
    expect(together).toBeLessThan(HORDE.together.most * 1.5);
  });
});
