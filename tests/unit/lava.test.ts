import { describe, expect, it } from 'vitest';

import { ENEMIES, type EnemyKind } from '../../src/content/enemies.ts';
import { BLAZE, BLINK, GEYSER, JET, KINDLE, LAVA, RAISE, SLAB, TICK_BOMB } from '../../src/content/fire.ts';
import { WORN_SLOTS } from '../../src/content/items/types.ts';
import type { GameMap } from '../../src/content/map.ts';
import { hazardHit, TICK } from '../../src/sim/combat/hitSource.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';

/** A river from north to south through the middle, with a bridge in the south. A lake in the north-west. */
const map: GameMap = {
  id: 'river',
  layer: 3,
  bounds: [-20, -12, 20, 12],
  carve: [{ kind: 'box', x: 0, z: 0, w: 17, d: 9 }],
  lava: [
    { kind: 'path', points: [[0, -12] as const, [0, 4] as const], half: 0.95 },
    { kind: 'oval', x: -12, z: -5, w: 4, d: 3 },
  ],
  props: [],
  lights: [],
  tracks: [],
  traps: { jets: [[8, -9, 0, 0]], geysers: [[12, 6]], slabs: [[-12, -5]] },
  start: [-5, 0],
  spawns: [],
};
const field = new RoomField(map);

function river(x = -5, z = 0): World {
  const w = new World(3, map, field);
  w.waves.enabled = false;
  for (const slot of WORN_SLOTS) if (slot !== 'weapon') w.player.gear.worn[slot] = null;
  w.player.refresh();
  w.player.place(x, z);
  // Whoever only watches must not die on the way.
  w.player.health = w.player.maxHealth;
  return w;
}
function put(w: World, kind: EnemyKind, x: number, z: number): Enemy {
  const e = w.spawn(kind, x, z, { rises: true });
  e.enter('approach');
  return e;
}
const of = <T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
const HEAVY = { ...hazardHit(0), poise: 0 };
/** A hero who can be hurt for a long time. */
const sturdy = (w: World): void => {
  w.player.stats = { ...w.player.stats, maxHealth: 5000 };
  w.player.health = 5000;
};

describe('lava', () => {
  it('burns whoever stands in it, and again and again', () => {
    const w = river(0, -4);
    sturdy(w);
    expect(w.heat.molten(w, 0, -4)).toBe(true);
    const events = run(w, LAVA.every * 2.5);
    expect(of(events, 'scorch').filter((e) => e.from === 'lava')).toHaveLength(3);
    // No push and no mercy: other blows still count.
    expect(w.player.mercy).toBe(0);
  });

  it('is crossed unhurt with one dash, along the whole river', () => {
    for (let z = -7; z <= 2; z += 1) {
      const w = river(-1.65, z);
      expect(w.heat.molten(w, -1.65, z), `shore at ${z}`).toBe(false);
      const events: SimEvent[] = [];
      press(w, { dash: true, moveX: 1 });
      events.push(...run(w, 0.4, { moveX: 1 }));
      expect(w.player.x, `far shore at ${z}`).toBeGreaterThan(1);
      expect(of(events, 'scorch'), `burnt at ${z}`).toHaveLength(0);
    }
  });

  it('slows down whoever wades', () => {
    const way = (x: number): number => {
      const w = river(x, -4);
      sturdy(w);
      run(w, 0.3, { moveZ: 1 });
      return w.player.z + 4;
    };
    expect(way(0)).toBeLessThan(way(-6) * 0.65);
  });

  it('is a wall for hounds and a path for salamanders', () => {
    const cross = (kind: EnemyKind): number => {
      const w = river(-4, -4);
      const e = put(w, kind, 4, -4);
      e.cooldown = 99;
      let wet = 0;
      for (let i = 0; i < 240; i++) {
        press(w, {});
        if (w.field.lavaDistance(e.x, e.z) > 0.2) wet++;
      }
      return wet;
    };
    expect(cross('ashHound')).toBe(0);
    expect(cross('salamander')).toBeGreaterThan(10);
  });

  it('is found around: hounds take the bridge', () => {
    const w = river(-4, -4);
    w.cheats.godMode = true;
    const e = put(w, 'ashHound', 4, -4);
    e.cooldown = 99;
    run(w, 6);
    expect(e.x).toBeLessThan(-1);
  });

  it('hurts everybody who is thrown in, but not those who live there', () => {
    const thrown = (kind: EnemyKind): { e: Enemy; events: SimEvent[] } => {
      const w = river(-9, 6);
      const e = put(w, kind, -1.6, -4);
      e.cooldown = 99;
      e.takeHit(w, 1, false, hazardHit(14 * e.mass ** 0.6), Math.PI / 2, 'hazard');
      return { e, events: run(w, 1.6) };
    };
    const hound = thrown('fireDemon');
    expect(of(hound.events, 'lavaHiss')).toHaveLength(1);
    const hurt = of(hound.events, 'hit').filter((h) => h.by === 'hazard');
    // The first one is the push.
    expect(hurt[1].amount).toBeGreaterThan(ENEMIES.fireDemon.health * 0.5);
    // They climb out again instead of standing in it.
    if (hound.e.state !== 'dead') expect(field.lavaDistance(hound.e.x, hound.e.z)).toBeLessThan(0.1);
    expect(of(thrown('salamander').events, 'lavaHiss')).toHaveLength(0);
  });
});

describe('fire on the clothes', () => {
  it('burns for a while and goes out by itself', () => {
    const w = river();
    sturdy(w);
    w.player.blaze.ignite(w);
    const events = run(w, BLAZE.lasts + 1);
    expect(of(events, 'heroBurns')).toHaveLength(1);
    expect(of(events, 'scorch')).toHaveLength(Math.floor(BLAZE.lasts / BLAZE.tick));
    expect(w.player.blaze.left).toBe(0);
  });

  it('goes out with a dash', () => {
    const w = river();
    w.player.blaze.ignite(w);
    press(w, { dash: true, moveX: -1 });
    const events = run(w, 1);
    expect(of(events, 'heroDoused')).toHaveLength(1);
    expect(of(events, 'scorch')).toHaveLength(0);
  });

  it('can kill', () => {
    const w = river();
    w.player.health = 1;
    w.player.blaze.ignite(w);
    const events = run(w, 1);
    expect(w.player.state).toBe('dead');
    expect(of(events, 'playerHurt')[0].killed).toBe(true);
    expect(of(events, 'gameOver')).toHaveLength(1);
  });
});

describe('traps of the chambers', () => {
  it('jets warn, then burn, always in the same rhythm', () => {
    const w = river(8, -6.6);
    sturdy(w);
    const events = run(w, JET.period * 2);
    const jets = of(events, 'jet');
    expect(jets.map((j) => j.phase).slice(0, 4)).toEqual(['warn', 'blow', 'warn', 'blow']);
    expect(jets[0].duration).toBe(JET.warn);
    expect(of(events, 'playerHurt').length).toBeGreaterThanOrEqual(2);
    expect(of(events, 'heroBurns').length).toBeGreaterThan(0);
  });

  it('jets do nothing to those who are made of fire', () => {
    const w = river(8, -2);
    const cold = put(w, 'cinderPriest', 8, -6.4);
    const hot = put(w, 'lavaGolem', 8, -6.4);
    cold.cooldown = hot.cooldown = 99;
    const events = run(w, JET.period);
    const hurt = of(events, 'hit').filter((h) => h.by === 'hazard');
    expect(hurt.length).toBeGreaterThan(0);
    expect(hurt.every((h) => h.enemy === cold.id)).toBe(true);
  });

  it('geysers swell first, throw everybody back and leave the ground burning', () => {
    const w = river(12, 6);
    sturdy(w);
    const events: SimEvent[] = [];
    let warned = 0;
    for (let i = 0; i < 60 * 8 && of(events, 'playerHurt').length === 0; i++) {
      press(w, {});
      events.push(...w.drainEvents());
      if (of(events, 'geyser').length === 1) warned++;
    }
    expect(of(events, 'geyser').map((g) => g.phase)).toEqual(['warn', 'blow']);
    expect(warned / 60).toBeGreaterThan(GEYSER.warn - 0.1);
    expect(of(events, 'playerHurt')[0].heavy).toBe(true);
    expect(of(run(w, GEYSER.blow + 0.1), 'fire')).toHaveLength(1);
  });

  it('basalt carries for a moment, sinks and comes back', () => {
    const w = river(-12, -5);
    sturdy(w);
    const events = run(w, SLAB.holds - 0.1);
    expect(of(events, 'scorch')).toHaveLength(0);
    expect(of(events, 'slab').map((s) => s.phase)).toEqual(['crack']);
    const later = run(w, 0.4);
    expect(of(later, 'slab').map((s) => s.phase)).toEqual(['sink']);
    expect(of(later, 'scorch').length).toBeGreaterThan(0);
    w.player.place(6, 0);
    expect(of(run(w, SLAB.back), 'slab').map((s) => s.phase)).toEqual(['rise']);
    expect(w.heat.molten(w, -12, -5)).toBe(false);
  });
});

describe('magma ticks', () => {
  it('run at the hero, swell and burst', () => {
    const w = river(-10, 4);
    // The fire that stays behind must not end the test.
    sturdy(w);
    put(w, 'magmaTick', -4, 4);
    const events = run(w, 5);
    expect(of(events, 'windup')[0].duration).toBeGreaterThanOrEqual(0.7);
    expect(of(events, 'blast')[0].kind).toBe('magma');
    expect(of(events, 'playerHurt')).toHaveLength(1);
  });

  it('fly away when they are killed, and burst among their friends', () => {
    const w = river(-13, 5);
    const tick = put(w, 'magmaTick', -11.6, 5);
    const friend = put(w, 'salamander', -9.4, 5);
    friend.cooldown = tick.cooldown = 99;
    tick.takeHit(w, 9999, false, { ...hazardHit(5), poise: 0 }, Math.PI / 2, 'player');
    const events = run(w, TICK_BOMB.wait + 0.1);
    expect(of(events, 'tickLit')).toHaveLength(1);
    expect(of(events, 'blast')).toHaveLength(1);
    expect(friend.health).toBeLessThan(friend.maxHealth);
    expect(of(events, 'playerHurt')).toHaveLength(0);
  });

  it('set each other off', () => {
    const w = river(-13, 7);
    for (let i = 0; i < 4; i++) {
      const e = put(w, 'magmaTick', -4 + i * 0.9, 6);
      e.enter('stagger');
      e.staggerFor = 99;
    }
    w.enemies[0].takeHit(w, 9999, false, TICK, 0);
    const events = run(w, 0.75 * 4);
    expect(of(events, 'blast')).toHaveLength(4);
  });
});

describe('salamanders', () => {
  it('leave a burning trail when they dart', () => {
    const w = river(-14, 5);
    const e = put(w, 'salamander', -9.4, 5);
    e.hasToken = true;
    e.cooldown = 0;
    const events = run(w, 2.4);
    expect(of(events, 'windup')[0].attack).toBe('dart');
    expect(of(events, 'fire').length).toBeGreaterThanOrEqual(4);
  });
});

describe('fire demons', () => {
  it('throw three fireballs side by side', () => {
    const w = river(-12, 6);
    const e = put(w, 'fireDemon', -5, 6);
    e.hasToken = true;
    e.cooldown = 0;
    const events = run(w, 1.6);
    const shots = of(events, 'shot');
    expect(shots).toHaveLength(3);
    expect(new Set(shots.map((s) => s.angle.toFixed(2))).size).toBe(3);
    expect(shots.every((s) => s.fire)).toBe(true);
  });

  it('are gone when somebody comes too close, but not twice in a row', () => {
    const w = river(-12, 6);
    const e = put(w, 'fireDemon', -10, 6);
    e.cooldown = 99;
    const [jump] = of(run(w, 0.1), 'blink');
    expect(Math.hypot(jump.toX + 12, jump.toZ - 6)).toBeGreaterThanOrEqual(BLINK.from - 0.01);
    expect(field.lavaDistance(jump.toX, jump.toZ)).toBeLessThan(0);
    run(w, BLINK.time);
    expect(e.state).not.toBe('spawn');
    w.player.place(e.x + 1.2, e.z);
    expect(of(run(w, 1), 'blink')).toHaveLength(0);
  });
});

describe('ash hounds', () => {
  it('come from two sides', () => {
    const w = river(-8, 4);
    const [a, b] = [put(w, 'ashHound', -4, 3), put(w, 'ashHound', -4, 5)];
    a.cooldown = b.cooldown = 99;
    run(w, 3);
    const p = w.player;
    const between = Math.abs(
      Math.atan2(
        Math.sin(Math.atan2(a.x - p.x, a.z - p.z) - Math.atan2(b.x - p.x, b.z - p.z)),
        Math.cos(Math.atan2(a.x - p.x, a.z - p.z) - Math.atan2(b.x - p.x, b.z - p.z)),
      ),
    );
    expect(between).toBeGreaterThan(2.2);
  });

  it('jump almost at the same time', () => {
    const w = river(-8, 4);
    sturdy(w);
    const [a, b] = [put(w, 'ashHound', -4.4, 4), put(w, 'ashHound', -11.6, 4)];
    a.cooldown = 0;
    b.cooldown = 99;
    const at = new Map<number, number>();
    for (let i = 0; i < 240 && at.size < 2; i++) {
      press(w, {});
      for (const e of of(w.drainEvents(), 'windup')) if (!at.has(e.enemy)) at.set(e.enemy, i / 60);
    }
    expect(at.size).toBe(2);
    expect(Math.abs((at.get(a.id) ?? 0) - (at.get(b.id) ?? 9))).toBeLessThan(0.8);
  });
});

describe('lava golems', () => {
  it('are weak at the back and hard everywhere else', () => {
    const w = river(-14, 7);
    const e = put(w, 'lavaGolem', 6, 5);
    e.cooldown = 99;
    e.facing = 0;
    const lost = (angle: number): number => {
      const before = e.health;
      e.takeHit(w, 100, false, HEAVY, angle);
      return before - e.health;
    };
    // The blow travels in the direction in which it looks: it comes from behind.
    expect(lost(0)).toBe(170);
    expect(lost(Math.PI)).toBe(55);
    expect(of(w.drainEvents(), 'core').map((c) => c.weak)).toEqual([true, false]);
  });

  it('leave lava where their fists come down', () => {
    const w = river(-10, 6);
    sturdy(w);
    const e = put(w, 'lavaGolem', -8, 6);
    e.hasToken = true;
    e.cooldown = 0;
    const events = run(w, 2);
    expect(of(events, 'windup')[0].attack).toBe('slam');
    expect(of(events, 'fire').some((f) => f.pool)).toBe(true);
    // Whoever stays in it burns.
    expect(of(run(w, 1), 'scorch').length).toBeGreaterThan(0);
  });

  it('throw lava at whoever keeps away', () => {
    const w = river(-13, 6);
    sturdy(w);
    const e = put(w, 'lavaGolem', -5, 6);
    e.hasToken = true;
    e.cooldown = 0;
    const events = run(w, 3);
    const [lump] = of(events, 'lump');
    expect(lump.duration).toBeGreaterThan(0.9);
    expect(of(events, 'lumpLands')).toHaveLength(1);
    expect(of(events, 'playerHurt').length).toBeGreaterThan(0);
  });
});

describe('cinder priests', () => {
  it('set the weapon of a friend on fire', () => {
    const w = river(-14, 7);
    const friend = put(w, 'ashHound', 4, 5);
    friend.cooldown = 99;
    put(w, 'cinderPriest', 8, 5).cooldown = 0;
    const before = friend.damage;
    const events: SimEvent[] = [];
    for (let i = 0; i < 180 && friend.kindled <= 0; i++) {
      press(w, {});
      events.push(...w.drainEvents());
    }
    expect(friend.damage).toBeCloseTo(before * KINDLE.damage);
    expect(of(run(w, KINDLE.lasts + 0.5), 'kindle').some((k) => !k.up)).toBe(true);
  });

  const fallen = (): { w: World; priest: Enemy } => {
    const w = river(-14, 7);
    const priest = put(w, 'cinderPriest', 8, 5);
    put(w, 'salamander', 5, 5).takeHit(w, 99999, false, TICK, 0);
    return { w, priest };
  };

  it('call back somebody who has fallen, once and weaker', () => {
    const { w } = fallen();
    const events = run(w, 6);
    expect(of(events, 'windup').map((e) => e.attack)).toContain('raise');
    expect(of(events, 'raised')).toHaveLength(1);
    const back = w.enemies.find((e) => e.def.kind === 'salamander');
    expect(back?.maxHealth).toBe(Math.round(ENEMIES.salamander.health * RAISE.health * w.toughness));
    back?.takeHit(w, 99999, false, TICK, 0);
    expect(w.heat.ashes).toHaveLength(0);
  });

  it('cannot do it while somebody hits them', () => {
    const { w, priest } = fallen();
    for (let i = 0; i < 6 * 60; i++) {
      press(w, {});
      if (priest.attack?.id === 'raise' && priest.state === 'windup' && priest.t > 1)
        priest.takeHit(w, 1, false, { weight: 'finisher', knockback: 0, poise: 60, guardBreak: false }, 0);
    }
    expect(of(w.drainEvents(), 'raised')).toHaveLength(0);
  });
});
