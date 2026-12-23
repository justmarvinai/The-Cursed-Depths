import { describe, expect, it } from 'vitest';
import { AFFIX_COUNT, AFFIXES } from '../../src/content/items/affixes.ts';
import { BASES, baseOf } from '../../src/content/items/bases.ts';
import { BAG, PATIENCE } from '../../src/content/items/loot.ts';
import {
  type BaseId,
  type Family,
  type Item,
  RARITIES,
  type Rarity,
  slotOf,
  type UniqueId,
  WORN_SLOTS,
} from '../../src/content/items/types.ts';
import { UNIQUES, uniqueOf } from '../../src/content/items/uniques.ts';
import { CAPS, LEVEL, xpFor } from '../../src/content/progress.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { Rng } from '../../src/shared/rng.ts';
import { Growth } from '../../src/sim/entities/growth.ts';
import { breakDown, equip, isBetter, raise, statsWith, takeOff } from '../../src/sim/items/actions.ts';
import { Gear } from '../../src/sim/items/gear.ts';
import { makeUnique, priceOf, rollItem } from '../../src/sim/items/roll.ts';
import { reductionOf, type Stats, strengthOf, toughnessOf } from '../../src/sim/items/stats.ts';
import { emptyWorld } from './helpers.ts';

let next = 1000;
const piece = (base: BaseId, more: Partial<Item> = {}): Item => ({
  id: next++,
  base,
  rarity: 'common',
  level: 1,
  affixes: [],
  ...more,
});
const many = (n: number, source: Parameters<typeof rollItem>[3], level = 5): Item[] => {
  const rng = new Rng(4, 9);
  return Array.from({ length: n }, (_, i) => rollItem(rng, i, level, source));
};

describe('found pieces', () => {
  it('are always the same for the same numbers', () => {
    expect(rollItem(new Rng(3), 1, 7, 'rich')).toEqual(rollItem(new Rng(3), 1, 7, 'rich'));
  });

  it('follow the table of chances', () => {
    const all = many(6000, 'elite');
    const share = (r: Rarity): number => all.filter((i) => i.rarity === r).length / all.length;
    expect(share('common')).toBeCloseTo(0.25, 1);
    expect(share('uncommon')).toBeCloseTo(0.38, 1);
    expect(share('rare')).toBeCloseTo(0.25, 1);
    expect(share('legendary')).toBeGreaterThan(0.01);
    expect(share('legendary')).toBeLessThan(0.035);
  });

  it('have as many different bonuses as their rarity promises, each allowed in its place', () => {
    for (const i of [...many(900, 'rich'), ...many(300, 'elite', 45)]) {
      expect(i.affixes).toHaveLength(AFFIX_COUNT[i.rarity]);
      expect(new Set(i.affixes.map((a) => a.stat)).size).toBe(i.affixes.length);
      for (const a of i.affixes) {
        const def = AFFIXES.find((d) => d.stat === a.stat);
        expect(def?.slots).toContain(baseOf(i.base).slot);
        expect(a.value).toBeGreaterThan(0);
      }
      expect(i.rarity === 'legendary').toBe(i.unique !== undefined);
    }
  });

  it('never carry protection against dangers of deeper layers', () => {
    const stats = many(900, 'rich').flatMap((i) => i.affixes.map((a) => a.stat));
    expect(stats).not.toContain('resistFrost');
    expect(stats).not.toContain('resistPoison');
    expect(stats).toContain('resistFire');
  });

  it('get better with depth', () => {
    const mean = (level: number): number => {
      const v = many(600, 'rich', level).flatMap((i) => i.affixes.filter((a) => a.stat === 'health'));
      return v.reduce((s, a) => s + a.value, 0) / v.length;
    };
    expect(mean(10)).toBeGreaterThan(mean(1) * 1.8);
    expect(mean(50)).toBeGreaterThan(mean(10) * 1.8);
  });

  it('bring something rare after enough bad luck', () => {
    const rng = new Rng(1);
    for (let i = 0; i < 60; i++)
      expect(RARITIES.indexOf(rollItem(rng, i, 3, 'enemy', { dry: PATIENCE }).rarity)).toBeGreaterThanOrEqual(
        2,
      );
  });

  it('cost more when they are rarer or deeper', () => {
    expect(priceOf(piece('ring', { rarity: 'epic' }))).toBeGreaterThan(
      priceOf(piece('ring', { rarity: 'rare' })) * 2,
    );
    expect(priceOf(piece('ring', { level: 9 }))).toBeGreaterThan(priceOf(piece('ring')) * 1.4);
  });

  it('all have a name, and every unique one a story', () => {
    for (const b of BASES.values()) expect(TEXT.item.base[b.id]).toBeTruthy();
    for (const a of AFFIXES) expect(TEXT.item.stat[a.stat]).toBeTruthy();
    for (const u of UNIQUES) expect(TEXT.item.unique[u.id].effect.length).toBeGreaterThan(10);
  });
});

describe('bag and body', () => {
  it('swaps pieces and keeps the place in the bag', () => {
    const w = emptyWorld();
    const { gear } = w.player;
    gear.add(piece('ring'));
    const axe = piece('hammer');
    gear.add(axe);
    expect(equip(w, axe.id)).toBe(true);
    expect(w.player.weapon.id).toBe('hammer');
    expect(gear.bag[1].base).toBe('longsword');
  });

  it('puts the second ring onto the other hand', () => {
    const w = emptyWorld();
    const rings = [piece('ring'), piece('ring'), piece('ring')];
    for (const r of rings) {
      w.player.gear.add(r);
      equip(w, r.id);
    }
    expect(w.player.gear.worn.accessory1?.id).toBe(rings[2].id);
    expect(w.player.gear.worn.accessory2?.id).toBe(rings[1].id);
  });

  it('refuses the wrong place, a full bag, bare hands and the same unique twice', () => {
    const w = emptyWorld();
    const { gear } = w.player;
    const boots = piece('plate-boots');
    gear.add(boots);
    expect(gear.wear(boots.id, 'helmet')).toBe(false);
    expect(takeOff(w, 'weapon')).toBe(false);
    const twins = [0, 1].map(() => makeUnique(new Rng(1), next++, 'ring-of-blood', 3));
    for (const t of twins) gear.add(t);
    equip(w, twins[0].id);
    expect(gear.wear(twins[1].id, 'accessory2')).toBe(false);
    expect(equip(w, twins[1].id)).toBe(true);
    expect(gear.worn.accessory2).toBeNull();
    while (gear.add(piece('charm')));
    expect(gear.bag).toHaveLength(BAG);
    expect(takeOff(w, 'accessory1')).toBe(false);
  });

  it('turns rubbish into gold', () => {
    const w = emptyWorld();
    const junk = [piece('plate-boots'), piece('ring')];
    for (const j of junk) w.player.gear.add(j);
    const gold = breakDown(w, [...junk.map((j) => j.id), 5555]);
    expect(gold).toBeGreaterThan(0);
    expect(w.player.gold).toBe(gold);
    expect(w.player.gear.bag).toHaveLength(0);
    expect(w.drainEvents().at(-1)).toMatchObject({ type: 'broken', count: 2 });
  });

  it('sorts by place and rarity', () => {
    const gear = new Gear();
    for (const i of [
      piece('ring'),
      piece('plate-boots'),
      piece('spear'),
      piece('hammer', { rarity: 'epic' }),
    ])
      gear.add(i);
    gear.sort();
    expect(gear.bag.map((i) => i.base)).toEqual(['hammer', 'spear', 'plate-boots', 'ring']);
  });

  it('knows for every place which pieces fit', () => {
    for (const s of WORN_SLOTS) expect([...BASES.values()].some((b) => b.slot === slotOf(s))).toBe(true);
  });
});

describe('what equipment does', () => {
  const wear = (w: ReturnType<typeof emptyWorld>, item: Item): void => {
    w.player.gear.add(item);
    expect(equip(w, item.id)).toBe(true);
  };

  it('keeps the share of health when the maximum changes', () => {
    const w = emptyWorld();
    w.player.health = 50;
    wear(w, piece('amulet', { affixes: [{ stat: 'health', value: 90 }] }));
    expect(w.player.maxHealth).toBe(200);
    expect(w.player.health).toBe(100);
    takeOff(w, 'accessory1');
    expect(w.player.health).toBe(50);
  });

  it('makes armour families different: leather is quick, plate is safe but slow to dash', () => {
    const w = emptyWorld();
    const by = (f: 'leather' | 'plate') => statsWith(w, 'chest', piece(`${f}-chest`));
    expect(by('plate').armour).toBeGreaterThan(by('leather').armour * 2);
    expect(by('leather').moveSpeed).toBeGreaterThan(by('plate').moveSpeed);
    expect(by('plate').dashCooldown).toBeGreaterThan(by('leather').dashCooldown);
    expect(reductionOf(by('plate'), 1)).toBeGreaterThan(reductionOf(by('leather'), 1));
  });

  it('never lifts anything above its limit, except for the uniques', () => {
    const w = emptyWorld();
    const s = statsWith(
      w,
      'boots',
      piece('leather-boots', {
        affixes: [
          { stat: 'moveSpeed', value: 5 },
          { stat: 'critChance', value: 5 },
          { stat: 'armour', value: 99_999 },
          { stat: 'dashCooldown', value: 5 },
        ],
      }),
    );
    expect(s.moveSpeed).toBeCloseTo(1 + CAPS.moveSpeed);
    expect(s.critChance).toBe(CAPS.critChance);
    expect(reductionOf(s, 1)).toBe(CAPS.reduction);
    expect(s.dashCooldown).toBeGreaterThan(0.5);
    const wind = statsWith(w, 'boots', {
      ...piece('leather-boots', { affixes: [{ stat: 'moveSpeed', value: 5 }] }),
      unique: 'boots-of-the-wind',
    });
    expect(wind.moveSpeed).toBeCloseTo(1 + CAPS.moveSpeed + 0.15);
  });

  it('every kind of armour is best at something', () => {
    const dressed = (family: Family): Stats => {
      const w = emptyWorld();
      for (const slot of ['helmet', 'chest', 'gloves', 'trousers', 'boots'] as const) {
        const p = piece(`${family}-${slot}`, { level: 5 });
        w.player.gear.bag.push(p);
        equip(w, p.id);
      }
      return w.player.stats;
    };
    const [leather, chain, plate] = (['leather', 'chain', 'plate'] as const).map(dressed);
    expect(leather.moveSpeed).toBeGreaterThan(chain.moveSpeed);
    expect(strengthOf(leather)).toBeGreaterThan(strengthOf(chain));
    expect(toughnessOf(plate, 1)).toBeGreaterThan(toughnessOf(chain, 1) * 1.08);
    expect(toughnessOf(chain, 1)).toBeGreaterThan(toughnessOf(leather, 1) * 1.08);
    expect(chain.dashCooldown).toBeLessThan(plate.dashCooldown);
  });

  it('finds out whether something is better', () => {
    const w = emptyWorld();
    expect(isBetter(w, piece('longsword', { level: 5 }))).toBe(true);
    expect(isBetter(w, piece('ring', { affixes: [{ stat: 'armour', value: 30 }] }))).toBe(true);
    expect(isBetter(w, piece('charm'))).toBe(false);
    // A few more critical hits are no gain if they cost most of the armour.
    const plate = piece('plate-chest', { level: 5 });
    w.player.gear.bag.push(plate);
    equip(w, plate.id);
    expect(isBetter(w, piece('leather-chest', { level: 5 }))).toBe(false);
    const sharp = [{ stat: 'damage' as const, value: 0.3 }];
    expect(isBetter(w, piece('leather-chest', { level: 5, affixes: sharp }))).toBe(true);
  });

  it('knows a fixed bonus for every unique piece', () => {
    for (const { id } of UNIQUES) {
      const u = uniqueOf(id as UniqueId);
      const item = makeUnique(new Rng(2), next++, u.id, 5);
      const w = emptyWorld();
      w.player.gear.add(item);
      equip(w, item.id);
      expect(w.player.stats.powers.has(u.id)).toBe(true);
      for (const b of u.fixed) expect(item.affixes.map((a) => a.stat)).not.toContain(b.stat);
    }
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
    const w = emptyWorld();
    expect(raise(w, 'vitality')).toBe(false);
    w.player.growth.gain(xpFor(1) + xpFor(2));
    const before = w.player.stats;
    expect(raise(w, 'vitality')).toBe(true);
    expect(raise(w, 'strength')).toBe(true);
    expect(raise(w, 'strength')).toBe(false);
    expect(w.player.maxHealth).toBe(Math.round(before.maxHealth * 1.05));
    expect(w.player.stats.hit).toBeCloseTo(before.hit * 1.03);
    w.player.growth.forget();
    expect(w.player.growth.points).toBe(2);
  });
});
