import { describe, expect, it } from 'vitest';

import { CHAMPIONS } from '../../src/content/champions.ts';
import { ENEMIES, type EnemyKind, MIN_WARNING } from '../../src/content/enemies.ts';
import { WORN_SLOTS } from '../../src/content/items/types.ts';
import { JUNGLE_ENEMIES } from '../../src/content/jungleEnemies.ts';
import type { GameMap } from '../../src/content/map.ts';
import { BUSH, DEWCUP, GLOB, HOLD, PUFF, SEED, SNAPPER, VEIL, VENOM, VINES } from '../../src/content/wild.ts';
import { hazardHit } from '../../src/sim/combat/hitSource.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';

/** A clearing with a bog in the north-west, a pond in the north-east, and one plant of each kind in the south. */
const map: GameMap = {
  id: 'clearing',
  layer: 4,
  bounds: [-22, -13, 22, 13],
  carve: [{ kind: 'box', x: 0, z: 0, w: 19, d: 11 }],
  bog: [{ kind: 'oval', x: -12, z: -6, w: 4, d: 3 }],
  ponds: [{ kind: 'oval', x: 12, z: -6, w: 3, d: 2.4 }],
  props: [],
  lights: [],
  tracks: [],
  traps: { vines: [[-12, 7]], snappers: [[-6, 7]], puffs: [[6, 7]], dewcups: [[12, 7]] },
  start: [0, 0],
  spawns: [],
};
const field = new RoomField(map);

function clearing(x = 0, z = 0): World {
  const w = new World(3, map, field);
  w.waves.enabled = false;
  for (const slot of WORN_SLOTS) if (slot !== 'weapon') w.player.gear.worn[slot] = null;
  w.player.refresh();
  w.player.place(x, z);
  w.player.health = w.player.maxHealth;
  return w;
}
function put(w: World, kind: EnemyKind, x: number, z: number): Enemy {
  const e = w.spawn(kind, x, z, { rises: true });
  e.enter('approach');
  return e;
}
/** Somebody who waits at home and knows nothing yet. */
function wait(w: World, kind: EnemyKind, x: number, z: number, pack = 'p1'): Enemy {
  return w.spawn(kind, x, z, { home: { x, z, radius: 2, pack } });
}
const of = <T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
const sturdy = (w: World, health = 5000): void => {
  w.player.stats = { ...w.player.stats, maxHealth: health };
  w.player.health = health;
};
const LIGHT = { weight: 'light', poise: 0, knockback: 0, guardBreak: false } as const;

describe('poison in the blood', () => {
  it('takes exactly what it has announced, and then it is over', () => {
    const w = clearing();
    sturdy(w);
    w.player.venom.add(w, 5);
    const dose = w.player.venom.pending;
    expect(dose).toBeGreaterThan(20);
    const events = run(w, VENOM.lasts + 1);
    const taken = of(events, 'wither').reduce((sum, e) => sum + e.amount, 0);
    expect(Math.abs(taken - dose)).toBeLessThan(1.5);
    expect(w.player.venom.pending).toBe(0);
    expect(5000 - w.player.health).toBe(taken);
  });

  it('never kills, and never holds more than its share', () => {
    const w = clearing();
    w.player.health = 6;
    w.player.venom.add(w, 999);
    expect(w.player.venom.pending).toBeCloseTo(w.player.maxHealth * VENOM.most);
    run(w, VENOM.lasts + 1);
    expect(w.player.state).not.toBe('dead');
    expect(w.player.health).toBeGreaterThanOrEqual(1);
  });

  it('does not push, break attacks or give any mercy', () => {
    const w = clearing();
    sturdy(w);
    w.player.venom.add(w, 8);
    const { x, z } = w.player;
    run(w, 2);
    expect([w.player.x, w.player.z]).toEqual([x, z]);
    expect(w.player.state).toBe('free');
    expect(w.player.mercy).toBe(0);
  });

  it('is washed out by clear water', () => {
    const w = clearing(12, -6);
    sturdy(w, 400);
    w.player.venom.add(w, 10);
    const events = run(w, 1);
    expect(of(events, 'heroCleansed')).toHaveLength(1);
    expect(w.player.venom.pending).toBe(0);
    expect(400 - w.player.health).toBeLessThan(20);
  });

  it('is cured by a potion, also with full health', () => {
    const w = clearing();
    w.player.potions = 1;
    w.player.venom.add(w, 40);
    press(w, { potion: true });
    expect(w.player.state).toBe('drink');
    expect(w.player.venom.pending).toBe(0);
  });

  it('comes from the bog, where nobody runs, and a dash carries over it', () => {
    const w = clearing(-12, -6);
    sturdy(w);
    const events = run(w, 1.2, { moveX: 0.01 });
    expect(of(events, 'bogStep').length).toBeGreaterThan(1);
    expect(w.player.venom.pending).toBeGreaterThan(0);
    const way = (x: number, z: number): number => {
      const v = clearing(x, z);
      sturdy(v);
      run(v, 0.4, { moveX: 1 });
      return v.player.x - x;
    };
    expect(way(-13, -6)).toBeLessThan(way(0, 0) * 0.75);
    const d = clearing(-12, -6);
    press(d, { dash: true, moveZ: 1 });
    run(d, 0.12, { moveZ: 1 });
    expect(d.player.venom.pending).toBe(0);
  });
});

describe('roots around the legs', () => {
  it('stop walking and dashing, but never the arms', () => {
    const w = clearing();
    expect(w.player.hold.grab(w, 9)).toBe(true);
    press(w, { dash: true, moveX: 1 });
    run(w, 0.4, { moveX: 1 });
    expect(Math.hypot(w.player.x, w.player.z)).toBeLessThan(0.05);
    expect(w.player.state).not.toBe('dash');
    const events = run(w, 0.3, { attack: true, holdAttack: true });
    expect(of(events, 'swing').length).toBeGreaterThan(0);
  });

  it('are cut by two blows into the air, and then nothing holds for a while', () => {
    const w = clearing();
    w.player.hold.grab(w, VINES.holds);
    const events = run(w, 1.1, { attack: true, holdAttack: true });
    expect(of(events, 'heroFreed')).toHaveLength(1);
    expect(w.player.hold.active).toBe(false);
    expect(w.player.hold.grab(w, 2)).toBe(false);
    run(w, HOLD.immune);
    expect(w.player.hold.grab(w, 2)).toBe(true);
  });

  it('let go by themselves, so nobody is ever stuck', () => {
    const w = clearing();
    w.player.hold.grab(w, 99);
    run(w, HOLD.lasts + 0.1);
    expect(w.player.hold.active).toBe(false);
  });

  it('miss somebody who dashes', () => {
    const w = clearing();
    press(w, { dash: true, moveX: 1 });
    expect(w.player.hold.grab(w, 2)).toBe(false);
  });
});

describe('plants', () => {
  it('vines warn, then they close around whoever still stands there', () => {
    const w = clearing(-12, 7);
    const events = run(w, VINES.warn + 0.05);
    expect(of(events, 'vine').map((e) => e.phase)).toEqual(['warn', 'close']);
    expect(w.player.hold.active).toBe(true);
    const quick = clearing(-12, 7);
    run(quick, VINES.warn + 0.05, { moveX: 1 });
    expect(quick.player.hold.active).toBe(false);
  });

  it('vines can be cut before anybody steps on them, and grow back', () => {
    const w = clearing(-12, 4.9);
    const events = run(w, 1.4, { attack: true, holdAttack: true, aimX: -12, aimZ: 7 });
    expect(of(events, 'vine').some((e) => e.phase === 'cut')).toBe(true);
    w.player.place(-12, 7);
    run(w, 2);
    expect(w.player.hold.active).toBe(false);
    w.player.place(0, 0);
    run(w, VINES.back);
    expect(w.wild.vines[0].state).toBe('open');
  });

  it('a snapper bites everybody inside, and is closed for a while afterwards', () => {
    const w = clearing(-6, 7);
    sturdy(w);
    const e = put(w, 'miner', -5, 7);
    e.enter('stagger');
    e.staggerFor = 99;
    const events = run(w, SNAPPER.warn + 0.05);
    expect(of(events, 'playerHurt')).toHaveLength(1);
    expect(of(events, 'hit').filter((h) => h.by === 'hazard')).toHaveLength(1);
    expect(w.wild.snappers[0].state).toBe('shut');
    const later = run(w, SNAPPER.shut - 0.2);
    expect(of(later, 'snapper').some((s) => s.phase === 'bite')).toBe(false);
  });

  it('a puffball leaves a cloud that poisons, but no plant', () => {
    const w = clearing(6, 5.4);
    sturdy(w);
    const [miner, walker] = [put(w, 'miner', 7, 8), put(w, 'rootwalker', 5, 8)];
    for (const e of [miner, walker]) {
      e.enter('stagger');
      e.staggerFor = 99;
    }
    const events = run(w, PUFF.warn + 1.5);
    expect(of(events, 'puff').map((p) => p.phase)).toEqual(['swell', 'burst']);
    expect(w.player.venom.pending).toBeGreaterThan(0);
    expect(miner.health).toBeLessThan(miner.maxHealth);
    expect(walker.health).toBe(walker.maxHealth);
  });

  it('a dewcup opens under a blow, cures and heals', () => {
    const w = clearing(12, 5.2);
    w.player.health = 40;
    w.player.venom.add(w, 5);
    const events = run(w, 0.5, { attack: true, aimX: 12, aimZ: 7 });
    expect(of(events, 'dewcup')).toHaveLength(1);
    expect(w.player.venom.pending).toBe(0);
    expect(w.player.health).toBeGreaterThan(40 + w.player.maxHealth * DEWCUP.heal * 0.6);
    run(w, 0.5, { attack: true, aimX: 12, aimZ: 7 });
    expect(w.wild.dewcups[0].full).toBe(false);
  });

  it('a seed hatches, unless somebody steps on it', () => {
    const w = clearing();
    w.cheats.godMode = true;
    const mother = put(w, 'sporeMother', 0, 6);
    mother.enter('stagger');
    mother.staggerFor = 99;
    w.wild.sow(w, mother, 3, 0);
    w.wild.sow(w, mother, -6, 0);
    run(w, SEED.flight + 0.1);
    expect(w.wild.seeds).toHaveLength(2);
    w.player.place(3, 0);
    const crushed = run(w, 0.1);
    expect(of(crushed, 'seed').map((s) => s.crushed)).toEqual([true]);
    run(w, SEED.hatches);
    const young = w.enemies.filter((e) => e.def.kind === 'thornling');
    expect(young).toHaveLength(1);
    expect(young[0].parent).toBe(mother.id);
  });
});

describe('the people of the jungle', () => {
  it('warn before every attack, and longer before the heavy ones', () => {
    for (const def of Object.values(JUNGLE_ENEMIES))
      for (const a of def.attacks)
        expect(a.windup, a.id).toBeGreaterThanOrEqual(a.heavy ? MIN_WARNING.heavy : MIN_WARNING.light);
  });

  it('thornlings are bushes until somebody comes close, and then all of them wake up', () => {
    const w = clearing();
    w.cheats.godMode = true;
    const pack = [wait(w, 'thornling', 6, 0), wait(w, 'thornling', 7, 2), wait(w, 'thornling', 8, -2)];
    run(w, 2);
    expect(pack.every((e) => e.disguised)).toBe(true);
    w.player.place(6 - BUSH.sight + 0.2, 0);
    const events = run(w, 0.4);
    expect(of(events, 'bush')).toHaveLength(3);
    expect(pack.some((e) => e.disguised)).toBe(false);
  });

  it('the first blow against a bush counts twice', () => {
    const w = clearing();
    const [asleep, awake] = [wait(w, 'thornling', 6, 0), put(w, 'thornling', 9, 5)];
    asleep.takeHit(w, 20, false, LIGHT, 0, 'player');
    awake.takeHit(w, 20, false, LIGHT, 0, 'player');
    expect(asleep.maxHealth - asleep.health).toBe((awake.maxHealth - awake.health) * BUSH.sleeping);
  });

  it('a rootwalker cannot whip somebody who stands right in front of it', () => {
    const lash = (z: number): number => {
      const w = clearing();
      sturdy(w);
      const e = put(w, 'rootwalker', 0, z);
      e.facing = Math.PI;
      const [a] = e.def.attacks;
      Object.assign(e, { attack: a });
      e.enter('attack');
      return of(run(w, 0.3), 'playerHurt').length;
    };
    expect(lash(2.8)).toBe(1);
    expect(lash(1.1)).toBe(0);
  });

  it('roots catch whoever stands still, and miss whoever leaves', () => {
    const w = clearing();
    sturdy(w);
    const e = put(w, 'rootwalker', 0, 6);
    const begin = (v: World, who: Enemy): void => {
      (who as unknown as { startWindup(w: World, a: unknown): void }).startWindup(v, who.def.attacks[1]);
    };
    begin(w, e);
    const events = run(w, 1.2);
    expect(of(events, 'grasp')[0]?.caught).toBe(true);
    expect(of(events, 'heroHeld')).toHaveLength(1);
    const v = clearing();
    sturdy(v);
    begin(v, put(v, 'rootwalker', 0, 6));
    expect(of(run(v, 1.2, { moveX: 1 }), 'grasp')[0]?.caught).toBe(false);
  });

  it('a blossom spits three clumps that leave puddles', () => {
    const w = clearing();
    sturdy(w);
    const e = put(w, 'spittingBloom', 0, 8);
    e.cooldown = 0;
    const events = run(w, 1 + GLOB.gap * 3 + GLOB.flight + 0.3);
    expect(of(events, 'toss')).toHaveLength(GLOB.volley);
    expect(of(events, 'patch').filter((p) => p.kind === 'puddle').length).toBeGreaterThan(1);
    // The first one was meant for exactly this place.
    expect(of(events, 'playerHurt').length).toBeGreaterThan(0);
    expect(w.player.venom.pending).toBeGreaterThan(0);
  });

  it('a blossom goes down and comes up closer when it cannot reach anybody', () => {
    const w = clearing(-15, 8);
    w.cheats.godMode = true;
    const e = put(w, 'spittingBloom', 15, 0);
    const events = run(w, 2.5);
    expect(of(events, 'burrow')).toHaveLength(1);
    expect(Math.hypot(e.x - w.player.x, e.z - w.player.z)).toBeLessThan(9);
    expect(Math.hypot(e.x - w.player.x, e.z - w.player.z)).toBeGreaterThan(4.5);
  });

  it('a spitting bloom never just sits there, whatever the distance', () => {
    for (const far of [4, 7, 9.5, 10.5, 11.5]) {
      const w = clearing(-15, -9);
      w.cheats.godMode = true;
      const bloom = put(w, 'spittingBloom', -15 + far, -9);
      bloom.cooldown = 0;
      const events = run(w, 5);
      expect(of(events, 'burrow').length + of(events, 'windup').length, `${far} m`).toBeGreaterThan(0);
    }
  });

  it('a mantis cannot be seen until it strikes, and a blow shows it for a while', () => {
    const w = clearing();
    sturdy(w);
    const e = wait(w, 'bladeMantis', 6, 0);
    expect(e.veil).toBe(1);
    run(w, 0.5);
    let shown = 0;
    let struck = 0;
    for (let i = 0; i < 1200 && struck === 0; i++) {
      press(w, {});
      if (e.state === 'windup' && e.veil < 0.1) shown++;
      struck += of(w.drainEvents(), 'playerHurt').length;
    }
    // Long enough to see it and to leave.
    expect(shown / 60).toBeGreaterThan(0.3);
    e.releaseToken(w);
    e.enter('approach');
    e.cooldown = 99;
    run(w, VEIL.fades + 0.9);
    expect(e.veil).toBe(1);
    e.takeHit(w, 1, false, LIGHT, 0, 'player');
    run(w, 0.3);
    expect(e.veil).toBe(0);
    run(w, VEIL.struck + VEIL.fades);
    expect(e.veil).toBe(1);
  });

  it('a mantis moves the leaves while it walks', () => {
    const w = clearing();
    w.cheats.godMode = true;
    const e = put(w, 'bladeMantis', 12, 0);
    e.veil = 1;
    e.cooldown = 99;
    expect(of(run(w, 2), 'rustle').length).toBeGreaterThan(1);
  });

  it('a beetle holds off everything from the front, and nothing from behind', () => {
    const w = clearing();
    const e = put(w, 'hornedBeetle', 0, 4);
    e.facing = Math.PI;
    expect(e.takeHit(w, 20, false, LIGHT, 0, 'player')).toBe(false);
    expect(e.takeHit(w, 20, false, LIGHT, Math.PI, 'player')).toBe(true);
  });

  it('a beetle that runs into the wall falls on its back and is soft there', () => {
    const w = clearing(15, 0);
    w.cheats.godMode = true;
    const e = put(w, 'hornedBeetle', 9, 0);
    e.facing = e.pfacing = Math.PI / 2;
    (e as unknown as { startWindup(w: World, a: unknown): void }).startWindup(w, e.def.attacks[0]);
    const events: SimEvent[] = run(w, 0.9);
    // Out of its way.
    w.player.place(15, 7);
    events.push(...run(w, 1.4));
    expect(of(events, 'tipped')).toHaveLength(1);
    expect(e.tipped).toBe(true);
    const before = e.health;
    expect(e.takeHit(w, 20, false, LIGHT, -Math.PI / 2, 'player')).toBe(true);
    expect(before - e.health).toBe(28);
  });

  it('a spore mother heals the others, but not the hero', () => {
    const w = clearing();
    w.cheats.godMode = true;
    w.player.health = 50;
    put(w, 'sporeMother', 0, 9);
    const friend = put(w, 'rootwalker', 4, 5);
    friend.health = Math.round(friend.maxHealth * 0.4);
    friend.enter('stagger');
    friend.staggerFor = 99;
    const events = run(w, 6);
    expect(of(events, 'patch').some((p) => p.kind === 'mend')).toBe(true);
    expect(friend.health).toBeGreaterThan(friend.maxHealth * 0.5);
    w.player.place(friend.x, friend.z);
    run(w, 1);
    expect(w.player.health).toBe(50);
  });

  it('a spore mother has only a few children at a time', () => {
    const w = clearing(-15, -9);
    w.cheats.godMode = true;
    put(w, 'sporeMother', 10, 8);
    let most = 0;
    for (let i = 0; i < 40; i++) {
      run(w, 1);
      most = Math.max(most, w.enemies.filter((e) => e.def.kind === 'thornling' && e.state !== 'dead').length);
    }
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(5);
  });

  it('all champions of the jungle are of this layer', () => {
    const kinds = new Set(Object.keys(JUNGLE_ENEMIES));
    const mine = Object.values(CHAMPIONS).filter((c) => kinds.has(c.kind));
    expect(mine).toHaveLength(8);
    expect(ENEMIES.thornling.hides).toBe(true);
  });

  it('nobody is thrown out of the ground by a push', () => {
    const w = clearing();
    const e = put(w, 'spittingBloom', 0, 5);
    e.takeHit(w, 1, false, hazardHit(8), 0, 'hazard');
    run(w, 0.5);
    expect(Math.hypot(e.x, e.z - 5)).toBeLessThan(0.3);
  });
});
