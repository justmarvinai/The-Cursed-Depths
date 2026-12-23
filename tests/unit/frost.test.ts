import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { ENEMIES, type EnemyKind } from '../../src/content/enemies.ts';
import { CHILL, NOVA, PLATES, VENT, WARD } from '../../src/content/frost.ts';
import { WORN_SLOTS } from '../../src/content/items/types.ts';
import type { GameMap } from '../../src/content/map.ts';
import { hazardHit, TICK } from '../../src/sim/combat/hitSource.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';

/** Left half stone, right half ice. A crate in the lower part. */
const map: GameMap = {
  id: 'lake',
  layer: 2,
  bounds: [-20, -12, 20, 12],
  carve: [{ kind: 'box', x: 0, z: 0, w: 17, d: 9 }],
  ice: [{ kind: 'box', x: 9, z: 0, w: 9, d: 10 }],
  props: [{ kind: 'crate', x: -8, z: 4 }],
  lights: [],
  tracks: [],
  traps: { vents: [[-14, -6, 90]], spears: [[-4, -8.8, 0]] },
  start: [-8, 0],
  spawns: [],
};
const field = new RoomField(map);
const [STONE, LAKE] = [-8, 8];

function lake(x = STONE, z = 0): World {
  const w = new World(3, map, field);
  w.waves.enabled = false;
  for (const slot of WORN_SLOTS) if (slot !== 'weapon') w.player.gear.worn[slot] = null;
  w.player.refresh();
  w.player.place(x, z);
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

describe('ice', () => {
  const slideAfterRunning = (x: number): number => {
    const w = lake(x, 5);
    run(w, 0.6, { moveZ: -1 });
    const z = w.player.z;
    run(w, 1, {});
    return z - w.player.z;
  };

  it('gives less grip: running feet slide on, but not on stone', () => {
    expect(slideAfterRunning(STONE)).toBeLessThan(0.35);
    expect(slideAfterRunning(LAKE)).toBeGreaterThan(1);
  });

  it('carries thrown enemies further', () => {
    const thrown = (x: number): number => {
      const w = lake(-14, 6);
      const e = put(w, 'miner', x, 0);
      e.cooldown = 99;
      e.takeHit(w, 1, false, hazardHit(9), 0);
      const z = e.z;
      e.enter('stagger');
      e.staggerFor = 9;
      run(w, 0.8);
      return e.z - z;
    };
    expect(thrown(LAKE)).toBeGreaterThan(thrown(STONE) * 1.7);
  });

  it('covers the floor for a while where somebody freezes it', () => {
    const w = lake();
    expect(w.onIce(STONE, 0)).toBe(false);
    w.cold.freeze(w, STONE, 0, 3, 1);
    expect(w.onIce(STONE, 1)).toBe(true);
    run(w, 1.1);
    expect(w.onIce(STONE, 1)).toBe(false);
  });
});

describe('the cold in the bones', () => {
  it('slows down, fades, and freezes the hero when it is full', () => {
    const w = lake();
    const { chill } = w.player;
    chill.add(w, 0.5);
    expect(chill.pace).toBeCloseTo(1 - CHILL.slow / 2);
    run(w, CHILL.lasts + 1.5);
    expect(chill.value).toBe(0);
    chill.add(w, 0.6);
    chill.add(w, 0.6);
    const x = w.player.x;
    const events = run(w, 0.5, { moveX: 1 });
    expect(chill.frozen).toBeGreaterThan(0);
    expect(w.player.x).toBeCloseTo(x, 1);
    const after = [...events, ...run(w, 1, { moveX: 1 })];
    expect(of(after, 'heroFrozen')).toHaveLength(1);
    expect(of(after, 'heroThawed')).toHaveLength(1);
    // Nobody freezes twice in a row.
    chill.add(w, 5);
    expect(chill.value).toBe(0);
  });

  it('breaks sooner for somebody who struggles', () => {
    const w = lake();
    w.player.chill.add(w, 2);
    for (let i = 0; i < 5; i++) press(w, { attack: true });
    run(w, CHILL.frozen - 5 * CHILL.struggle - 0.05);
    expect(w.player.chill.frozen).toBeLessThanOrEqual(0);
  });

  it('comes out of the vents', () => {
    const w = lake(-12, -6);
    const events = run(w, 6);
    const [warn, blow] = of(events, 'vent');
    expect(warn.phase).toBe('warn');
    expect(warn.duration).toBe(VENT.warn);
    expect(blow.phase).toBe('blow');
    // It pushes along the floor and leaves the cold behind.
    expect(w.player.x).toBeGreaterThan(-11);
    expect(w.player.health).toBe(w.player.maxHealth);
    expect(of(events, 'heroFrozen').length + w.player.chill.value).toBeGreaterThan(0.3);
  });
});

describe('spears in the wall', () => {
  it('click first and hurt whoever stays', () => {
    const w = lake(-4, -7.5);
    const events = run(w, 1.2);
    expect(of(events, 'spikes').map((e) => e.phase)).toContain('click');
    expect(of(events, 'playerHurt')).toHaveLength(1);
    const far = lake(-4, -4);
    expect(of(run(far, 1.2), 'spikes')).toHaveLength(0);
  });
});

describe('frostlings', () => {
  it('attack from further away on ice', () => {
    const first = (x: number): number => {
      const w = lake(x, 6);
      put(w, 'frostling', x, -4).hasToken = true;
      let far = 0;
      for (let i = 0; i < 400 && far === 0; i++) {
        press(w, {});
        const e = w.enemies[0];
        if (e.state === 'windup') far = Math.hypot(e.x - w.player.x, e.z - w.player.z);
      }
      return far;
    };
    expect(first(LAKE)).toBeGreaterThan(first(STONE) + 1.5);
  });
});

describe('frozen miners', () => {
  const kill = (burning: boolean): SimEvent[] => {
    const w = lake();
    const e = put(w, 'frozenMiner', STONE + 1.4, 0);
    if (burning) e.status.add(w, e, 'fire');
    e.takeHit(w, 9999, false, TICK, 0);
    return run(w, NOVA.wait + 0.1);
  };

  it('burst into shards after a warning', () => {
    const events = kill(false);
    expect(of(events, 'iceWarn')[0].duration).toBe(NOVA.wait);
    expect(of(events, 'iceBurst')).toHaveLength(1);
    expect(of(events, 'playerHurt')).toHaveLength(1);
  });

  it('only melt when they burn', () => {
    expect(of(kill(true), 'iceBurst')).toHaveLength(0);
  });

  it('hurt their own friends as well', () => {
    const w = lake(-14, 6);
    const friend = put(w, 'iceHunter', STONE + 1, 0);
    put(w, 'frozenMiner', STONE, 0).takeHit(w, 9999, false, TICK, 0);
    run(w, NOVA.wait + 0.1);
    expect(friend.health).toBeLessThan(friend.maxHealth);
  });
});

describe('frost spiders', () => {
  it('throw a web first and jump after it', () => {
    const w = lake();
    put(w, 'frostSpider', STONE, -5).hasToken = true;
    const events = run(w, 6);
    const moves = of(events, 'windup').map((e) => e.attack);
    expect(moves[0]).toBe('web');
    expect(moves).toContain('frostPounce');
    expect(of(events, 'webLands').length).toBeGreaterThan(0);
  });

  it('hold the hero back in their web', () => {
    const way = (webbed: boolean): number => {
      const w = lake();
      if (webbed) w.cold.throwWeb(w, STONE, -5, STONE, 0);
      run(w, 0.8);
      const { x } = w.player;
      run(w, 0.3, { moveX: 1 });
      return w.player.x - x;
    };
    expect(way(true)).toBeLessThan(way(false) * 0.6);
  });
});

describe('ice hunters', () => {
  it('shoot along a straight line and jump aside afterwards', () => {
    const w = lake(STONE, 6);
    const e = put(w, 'iceHunter', STONE, -3);
    e.hasToken = true;
    const events = run(w, 4);
    expect(of(events, 'windup')[0].heavy).toBe(true);
    expect(of(events, 'shot').length).toBeGreaterThan(0);
    expect(of(events, 'playerHurt').length).toBeGreaterThan(0);
    expect(of(events, 'skip').length).toBeGreaterThan(0);
    expect(Math.abs(e.x - STONE)).toBeGreaterThan(1.5);
  });

  const shoot = (x: number, z: number, angle: number, w: World): void =>
    w.shots.fire(w, x, z, angle, {
      damage: 20,
      shape: { speed: 16, range: 16, half: 0.24 },
      heavy: true,
      chill: 0.3,
      element: 'frost',
    });

  it('cannot hit anybody behind a crate', () => {
    const w = lake(STONE, 5.6);
    shoot(STONE, -3, 0, w);
    expect(of(run(w, 1.5), 'playerHurt')).toHaveLength(0);
    const open = lake(STONE, 2);
    shoot(STONE, -3, 0, open);
    expect(of(run(open, 1.5), 'playerHurt')).toHaveLength(1);
  });

  it('lose their shot to a quick blade', () => {
    const w = lake(STONE, 3);
    shoot(STONE, -7, 0, w);
    // The swing meets it in the air.
    const events = [];
    for (let i = 0; i < 90; i++) {
      const near = w.shots.list[0] && w.player.z - w.shots.list[0].z < 4.4;
      press(w, { attack: near ?? false, aimX: STONE, aimZ: -5 });
      events.push(...w.drainEvents());
    }
    expect(of(events, 'shotEnd')[0].broken).toBe(true);
    expect(of(events, 'playerHurt')).toHaveLength(0);
  });
});

describe('ice golems', () => {
  const golem = (w: World): Enemy => {
    const e = put(w, 'iceGolem', STONE + 3, 0);
    e.cooldown = 99;
    return e;
  };
  const lost = (e: Enemy, hit: () => void): number => {
    const before = e.health;
    hit();
    return before - e.health;
  };

  it('hardly feel light blows until heavy ones have broken the armour', () => {
    const w = lake();
    const e = golem(w);
    expect(lost(e, () => e.takeHit(w, 20, false, TICK, 0))).toBe(Math.round(20 * PLATES.through));
    e.takeHit(w, 20, false, HEAVY, 0);
    expect(e.plates).toBe(PLATES.count - 1);
    e.takeHit(w, 20, false, HEAVY, 0);
    expect(e.plates).toBe(0);
    expect(e.state).toBe('stagger');
    expect(lost(e, () => e.takeHit(w, 20, false, TICK, 0))).toBe(20);
    expect(of(w.drainEvents(), 'plate').map((p) => p.left)).toEqual([1, 0]);
  });

  it('lose their armour to fire as well', () => {
    const w = lake(-14, 6);
    const e = golem(w);
    for (let i = 0; i < 3; i++) {
      e.status.add(w, e, 'fire');
      run(w, 2);
    }
    expect(e.plates).toBe(0);
  });

  it('send ice through the ground', () => {
    const w = lake(STONE + 3, 4.4);
    const e = golem(w);
    e.cooldown = 0;
    e.hasToken = true;
    const events = run(w, 4);
    expect(of(events, 'windup').map((x) => x.attack)).toContain('pound');
    expect(of(events, 'shock').length).toBeGreaterThanOrEqual(3);
  });
});

describe('frost wraiths', () => {
  const pair = (w: World): { wraith: Enemy; friend: Enemy } => {
    const friend = put(w, 'frozenMiner', STONE + 5, 0);
    const wraith = put(w, 'frostWraith', STONE + 7, 0);
    friend.cooldown = 99;
    wraith.cooldown = 0;
    for (let i = 0; i < 300 && !friend.ward; i++) press(w, {});
    return { wraith, friend };
  };

  it('put ice around a friend, and nothing gets through', () => {
    const w = lake(-14, 6);
    const { friend, wraith } = pair(w);
    expect(friend.ward).toBe(wraith);
    expect(friend.takeHit(w, 50, false, TICK, 0)).toBe(false);
    expect(friend.health).toBe(friend.maxHealth);
  });

  it('lose the ice when they are hit', () => {
    const w = lake(-14, 6);
    const { friend, wraith } = pair(w);
    wraith.takeHit(w, 1, false, TICK, 0);
    expect(friend.ward).toBeNull();
    expect(wraith.cooldown).toBeGreaterThanOrEqual(WARD.again[0]);
  });

  it('cannot hold it against a heavy blow', () => {
    const w = lake(-14, 6);
    const { friend } = pair(w);
    expect(friend.takeHit(w, 5, false, HEAVY, 0)).toBe(true);
    expect(friend.ward).toBeNull();
  });
});

describe('everybody in the frost', () => {
  it('warns long enough', () => {
    for (const def of Object.values(ENEMIES).filter((d) => d.cold && d.role !== 'boss'))
      for (const a of def.attacks) expect(a.windup).toBeGreaterThanOrEqual(a.heavy ? 0.7 : 0.4);
  });

  it('never takes more than a third of the weakest hero who comes down from the mine', () => {
    // Measured with travellers (tests/tools/heroes.ts): 205 health, and armour that holds 36 %.
    const arriving = { health: 200, holds: 0.3 };
    for (const kind of Object.keys(ENEMIES) as EnemyKind[]) {
      if (!ENEMIES[kind].cold) continue;
      const w = lake();
      const e = put(w, kind, STONE + 3, 0);
      const most = Math.max(...e.def.attacks.map((a) => a.damage * e.damage));
      expect(most * (1 - arriving.holds), kind).toBeLessThan(arriving.health * 0.35);
    }
  });
});
