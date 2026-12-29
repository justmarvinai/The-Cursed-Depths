import { beforeEach, describe, expect, it } from 'vitest';
import { Saver } from '../../src/app/saver.ts';
import { PLAIN_LOOK } from '../../src/content/appearance.ts';
import { firstGear, PIECES, RANKS, TIERS } from '../../src/content/gear.ts';
import { POWERS } from '../../src/content/powers.ts';
import { TALES } from '../../src/content/quests/tales.ts';
import { STAGE } from '../../src/content/realm.ts';
import type { SaveStorage } from '../../src/platform/storage.ts';
import { eraseRun, loadRun, saveRun } from '../../src/save/run.ts';
import { become } from '../../src/sim/items/actions.ts';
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

  it('continues where the level begins when the page is closed on the death screen', () => {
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
    expect(Math.hypot(saved.x - map.start[0], saved.z - map.start[1])).toBeLessThan(3);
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
    const { charLevel, xp, points, attributes, hero, look, gear, trader, ...old } = state(40);
    store(1, { ...old, kills: 60 });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    expect(saved.gold).toBe(40);
    expect(saved.charLevel).toBeGreaterThan(2);
    expect(saved.points).toBe(saved.charLevel - 1);
    const world = enter(saved);
    expect(world.player.kit.gear).toEqual(firstGear());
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
    // The jungle was the fourth layer then.
    expect(loadRun(storage)).toMatchObject({ gold: 25, layer: STAGE.jungle, grace: true, finished: false });
  });

  it('a game from version 0.9 goes on in the new levels, with everything the hero has learned and found', () => {
    const { level, guards, ...old } = state(310);
    const won = { tries: 2, won: true, time: 90, paid: true, taken: true };
    store(5, {
      ...{ ...old, charLevel: 17, points: 2, deaths: 4, layer: 3, x: 171, z: 88, camp: 'camp-toll' },
      bosses: { foreman: won, warden: won },
      camps: ['camp-adit', 'camp-foreman', 'camp-landing', 'camp-toll'],
      keepsakes: [
        ...keepsakesOf(STAGE.mine),
        ...keepsakesOf(STAGE.frost).slice(0, 4),
        ...keepsakesOf(STAGE.lava).slice(0, 2),
      ],
      chests: ['chest-hub-yard'],
      packs: { 'hub-floor': [1] },
      fogs: { 'old-mine': 'AAAA', 'lava-chambers': 'AAAA' },
    });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    expect(saved).toMatchObject({ gold: 310, charLevel: 17, points: 2, deaths: 4, level: 1 });
    // They were in the third layer of the old order, which is the fourth now. The jungle above it is new to them.
    expect(saved).toMatchObject({ layer: STAGE.jungle, chests: [], packs: {}, fogs: {}, guards: [] });
    // The layers above are done. In this one everything waits to be found again.
    expect(saved.bosses).toMatchObject({ foreman: won, warden: won });
    expect(saved.keepsakes).toEqual([...keepsakesOf(STAGE.mine), ...keepsakesOf(STAGE.frost).slice(0, 4)]);
    expect(saved.camps).toEqual(['camp-adit', 'camp-landing']);
    // They stand at the first fire of the layer, and nobody is in trouble there.
    const world = enter(saved);
    const [camp] = openLevel(saved.seed, STAGE.jungle, 1).realm.camps;
    expect(world.realm?.camp).toBe(camp.id);
    expect(Math.hypot(world.player.x - camp.x, world.player.z - camp.z)).toBeLessThan(6);
    run(world, 2);
    expect(world.player.health).toBe(world.player.maxHealth);
  });

  it('a game from version 0.9 whose boss is beaten goes on below it', () => {
    const { level, guards, ...old } = state(5);
    const won = { tries: 1, won: true, time: 90, paid: true, taken: false };
    store(5, { ...old, layer: 2, bosses: { foreman: won, warden: won } });
    // Below the ice came the fire. Now they see the jungle first, and it leads them back to the ice.
    expect(loadRun(storage)).toMatchObject({ layer: STAGE.jungle, level: 1 });
    store(5, {
      ...old,
      layer: 4,
      bosses: { foreman: won, warden: won, flameColossus: won, ancientRoot: won },
    });
    expect(loadRun(storage)).toMatchObject({ layer: STAGE.tombs, level: 1 });
    store(5, { ...old, layer: 1 });
    expect(loadRun(storage)).toMatchObject({ layer: 1, level: 1 });
  });

  it('a game from version 0.10 goes on at the beginning of its level, and what the beaten boss knew is not lost', () => {
    const { shards, pick, quests, ores, shrines, smashed, carts, ...old } = state(420);
    const won = { tries: 3, won: true, time: 140, paid: true, taken: true };
    store(6, {
      ...{ ...old, charLevel: 14, layer: 1, level: 7, x: 80, z: 40, camp: 'fire-1.7' },
      ...{
        bosses: { foreman: won },
        guards: ['1.7.2'],
        champions: ['grettle'],
        fogs: { 'old-mine-7': 'AAAA' },
      },
      keepsakes: keepsakesOf(1).slice(0, 7),
      gates: ['door-1.6', 'gate-old'],
    });
    const saved = loadRun(storage);
    if (!saved) throw new Error('nothing loaded');
    expect(saved).toMatchObject({ gold: 420, charLevel: 14, layer: 1, level: 7, shards: 0, pick: false });
    // Doors that were opened stay open, and named enemies stay beaten. Everything inside the level is new.
    expect(saved).toMatchObject({
      gates: ['door-1.6'],
      champions: ['grettle'],
      guards: [],
    });
    const world = enter(saved);
    run(world, 2);
    expect(world.realm?.goals.keepsake).not.toBe(false);
    expect(world.player.health).toBe(world.player.maxHealth);
    // The Foreman fell before anybody could learn from him.
    expect(world.player.kit.pattern).toBe(2);
  });

  describe('a game from version 0.11.3', () => {
    const won = { tries: 1, won: true, time: 90, paid: true, taken: true };
    const old = (changes: object): RunState => {
      const { works, ...rest } = state(77);
      store(8, { ...rest, ...changes });
      const saved = loadRun(storage);
      if (!saved) throw new Error('nothing loaded');
      return saved;
    };

    it('goes on in its level of the mine, with fires and doors, and without what was broken in it', () => {
      const saved = old({
        ...{ layer: 1, level: 4, x: 40, z: 60, shards: 5, ores: ['1.4.2-ore0'], camp: 'fire-1.4' },
        ...{
          camps: ['camp-adit', 'fire-1.2', 'camp-hub', 'fire-1.4', 'fire-1.4-door'],
          gates: ['door-1.3', 'gate-x'],
        },
        smashed: { 'old-mine-4': 'AAAA' },
      });
      expect(saved).toMatchObject({
        gold: 77,
        layer: 1,
        level: 4,
        shards: 5,
        ores: [],
        carts: [],
        works: [],
      });
      expect(saved).toMatchObject({ gates: ['door-1.3'], smashed: {} });
      expect(saved.camps).toEqual(['camp-adit', 'fire-1.2', 'fire-1.4', 'fire-1.4-door']);
      const world = enter(saved);
      run(world, 1);
      expect(world.player.state).toBe('free');
      expect(world.carts.list.every((c) => c.state === 'stands')).toBe(true);
    });

    it('leads whoever was in the ice or in the fire through the jungle first', () => {
      for (const layer of [2, 3]) {
        const saved = old({
          layer,
          level: 6,
          camp: `fire-${layer}.6`,
          camps: ['camp-adit', 'camp-landing', 'fire-2.6'],
        });
        expect(saved).toMatchObject({ layer: STAGE.jungle, level: 1 });
        // The fires that they have lit in the ice still burn, under their new names.
        expect(saved.camps).toEqual(expect.arrayContaining(['camp-landing', 'fire-3.6']));
        const world = enter(saved);
        expect(world.map.look).toBe(4);
        expect(world.realm?.camp).toBe('camp-gate');
      }
    });

    it('keeps whoever was in the jungle there, and opens the way back to the tombs for them', () => {
      const bosses = { foreman: won, warden: won, flameColossus: won };
      const saved = old({
        layer: 4,
        level: 5,
        bosses,
        camps: ['camp-adit', 'camp-gate', 'fire-4.5'],
        camp: 'fire-4.5',
      });
      expect(saved).toMatchObject({ layer: STAGE.jungle, level: 5 });
      expect(saved.camps).toEqual(['camp-adit', 'camp-gate', 'fire-2.5', 'camp-door']);
      expect(saved.bosses).toMatchObject({ warden: won, flameColossus: won });
    });

    it('leaves whoever was in the tombs or at the end where they were', () => {
      for (const [layer, level] of [
        [5, 7],
        [6, 1],
      ])
        expect(old({ layer, level, camps: ['camp-gate'] })).toMatchObject({ layer, level });
    });

    it('gives back what a thief had, and forgets the errands of the old levels', () => {
      const stolen = { id: 900, base: 'ring', rarity: 'rare', level: 6, affixes: [] };
      const saved = old({
        quests: {
          tobias: { phase: 'done', got: [] },
          [TALES[1].id]: { phase: 'open', got: [], gold: 85, item: stolen },
        },
      });
      expect(Object.keys(saved.quests)).toEqual(['tobias']);
      expect(saved.gold).toBe(77 + 85);
      // The piece itself has been melted down since.
      expect(saved.scraps).toBeGreaterThan(0);
    });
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

  describe('a game from version 0.11.5', () => {
    const old = (changes: object): RunState => {
      store(9, { ...state(77), ...changes });
      const saved = loadRun(storage);
      if (!saved) throw new Error('nothing loaded');
      return saved;
    };
    const found = {
      chests: ['1.3.4-chest', '1.4.17-chest', '1.4-spare0', '1.10.2-chest', '1.5g-chest-x'],
      guards: ['1.4.18-camp', '1.9.3a', 'gate-west'],
      works: ['1.4.0-box', '1.7.0-valve'],
      gates: ['door-1.4', '1.9.3-gate', '1.4.3-gate'],
      camps: ['camp-adit', 'fire-1.4', 'fire-1.4-door', 'fire-1.9'],
      keepsakes: ['keep-lamp', 'keep-portrait'],
      carts: ['old-mine-9-cart0', 'old-mine-4-cart0'],
      fogs: { 'old-mine-4': 'AAAA', 'old-mine-9': 'BAAA' },
      smashed: { 'old-mine-4': 'AAAA', 'old-mine-9': 'AAAA' },
    };

    it('forgets what was found in the levels that were built anew, and nothing else', () => {
      const saved = old({ ...found, layer: 1, level: 9, x: 40, z: 60, camp: 'fire-1.9' });
      expect(saved).toMatchObject({
        chests: ['1.3.4-chest', '1.10.2-chest'],
        guards: ['1.9.3a', 'gate-west'],
        works: ['1.7.0-valve'],
        // The way through is still open.
        gates: ['door-1.4', '1.9.3-gate'],
        camps: found.camps,
        keepsakes: found.keepsakes,
        carts: ['old-mine-9-cart0'],
        fogs: { 'old-mine-4': '', 'old-mine-9': 'BAAA' },
        smashed: { 'old-mine-9': 'AAAA' },
        ...{ layer: 1, level: 9, x: 40, z: 60, camp: 'fire-1.9', gold: 77 },
      });
    });

    it('begins such a level at its first fire', () => {
      const saved = old({ ...found, layer: 1, level: 4, x: 300, z: 300, camp: 'fire-1.4-door' });
      expect(saved).toMatchObject({ layer: 1, level: 4, camp: '' });
      const world = enter(saved);
      run(world, 1);
      const { player: p } = world;
      expect(p.state).toBe('free');
      expect(world.field.distance(p.x, p.z)).toBeGreaterThan(0);
      expect(world.realm?.camp).toBe('fire-1.4');
    });
  });

  it('a game from version 0.4 goes on, and its story has begun long ago', () => {
    const { bosses, entered, ...rest } = state(12);
    store(2, { ...rest, fog: 'AAAA', finished: true });
    expect(loadRun(storage)).toMatchObject({ gold: 12, entered: true, finished: false, bosses: {} });
  });

  it('impossible gear is thrown away or cut', () => {
    store(11, {
      ...{ ...state(1), charLevel: 9999, hero: 'wizard', scraps: -4, cores: 1e9, pattern: 77 },
      gear: { weapon: { tier: 9, rank: 80 }, chest: 'gold', boots: { tier: 2, rank: 1.7 } },
      look: { body: 'dragon', face: 900, skin: -3, hair: 7 },
      owned: ['henHat', 'crown', 'henHat', 'potHat'],
      wears: { hat: 'henHat', face: 'redNose', back: 'henHat' },
      trader: { visit: 2, stock: { potions: 99, scraps: 'all' }, wears: ['fishHat', 'crown'] },
    });
    const saved = loadRun(storage);
    expect(saved).toMatchObject({ charLevel: 50, hero: 'knight', scraps: 0, cores: 9999, pattern: TIERS });
    expect(saved?.gear).toEqual({
      ...firstGear(),
      weapon: { tier: TIERS, rank: RANKS },
      boots: { tier: 2, rank: 1 },
    });
    expect(saved?.look).toMatchObject({ body: PLAIN_LOOK.body, skin: 0, hair: PLAIN_LOOK.hair });
    expect(saved?.owned).toEqual(['henHat', 'potHat']);
    expect(saved?.wears).toEqual({ hat: 'henHat', face: null, back: null });
    expect(saved?.trader).toMatchObject({ visit: 2, stock: { scraps: 0, cores: 0 }, wears: ['fishHat'] });
  });

  describe('a game from version 0.11.6', () => {
    const piece = (base: string, rarity: string, more: object = {}): object => ({
      ...{ id: 7, base, rarity, level: 12, affixes: [] },
      ...more,
    });
    const old = (changes: object): RunState => {
      const { hero, look, chosen, gear, scraps, cores, pattern, graves, owned, wears, trader, ...rest } =
        state(310);
      store(10, { ...rest, trader: null, dry: 3, known: [], loot: [], ...changes });
      const saved = loadRun(storage);
      if (!saved) throw new Error('nothing loaded');
      return saved;
    };

    it('belongs to the weapon in the hand, with gear for its stage and parts for everything that was carried', () => {
      const saved = old({
        ...{ layer: 3, level: 7, charLevel: 21, points: 3 },
        worn: { weapon: piece('daggers', 'epic'), helmet: piece('plate-helmet', 'rare'), chest: null },
        bag: [piece('ring', 'common'), piece('spear', 'legendary', { unique: 'last-word' })],
      });
      expect(saved).toMatchObject({ hero: 'assassin', chosen: false, layer: 3, level: 7, charLevel: 21 });
      expect(saved).toMatchObject({ points: 3, gold: 310, pattern: 3, scraps: 6 + 5 + 2 + 8, cores: 1 + 2 });
      for (const p of PIECES) expect(saved.gear[p]).toEqual({ tier: 3, rank: 2 });
      const world = enter(saved);
      run(world, 1);
      expect(world.player.weapon.id).toBe('daggers');
      expect(world.player.health).toBe(world.player.maxHealth);
      // They are asked who they are, and may still belong to another class.
      become(world, 'viking', { ...PLAIN_LOOK, body: 'female' });
      expect(world.realm?.snapshot(world)).toMatchObject({ hero: 'viking', look: { body: 'female' } });
    });

    it.each([
      ['shortsword', 'knight'],
      ['longsword', 'knight'],
      ['greatsword', 'barbarian'],
      ['twinhammers', 'viking'],
      ['spear', 'lancer'],
      ['hammer', 'templar'],
    ])('a hero with a %s is a %s', (base, hero) => {
      expect(old({ worn: { weapon: piece(base, 'rare') }, bag: [] }).hero).toBe(hero);
    });

    it('keeps the graves that a pick has seen, and does not make anybody rich', () => {
      const bag = Array.from({ length: 48 }, () => piece('ring', 'legendary'));
      const saved = old({ worn: { weapon: piece('greatsword', 'legendary', { packs: 40 }) }, bag });
      // Only so many of them count since 0.12.
      expect(saved.graves).toBe(POWERS.pick.most);
      expect(saved.scraps).toBeLessThanOrEqual(120);
      expect(saved.cores).toBeLessThanOrEqual(12);
    });
  });
});
