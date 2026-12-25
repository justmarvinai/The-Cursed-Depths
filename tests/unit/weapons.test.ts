import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import type { Item, Rarity, UniqueId } from '../../src/content/items/types.ts';
import { POWERS, uniqueOf } from '../../src/content/items/uniques.ts';
import { WEAPON_CLASSES, WEAPONS, type WeaponClass } from '../../src/content/weapons.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { equip } from '../../src/sim/items/actions.ts';
import { strengthOf } from '../../src/sim/items/stats.ts';
import type { World } from '../../src/sim/world.ts';
import { emptyWorld, press, run } from './helpers.ts';

const armed = (id: WeaponClass, unique?: UniqueId): World => {
  const w = emptyWorld();
  const item: Item = {
    id: 900,
    base: id,
    rarity: 'common',
    level: 1,
    affixes: [],
    ...(unique && { unique }),
  };
  w.player.gear.add(item);
  equip(w, item.id);
  w.drainEvents();
  return w;
};
/** Puts a unique piece on, without its random bonuses. */
const wearing = (id: UniqueId, w = emptyWorld()): World => {
  w.player.gear.add({
    id: 901,
    base: uniqueOf(id).base,
    rarity: 'legendary',
    level: 1,
    affixes: [],
    unique: id,
  });
  equip(w, 901);
  w.drainEvents();
  return w;
};
const target = (w: World, dx: number, dz: number, kind: Enemy['def']['kind'] = 'guard'): Enemy => {
  const e = w.spawn(kind, w.player.x + dx, w.player.z + dz);
  e.enter('stagger');
  e.staggerFor = 99;
  e.health = 9999;
  return e;
};
const hits = (events: SimEvent[]): Extract<SimEvent, { type: 'hit' }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: 'hit' }> => e.type === 'hit');

describe('seven weapon classes', () => {
  it('have different names for all attacks and stay close together in strength', () => {
    const all = WEAPON_CLASSES.flatMap((c) => [...WEAPONS[c].combo, WEAPONS[c].heavy]);
    expect(new Set(all.map((a) => a.id)).size).toBe(all.length);
    const strength = WEAPON_CLASSES.map((c) => strengthOf(armed(c).player.stats));
    expect(Math.max(...strength) / Math.min(...strength)).toBeLessThan(1.2);
  });

  it('need a pause after every heavy attack, light ones do not', () => {
    for (const id of WEAPON_CLASSES) {
      const w = armed(id);
      const wait = WEAPONS[id].heavyCooldown;
      expect(wait).toBeGreaterThan(2);
      const swings = (events: SimEvent[]): number =>
        events.filter((e) => e.type === 'swing' && e.weight === 'heavy').length;
      press(w, { heavy: true });
      // The pause begins when the copies of the hammers are gone.
      const lasts = WEAPONS[id].orbits ? 1.7 : 0;
      expect(swings(run(w, 1.6 + lasts))).toBe(1);
      press(w, { heavy: true });
      const early = [...w.drainEvents(), ...run(w, 0.3)];
      expect(early.some((e) => e.type === 'heavyNotReady')).toBe(true);
      expect(swings(early)).toBe(0);
      press(w, { attack: true });
      expect(run(w, 0.4).some((e) => e.type === 'swing')).toBe(true);
      expect(run(w, wait - 1.6).some((e) => e.type === 'heavyReady')).toBe(true);
      press(w, { heavy: true });
      expect(swings(run(w, 1.2))).toBe(1);
    }
  });

  for (const id of WEAPON_CLASSES)
    it(`${id}: a held button plays the whole combo, and every blow lands`, () => {
      const w = armed(id);
      target(w, 0, 1.2);
      const { combo } = WEAPONS[id];
      const events = run(w, combo.reduce((s, a) => s + a.windup + a.active + a.recovery, 0) + 0.7, {
        holdAttack: true,
      });
      const swings = events.flatMap((e) => (e.type === 'swing' ? [e.attack] : []));
      expect(swings.slice(0, combo.length)).toEqual(combo.map((a) => a.id));
      expect(hits(events).length).toBeGreaterThanOrEqual(combo.length);
    });

  it('spear reaches further than any other, but only straight ahead', () => {
    const w = armed('spear');
    target(w, 0, 3.9);
    const side = target(w, 1.7, 2.4);
    const events = run(w, 0.4, { holdAttack: true });
    expect(hits(events).length).toBe(1);
    expect(hits(events)[0].enemy).not.toBe(side.id);
  });

  it('spear sweeps everybody away with the heavy attack', () => {
    const w = armed('spear');
    for (const [x, z] of [
      [2, 0],
      [-2, 0],
      [0, -2],
      [0, 2.4],
    ])
      target(w, x, z);
    press(w, { heavy: true });
    expect(new Set(hits(run(w, 0.9)).map((h) => h.enemy)).size).toBe(4);
  });

  it('hammer shakes the ground around the blow, and a heavy one breaks loose guards', () => {
    const w = armed('hammer');
    const near = target(w, 0, 1.6);
    const beside = target(w, 2.4, 2.6);
    press(w, { heavy: true });
    const events = run(w, 1.4);
    expect(events.some((e) => e.type === 'quake' && e.heavy)).toBe(true);
    const by = (e: Enemy) => hits(events).filter((h) => h.enemy === e.id).length;
    expect(by(near)).toBe(1);
    expect(by(beside)).toBe(1);
  });

  it('daggers fly through a row of enemies, and the hands hit nobody', () => {
    const w = armed('daggers');
    const row = [target(w, 0, 1.8), target(w, 0, 3.4), target(w, 0, 5)];
    press(w, { heavy: true });
    const events = run(w, 1);
    for (const e of row) expect(hits(events).filter((h) => h.enemy === e.id).length).toBe(2);
    expect(events.filter((e) => e.type === 'throwBlade')).toHaveLength(2);
    expect(events.filter((e) => e.type === 'bladeGone')).toHaveLength(2);
    expect(w.blows.thrown).toHaveLength(0);
  });

  it('a raised shield stops thrown daggers only from the front', () => {
    const w = armed('daggers');
    const e = w.spawn('guard', w.player.x, w.player.z + 4);
    e.enter('approach');
    e.facing = Math.PI;
    e.cooldown = 99;
    w.blows.throwBlades(w, { ...WEAPONS.daggers.heavy, guardBreak: false }, w.player.x, w.player.z, 0);
    const events = run(w, 0.3);
    expect(events.some((x) => x.type === 'block')).toBe(true);
    expect(hits(events)).toHaveLength(0);
  });

  it('shortsword leaps with its heavy attack', () => {
    const w = armed('shortsword');
    const { z } = w.player;
    press(w, { heavy: true });
    run(w, 0.7);
    expect(w.player.z - z).toBeGreaterThan(2.3);
  });

  it('attack speed shortens the attack, not the way of the hero', () => {
    const w = armed('greatsword');
    w.player.stats.attackSpeed = 1.5;
    const { heavy } = WEAPONS.greatsword;
    const { z } = w.player;
    press(w, { heavy: true });
    const swing = (): boolean => w.drainEvents().some((e) => e.type === 'swing');
    let t = 1 / 60;
    while (!swing() && t < 2) {
      press(w, {});
      t += 1 / 60;
    }
    expect(t).toBeCloseTo(heavy.windup / 1.5, 1);
    run(w, 1);
    expect(Math.abs(w.player.z - z - heavy.lunge)).toBeLessThan(0.1);
  });

  it('changing the weapon in the middle of a blow ends the blow', () => {
    const w = armed('hammer');
    press(w, { attack: true });
    expect(w.player.state).toBe('attack');
    equip(w, w.player.gear.bag[0].id);
    expect(w.player.state).toBe('free');
    run(w, 0.5, { holdAttack: true });
  });
});

describe('unique pieces', () => {
  const blow = (w: World): number => {
    const e = target(w, 0, 1.4);
    press(w, { attack: true });
    const h = hits(run(w, 0.4)).find((x) => x.enemy === e.id);
    w.dismiss(() => true);
    return h?.amount ?? 0;
  };

  it('Boots of the Wind: the first hit after a dash is harder, the next is not', () => {
    const w = wearing('boots-of-the-wind');
    w.player.stats.critChance = 0;
    const plain = blow(w);
    press(w, { dash: true });
    run(w, 0.3);
    const strong = blow(w);
    expect(strong).toBeGreaterThan(plain * 1.02);
    expect(w.player.gust).toBe(0);
  });

  it('Ring of Blood: critical hits heal, twice as much when badly hurt', () => {
    const heal = (health: number): number => {
      const w = wearing('ring-of-blood');
      w.player.stats.critChance = 1;
      w.player.health = health;
      blow(w);
      return Math.round(w.player.health - health);
    };
    expect(heal(80)).toBe(POWERS.blood.heal);
    expect(heal(20)).toBe(POWERS.blood.heal * 2);
  });

  it('Gloves of Rage: an unbroken combo gets faster and faster, a pause ends it', () => {
    const w = wearing('gloves-of-rage');
    target(w, 0, 1.4);
    const before = w.player.pace;
    run(w, 4, { holdAttack: true });
    expect(w.player.pace).toBeCloseTo(before + POWERS.rage.most, 2);
    run(w, POWERS.rage.lasts + 1);
    expect(w.player.pace).toBeCloseTo(before, 5);
  });

  it('Helm of the Guardian: holds off one blow, then needs time', () => {
    const w = wearing('helm-of-the-guardian');
    const full = w.player.health;
    expect(w.player.takeHit(w, 50, 0, true)).toBe(false);
    expect(w.player.health).toBe(full);
    expect(w.drainEvents().some((e) => e.type === 'guardian')).toBe(true);
    run(w, 1);
    expect(w.player.takeHit(w, 20, 0, false)).toBe(true);
    run(w, POWERS.guardian.every);
    expect(w.player.takeHit(w, 20, 0, false)).toBe(false);
  });

  it("Foreman's Maul: the ground shakes twice", () => {
    const w = armed('hammer', 'foremans-maul');
    target(w, 0, 1.6);
    press(w, { heavy: true });
    const events = run(w, 2);
    expect(events.filter((e) => e.type === 'quake')).toHaveLength(2);
    expect(hits(events)).toHaveLength(2);
  });

  it("Canary's Cage: a dash at the last moment slows everybody else", () => {
    const w = wearing('canarys-cage');
    const e = w.spawn('miner', w.player.x + 6, w.player.z);
    run(w, 1.2);
    e.enter('approach');
    press(w, { dash: true });
    expect(w.player.takeHit(w, 10, 0, false)).toBe(false);
    expect(w.slow).toBeGreaterThan(0.5);
    const from = e.t;
    run(w, 0.3);
    expect(e.t - from).toBeLessThan(0.12);
    run(w, 0.6);
    expect(w.slow).toBe(0);
  });

  it("Powderman's Trousers: explosions do nothing, and finishers leave a charge only for enemies", () => {
    const w = wearing('powdermans-trousers');
    expect(w.player.takeHit(w, 50, 0, true, { element: 'fire', blast: true })).toBe(false);
    const e = target(w, 0, 1.6);
    const events = run(w, 3, { holdAttack: true });
    expect(events.some((x) => x.type === 'chargeDropped' && x.own)).toBe(true);
    expect(events.some((x) => x.type === 'blast' && x.own)).toBe(true);
    expect(hits(events).some((h) => h.by === 'hazard' && h.enemy === e.id)).toBe(true);
    expect(events.some((x) => x.type === 'playerHurt')).toBe(false);
  });

  it("Miner's Last Lamp brings more gold", () => {
    expect(wearing('miners-last-lamp').player.stats.goldFound).toBeGreaterThan(1.3);
  });
});

describe('elements on equipment', () => {
  it('hurt more and bring their effect along', () => {
    const w = emptyWorld();
    const e = target(w, 0, 1.4);
    w.player.stats.elements.fire = 0.2;
    w.player.stats.critChance = 0;
    press(w, { attack: true });
    const events = run(w, 0.4);
    expect(hits(events)[0].element).toBe('fire');
    expect(e.status.burn).toBeGreaterThan(0);
  });

  it('heavy weapons freeze in fewer blows than quick ones', () => {
    const blows = (id: WeaponClass): number => {
      const w = armed(id);
      const e = target(w, 0, 1.3);
      w.player.stats.elements.frost = 0.1;
      let n = 0;
      for (let i = 0; i < 900 && e.status.frozen <= 0; i++) {
        press(w, { holdAttack: true });
        n += hits(w.drainEvents()).length;
      }
      return n;
    };
    expect(blows('hammer')).toBeLessThan(blows('daggers'));
  });
});

describe('twin hammers', () => {
  const held = (rarity: Rarity): World => {
    const w = armed('twinhammers');
    const { weapon } = w.player.gear.worn;
    if (weapon) w.player.gear.worn.weapon = { ...weapon, rarity };
    w.player.refresh();
    return w;
  };
  const beat = (a: { windup: number; active: number; recovery: number; chainAt: number }): number =>
    a.windup + a.active + a.recovery * a.chainAt;
  const pace = (id: WeaponClass): number => {
    const { combo } = WEAPONS[id];
    return combo.reduce((s, a) => s + beat(a), 0) / combo.length;
  };

  it('are faster than a greatsword, but slower than a shortsword and daggers', () => {
    expect(pace('twinhammers')).toBeLessThan(pace('greatsword') * 0.8);
    expect(pace('twinhammers')).toBeGreaterThan(pace('shortsword') * 1.15);
    expect(pace('twinhammers')).toBeGreaterThan(pace('daggers') * 1.15);
  });

  it.each([
    ['common', 1],
    ['uncommon', 2],
    ['rare', 3],
    ['epic', 4],
    ['legendary', 5],
  ] as const)('%s: copies circle around the hero for %i seconds', (rarity, seconds) => {
    const w = held(rarity);
    const { orbit } = w.player;
    press(w, { heavy: true });
    let circling = 0;
    for (let t = 0; t < 7; t += 1 / 60) {
      run(w, 1 / 60);
      if (orbit.active) circling += 1 / 60;
    }
    expect(circling).toBeCloseTo(seconds, 1);
  });

  it('touch everybody around again and again, and nobody more than twice in a turn', () => {
    const w = held('rare');
    const all = [
      target(w, 0, 1.8),
      target(w, 1.8, 0),
      target(w, -1.6, -0.8),
      target(w, 0.4, -1.5),
      // Close enough to be touched all the time
      target(w, 0.5, 0.5),
    ];
    const far = target(w, 0, 4.5);
    press(w, { heavy: true });
    const first = hits(run(w, 0.6));
    const from = w.player.facing;
    const landed = [...first, ...hits(run(w, 3))];
    const turns = 3 * (WEAPONS.twinhammers.heavy.orbit?.turns ?? 0);
    expect(turns).toBeGreaterThan(4);
    for (const e of all) {
      const count = landed.filter((h) => h.enemy === e.id).length;
      expect(count).toBeGreaterThanOrEqual(turns * 2 - 2);
      expect(count).toBeLessThanOrEqual(turns * 2 + 1);
    }
    expect(landed.some((h) => h.enemy === far.id)).toBe(false);
    // The hammers turn, not the hero.
    expect(w.player.facing).toBe(from);
  });

  it('leave the hands free: the hero fights, drinks and dashes while the copies circle', () => {
    const w = held('legendary');
    const p = w.player;
    press(w, { heavy: true });
    run(w, 0.6);
    expect(p.orbit.active).toBe(true);
    expect(p.state).toBe('free');
    expect(run(w, 1, { holdAttack: true }).some((e) => e.type === 'swing' && e.weight === 'light')).toBe(
      true,
    );
    press(w, { dash: true });
    run(w, 0.3, { moveZ: 1 });
    p.health = 40;
    press(w, { potion: true });
    run(w, 0.4);
    expect(p.state).toBe('drink');
    expect(p.orbit.active).toBe(true);
    // Not even a heavy blow drives them away.
    p.mercy = p.invulnerable = 0;
    p.takeHit(w, 5, 0, true);
    run(w, 0.2);
    expect(p.orbit.active).toBe(true);
    // They cannot be called twice, and the pause begins when they are gone.
    expect(p.heavyCooldown).toBe(p.weapon.heavyCooldown);
    run(w, 3.6);
    expect(p.orbit.active).toBe(false);
    expect(p.heavyCooldown).toBeGreaterThan(p.weapon.heavyCooldown - 1.5);
  });

  it('come back when the key is pressed again, and the pause begins at once', () => {
    const w = held('legendary');
    const p = w.player;
    press(w, { heavy: true });
    run(w, 0.32);
    expect(p.orbit.active).toBe(true);
    // A hasty double click throws nothing away.
    press(w, { heavy: true });
    expect(p.orbit.active).toBe(true);
    run(w, 0.6);
    w.drainEvents();
    press(w, { heavy: true });
    const events = w.drainEvents().map((e) => e.type);
    expect(p.orbit.active).toBe(false);
    expect(events).toContain('orbitEnds');
    expect(events).not.toContain('heavyNotReady');
    // The press only calls them back. It does not wait in the buffer for the next attack.
    const pause = p.weapon.heavyCooldown;
    expect(run(w, pause + 0.5).some((e) => e.type === 'orbit')).toBe(false);
    expect(p.heavyCooldown).toBe(0);
    press(w, { heavy: true });
    run(w, 0.6);
    expect(p.orbit.active).toBe(true);
  });

  it('are gone with the hero, and with the weapon', () => {
    const w = held('legendary');
    const p = w.player;
    press(w, { heavy: true });
    run(w, 0.6);
    p.gear.worn.weapon = null;
    p.refresh();
    expect(p.orbit.active).toBe(false);
    const v = held('legendary');
    press(v, { heavy: true });
    run(v, 0.6);
    v.player.takeHit(v, 9999, 0, true);
    expect(v.player.state).toBe('dead');
    expect(v.player.orbit.active).toBe(false);
  });

  it('do not cost the whole pause when a hard blow breaks them off before they land', () => {
    const w = held('epic');
    const p = w.player;
    p.health = p.maxHealth;
    press(w, { heavy: true });
    run(w, 0.1);
    expect(p.heavyCooldown).toBeGreaterThan(3);
    p.takeHit(w, 5, 0, true);
    run(w, 0.05);
    expect(p.state).toBe('stagger');
    expect(p.heavyCooldown).toBeLessThanOrEqual(PLAYER.brokenHeavy);
  });

  it('do more damage in the same time with more attack speed', () => {
    const total = (extra: number): number => {
      const w = held('common');
      const e = target(w, 0, 1.6);
      e.health = 99999;
      w.player.stats = { ...w.player.stats, attackSpeed: 1 + extra, critChance: 0 };
      press(w, { heavy: true });
      return hits(run(w, 1.8)).reduce((n, h) => n + h.amount, 0);
    };
    const slow = total(0);
    expect(total(0.2)).toBeGreaterThan(slow * 1.05);
    expect(total(0.5)).toBeGreaterThan(slow * 1.25);
  });
});
