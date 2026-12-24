import { describe, expect, it } from 'vitest';

import { type Item, type UniqueId, WORN_SLOTS } from '../../src/content/items/types.ts';
import { POWERS, uniqueOf } from '../../src/content/items/uniques.ts';
import type { GameMap } from '../../src/content/map.ts';
import { loadRun, saveRun } from '../../src/save/run.ts';
import { TICK } from '../../src/sim/combat/hitSource.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { equip } from '../../src/sim/items/actions.ts';
import { hitOf } from '../../src/sim/items/stats.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';
import { memory, press, run, wearing } from './helpers.ts';

/** A hall with a crack that is wider than any dash, and a wall in the east. */
const map: GameMap = {
  id: 'nave',
  layer: 5,
  bounds: [-20, -15, 20, 15],
  carve: [{ kind: 'box', x: 0, z: 0, w: 17, d: 13 }],
  chasm: [{ kind: 'box', x: 0, z: -4, w: 12, d: 1.6 }],
  props: [],
  lights: [],
  tracks: [],
  start: [0, 0],
  spawns: [],
};
const field = new RoomField(map);

function nave(id: UniqueId, x = 0, z = 0): World {
  const w = new World(3, map, field);
  w.waves.enabled = false;
  for (const slot of WORN_SLOTS) if (slot !== 'weapon') w.player.gear.worn[slot] = null;
  w.player.gear.add({
    id: 901,
    base: uniqueOf(id).base,
    rarity: 'legendary',
    level: 1,
    affixes: [],
    unique: id,
  });
  equip(w, 901);
  w.player.place(x, z);
  w.player.health = w.player.maxHealth;
  w.drainEvents();
  return w;
}
/** Somebody who stands still and can take a lot. */
function dummy(w: World, x: number, z: number, health = 1e5): Enemy {
  const e = w.spawn('miner', x, z, { rises: true });
  e.enter('stagger');
  e.staggerFor = 1e4;
  e.health = health;
  return e;
}
const of = <T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);

describe('The Last Word', () => {
  /** One heavy blow at somebody with this share of their health. */
  const strike = (share: number, elite = false) => {
    const w = nave('last-word');
    const p = w.player;
    const e = w.spawn('miner', 0, 1.6, { rises: true, ...(elite && { elite: 'swift' }) });
    e.enter('stagger');
    e.staggerFor = 1e4;
    // Tough enough to survive the blow itself.
    p.stats.hit = 0.01;
    e.health = e.maxHealth * share;
    p.health = 40;
    w.drainEvents();
    press(w, { heavy: true });
    const events = run(w, 1.6);
    return { e, p, events };
  };

  it('buries whoever is nearly dead, and that heals a little', () => {
    const { e, p, events } = strike(POWERS.lastWord.below - 0.02);
    expect(e.state).toBe('dead');
    expect(of(events, 'interred')).toHaveLength(1);
    expect(p.health).toBeGreaterThanOrEqual(40 + POWERS.lastWord.heals);
  });

  it('leaves everybody else standing: the healthy ones, and those with a name', () => {
    for (const { e, events } of [strike(0.6), strike(0.1, true)]) {
      expect(e.state).not.toBe('dead');
      expect(of(events, 'interred')).toHaveLength(0);
    }
  });

  it('only heavy blows can do it', () => {
    const w = nave('last-word');
    const e = dummy(w, 0, 1.4, 4);
    w.player.stats.hit = 0.01;
    press(w, { attack: true });
    expect(of(run(w, 0.6), 'interred')).toHaveLength(0);
    expect(e.health).toBeLessThan(4);
  });
});

describe('Shadow Blade', () => {
  it('strikes a second time with about one blow in five', () => {
    const w = wearing('shadow-blade');
    const p = w.player;
    const e = dummy(w, p.x, p.z + 1.2);
    let second = 0;
    let first = 0;
    for (let i = 0; i < 120; i++) {
      e.x = p.x;
      e.z = p.z + 1.2;
      const events = run(w, 1, { attack: true });
      second += of(events, 'secondBlade').length;
      first += of(events, 'swing').length;
    }
    expect(first).toBeGreaterThan(150);
    expect(second / first).toBeGreaterThan(POWERS.shadowBlade.chance * 0.6);
    expect(second / first).toBeLessThan(POWERS.shadowBlade.chance * 1.4);
  });
});

describe('Hollow Mantle', () => {
  it('carries the hero through enemies, who are hurt and marked', () => {
    const w = wearing('hollow-mantle');
    const p = w.player;
    const e = dummy(w, p.x, p.z + 1.6);
    const from = p.z;
    press(w, { dash: true, moveZ: 1 });
    expect(p.z - from).toBeGreaterThan(POWERS.hollow.distance - 0.3);
    expect(e.health).toBeLessThan(1e5);
    expect(e.status.mark).toBeGreaterThan(0);
    const [blink] = of(w.drainEvents(), 'heroBlink');
    expect(blink.tz - blink.z).toBeCloseTo(p.z - from, 5);
  });

  it('goes over the void, and never ends above it', () => {
    const w = nave('hollow-mantle', 0, -1.7);
    press(w, { dash: true, moveZ: -1 });
    expect(w.player.z).toBeLessThan(-5.6);
    expect(of(run(w, 1), 'heroFalls')).toHaveLength(0);
    // Too far away: the other side is out of reach, so the hero stays on this one.
    const near = nave('hollow-mantle', 0, 0.8);
    press(near, { dash: true, moveZ: -1 });
    expect(near.player.z).toBeGreaterThan(-2.4);
    expect(of(run(near, 1), 'heroFalls')).toHaveLength(0);
  });

  it('does not go through walls', () => {
    const w = nave('hollow-mantle', 15, 4);
    press(w, { dash: true, moveX: 1 });
    expect(w.player.x).toBeLessThan(17);
    expect(field.distance(w.player.x, w.player.z)).toBeGreaterThan(0);
  });
});

describe('Echo Ring', () => {
  it('repeats every fifth blow, where the hero stood', () => {
    const w = wearing('echo-ring');
    const p = w.player;
    const e = dummy(w, p.x, p.z + 1.3);
    const events = [];
    for (let i = 0; i < 40; i++) {
      e.x = p.x;
      e.z = p.z + 1.3;
      events.push(...run(w, 0.25, { attack: true }));
    }
    const swings = of(events, 'swing').length;
    const shadows = of(events, 'shadowBlow').filter((s) => s.phase === 'strike');
    expect(swings).toBeGreaterThan(9);
    expect(Math.abs(shadows.length - Math.floor(swings / POWERS.echo.every))).toBeLessThanOrEqual(1);
  });

  it('strikes for its share of the blow', () => {
    const w = wearing('echo-ring');
    const p = w.player;
    p.strokes = POWERS.echo.every - 1;
    const e = dummy(w, p.x, p.z + 1.3);
    press(w, { attack: true });
    run(w, 0.35);
    const first = 1e5 - e.health;
    expect(first).toBeGreaterThan(0);
    e.x = p.x;
    e.z = p.z + 1.1;
    run(w, POWERS.echo.wait);
    const second = 1e5 - e.health - first;
    expect(second).toBeGreaterThan(first * 0.6);
    expect(second).toBeLessThan(first);
  });
});

describe('Gravebound Gauntlets', () => {
  it('frees one of the dead with every kill, but never more than three', () => {
    const w = wearing('gravebound-gauntlets');
    const p = w.player;
    for (let i = 0; i < 5; i++) dummy(w, p.x - 2 + i, p.z + 2, 1);
    const strong = dummy(w, p.x, p.z + 4);
    for (const e of w.enemies) if (e !== strong) e.takeHit(w, 50, false, TICK, 0, 'player', null);
    expect(w.allies.list).toHaveLength(POWERS.gravebound.most);
    const events = run(w, POWERS.gravebound.lasts);
    expect(of(events, 'ally').some((a) => a.phase === 'strike')).toBe(true);
    expect(strong.health).toBeLessThan(1e5);
    run(w, 2);
    expect(w.allies.list).toHaveLength(0);
  });

  it('is not started again by what the dead have done themselves', () => {
    const w = wearing('gravebound-gauntlets');
    const p = w.player;
    dummy(w, p.x, p.z + 2, 1).takeHit(w, 50, false, TICK, 0, 'player', null);
    dummy(w, p.x, p.z + 3, 1);
    run(w, POWERS.gravebound.lasts + 2);
    expect(w.enemies.filter((e) => e.state !== 'dead')).toHaveLength(0);
    expect(w.allies.list).toHaveLength(0);
  });
});

describe('Lanternbearer’s Grace', () => {
  it('takes one deadly blow, and only one', () => {
    const w = wearing('lanternbearers-grace');
    const p = w.player;
    const e = dummy(w, p.x + 1, p.z);
    e.enter('approach');
    p.health = 10;
    p.takeHit(w, 5000, 0, true);
    expect(p.health).toBe(1);
    expect(p.state).not.toBe('dead');
    expect(e.state).toBe('stagger');
    expect(of(w.drainEvents(), 'grace')).toHaveLength(1);
    // Nobody can touch the hero for a moment. After that it is over.
    p.takeHit(w, 5000, 0, true);
    expect(p.health).toBe(1);
    run(w, POWERS.grace.mercy + 0.2);
    p.takeHit(w, 5000, 0, true);
    expect(p.state).toBe('dead');
  });

  it('burns again after a rest or a death', () => {
    const w = wearing('lanternbearers-grace');
    w.player.health = 1;
    w.player.grace = false;
    w.player.revive();
    expect(w.player.grace).toBe(true);
  });

  it('is remembered in the saved game', () => {
    const storage = memory();
    const w = new World(3);
    const { realm } = w;
    if (!realm) return;
    w.player.grace = false;
    saveRun(storage, realm.snapshot(w));
    expect(loadRun(storage)?.grace).toBe(false);
  });
});

describe('Gravedigger’s Pick', () => {
  it('hits harder for every group, up to a limit', () => {
    const pick = { id: 1, base: 'hammer', rarity: 'legendary', level: 20, affixes: [] } satisfies Item;
    const plain = hitOf({ ...pick, unique: 'gravediggers-pick' });
    expect(hitOf({ ...pick, unique: 'gravediggers-pick', packs: 10 }) / plain).toBeCloseTo(1.12, 5);
    expect(hitOf({ ...pick, unique: 'gravediggers-pick', packs: 900 }) / plain).toBeCloseTo(1.6, 5);
  });

  it('counts a group when its last member has fallen, and the saved game remembers it', () => {
    const { map: mine, field: ground } = openLevel(3, 1, 9);
    const w = new World(3, mine, ground);
    const { player: p, realm } = w;
    const pack = realm?.packs.find((o) => o.spot.id === 'crystal-west');
    if (!pack || !realm) throw new Error('no pack');
    p.gear.add({
      id: 901,
      base: 'hammer',
      rarity: 'legendary',
      level: 1,
      affixes: [],
      unique: 'gravediggers-pick',
    });
    equip(w, 901);
    const { hit } = p.stats;
    p.place(pack.spot.x, pack.spot.z + 1);
    let left = -1;
    for (let i = 0; i < 60 && pack.survivors.length > 0; i++) {
      w.cheats.godMode = true;
      run(w, 0.5);
      left = p.gear.worn.weapon?.packs ?? 0;
      if (pack.survivors.length > 0) expect(left).toBe(0);
      for (const e of w.enemies)
        if (e.home?.pack === pack.spot.id) e.takeHit(w, 1e6, false, TICK, 0, 'player', null);
    }
    run(w, 0.2);
    expect(p.gear.worn.weapon?.packs).toBe(1);
    expect(p.stats.hit).toBeGreaterThan(hit);
    const storage = memory();
    saveRun(storage, realm.snapshot(w));
    expect(loadRun(storage)?.worn?.weapon?.packs).toBe(1);
  });
});
