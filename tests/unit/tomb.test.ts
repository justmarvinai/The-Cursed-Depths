import { describe, expect, it } from 'vitest';

import { DASH } from '../../src/content/balance.ts';
import { CHAMPIONS } from '../../src/content/champions.ts';
import { CORRUPTED, ENEMIES, type EnemyKind, MIN_WARNING } from '../../src/content/enemies.ts';
import { WORN_SLOTS } from '../../src/content/items/types.ts';
import type { GameMap } from '../../src/content/map.ts';
import {
  BOND,
  CANDLE,
  DREAD,
  LANTERN,
  PARRY,
  RIFT,
  SHADOW,
  SHARDS,
  STALK,
  VOID,
  WELL,
  WISP,
} from '../../src/content/tomb.ts';
import { TOMB_ENEMIES } from '../../src/content/tombEnemies.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy, SpawnOptions } from '../../src/sim/entities/enemy.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';

/** A hall with a hole in the north, and one trap of each kind in the south. */
const map: GameMap = {
  id: 'crypt',
  layer: 5,
  bounds: [-24, -15, 24, 15],
  carve: [{ kind: 'box', x: 0, z: 0, w: 21, d: 13 }],
  chasm: [{ kind: 'box', x: -8, z: -8, w: 9, d: 1 }],
  props: [],
  lights: [],
  tracks: [],
  traps: {
    rifts: [[-14, 8, 90]],
    wells: [[14, 8]],
    candles: [[0, 9]],
    glooms: [
      {
        points: [
          [8, -9],
          [16, -9],
        ],
        radius: 4,
      },
    ],
  },
  start: [0, 0],
  spawns: [],
};
const field = new RoomField(map);

function crypt(x = 0, z = 0): World {
  const w = new World(3, map, field);
  w.waves.enabled = false;
  for (const slot of WORN_SLOTS) if (slot !== 'weapon') w.player.gear.worn[slot] = null;
  w.player.refresh();
  w.player.place(x, z);
  w.player.health = w.player.maxHealth;
  return w;
}
function put(w: World, kind: EnemyKind, x: number, z: number, options: SpawnOptions = {}): Enemy {
  const e = w.spawn(kind, x, z, { rises: true, ...options });
  e.enter('approach');
  return e;
}
const still = (e: Enemy): Enemy => {
  e.enter('stagger');
  e.staggerFor = 99;
  return e;
};
const start = (w: World, e: Enemy, id: string): void => {
  const a = e.def.attacks.find((o) => o.id === id);
  if (!a) throw new Error(id);
  e.answer(w, a);
};
const of = <T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
const sturdy = (w: World, health = 5000): void => {
  w.player.stats = { ...w.player.stats, maxHealth: health };
  w.player.health = health;
};
const LIGHT = { weight: 'light', poise: 0, knockback: 0, guardBreak: false } as const;
const HEAVY = { weight: 'heavy', poise: 40, knockback: 14, guardBreak: true } as const;

describe('the void', () => {
  it('takes whoever walks straight into it, after a moment at the edge', () => {
    const w = crypt(-8, -5);
    const events = run(w, 1.5, { moveZ: -1 });
    const [edge] = of(events, 'brink');
    expect(edge).toBeDefined();
    expect(field.chasmDistance(edge.x, edge.z)).toBeLessThan(0);
    expect(of(events, 'heroFalls')).toHaveLength(1);
    // A step too far that is taken back at once does no harm.
    const v = crypt(-8, -6);
    let near = 0;
    for (let i = 0; i < 90; i++) {
      const at = field.chasmDistance(v.player.x, v.player.z);
      near = Math.max(near, at + 1);
      expect(of(run(v, 1 / 60, { moveZ: at > -0.45 ? 1 : -1 }), 'heroFalls')).toHaveLength(0);
    }
    expect(near).toBeGreaterThan(0.5);
  });

  it('lets everybody walk along its edge', () => {
    const w = crypt(-14, -6.3);
    const events = run(w, 2, { moveX: 1, moveZ: -0.3 });
    expect(of(events, 'heroFalls')).toHaveLength(0);
    expect(w.player.x).toBeGreaterThan(-8);
  });

  it('can be crossed with one dash', () => {
    const w = crypt(-8, -5);
    for (let i = 0; i < 90 && field.chasmDistance(w.player.x, w.player.z) < -0.45; i++)
      run(w, 1 / 60, { moveZ: -1 });
    press(w, { dash: true, moveZ: -1 });
    run(w, DASH.duration + 0.2, { moveZ: -1 });
    expect(w.player.state).toBe('free');
    expect(w.player.z).toBeLessThan(-8.8);
  });

  it('takes a part of the health of whoever falls, and brings them back, but never kills', () => {
    const w = crypt(-8, -5.6);
    run(w, 0.1);
    const { maxHealth } = w.player;
    const drop = (): SimEvent[] => {
      w.player.x = -8;
      w.player.z = -8;
      w.player.push(0, 0.1);
      w.gloom.footing(w);
      return run(w, VOID.time + 0.1);
    };
    const events = drop();
    expect(of(events, 'heroFalls')).toHaveLength(1);
    expect(of(events, 'heroReturns')).toHaveLength(1);
    expect(maxHealth - w.player.health).toBe(Math.round(maxHealth * VOID.cost));
    expect(field.chasmDistance(w.player.x, w.player.z)).toBeLessThan(-0.5);
    w.player.health = 2;
    drop();
    expect(w.player.state).toBe('free');
    expect(w.player.health).toBeGreaterThanOrEqual(1);
  });

  it('swallows ordinary enemies that a blow throws into it', () => {
    const w = crypt(-8, -2);
    const e = put(w, 'delver', -8, -5.9);
    e.takeHit(w, 1, false, HEAVY, Math.PI, 'player');
    const events = run(w, 1.4);
    expect(of(events, 'plunge')).toHaveLength(1);
    expect(e.state).toBe('dead');
    expect(w.kills).toBe(1);
  });

  it('waits for a dash that is too short, and for a hard blow', () => {
    const w = crypt(-15, -8);
    press(w, { dash: true, moveX: 1 });
    // Along the hole, not across it.
    const events = run(w, DASH.duration + 0.3);
    expect(of(events, 'heroFalls')).toHaveLength(field.chasmDistance(-14, -8) > 0 ? 1 : 0);
    // The edge is not a straight line, so the distance to it is what counts.
    let edge = -6;
    while (field.chasmDistance(-8, edge) < -0.43) edge -= 0.01;
    const v = crypt(-8, edge);
    sturdy(v);
    v.player.takeHit(v, 5, Math.PI, true);
    expect(of(run(v, 1), 'heroFalls')).toHaveLength(1);
    // Whoever only gets close to it steps back, without a jump.
    const u = crypt(-8, edge + 0.25);
    sturdy(u);
    u.player.takeHit(u, 5, Math.PI, true);
    let nearest = -1;
    for (let i = 0; i < 60; i++) {
      const { x, z } = u.player;
      expect(of(run(u, 1 / 60), 'heroFalls')).toHaveLength(0);
      nearest = Math.max(nearest, field.chasmDistance(u.player.x, u.player.z));
      if (u.player.z > z) expect(Math.hypot(u.player.x - x, u.player.z - z)).toBeLessThan(0.06);
    }
    expect(nearest).toBeGreaterThan(-0.2);
    expect(field.chasmDistance(u.player.x, u.player.z)).toBeLessThan(-0.35);
  });

  it('gives an elite back, hurt', () => {
    const w = crypt(-8, 0);
    w.cheats.godMode = true;
    const e = put(w, 'delver', -8, -5.9, { elite: 'swift' });
    e.x = -8;
    e.z = -8;
    const events = run(w, 0.1);
    expect(of(events, 'plunge')[0]?.back).toBe(true);
    expect(e.state).toBe('spawn');
    expect(e.maxHealth - e.health).toBe(Math.round(e.maxHealth * VOID.elite));
    run(w, VOID.climb + 0.1);
    expect(field.chasmDistance(e.x, e.z)).toBeLessThan(0);
  });

  it('is nothing to somebody who floats', () => {
    const w = crypt(8, 8);
    const e = put(w, 'shade', -8, -8);
    run(w, 0.2);
    expect(e.state).not.toBe('dead');
  });

  it('is on nobody’s way to the hero', () => {
    const w = crypt(-8, -11);
    w.cheats.godMode = true;
    const all = [put(w, 'delver', -8, -3), put(w, 'graveHand', -5, -3), put(w, 'tombGuardian', -11, -3)];
    const events = run(w, 9);
    expect(of(events, 'plunge')).toHaveLength(0);
    expect(all.some((e) => Math.hypot(e.x - w.player.x, e.z - w.player.z) < 5)).toBe(true);
  });
});

describe('traps of the tomb', () => {
  it('a crack warns, then it tears open under everybody', () => {
    const w = crypt(-14, 8);
    sturdy(w);
    const e = still(put(w, 'delver', -12.6, 8));
    const events = run(w, RIFT.warn + 0.1);
    expect(of(events, 'rift').map((r) => r.phase)).toEqual(['warn', 'open']);
    expect(of(events, 'playerHurt')).toHaveLength(1);
    expect(e.health).toBeLessThan(e.maxHealth);
    const quick = crypt(-14, 8);
    sturdy(quick);
    run(quick, RIFT.warn + 0.4, { moveZ: -1 });
    expect(quick.player.health).toBe(5000);
  });

  it('a well pulls the hero in and bursts, and whoever runs gets away', () => {
    const w = crypt(14, 4.4);
    sturdy(w);
    // Somebody who has been thrown right into the middle.
    const e = still(put(w, 'delver', 15, 8.6));
    const far = Math.hypot(w.player.x - 14, w.player.z - 8);
    w.gloom.wells[0].t = 0.01;
    const events = run(w, WELL.warn + WELL.pull + 0.1);
    expect(of(events, 'well').map((s) => s.phase)).toEqual(['warn', 'pull', 'burst']);
    expect(e.health).toBeLessThan(e.maxHealth);
    expect(of(events, 'playerHurt').length).toBe(1);
    expect(far).toBeGreaterThan(3);
    const v = crypt(14, 4.4);
    sturdy(v);
    v.gloom.wells[0].t = 0.01;
    run(v, WELL.warn + WELL.pull + 0.1, { moveZ: -1 });
    expect(v.player.health).toBe(5000);
  });

  it('nobody who lives here walks into a well, or dies in it before the fight', () => {
    const w = crypt(-2, 8);
    sturdy(w);
    const { maxHealth } = put(w, 'delver', 20, 8);
    // From the other side, straight through its middle, would be the shortest way.
    let near = 99;
    const [e] = w.enemies;
    for (let i = 0; i < 60 * 14; i++) {
      run(w, 1 / 60);
      const well = w.gloom.wells[0];
      if (well.state === 'pull') near = Math.min(near, Math.hypot(e.x - well.x, e.z - well.z));
      if (w.player.health < 5000) break;
    }
    expect(near).toBeGreaterThan(WELL.burst + 1);
    expect(e.health).toBe(maxHealth);
    expect(e.x).toBeLessThan(10);
    // Whoever is thrown into it has no hold.
    const v = crypt(4, 8);
    const f = still(put(v, 'delver', 9.6, 8));
    v.gloom.wells[0].state = 'pull';
    v.gloom.wells[0].t = WELL.pull;
    f.takeHit(v, 1, false, HEAVY, Math.PI / 2, 'player');
    run(v, WELL.pull + 0.1);
    expect(Math.hypot(f.x - 14, f.z - 8)).toBeLessThan(4.4);
  });

  it('darkness wanders, and only the hero inside it is in the dark', () => {
    const w = crypt(12, -9);
    let most = 0;
    let least = 1;
    for (let i = 0; i < 20; i++) {
      run(w, 0.5);
      most = Math.max(most, w.gloom.dark);
      least = Math.min(least, w.gloom.dark);
    }
    expect(most).toBe(1);
    const v = crypt(-10, 5);
    run(v, 2);
    expect(v.gloom.dark).toBe(0);
  });

  it('a blow lights a candle, and the dead take more in its light', () => {
    const w = crypt(0, 7.4);
    const events = run(w, 0.5, { attack: true, aimX: 0, aimZ: 9 });
    expect(of(events, 'candle').map((c) => c.lit)).toEqual([true]);
    const taken = (lit: boolean): number => {
      const v = crypt(0, 5);
      v.player.stats.critChance = 0;
      if (lit) v.gloom.light(v, v.gloom.candles[0]);
      const e = still(put(v, 'tombGuardian', 0, 6.4));
      e.facing = 0;
      run(v, 0.45, { attack: true, aimX: 0, aimZ: 7 });
      return e.maxHealth - e.health;
    };
    expect(Math.abs(taken(true) - taken(false) * CANDLE.weak)).toBeLessThanOrEqual(1);
    // The blow was still going on.
    run(w, CANDLE.lasts + 1);
    expect(w.gloom.candles[0].lit).toBe(false);
  });
});

describe('the shadow and the lantern', () => {
  /** The same hall, but the shadow owns its eastern half. Four candles stand there, and three are enough. */
  const taken: GameMap = {
    ...map,
    traps: {
      candles: [
        [4, 8],
        [18, 8],
        [18, -9],
        [4, -9],
      ],
      shadows: [{ id: 'hall', area: [0, -14, 24, 14], needs: 3 }],
    },
  };
  const hall = new RoomField(taken);
  const dark = (x = 11, z = 0): World => {
    const w = new World(3, taken, hall);
    w.waves.enabled = false;
    w.player.place(x, z);
    return w;
  };
  const light = (w: World, i: number): void => w.gloom.light(w, w.gloom.candles[i]);

  it('burns down in the dark, warns twice, and then the shadow bites', () => {
    const w = dark();
    const { gloom, player: p } = w;
    const events = run(w, LANTERN.burns - 0.3);
    expect(p.health).toBe(p.maxHealth);
    expect(gloom.oil).toBeLessThan(0.05);
    expect(of(events, 'lantern').map((e) => e.now)).toEqual(['low']);
    const out = run(w, 0.6);
    expect(of(out, 'lantern').map((e) => e.now)).toEqual(['out']);
    expect(p.health).toBe(p.maxHealth);
    const bites = of(run(w, LANTERN.mercy + LANTERN.tick * 2), 'gnaw');
    expect(bites.length).toBe(3);
    expect(bites[0].amount).toBe(Math.round(p.maxHealth * LANTERN.bite));
    expect(p.health).toBe(p.maxHealth - 3 * bites[0].amount);
  });

  it('keeps burning everywhere else, and next to a light it is full at once', () => {
    const w = dark();
    w.gloom.oil = 0.1;
    w.player.place(-12, 0);
    run(w, 1);
    expect(w.gloom.oil).toBeCloseTo(0.1 + 1 / LANTERN.fills, 1);
    w.gloom.oil = 0;
    light(w, 0);
    w.player.place(4, 6);
    const events = run(w, LANTERN.light + 0.1);
    expect(of(events, 'lantern').map((e) => e.now)).toEqual(['back']);
    expect(w.gloom.oil).toBe(1);
  });

  it('really kills whoever stays without light', () => {
    const w = dark();
    w.gloom.oil = 0;
    run(w, 3);
    expect(w.player.health).toBeLessThan(w.player.maxHealth);
    run(w, LANTERN.tick / LANTERN.bite + 3);
    expect(w.player.state).toBe('dead');
  });

  it('a candle there shines wide, burns for a while and gets smaller before it goes out', () => {
    const w = dark(-12);
    light(w, 0);
    const [c] = w.gloom.candles;
    expect(c.radius).toBe(SHADOW.radius);
    run(w, SHADOW.lasts - 4);
    expect(c.lit).toBe(true);
    expect(c.radius).toBeLessThan(SHADOW.radius * 0.75);
    const events = run(w, 5);
    expect(of(events, 'candle').map((e) => e.lit)).toEqual([false]);
  });

  it('leaves the hall for good when enough candles burn at the same time', () => {
    const w = dark(-12);
    light(w, 0);
    light(w, 1);
    expect(w.gloom.darkAt(11, 0)).toBe(1);
    // Too slow: the first one has gone out before the third one burns.
    run(w, SHADOW.lasts + 1);
    light(w, 2);
    expect(w.gloom.halls[0].free).toBeNull();
    light(w, 0);
    light(w, 1);
    expect(of(w.drainEvents(), 'dawn')).toHaveLength(1);
    expect(w.gloom.darkAt(11, 0)).toBe(0);
    // The fourth one burns as well, and none of them ever goes out again.
    run(w, SHADOW.lasts * 2);
    expect(w.gloom.candles.every((c) => c.lit)).toBe(true);
    w.player.place(11, 0);
    run(w, LANTERN.burns + 5);
    expect(w.player.health).toBe(w.player.maxHealth);
  });

  it('is in the caves of the tomb and in the level without light, with enough candles and never around a fire', () => {
    let halls = 0;
    for (const n of [1, 4, 9]) {
      const { map: m, realm } = openLevel(1, 5, n);
      expect(m.traps?.shadows?.length ?? 0, `level ${n}`).toBeGreaterThan(0);
      for (const { area, needs } of m.traps?.shadows ?? []) {
        const inside = (x: number, z: number): boolean =>
          x > area[0] && x < area[2] && z > area[1] && z < area[3];
        halls++;
        expect((m.traps?.candles ?? []).filter(([x, z]) => inside(x, z)).length).toBeGreaterThanOrEqual(
          needs,
        );
        for (const t of [...realm.camps, ...realm.traders, ...realm.ambushes])
          expect(inside(t.x, t.z)).toBe(false);
        expect(inside(...m.start)).toBe(false);
      }
    }
    expect(halls).toBeGreaterThan(5);
  });

  it('is remembered', () => {
    const to = openLevel(1, 5, 4);
    const w = new World(1, to.map, to.field, newRun(1, false, to));
    const [first] = w.gloom.halls;
    for (const c of first.candles) w.gloom.light(w, c);
    const saved = w.realm?.snapshot(w);
    expect(saved?.freed).toEqual([first.id]);
    const again = new World(1, to.map, to.field, saved);
    expect(again.gloom.halls.map((h) => h.free !== null)).toEqual(w.gloom.halls.map((h) => h === first));
  });
});

describe('dread', () => {
  it('makes the next heavy blow worse, and only that one', () => {
    const w = crypt();
    sturdy(w);
    const strike = (heavy: boolean): number => {
      const before = w.player.health;
      w.player.mercy = 0;
      w.player.takeHit(w, 100, 0, heavy);
      return before - w.player.health;
    };
    const plain = strike(true);
    w.player.dread.add(w);
    expect(strike(false)).toBe(plain);
    expect(strike(true)).toBe(Math.round(plain * (1 + DREAD.burst)));
    expect(strike(true)).toBe(plain);
  });

  it('is burned away by light', () => {
    const w = crypt(0, 7);
    w.player.dread.add(w);
    w.gloom.light(w, w.gloom.candles[0]);
    run(w, 0.05);
    expect(w.player.dread.left).toBe(0);
  });
});

describe('the people of the tomb', () => {
  it('warn before every attack, and longer before the heavy ones', () => {
    for (const def of Object.values(TOMB_ENEMIES))
      for (const a of def.attacks)
        expect(a.windup, a.id).toBeGreaterThanOrEqual(a.heavy ? MIN_WARNING.heavy : MIN_WARNING.light);
  });

  it('a hand that lands holds the hero, and one blow gets rid of it', () => {
    const w = crypt();
    sturdy(w);
    const e = put(w, 'graveHand', 0, 2.2);
    start(w, e, 'handGrab');
    const events = run(w, 1);
    expect(of(events, 'heroHeld')).toHaveLength(1);
    run(w, 0.5, { attack: true });
    expect(w.player.hold.active).toBe(false);
  });

  it('a delver strikes three times when somebody stays, and once when they leave', () => {
    const blows = (move: number): number => {
      const w = crypt(0, move ? 3 : 0);
      sturdy(w);
      const e = put(w, 'delver', 0, move ? 1.4 : 1.6);
      start(w, e, 'mirrorCut');
      return of(run(w, 2.6, { moveZ: move }), 'strike').filter((s) => s.enemy === e.id).length;
    };
    expect(blows(0)).toBe(3);
    expect(blows(1)).toBeLessThan(3);
  });

  it('a delver steps aside when a heavy blow comes, but not every time in a row', () => {
    let skips = 0;
    for (let seed = 0; seed < 10; seed++) {
      const w = new World(seed, map, field);
      w.waves.enabled = false;
      w.cheats.godMode = true;
      w.player.place(0, 0);
      const e = put(w, 'delver', 0, 2.6);
      e.cooldown = 99;
      skips += of(run(w, 0.4, { heavy: true }), 'skip').length;
    }
    expect(skips).toBeGreaterThan(3);
    expect(skips).toBeLessThanOrEqual(10);
  });

  it('a shade comes up behind the hero, after a warning, and nobody can strike a shadow', () => {
    const w = crypt();
    sturdy(w);
    const e = put(w, 'shade', 0, 7);
    start(w, e, 'shadeStep');
    let sunken = 0;
    let seen: number | null = null;
    for (let i = 0; i < 240 && w.player.health === 5000; i++) {
      press(w, {});
      if (e.sunken) {
        sunken++;
        expect(e.targetable).toBe(false);
      }
      if (e.state === 'windup' && e.attack?.id === 'shadeRise') seen ??= e.z;
    }
    expect(sunken).toBeGreaterThan(5);
    expect(seen).toBeLessThan(-1);
    expect(w.player.health).toBeLessThan(5000);
  });

  it('a shade that crosses the light lies open', () => {
    const w = crypt(0, 8);
    w.cheats.godMode = true;
    w.gloom.light(w, w.gloom.candles[0]);
    const e = put(w, 'shade', 0, 0);
    start(w, e, 'shadeStep');
    run(w, 1.4);
    expect(e.state).toBe('stagger');
    expect(e.staggerFor).toBeCloseTo(STALK.burned);
  });

  it('a shard caster fires as many crystals as circle around it', () => {
    const w = crypt();
    sturdy(w);
    const e = put(w, 'shardCaster', 0, 8);
    expect(e.shards).toBe(SHARDS.count);
    start(w, e, 'shardVolley');
    const events = run(w, 0.8 + SHARDS.count * SHARDS.gap + 0.1);
    expect(of(events, 'shot')).toHaveLength(SHARDS.count);
    expect(of(events, 'shot').every((s) => s.dark)).toBe(true);
    expect(e.shards).toBe(0);
  });

  it('a guardian turns a light blow around, and a heavy one breaks its guard', () => {
    const w = crypt();
    sturdy(w);
    const e = put(w, 'tombGuardian', 0, 2);
    e.cooldown = 99;
    e.facing = Math.PI;
    expect(e.takeHit(w, 20, false, LIGHT, 0, 'player')).toBe(false);
    expect(e.attack?.id).toBe('riposte');
    const events = run(w, 0.7);
    expect(of(events, 'parry')).toHaveLength(1);
    expect(e.parryIn).toBeGreaterThan(PARRY.again - 1);
    const v = crypt();
    const o = put(v, 'tombGuardian', 0, 2);
    o.facing = Math.PI;
    expect(o.takeHit(v, 20, false, HEAVY, 0, 'player')).toBe(true);
    expect(o.guardBroken).toBe(true);
    expect(o.takeHit(v, 20, false, LIGHT, 0, 'player')).toBe(true);
  });

  it('a singer binds two bodies that share every wound until she is struck', () => {
    const w = crypt(-10, 5);
    w.cheats.godMode = true;
    const singer = put(w, 'graveSinger', 10, 5);
    const [a, b] = [still(put(w, 'delver', 7, 3)), still(put(w, 'tombGuardian', 7, 7))];
    start(w, singer, 'bond');
    const events = run(w, 1.1);
    expect(of(events, 'bond').map((s) => s.up)).toEqual([true]);
    expect(a.bond).toBe(b);
    const before = [a.health, b.health];
    a.takeHit(w, 100, false, LIGHT, 0, 'player');
    expect(before[0] - a.health).toBe(100 * BOND.share);
    expect(before[1] - b.health).toBe(100 * BOND.share);
    singer.takeHit(w, 1, false, LIGHT, 0, 'player');
    expect(a.bond).toBeNull();
    expect(b.bond).toBeNull();
  });

  it('a bond ends with one of the two, and never kills in circles', () => {
    const w = crypt(-10, 5);
    const [a, b] = [still(put(w, 'delver', 7, 3)), still(put(w, 'delver', 7, 7))];
    a.bond = b;
    b.bond = a;
    a.bondLeft = b.bondLeft = 9;
    b.health = 5;
    a.takeHit(w, 100, false, LIGHT, 0, 'player');
    expect(b.state).toBe('dead');
    expect(a.bond).toBeNull();
    expect(a.state).not.toBe('dead');
  });

  it('the curse leaves the bodies of those from other layers, and a blade cuts it', () => {
    const w = crypt();
    sturdy(w);
    const e = put(w, 'miner', 0, 6);
    expect(e.corrupt).toBe(true);
    expect(still(put(w, 'delver', 9, 9)).corrupt).toBe(false);
    e.takeHit(w, e.health + 1, false, LIGHT, 0, 'player');
    expect(w.gloom.wisps).toHaveLength(1);
    const events = run(w, WISP.wait + WISP.lasts);
    expect(of(events, 'wispEnd').map((s) => s.how)).toEqual(['hit']);
    expect(w.player.dread.left).toBeGreaterThan(0);
    w.gloom.free(w, 0, 2, 5, 9);
    const cut = run(w, 0.5, { attack: true });
    expect(of(cut, 'wispEnd').map((s) => s.how)).toEqual(['cut']);
  });

  it('eight champions live here, and those who are corrupted come from four layers', () => {
    const mine = Object.values(CHAMPIONS).filter((c) => c.kind in TOMB_ENEMIES);
    expect(mine).toHaveLength(8);
    expect(new Set(CORRUPTED).size).toBe(CORRUPTED.length);
    for (const k of CORRUPTED) expect(ENEMIES[k].role).not.toBe('boss');
  });

  it('nobody stands around forever: each of them attacks within a few seconds', () => {
    for (const kind of Object.keys(TOMB_ENEMIES) as EnemyKind[]) {
      if (kind === 'graveSinger') continue;
      for (const far of [2, 5, 9]) {
        const w = crypt(6, 3);
        w.cheats.godMode = true;
        const e = put(w, kind, 6 - far, 3);
        const events = run(w, 9);
        expect(of(events, 'windup').filter((s) => s.enemy === e.id).length, `${kind} ${far}`).toBeGreaterThan(
          0,
        );
      }
    }
  });
});
