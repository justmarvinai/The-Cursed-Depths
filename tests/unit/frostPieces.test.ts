import { describe, expect, it } from 'vitest';
import { STATUS } from '../../src/content/hazards.ts';
import type { UniqueId } from '../../src/content/items/types.ts';
import { POWERS, uniqueOf } from '../../src/content/items/uniques.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { equip } from '../../src/sim/items/actions.ts';
import { hitOf } from '../../src/sim/items/stats.ts';
import type { World } from '../../src/sim/world.ts';
import { emptyWorld, press, run } from './helpers.ts';

/** Puts a unique piece on, without its random bonuses. Without an id the hero wears only simple things. */
const wearing = (id: UniqueId | null): World => {
  const w = emptyWorld();
  w.player.stats.critChance = 0;
  if (!id) return w;
  const { base } = uniqueOf(id);
  w.player.gear.add({ id: 901, base, rarity: 'legendary', level: 1, affixes: [], unique: id });
  equip(w, 901);
  w.player.stats.critChance = 0;
  w.drainEvents();
  return w;
};
/** Stands there and does nothing. */
const dummy = (w: World, dx: number, dz: number, kind: Enemy['def']['kind'] = 'miner'): Enemy => {
  const e = w.spawn(kind, w.player.x + dx, w.player.z + dz);
  e.enter('stagger');
  e.staggerFor = 99;
  e.health = 9999;
  return e;
};
const hits = (events: SimEvent[]): Extract<SimEvent, { type: 'hit' }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: 'hit' }> => e.type === 'hit');

describe('unique pieces of the Frost Caverns', () => {
  it("Warden's Vigil: a heavy thrust sends ice further than the spear reaches, once through everybody", () => {
    const w = wearing('wardens-vigil');
    w.player.place(w.player.x, w.player.z - 4);
    const far = dummy(w, 0, 6);
    const beside = dummy(w, 3, 5);
    press(w, { heavy: true });
    const events = run(w, 1.6);
    expect(events.filter((e) => e.type === 'quake' && e.ice).length).toBeGreaterThanOrEqual(4);
    expect(hits(events).filter((h) => h.enemy === far.id)).toHaveLength(1);
    expect(hits(events).some((h) => h.enemy === beside.id)).toBe(false);
    expect(far.status.chillTime).toBeGreaterThan(0);
  });

  it('Blade of the Gale: weaker, but every third blow goes on as wind through everybody behind', () => {
    const { base } = uniqueOf('blade-of-the-gale');
    const piece = { id: 1, base, rarity: 'legendary' as const, level: 1, affixes: [] };
    expect(hitOf({ ...piece, unique: 'blade-of-the-gale' })).toBeCloseTo(hitOf(piece) * POWERS.gale.edge);

    const w = wearing('blade-of-the-gale');
    w.player.place(w.player.x, w.player.z - 4);
    const row = [dummy(w, 0, 6), dummy(w, 0.9, 7.5), dummy(w, -0.8, 9)];
    const beside = dummy(w, 3, 7);
    const events = run(w, 1.5, { attack: true });
    const swings = events.filter((e) => e.type === 'swing').length;
    const gales = events.filter((e) => e.type === 'windBlade').length;
    expect(gales).toBe(Math.floor(swings / 3));
    expect(gales).toBeGreaterThan(0);
    const each = (e: Enemy): number => hits(events).filter((h) => h.enemy === e.id).length;
    // Nobody stands in reach of the sword itself.
    for (const e of row) expect(each(e)).toBe(gales);
    expect(each(beside)).toBe(0);
  });

  it('Blade of the Gale: rock and a raised shield stop the wind', () => {
    const w = wearing('blade-of-the-gale');
    const guard = w.spawn('guard', w.player.x, w.player.z + 3);
    guard.enter('approach');
    guard.facing = Math.PI;
    const behind = dummy(w, 0, 5);
    w.blows.sendWind(w, w.player.stats.weapon.combo[0], w.player.x, w.player.z, 0);
    const events = run(w, 1);
    expect(events.some((e) => e.type === 'windBladeGone')).toBe(true);
    expect(hits(events).some((h) => h.enemy === behind.id)).toBe(false);
    expect(w.blows.thrown).toHaveLength(0);
  });

  it('Frost Amulet: blows slow enemies, for twice as long and sooner solid than other cold', () => {
    const cold = (id: UniqueId | null): Enemy => {
      const w = wearing(id);
      const e = dummy(w, 0, 1.6);
      if (id) {
        run(w, 0.5, { attack: true });
        expect(e.status.chillTime).toBeGreaterThan(STATUS.frost.lasts);
      }
      e.status.chill = 0;
      e.status.add(w, e, 'frost');
      return e;
    };
    const [with_, without] = [cold('frost-amulet'), cold(null)];
    expect(with_.status.chill).toBeGreaterThan(without.status.chill * 1.5);
    expect(with_.status.chillTime).toBeCloseTo(without.status.chillTime * POWERS.amulet.lasts);
  });

  it('Winterheart: the cold cannot freeze the hero, and the heart freezes everybody who comes close', () => {
    const w = wearing('winterheart');
    for (let i = 0; i < 12; i++) w.player.chill.add(w, 0.3);
    expect(w.player.chill.frozen).toBe(0);
    const near = dummy(w, 0, 2.5);
    const away = dummy(w, 0, 8);
    const events = run(w, 0.2);
    expect(events.filter((e) => e.type === 'heartbeat')).toHaveLength(1);
    expect(near.status.frozen).toBeGreaterThan(0);
    expect(away.status.frozen).toBe(0);
    expect(run(w, POWERS.heart.every - 1).some((e) => e.type === 'heartbeat')).toBe(false);
    expect(run(w, 1).some((e) => e.type === 'heartbeat')).toBe(true);
  });

  it("Lund's Cleats: ice is like any other ground, and cold legs are not slower", () => {
    const slide = (id: UniqueId | null): number => {
      const w = wearing(id);
      w.cold.freeze(w, w.player.x, w.player.z, 30, 60);
      run(w, 1, { moveX: 1 });
      const from = w.player.x;
      run(w, 1.2);
      return w.player.x - from;
    };
    expect(slide('lunds-cleats')).toBeLessThan(slide(null) * 0.3);
    const speed = (id: UniqueId | null): number => {
      const w = wearing(id);
      w.player.chill.value = 0.9;
      run(w, 0.4, { moveX: 1 });
      return Math.hypot(w.player.vx, w.player.vz) / w.player.stats.moveSpeed;
    };
    expect(speed('lunds-cleats')).toBeGreaterThan(speed(null) * 1.3);
  });

  it('Pale Gloves: whoever dies cold bursts and hurts the next one, never the hero', () => {
    for (const cold of [true, false]) {
      const w = wearing('pale-gloves');
      const first = dummy(w, 0, 1.3);
      const second = dummy(w, 1.6, 1.8);
      first.health = 1;
      if (cold) first.status.add(w, first, 'frost');
      press(w, { attack: true });
      const events = run(w, 0.8);
      expect(first.state).toBe('dead');
      const burst = hits(events).filter((h) => h.enemy === second.id && h.by === 'hazard');
      expect(burst).toHaveLength(cold ? 1 : 0);
      expect(events.some((e) => e.type === 'playerHurt')).toBe(false);
    }
  });

  it("Halvar's Avalanche: hits harder when somebody cannot defend themselves", () => {
    const blow = (dazed: boolean): number => {
      const w = wearing('halvars-avalanche');
      const e = dummy(w, 0, 1.6);
      if (!dazed) e.enter('approach');
      press(w, { attack: true });
      return hits(run(w, 0.9))[0]?.amount ?? 0;
    };
    expect(blow(true)).toBeGreaterThan(blow(false) * (1 + POWERS.avalanche.damage) * 0.85);
  });

  it('Ember Flask: a potion burns everybody around and gets the hero out of the ice', () => {
    const w = wearing('ember-flask');
    const e = dummy(w, 0, 2.5);
    w.player.potions = 2;
    w.player.health = 40;
    w.player.chill.add(w, 5);
    expect(w.player.chill.frozen).toBeGreaterThan(0);
    press(w, { potion: true });
    expect(w.player.chill.frozen).toBe(0);
    expect(w.player.chill.value).toBe(0);
    expect(e.status.burn).toBeGreaterThan(0);
    run(w, 1.2);
    expect(w.player.potions).toBe(1);
    expect(w.player.health).toBeGreaterThan(50);
  });

  it('Silkwalkers: webs do not hold, and a dash leaves frost on everybody it passes', () => {
    const speed = (id: UniqueId | null): number => {
      const w = wearing(id);
      const { x, z } = w.player;
      w.cold.webs.push({ id: 1, x, z, fromX: x, fromZ: z, wait: 0, left: 9 });
      run(w, 0.12, { moveX: 1 });
      return Math.hypot(w.player.vx, w.player.vz) / w.player.stats.moveSpeed;
    };
    expect(speed('silkwalkers')).toBeGreaterThan(speed(null) * 1.5);
    const w = wearing('silkwalkers');
    const e = dummy(w, 2, 0.9);
    const away = dummy(w, 2, 5);
    press(w, { dash: true, moveX: 1 });
    run(w, 0.4, { moveX: 1 });
    expect(e.status.chillTime).toBeGreaterThan(0);
    expect(away.status.chillTime).toBe(0);
  });

  it('Colossus Plate: ice takes half of one blow, and whoever struck gets cold', () => {
    const w = wearing('colossus-plate');
    const e = dummy(w, 0, 3);
    const lost = (): number => {
      const before = w.player.health;
      w.player.takeHit(w, 40, 0, false, { by: e });
      return before - w.player.health;
    };
    const first = lost();
    expect(e.status.chillTime).toBeGreaterThan(0);
    run(w, 1);
    const second = lost();
    expect(first / second).toBeGreaterThan(0.4);
    expect(first / second).toBeLessThan(0.62);
    expect(run(w, POWERS.colossus.every).some((x) => x.type === 'plateGrows')).toBe(true);
    w.player.health = w.player.maxHealth;
    expect(lost()).toBeLessThan(second);
  });
});
