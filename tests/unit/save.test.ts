import { beforeEach, describe, expect, it } from 'vitest';
import { Saver } from '../../src/app/saver.ts';
import type { SaveStorage } from '../../src/platform/storage.ts';
import { eraseRun, loadRun, saveRun } from '../../src/save/run.ts';
import { deepest, keepsakesOf, levelsOf, openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { settled } from '../../src/sim/realm/realm.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';

/** The third level has two fires, so there is something to choose. */
const home = openLevel(9, 1, 3);
const { map, field } = home;
const box = new Map<string, string>();
const storage: SaveStorage = {
  read: (k) => box.get(k) ?? null,
  write: (k, v) => {
    box.set(k, v);
  },
  remove: (k) => {
    box.delete(k);
  },
};
const start = (hard = false): World => new World(9, map, field, newRun(9, hard, home));
const state = (gold: number) => ({ ...newRun(3, false, openLevel(3, 1, 1)), gold });
/** Opens a saved game the way the game does: in the level where it was left. */
const enter = (saved: RunState): World => {
  const to = openLevel(saved.seed, saved.layer, saved.level);
  return new World(saved.seed, to.map, to.field, settled(saved, to));
};
beforeEach(() => box.clear());

describe('saved games', () => {
  it('has nothing to load at first', () => {
    expect(loadRun(storage)).toBeNull();
  });

  it('brings back exactly the same world', () => {
    const world = start();
    const { realm } = world;
    if (!realm) throw new Error('no realm');
    realm.chests[0].done = true;
    realm.camps[1].done = true;
    world.player.gold = 77;
    run(world, 3, {});
    saveRun(storage, realm.snapshot(world));
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing saved');
    expect(saved).toEqual(realm.snapshot(world));
    const again = new World(saved.seed, map, field, saved);
    expect(again.player.gold).toBe(77);
    expect(again.realm?.chests[0].done).toBe(true);
    expect(again.realm?.snapshot(again)).toEqual(saved);
  });

  it('survives a save that was cut off in the middle', () => {
    saveRun(storage, state(1));
    saveRun(storage, state(2));
    saveRun(storage, state(3));
    const newest = [...box].find(([, v]) => v.includes('\\"gold\\":3'));
    if (!newest) throw new Error('not found');
    box.set(newest[0], newest[1].slice(0, 90));
    expect(loadRun(storage)?.gold).toBe(2);
    // The broken place is used next, the good one stays.
    saveRun(storage, state(4));
    expect(loadRun(storage)?.gold).toBe(4);
    expect([...box.values()].some((v) => v.includes('\\"gold\\":2'))).toBe(true);
  });

  it('refuses changed, newer and nonsense data', () => {
    saveRun(storage, state(5));
    const [key, text] = [...box][0];
    box.set(key, text.replace('\\"gold\\":5', '\\"gold\\":9'));
    expect(loadRun(storage)).toBeNull();
    box.set(key, text.replace(/"version":\d+/, '"version":99'));
    expect(loadRun(storage)).toBeNull();
    box.set(key, 'null');
    expect(loadRun(storage)).toBeNull();
  });

  it('forgets everything when erased', () => {
    saveRun(storage, state(1));
    saveRun(storage, state(2));
    eraseRun(storage);
    expect(loadRun(storage)).toBeNull();
    expect(box.size).toBe(0);
  });
});

describe('the saver', () => {
  it('saves by itself, sooner after something important', () => {
    const world = start();
    const saver = new Saver(storage);
    saver.tick(world, 10);
    expect(box.size).toBe(0);
    saver.soon();
    saver.tick(world, 1);
    expect(box.size).toBe(1);
  });

  it('continues at the last fire when the page is closed on the death screen', () => {
    const world = start();
    const { realm, player } = world;
    if (!realm) throw new Error('no realm');
    const saver = new Saver(storage);
    player.gold = 100;
    player.place(home.realm.camps[1].x, home.realm.camps[1].z + 1);
    player.health = 0;
    player.state = 'dead';
    saver.now(world);
    expect(loadRun(storage)).toBeNull();
    saver.fallen(world);
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing saved');
    const camp = realm.camps[0].spot;
    expect(Math.hypot(saved.x - camp.x, saved.z - camp.z)).toBeLessThan(3);
    expect(saved).toMatchObject({ gold: 75, deaths: 1, packs: {} });
    expect(new World(saved.seed, map, field, saved).player.health).toBe(player.maxHealth);
  });
});

describe('older and strange saves', () => {
  it('a hero who stood where a fire burns now wakes up beside it', () => {
    const fire = home.realm.camps.at(-1);
    if (!fire) throw new Error('no fire');
    const old = { ...newRun(9, false, home), x: fire.x + 0.4, z: fire.z - 0.2 };
    const now = settled(old, home);
    expect(now).toMatchObject({ x: fire.x, camp: old.camp, camps: old.camps });
    expect(field.distance(now.x, now.z)).toBeGreaterThan(0.42);
    // Everybody else stays where they are.
    const there = { ...old, x: fire.x, z: fire.z + 2.2 };
    expect(settled(there, home)).toBe(there);
  });

  const store = (version: number, data: object): void => {
    const text = JSON.stringify(data);
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    box.set('run-a', JSON.stringify({ version, serial: 1, sum: h >>> 0, data: text }));
  };

  it('a game from version 0.3 goes on, with levels for its fights and the first equipment', () => {
    const { charLevel, xp, points, attributes, worn, bag, loot, dry, known, trader, ...old } = state(40);
    store(1, { ...old, kills: 60 });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    expect(saved.gold).toBe(40);
    expect(saved.charLevel).toBeGreaterThan(2);
    expect(saved.points).toBe(saved.charLevel - 1);
    const world = enter(saved);
    expect(world.player.gear.worn.weapon?.base).toBe('longsword');
    expect(world.player.growth.charLevel).toBe(saved.charLevel);
  });

  it('a game from version 0.5 goes on, and everybody who was dead is back', () => {
    const { champions, layer, fogs, ...old } = state(25);
    store(3, { ...old, fog: 'AAAA', packs: { 'hub-floor': [] }, chests: ['chest-hub-yard'] });
    // Until then there was only one layer.
    expect(loadRun(storage)).toMatchObject({ gold: 25, layer: 1, level: 1, packs: {}, champions: [] });
  });

  it('a game from version 0.8 goes on, and its ending is still to come', () => {
    // Whoever had gone down behind the Ancient Root was told that this was all for now.
    const { grace, bosses, ...old } = state(25);
    store(4, { ...old, layer: 4, finished: true });
    expect(loadRun(storage)).toMatchObject({ gold: 25, layer: 4, grace: true, finished: false });
  });

  it('a game from version 0.9 goes on in the new levels, with everything the hero has learned and found', () => {
    const { level, guards, ...old } = state(310);
    const won = { tries: 2, won: true, time: 90, paid: true, taken: true };
    store(5, {
      ...{ ...old, charLevel: 17, points: 2, deaths: 4, layer: 3, x: 171, z: 88, camp: 'camp-toll' },
      bosses: { foreman: won, warden: won },
      camps: ['camp-adit', 'camp-foreman', 'camp-landing', 'camp-toll'],
      keepsakes: [...keepsakesOf(1), ...keepsakesOf(2).slice(0, 4), ...keepsakesOf(3).slice(0, 2)],
      chests: ['chest-hub-yard'],
      packs: { 'hub-floor': [1] },
      fogs: { 'old-mine': 'AAAA', 'lava-chambers': 'AAAA' },
    });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    expect(saved).toMatchObject({ gold: 310, charLevel: 17, points: 2, deaths: 4, layer: 3, level: 1 });
    expect(saved).toMatchObject({ chests: [], packs: {}, fogs: {}, guards: [] });
    // The layers above are done. In this one everything waits to be found again.
    expect(saved.bosses).toMatchObject({ foreman: won, warden: won });
    expect(saved.keepsakes).toEqual([...keepsakesOf(1), ...keepsakesOf(2).slice(0, 4)]);
    expect(saved.camps).toEqual(['camp-adit', 'camp-foreman', 'camp-landing']);
    // They stand at the first fire of the layer, and nobody is in trouble there.
    const world = enter(saved);
    const [camp] = openLevel(saved.seed, 3, 1).realm.camps;
    expect(world.realm?.camp).toBe(camp.id);
    expect(Math.hypot(world.player.x - camp.x, world.player.z - camp.z)).toBeLessThan(6);
    run(world, 2);
    expect(world.player.health).toBe(world.player.maxHealth);
  });

  it('a game from version 0.9 whose boss is beaten goes on below it', () => {
    const { level, guards, ...old } = state(5);
    const won = { tries: 1, won: true, time: 90, paid: true, taken: false };
    store(5, { ...old, layer: 2, bosses: { foreman: won, warden: won } });
    expect(loadRun(storage)).toMatchObject({ layer: 3, level: 1 });
    store(5, { ...old, layer: 1 });
    expect(loadRun(storage)).toMatchObject({ layer: 1, level: 1 });
  });

  it('a game from version 0.10 goes on in its level, with doors, finds and a forge behind the beaten boss', () => {
    const { shards, pick, quests, ores, shrines, smashed, carts, ...old } = state(420);
    const won = { tries: 3, won: true, time: 140, paid: true, taken: true };
    const { goals } = enter({ ...state(0), seed: 3, layer: 2, level: 4 }).realm ?? {};
    const to = openLevel(3, 2, 4);
    const guards = to.realm.packs.filter((p) => p.guard).map((p) => p.id);
    const champions = to.realm.packs.flatMap((p) => p.champion ?? []);
    const foes = guards.length + champions.length;
    expect(foes).toBe(goals?.foes);
    store(6, {
      ...{ ...old, charLevel: 14, layer: 2, level: 4, x: 80, z: 40, camp: 'fire-2.4' },
      ...{ bosses: { foreman: won }, guards, champions, fogs: { '2.4': 'AAAA' }, packs: { 'old-one': [1] } },
      keepsakes: [...keepsakesOf(1), ...keepsakesOf(2).slice(0, 4)],
    });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    expect(saved).toMatchObject({ gold: 420, charLevel: 14, layer: 2, level: 4, shards: 0, pick: false });
    const world = enter(saved);
    run(world, 2);
    // What the door has asked for is still done.
    expect(world.realm?.goals).toMatchObject({ keepsake: true, beaten: foes, ready: true });
    expect(world.player.health).toBe(world.player.maxHealth);
    // The Foreman fell before there was a smithy behind his hall.
    expect(enter({ ...saved, layer: 1, level: 10 }).realm?.forge).toBeTruthy();
  });

  it('a game from version 0.11.1 goes on where it was, and no cart has been touched yet', () => {
    const { carts, ...old } = state(77);
    store(7, { ...old, layer: 1, level: 4, x: 40, z: 60, shards: 5, ores: ['1.4.2-ore0'], camp: 'fire-1.4' });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    expect(saved).toMatchObject({
      gold: 77,
      level: 4,
      x: 40,
      z: 60,
      shards: 5,
      ores: ['1.4.2-ore0'],
      carts: [],
    });
    expect(enter(saved).carts.list.every((c) => c.state === 'stands')).toBe(true);
  });

  it('knows how deep a game has been, so all models from there are loaded', () => {
    // The names of the maps once counted as numbers, and every game below the mine crashed when it was opened.
    for (const { id, layer } of PLANS) {
      const level = Math.min(4, levelsOf(layer));
      saveRun(storage, { ...state(1), layer, fogs: { 'old-mine-1': 'AAAA', [`${id}-${level}`]: 'AAAA' } });
      const saved = loadRun(storage);
      if (!saved) throw new Error('nothing loaded');
      expect(deepest(saved)).toEqual({ layer, level });
      // Back at the top, with pieces from below in the bag.
      expect(deepest({ ...saved, layer: 1 })).toEqual({ layer, level });
    }
    expect(deepest({ layer: 1, level: 1, fogs: {} })).toEqual({ layer: 1, level: 1 });
    expect(deepest({ layer: 2, level: 6, fogs: {} })).toEqual({ layer: 2, level: 6 });
  });

  it('a game from version 0.4 goes on, and its story has begun long ago', () => {
    const { bosses, entered, ...rest } = state(12);
    store(2, { ...rest, fog: 'AAAA', finished: true });
    expect(loadRun(storage)).toMatchObject({ gold: 12, entered: true, finished: false, bosses: {} });
  });

  it('impossible equipment is thrown away or cut', () => {
    store(2, {
      ...state(1),
      charLevel: 9999,
      worn: {
        weapon: {
          id: 1,
          base: 'longsword',
          rarity: 'rare',
          level: 900,
          affixes: [{ stat: 'damage', value: 99 }],
        },
        helmet: { id: 2, base: 'ring', rarity: 'rare', level: 1, affixes: [] },
      },
      bag: [{ id: 3, base: 'laser', rarity: 'rare', level: 1, affixes: [] }, 'nonsense', null],
    });
    const saved = loadRun(storage);
    expect(saved?.charLevel).toBe(50);
    expect(saved?.bag).toEqual([]);
    expect(saved?.worn?.helmet).toBeNull();
    expect(saved?.worn?.weapon?.level).toBe(60);
    expect(saved?.worn?.weapon?.affixes[0].value).toBeLessThan(0.3);
  });
});
