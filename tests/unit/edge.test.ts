import { describe, expect, it } from 'vitest';
import { GUARD } from '../../src/content/balance.ts';
import { ENEMIES, type EnemyKind } from '../../src/content/enemies.ts';
import type { Item } from '../../src/content/items/types.ts';
import {
  type AttackDef,
  EDGE,
  WEAPON_CLASSES,
  WEAPONS,
  type WeaponClass,
} from '../../src/content/weapons.ts';
import { hitEnemy } from '../../src/sim/combat/playerHit.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { equip } from '../../src/sim/items/actions.ts';
import type { World } from '../../src/sim/world.ts';
import { emptyWorld, run } from './helpers.ts';

const armed = (id: WeaponClass): World => {
  const w = emptyWorld();
  const item: Item = { id: 900, base: id, rarity: 'common', level: 1, affixes: [] };
  w.player.gear.add(item);
  equip(w, item.id);
  w.drainEvents();
  w.cheats.godMode = true;
  return w;
};
/** Somebody who has nothing against standing still. */
const facing = (w: World, kind: EnemyKind = 'miner', far = 1.6, health = 4000): Enemy => {
  const e = w.spawn(kind, w.player.x, w.player.z + far);
  e.enter('approach');
  Object.assign(e, { health, maxHealth: health });
  e.facing = Math.PI;
  return e;
};
const light = (w: World): AttackDef => w.player.weapon.combo[0];
const last = (w: World): AttackDef => w.player.weapon.combo[w.player.weapon.combo.length - 1];
const strike = (w: World, e: Enemy, a: AttackDef): boolean => hitEnemy(w, e, a, 0);

describe('who is stopped by a blow', () => {
  it.each(WEAPON_CLASSES)('%s: basic blows never stagger anybody but the smallest, heavy ones do', (id) => {
    const w = armed(id);
    const e = facing(w);
    for (let i = 0; i < 30; i++) for (const a of w.player.weapon.combo) strike(w, e, a);
    expect(e.state).toBe('approach');
    // The copies of the twin hammers touch lightly, but many times.
    for (let i = 0; i < 4; i++) strike(w, e, w.player.weapon.heavy);
    expect(e.state).toBe('stagger');
    const rat = facing(w, 'rat');
    strike(w, rat, light(w));
    expect(rat.state).toBe('stagger');
  });

  it('only six small kinds flinch, and never as an elite', () => {
    const small = Object.values(ENEMIES).filter((d) => d.flinches);
    expect(small.map((d) => d.kind).sort()).toEqual(
      ['bat', 'frostling', 'fuseRat', 'graveHand', 'rat', 'thornling'].sort(),
    );
    for (const d of small) expect(d.mass).toBeLessThan(0.5);
    const w = armed('longsword');
    const big = w.spawn('rat', w.player.x, w.player.z + 1.5, { elite: 'swift' });
    big.enter('approach');
    Object.assign(big, { health: 4000, maxHealth: 4000 });
    for (let i = 0; i < 12; i++) strike(w, big, last(w));
    expect(big.state).toBe('approach');
  });
});

describe('shields', () => {
  it.each(WEAPON_CLASSES)(
    '%s: light blows slide off, the last one of a combo and a heavy one do not',
    (id) => {
      const open = (a: (w: World) => AttackDef): number => {
        const w = armed(id);
        const e = facing(w, 'guard');
        expect(strike(w, e, light(w))).toBe(false);
        expect(e.health).toBe(e.maxHealth);
        expect(strike(w, e, a(w))).toBe(true);
        expect(e.guardBroken).toBe(true);
        return e.staggerFor;
      };
      const short = open(last);
      const long = open((w) => w.player.weapon.heavy);
      expect(short).toBeCloseTo(long * GUARD.finisher, 5);
    },
  );
});

describe('what each weapon leaves behind', () => {
  it('shortsword: slows on foot and in every blow', () => {
    const w = armed('shortsword');
    const e = facing(w);
    const before = e.speed;
    strike(w, e, light(w));
    expect(e.speed).toBeCloseTo(before * EDGE.shortsword.pace, 5);
    run(w, EDGE.shortsword.lasts + 0.3);
    expect(e.marks.slow).toBe(0);
  });

  it('longsword: up to three wounds that bleed', () => {
    const w = armed('longsword');
    const e = facing(w);
    for (let i = 0; i < 5; i++) strike(w, e, light(w));
    expect(e.marks.wounds).toBe(EDGE.longsword.wounds);
    const before = e.health;
    run(w, EDGE.longsword.lasts + 0.6);
    const { each, wounds, lasts } = EDGE.longsword;
    const all = w.player.stats.hit * each * wounds * lasts;
    expect(before - e.health).toBeGreaterThan(all * 0.7);
    expect(before - e.health).toBeLessThan(all * 1.4);
    expect(e.marks.wounds).toBe(0);
  });

  it('greatsword: fells whoever is nearly beaten, elites later, bosses never', () => {
    const w = armed('greatsword');
    const e = facing(w);
    const near = EDGE.greatsword.below * e.maxHealth;
    e.health = near + 200;
    strike(w, e, light(w));
    expect(e.state).not.toBe('dead');
    e.health = near;
    strike(w, e, light(w));
    expect(e.state).toBe('dead');
    const strong = w.spawn('miner', w.player.x, w.player.z + 1.6, { elite: 'swift' });
    strong.enter('approach');
    Object.assign(strong, { health: near, maxHealth: 4000 });
    strike(w, strong, light(w));
    expect(strong.state).not.toBe('dead');
  });

  it('twin daggers: every blow that draws blood heals a little', () => {
    const w = armed('daggers');
    const p = w.player;
    const e = facing(w);
    p.health = 40;
    strike(w, e, light(w));
    expect(p.health).toBeCloseTo(40 + p.maxHealth * EDGE.daggers.light, 5);
    // A second one in the same swing gives less.
    strike(w, e, light(w));
    expect(p.health).toBeCloseTo(40 + p.maxHealth * EDGE.daggers.light * (1 + EDGE.daggers.others), 5);
    const wall = facing(w, 'guard');
    const before = p.health;
    strike(w, wall, light(w));
    expect(p.health).toBe(before);
  });

  it('war hammer: whoever was hit takes more from everybody', () => {
    const w = armed('hammer');
    const e = facing(w);
    strike(w, e, light(w));
    const before = e.health;
    e.takeHit(w, 100, false, { weight: 'light', knockback: 0, poise: 0, guardBreak: false }, 0, 'hazard');
    expect(before - e.health).toBeCloseTo(100 * (1 + EDGE.hammer.more), 5);
  });

  it('twin hammers: whoever was hit deals less', () => {
    const w = armed('twinhammers');
    const e = facing(w);
    const before = e.damage;
    strike(w, e, light(w));
    expect(e.damage).toBeCloseTo(before * (1 - EDGE.twinhammers.less), 5);
  });

  it('spear: the point does more than the shaft', () => {
    const near = (far: number): number => {
      let all = 0;
      const w = armed('spear');
      w.player.stats.critChance = 0;
      const e = facing(w, 'miner', far, 1e6);
      for (let i = 0; i < 200; i++) strike(w, e, light(w));
      all = e.maxHealth - e.health;
      return all;
    };
    expect(near(3.2) / near(1.4)).toBeCloseTo(1 + EDGE.spear.damage, 1);
  });

  it('bosses feel only a part of it', () => {
    const w = armed('twinhammers');
    const boss = w.spawn('foreman', w.player.x, w.player.z + 3);
    boss.marks.weak = boss.marks.sundered = boss.marks.slow = 2;
    expect(boss.marks.damage(boss)).toBeCloseTo(1 - EDGE.twinhammers.less * EDGE.boss, 5);
    expect(boss.marks.taken(boss)).toBeCloseTo(1 + EDGE.hammer.more * EDGE.boss, 5);
    expect(boss.marks.pace(boss)).toBeCloseTo(1 - (1 - EDGE.shortsword.pace) * EDGE.boss, 5);
  });

  it('and give back only half as much blood', () => {
    const w = armed('daggers');
    const p = w.player;
    p.health = 40;
    strike(w, w.spawn('foreman', p.x, p.z + 3), light(w));
    expect(p.health).toBeCloseTo(40 + p.maxHealth * EDGE.daggers.light * EDGE.boss, 5);
  });
});

it('every class of weapon has an effect of its own', () => {
  expect(new Set(WEAPON_CLASSES.map((c) => EDGE[c].id)).size).toBe(WEAPON_CLASSES.length);
  for (const c of WEAPON_CLASSES) expect(WEAPONS[c].heavy.damage).toBeLessThan(2.5);
});
