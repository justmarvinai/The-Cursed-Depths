import { beforeEach, describe, expect, it } from 'vitest';
import { Saver } from '../../src/app/saver.ts';
import type { SaveStorage } from '../../src/platform/storage.ts';
import { eraseRun, loadRun, saveRun } from '../../src/save/run.ts';
import { deepestLayer, PLANS } from '../../src/sim/realm/layers.ts';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';

const { map, field } = openOldMine();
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
const start = (hard = false): World =>
  new World(9, map, field, newRun(9, hard, 'camp-adit', map.start[0], map.start[1]));
const state = (gold: number) => ({ ...newRun(3, false, 'camp-adit', 12, 16), gold });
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
    realm.camps[2].done = true;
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
    player.place(90, 20);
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
    const world = new World(3, map, field, saved);
    expect(world.player.gear.worn.weapon?.base).toBe('longsword');
    expect(world.player.growth.charLevel).toBe(saved.charLevel);
  });

  it('a game from version 0.5 goes on, and everybody who was dead is back', () => {
    const { champions, layer, fogs, ...old } = state(25);
    store(3, { ...old, fog: 'AAAA', packs: { 'hub-floor': [] }, chests: ['chest-hub-yard'] });
    const saved = loadRun(storage);
    expect(saved).toMatchObject({ gold: 25, packs: {}, champions: [], chests: ['chest-hub-yard'] });
    // Until then there was only one layer.
    expect(saved).toMatchObject({ layer: 1, fogs: { 'old-mine': 'AAAA' } });
  });

  it('a game from version 0.8 goes on, and its ending is still to come', () => {
    // Whoever had gone down behind the Ancient Root was told that this was all for now.
    const { grace, ...old } = state(25);
    store(4, { ...old, layer: 4, finished: true });
    expect(loadRun(storage)).toMatchObject({ gold: 25, layer: 4, grace: true, finished: false });
  });

  it('knows how deep a game has been, so all models from there are loaded', () => {
    // The names of the maps once counted as numbers, and every game below the mine crashed when it was opened.
    for (const { id, layer } of PLANS) {
      saveRun(storage, { ...state(1), layer, fogs: { 'old-mine': 'AAAA', [id]: 'AAAA' } });
      const saved = loadRun(storage);
      if (!saved) throw new Error('nothing loaded');
      expect(deepestLayer(saved)).toBe(layer);
      // Back at the top, with pieces from below in the bag.
      expect(deepestLayer({ ...saved, layer: 1 })).toBe(layer);
    }
    expect(deepestLayer({ layer: 1, fogs: {} })).toBe(1);
    expect(deepestLayer({ layer: 2, fogs: {} })).toBe(2);
  });

  it('a game from version 0.4 keeps its map, although the mine has become wider', () => {
    // Every tenth square of the old map was known: 60 columns, 44 rows.
    const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const old = Array.from({ length: 60 * 44 }, (_, i) => i % 10 === 0);
    let fog = '';
    for (let i = 0; i < old.length; i += 6)
      fog += LETTERS[old.slice(i, i + 6).reduce((v, on, b) => v + (on ? 1 << b : 0), 0)];
    const { bosses, entered, ...rest } = state(12);
    store(2, { ...rest, fog, finished: true });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    // Their story has begun long ago, and the way down has moved.
    expect(saved).toMatchObject({ entered: true, finished: false, bosses: {} });
    const { realm } = new World(3, map, field, saved);
    if (!realm) throw new Error('no realm');
    let same = 0;
    for (let r = 0; r < 44; r++)
      for (let c = 0; c < 60; c++) if (realm.fog.seen[r * 80 + c] === 1 && old[r * 60 + c]) same++;
    expect(same).toBe(old.filter(Boolean).length);
    expect(realm.fog.at(210, 110)).toBe(false);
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
