import { describe, expect, it } from 'vitest';
import { PLAIN_LOOK } from '../../src/content/appearance.ts';
import { CLASS, CLASSES, type HeroClass, STEAL_CURVE, stealFor } from '../../src/content/classes.ts';
import { COSMETIC, COSMETICS, ON_SALE } from '../../src/content/cosmetics.ts';
import {
  ARMOUR,
  expectedGear,
  FORGE_COST,
  firstGear,
  GRADES,
  gradeOf,
  PIECES,
  RANKS,
  rankCost,
  TIERS,
} from '../../src/content/gear.ts';
import { POWERS, type PowerId } from '../../src/content/powers.ts';
import { CAPS, LEVEL, xpFor } from '../../src/content/progress.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { ALL_TRIMS, ARMS, armourModel, trimModel } from '../../src/content/wardrobe.ts';
import { Rng } from '../../src/shared/rng.ts';
import { Growth } from '../../src/sim/entities/growth.ts';
import {
  become,
  canWork,
  dressUp,
  forge,
  forgePrice,
  raise,
  statsWith,
  workOn,
} from '../../src/sim/items/actions.ts';
import { powersOf } from '../../src/sim/items/kit.ts';
import { addPattern, addSurprise, addWear } from '../../src/sim/items/parts.ts';
import {
  deriveStats,
  noAttributes,
  reductionOf,
  type Stats,
  strengthOf,
  toughnessOf,
} from '../../src/sim/items/stats.ts';
import { World } from '../../src/sim/world.ts';
import { gearName } from '../../src/ui/gearText.ts';
import { dummy, emptyWorld, hits, press, run } from './helpers.ts';

const stats = (hero: HeroClass, tier = 1, rank = 0): Stats =>
  deriveStats({ hero, gear: firstGear(tier, rank), attributes: noAttributes(), keepsakes: 0, graves: 0 });

describe('the six classes', () => {
  it('have a weapon of their own, a trait, and something new in every stage', () => {
    expect(new Set(CLASSES.map((c) => CLASS[c].weapon)).size).toBe(CLASSES.length);
    for (const c of CLASSES) {
      const { trait, weaponPowers, setPowers } = CLASS[c];
      expect(weaponPowers).toHaveLength(TIERS - 1);
      expect(setPowers).toHaveLength(TIERS - 1);
      expect(powersOf(c, firstGear())).toEqual(new Set([trait]));
      for (let tier = 2; tier <= TIERS; tier++)
        expect(powersOf(c, firstGear(tier))).toEqual(
          new Set([trait, weaponPowers[tier - 2], setPowers[tier - 2]]),
        );
    }
  });

  it('all have names, stories and pictures for every stage', () => {
    for (const c of CLASSES) {
      expect(TEXT.hero.classes[c].about.length).toBeGreaterThan(20);
      expect(ARMS[c]).toHaveLength(TIERS);
      for (const p of ARMOUR) expect(armourModel(c, p)).toMatch(/^[a-z]+-[a-z]+$/);
    }
    const names = CLASSES.flatMap((c) =>
      PIECES.flatMap((p) => Array.from({ length: TIERS }, (_, i) => gearName(c, p, i + 1))),
    );
    expect(new Set(names).size).toBe(names.length);
    for (let tier = 2; tier <= TIERS; tier++)
      expect(ARMOUR.some((p) => ALL_TRIMS.includes(trimModel(tier, p) ?? ''))).toBe(true);
    for (const id of Object.keys(POWERS) as PowerId[])
      expect(TEXT.hero.powers[id].effect.length).toBeGreaterThan(10);
  });

  it('everything that a power can do belongs to somebody', () => {
    const used = new Set(
      CLASSES.flatMap((c) => [CLASS[c].trait, ...CLASS[c].weaponPowers, ...CLASS[c].setPowers]),
    );
    expect(Object.keys(POWERS).filter((p) => !used.has(p as PowerId))).toEqual([]);
  });

  it('are different, but none of them is far better than the others', () => {
    const all = CLASSES.map((c) => ({ power: strengthOf(stats(c)), life: toughnessOf(stats(c), 1) }));
    const spread = (v: readonly number[]): number => Math.max(...v) / Math.min(...v);
    expect(spread(all.map((a) => a.power))).toBeGreaterThan(1.15);
    expect(spread(all.map((a) => a.life))).toBeGreaterThan(1.05);
    // Twin daggers count for less than they do on paper, because they meet fewer enemies at once.
    const worth = CLASSES.map((c, i) => all[i].power * all[i].life * (c === 'assassin' ? 0.8 : 1));
    expect(spread(worth)).toBeLessThan(1.3);
  });
});

describe('gear', () => {
  it('gets better with every step, and a new pattern beats the old piece with all of its steps', () => {
    for (const c of CLASSES)
      for (let tier = 1; tier <= TIERS; tier++) {
        for (let rank = 0; rank < RANKS; rank++) {
          expect(strengthOf(stats(c, tier, rank + 1))).toBeGreaterThan(strengthOf(stats(c, tier, rank)));
          expect(toughnessOf(stats(c, tier, rank + 1), 10)).toBeGreaterThan(
            toughnessOf(stats(c, tier, rank), 10),
          );
        }
        if (tier === TIERS) continue;
        expect(strengthOf(stats(c, tier + 1))).toBeGreaterThan(strengthOf(stats(c, tier, RANKS)) * 1.1);
        expect(toughnessOf(stats(c, tier + 1), 20)).toBeGreaterThan(toughnessOf(stats(c, tier, RANKS), 20));
      }
    expect(gradeOf({ tier: TIERS, rank: RANKS })).toBe(GRADES);
  });

  it('never lifts anything above its limit', () => {
    for (const c of CLASSES) {
      const s = stats(c, TIERS, RANKS);
      expect(s.critChance).toBeLessThanOrEqual(CAPS.critChance);
      expect(reductionOf(s, 1)).toBeLessThanOrEqual(CAPS.reduction);
      expect(s.dashCooldown).toBeGreaterThan(0.5);
      expect(s.attackSpeed).toBeLessThanOrEqual(1 + CAPS.attackSpeed);
    }
  });

  it('is made better at a fire, for scraps and cores', () => {
    const w = emptyWorld();
    const { kit } = w.player;
    expect(canWork(w, 'weapon')).toMatchObject({ enough: false });
    expect(workOn(w, 'weapon')).toBe(false);
    kit.scraps = 500;
    kit.cores = 9;
    const { hit } = w.player.stats;
    const cost = rankCost('weapon', kit.gear.weapon);
    expect(workOn(w, 'weapon')).toBe(true);
    expect(kit.scraps).toBe(500 - (cost?.scraps ?? 0));
    expect(w.player.stats.hit).toBeGreaterThan(hit);
    expect(w.drainEvents()).toContainEqual({ type: 'worked', piece: 'weapon', rank: 1 });
    for (let i = 1; i < RANKS; i++) expect(workOn(w, 'weapon')).toBe(true);
    // The pattern has nothing left to give.
    expect(rankCost('weapon', kit.gear.weapon)).toBeNull();
    expect(workOn(w, 'weapon')).toBe(false);
  });

  it('is made anew at the forge, for gems, and only with the pattern of a boss', () => {
    const w = emptyWorld();
    const p = w.player;
    p.shards = 500;
    p.kit.gear.chest = { tier: 1, rank: 4 };
    expect(forgePrice(w, 'chest')).toBeNull();
    expect(forge(w, 'chest')).toBe(false);
    addPattern(w, 2, 0, 0);
    expect(forgePrice(w, 'chest')).toBe(FORGE_COST.chest);
    const before = p.stats;
    expect(forge(w, 'chest')).toBe(true);
    expect(p.kit.gear.chest).toEqual({ tier: 2, rank: 0 });
    expect(p.shards).toBe(500 - FORGE_COST.chest);
    expect(statsWith(w, {}).maxHealth).toBeGreaterThan(before.maxHealth);
    // One pattern is one stage.
    expect(forge(w, 'chest')).toBe(false);
    // A pattern is never lost, and nobody gets an old one twice.
    w.drainEvents();
    addPattern(w, 1, 0, 0);
    addPattern(w, 2, 0, 0);
    addPattern(w, TIERS + 1, 0, 0);
    expect(p.kit.pattern).toBe(2);
    expect(w.drainEvents()).toEqual([]);
  });

  it('gives the power of a set only when all five pieces are made for it', () => {
    const gear = firstGear(2);
    gear.boots = { tier: 1, rank: 5 };
    expect(powersOf('knight', gear).has('thorns')).toBe(false);
    gear.boots = { tier: 2, rank: 0 };
    expect(powersOf('knight', gear).has('thorns')).toBe(true);
    // Whoever is ahead with four pieces keeps what all five can do.
    for (const p of ['helmet', 'chest', 'gloves', 'trousers'] as const) gear[p] = { tier: 3, rank: 0 };
    expect(powersOf('knight', gear).has('thorns')).toBe(true);
    expect(powersOf('knight', gear).has('colossus')).toBe(false);
  });

  it('keeps the share of health when the maximum changes', () => {
    const w = new World(1);
    const p = w.player;
    p.health = p.maxHealth / 2;
    p.kit.gear.chest = { tier: 3, rank: 0 };
    p.refresh();
    expect(p.health / p.maxHealth).toBeCloseTo(0.5, 1);
  });

  it('is expected to grow along with the way down', () => {
    let last = -1;
    for (let depth = 1; depth <= 60; depth++) {
      const grade = gradeOf(expectedGear(depth));
      expect(grade).toBeGreaterThanOrEqual(last);
      last = grade;
    }
    expect(expectedGear(1)).toEqual({ tier: 1, rank: 0 });
    expect(expectedGear(10)).toEqual({ tier: 1, rank: RANKS });
    expect(expectedGear(11)).toEqual({ tier: 2, rank: 0 });
  });
});

describe('life steal', () => {
  it('gives more for a second enemy, and less and less for everybody after that', () => {
    for (let n = 1; n < STEAL_CURVE.length - 1; n++) expect(stealFor(n + 1)).toBeGreaterThan(stealFor(n));
    for (let n = 2; n < STEAL_CURVE.length - 1; n++)
      expect(stealFor(n + 1) - stealFor(n)).toBeLessThanOrEqual(stealFor(n) - stealFor(n - 1));
    expect(stealFor(1)).toBe(1);
    expect(stealFor(2)).toBe(1.75);
    expect(stealFor(3)).toBe(2);
    expect(stealFor(40)).toBe(stealFor(7));
  });

  /** Health that one light blow gives back, as a share of what it did to one enemy. */
  const gained = (enemies: number, hero: HeroClass = 'knight'): number => {
    const w = emptyWorld();
    const p = w.player;
    become(w, hero, PLAIN_LOOK);
    p.stats = { ...p.stats, hit: 200, critChance: 0, steal: CLASS[hero].steal };
    p.health = 1;
    for (let i = 0; i < enemies; i++) dummy(w, (i - (enemies - 1) / 2) * 0.5, 1.2);
    press(w, { attack: true });
    const all = hits(run(w, 0.3));
    expect(all).toHaveLength(enemies);
    return (p.health - 1) / (all.reduce((n, h) => n + h.amount, 0) / enemies);
  };

  it('follows that curve in a real fight', () => {
    expect(gained(1)).toBeCloseTo(0.02, 2.5);
    expect(gained(2)).toBeCloseTo(0.035, 2.5);
    expect(gained(3)).toBeCloseTo(0.04, 2.5);
  });

  it('never gives more than there is', () => {
    const w = emptyWorld();
    const p = w.player;
    p.stats = { ...p.stats, hit: 5000, steal: 0.02 };
    dummy(w, 0, 1.2);
    press(w, { attack: true });
    run(w, 0.3);
    expect(p.health).toBe(p.maxHealth);
  });
});

describe('costumes', () => {
  it('all have a name, a story and a price, except for the one of the thief', () => {
    for (const id of COSMETICS) expect(TEXT.hero.wears[id].story.length).toBeGreaterThan(5);
    expect(COSMETICS.filter((c) => COSMETIC[c].price === 0)).toEqual(['magpieMask']);
  });

  it('are put on at once, and do nothing at all', () => {
    const w = emptyWorld();
    const { kit, stats: before } = w.player;
    expect(dressUp(w, 'hat', 'henHat')).toBe(false);
    expect(addWear(w, 'henHat', 0, 0)).toBe(true);
    expect(kit.wears.hat).toBe('henHat');
    expect(addWear(w, 'henHat', 0, 0)).toBe(false);
    addWear(w, 'potHat', 0, 0);
    expect(kit.wears.hat).toBe('henHat');
    expect(dressUp(w, 'hat', 'potHat')).toBe(true);
    expect(dressUp(w, 'back', 'potHat')).toBe(false);
    expect(dressUp(w, 'hat', null)).toBe(true);
    expect(statsWith(w, {})).toMatchObject({ hit: before.hit });
  });

  it('hide in crates until there is nothing new left', () => {
    const w = emptyWorld();
    const { kit } = w.player;
    const rng = new Rng(3);
    for (let i = 0; i < ON_SALE.length; i++) addSurprise(w, rng, 0, 0);
    expect(kit.owned.size).toBe(ON_SALE.length);
    expect(kit.cores).toBe(0);
    addSurprise(w, rng, 0, 0);
    expect(kit.cores).toBe(3);
  });
});

describe('growing', () => {
  it('needs more experience for every level and gives a point each time', () => {
    const g = new Growth();
    expect(g.gain(xpFor(1) - 1)).toBe(0);
    expect(g.gain(1 + xpFor(2) + xpFor(3))).toBe(3);
    expect(g.charLevel).toBe(4);
    expect(g.points).toBe(3);
    expect(g.xp).toBe(0);
    expect(xpFor(5)).toBeGreaterThan(xpFor(4));
    g.gain(1e9);
    expect(g.charLevel).toBe(LEVEL.most);
  });

  it('spends points and gives them back', () => {
    const w = new World(1);
    expect(raise(w, 'vitality')).toBe(false);
    w.player.growth.gain(xpFor(1) + xpFor(2));
    const before = w.player.stats;
    expect(raise(w, 'vitality')).toBe(true);
    expect(raise(w, 'strength')).toBe(true);
    expect(raise(w, 'strength')).toBe(false);
    expect(w.player.maxHealth / before.maxHealth).toBeCloseTo(1.05, 1);
    expect(w.player.stats.hit).toBeCloseTo(before.hit * 1.03);
    w.player.growth.forget();
    expect(w.player.growth.points).toBe(2);
  });
});
