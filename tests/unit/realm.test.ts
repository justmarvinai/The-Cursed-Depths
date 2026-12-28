import { describe, expect, it } from 'vitest';
import { campName, firesOf } from '../../src/app/story.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { POTION } from '../../src/content/hazards.ts';
import { baseOf } from '../../src/content/items/bases.ts';
import { TRADER } from '../../src/content/items/loot.ts';
import { LEVELS } from '../../src/content/levels/numbers.ts';
import { AMBUSH, GOLD, HORDE, KEEPSAKE, LAYERS, PACK, STAGE } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { LONGSWORD } from '../../src/content/weapons.ts';
import { KEEPSAKE_MODEL } from '../../src/render/scene/keepsakeModels.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { equip, gainXp, raise } from '../../src/sim/items/actions.ts';
import { barId } from '../../src/sim/realm/ambush.ts';
import { keepsakesOf, type Level, levelsOf, openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';
import { checkLevels, doors, level } from './levelChecks.ts';

const first = level(1, 1, 5);
const { map, field, realm: data } = first;
/** The level with the powder store: its hall is locked. */
const store = level(1, 3, 5);
/** Somebody has walled up a chamber behind bars. */
const vault = [1, 2, 3, 4, 5]
  .map((seed) => level(1, 9, seed))
  .find((l) => l.realm.gates.some((g) => g.lever));
if (!vault) throw new Error('no level has a locked chamber');

const open = (to: Level = first, change: Partial<RunState> = {}, seed = 5): World =>
  new World(seed, to.map, to.field, { ...newRun(seed, false, to), ...change });

/** Puts the player somewhere and lets the world notice. */
const goTo = (w: World, x: number, z: number): void => {
  w.player.place(x, z);
  press(w, {});
};

const types = (events: readonly SimEvent[]): string[] => events.map((e) => e.type);

checkLevels(1);

const modelNames = Object.values(
  import.meta.glob<{ MODELS: object }>('../../art/models/*.ts', { eager: true }),
).flatMap((m) => Object.keys(m.MODELS));

describe('all layers together', () => {
  it('use every name only once, and have words for every place, fire and keepsake', () => {
    const plans = PLANS.flatMap((l) => l.plans);
    const ids = plans.flatMap((p) => [
      p.id,
      ...[
        p.camps,
        p.packs,
        p.chests,
        p.keepsakes,
        p.gates,
        p.cracks,
        p.ambushes,
        p.bosses,
        p.traders,
      ].flatMap((list) => (list ?? []).map((t: { id: string }) => t.id)),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of plans) {
      expect(TEXT.places[p.id], p.id).toBeTruthy();
      for (const k of p.keepsakes ?? []) expect(TEXT.keepsakes[k.id]?.note, k.id).toBeTruthy();
    }
    expect(PLANS).toHaveLength(LAYERS);
    for (const { layer, plans: levels } of PLANS) {
      // The last layer is nothing but its boss.
      const last = layer === LAYERS;
      expect(levels).toHaveLength(last ? 1 : LEVELS);
      // At the very end there is only one more: what the lamplighter wanted to bring home.
      expect(keepsakesOf(layer)).toHaveLength(last ? 1 : LEVELS - 1);
      expect(Boolean(TEXT.miners[layer])).toBe(!last);
      for (const id of keepsakesOf(layer)) {
        const model = KEEPSAKE_MODEL[id];
        expect(modelNames, id).toContain(model);
        // The models of a layer have to be there when the layer opens.
        const group = /^(frost|lava|jungle|tomb)/.exec(model)?.[0];
        expect(group, id).toBe([undefined, 'jungle', 'frost', 'lava', 'tomb', 'tomb'][layer - 1]);
      }
      expect(TEXT.layers[layer], `${layer}`).toBeTruthy();
    }
  });

  it('can be dug for many different games', { timeout: 120_000 }, () => {
    for (let seed = 40; seed < 46; seed++)
      for (let layer = 1; layer <= PLANS.length; layer++) {
        const n = 1 + ((seed * 7 + layer * 3) % levelsOf(layer));
        expect(openLevel(seed, layer, n).realm.camps.length, `${layer}.${n}.${seed}`).toBeGreaterThan(0);
      }
  });

  it('doors leave no trace when they open again', () => {
    doors(store, false);
    const before = store.field.solid.slice();
    doors(store, true);
    expect(store.field.solid).not.toEqual(before);
    doors(store, false);
    expect(store.field.solid).toEqual(before);
  });
});

describe('the door to the next level', () => {
  const beat = (w: World): void => {
    w.cheats.godMode = true;
    for (const pack of w.realm?.packs ?? []) {
      if (!pack.strong) continue;
      goTo(w, pack.spot.x, pack.spot.z + 1);
      run(w, 0.4);
      // The first blow may only break a shield.
      for (let i = 0; i < 3; i++)
        for (const m of pack.members)
          if (m.body && m.alive && (m.guard || m.champion)) m.body.takeHit(w, 1e6, false, LONGSWORD.heavy, 0);
      run(w, 0.2);
      w.dismiss(() => true);
      pack.members.length = 0;
    }
    goTo(w, map.start[0], map.start[1]);
    run(w, 1);
  };

  it('asks for the keepsake and for every strong enemy, and says so', () => {
    const w = open();
    const { door } = data;
    if (!door || !w.realm) throw new Error('no door');
    expect(w.realm.goals).toEqual({
      ...{ keepsake: false, beaten: 0, foes: 2, tasks: [], ready: false, open: false },
    });
    goTo(w, door.x, door.z + 1.8);
    expect(w.realm.near?.use).toBe('door');
    w.drainEvents();
    expect(w.realm.wanting).toBe(false);
    press(w, { interact: true });
    expect(w.drainEvents()).toContainEqual(
      expect.objectContaining({ type: 'shut', keepsake: true, foes: 2 }),
    );
    // From now on the map shows where all of that is.
    expect(w.realm.wanting).toBe(true);
    expect(field.isClosed(door.id)).toBe(true);
  });

  it('opens when nothing is missing, and whoever walks through it is gone', () => {
    const w = open();
    const { door, keepsakes } = data;
    const { realm } = w;
    if (!door || !realm) throw new Error('no door');
    beat(w);
    expect(realm.goals).toMatchObject({ beaten: 2, foes: 2, ready: false });
    goTo(w, keepsakes[0].x, keepsakes[0].z);
    w.drainEvents();
    press(w, { interact: true });
    expect(types([...w.drainEvents(), ...run(w, 0.1)])).toContain('ready');
    expect(realm.goals.ready).toBe(true);
    goTo(w, door.x, door.z + 1.8);
    press(w, { interact: true });
    expect(types(w.drainEvents())).toContain('door');
    expect(field.isClosed(door.id)).toBe(false);
    // The wings need a moment.
    const events = run(w, 3, { moveZ: -1 });
    expect(types(events).filter((t) => t === 'descend')).toHaveLength(1);
  });

  it('remembers who has fallen, through every rest and every saved game', () => {
    const w = open();
    beat(w);
    const saved = w.realm?.snapshot(w);
    expect(saved?.guards.length).toBe(2);
    const again = open(first, saved);
    expect(again.realm?.goals.beaten).toBe(2);
    goTo(again, data.camps[0].x, data.camps[0].z + 1.7);
    press(again, { interact: true });
    expect(again.realm?.goals.beaten).toBe(2);
    expect(again.realm?.packs.some((p) => p.strong)).toBe(false);
  });

  it('is bigger than everybody around, and always the same one', () => {
    const w = open();
    const pack = w.realm?.packs.find((p) => p.guard);
    if (!pack) throw new Error('nobody keeps the door');
    goTo(w, pack.spot.x, pack.spot.z + 1);
    run(w, 0.3);
    const leader = pack.members.find((m) => m.guard);
    expect(leader?.elite).toBeTruthy();
    expect(leader?.body?.maxHealth).toBeGreaterThan(
      w.spawn(leader?.kind ?? 'miner', 0, 0, { floor: 1 }).maxHealth * 1.5,
    );
    pack.gather(5, 3);
    expect(pack.members[0]).toMatchObject({ kind: leader?.kind, elite: leader?.elite, guard: true });
  });
});

describe('enemies of the open world', () => {
  it('appear only near the player, asleep to the danger', () => {
    const w = open();
    run(w, 0.2);
    expect(w.enemies.length).toBeGreaterThan(0);
    for (const e of w.enemies) {
      expect(e.home).not.toBeNull();
      expect(Math.hypot(e.x - w.player.x, e.z - w.player.z)).toBeLessThan(PACK.wake + 12);
      expect(e.engaged).toBe(false);
    }
  });

  it('notice the player, call each other, give up far away and heal at home', () => {
    const w = open();
    const spot = data.packs[0];
    goTo(w, spot.x, spot.z + 1);
    const events = run(w, 1.2, { aimZ: 0 });
    expect(types(events)).toContain('notice');
    const pack = w.enemies.filter((e) => e.home?.pack === spot.id);
    expect(pack.length).toBeGreaterThan(1);
    for (const e of pack) expect(e.engaged).toBe(true);
    pack[0].health = 3;
    w.cheats.godMode = true;
    goTo(w, spot.x - 30, spot.z - 4);
    w.drainEvents();
    expect(types(run(w, 2.5))).toContain('giveUp');
    run(w, 14);
    for (const e of w.enemies.filter((o) => o.home?.pack === spot.id)) {
      expect(e.engaged).toBe(false);
      expect(Math.hypot(e.x - spot.x, e.z - spot.z)).toBeLessThan(spot.radius + 2.5);
    }
  });

  it('a bat that rests on a chest still notices the hero beside it', () => {
    const w = open();
    const chest = data.chests[0];
    w.realm?.forsake();
    w.dismiss(() => true);
    w.cheats.godMode = true;
    goTo(w, chest.x, chest.z + 1.2);
    const { x, z, radius } = data.packs[0];
    const bat = w.spawn('bat', chest.x, chest.z, { floor: 1, home: { pack: 'nobody', x, z, radius } });
    while (bat.state === 'spawn') press(w, {});
    expect(w.field.distance(bat.x, bat.z)).toBeLessThan(0);
    run(w, 0.5);
    expect(bat.engaged).toBe(true);
  });

  it('bats stay around their home while nobody comes', () => {
    const w = open();
    w.realm?.forsake();
    w.dismiss(() => true);
    const { x, z, radius } = data.packs[0];
    const bats = [0, 1, 2, 3].map((i) =>
      w.spawn('bat', x + i * 0.4, z, { floor: 1, home: { pack: 'nobody', x, z, radius } }),
    );
    let most = 0;
    for (let i = 0; i < 60 * 90; i++) {
      press(w, {});
      for (const b of bats) most = Math.max(most, Math.hypot(b.x - x, b.z - z));
    }
    expect(most).toBeLessThan(radius + 4);
  });

  it('digs itself home when it has lost the way back', () => {
    const w = open();
    w.cheats.godMode = true;
    const spot = data.packs[0];
    goTo(w, spot.x - spot.radius - 13, spot.z);
    run(w, 0.3);
    const lost = w.enemies.find((e) => e.home?.pack === spot.id);
    if (!lost) throw new Error('nobody there');
    // Far away, without a single step that it remembers.
    lost.x = w.player.x + 60;
    lost.enter('return');
    expect(types(run(w, 0.1))).toContain('burrow');
    run(w, 3);
    expect(Math.hypot(lost.x - spot.x, lost.z - spot.z)).toBeLessThan(spot.radius + PACK.astray);
    expect(lost.engaged).toBe(false);
  });

  it('cannot see through rock', () => {
    const w = open();
    for (let i = 0; i < 60 * 6; i++) press(w, {});
    for (const e of w.enemies) expect(e.engaged).toBe(false);
  });

  it('stay dead until the player rests, then new ones move in', () => {
    const w = open();
    run(w, 0.2);
    const pack = w.realm?.packs[0];
    if (!pack) throw new Error('no pack');
    const all = pack.members.length;
    w.cheats.oneHitKills = true;
    for (const m of pack.members) if (m.body) m.body.state = 'dead';
    run(w, 0.1);
    expect(pack.survivors).toHaveLength(0);
    const saved = w.realm?.snapshot(w);
    expect(saved?.packs[pack.spot.id]).toEqual([]);
    const again = open(first, saved);
    run(again, 0.2);
    expect(again.enemies.filter((e) => e.home?.pack === pack.spot.id)).toHaveLength(0);
    goTo(again, data.camps[0].x, data.camps[0].z + 1.7);
    press(again, { interact: true });
    expect(again.realm?.packs[0].survivors.length).toBe(all);
  });

  it('beside a strong one never come back, and nobody heavy is among them', () => {
    const deep = level(STAGE.lava, 9, 2);
    const w = open(deep);
    const { realm } = w;
    const beside = realm?.packs.filter((p) => p.spot.beside) ?? [];
    expect(beside.length).toBeGreaterThan(0);
    for (const p of beside) expect(p.members.filter((m) => ENEMIES[m.kind].cost >= HORDE.heavy)).toEqual([]);
    const [group] = beside;
    const kinds = group.members.map((m) => m.kind);
    const left = group.survivors.slice(3);
    group.restore(left);
    expect(realm?.afterlife(w).packs).toEqual({ [group.spot.id]: left });
    realm?.wakeUp(w);
    expect(group.survivors).toEqual(left);
    expect(group.members.map((m) => m.kind)).toEqual(kinds);
    // They are the same ones in a saved game, however many nights have passed.
    const again = open(deep, realm?.snapshot(w)).realm?.packs.find((p) => p.spot.id === group.spot.id);
    expect(again?.survivors).toEqual(left);
    expect(again?.members.map((m) => m.kind)).toEqual(kinds);
  });

  it('in small groups stay beaten after a rest and after a death, until the hero leaves the level', () => {
    const w = open();
    const { realm } = w;
    const [corner, half] = realm?.packs.filter((p) => p.spot.small) ?? [];
    if (!realm || !half) throw new Error('no small groups');
    corner.restore([]);
    half.restore([0]);
    // After a death the state is written first, and the hero wakes up later.
    expect(realm.afterlife(w).packs).toEqual({ [corner.spot.id]: [] });
    realm.wakeUp(w);
    expect(corner.survivors).toHaveLength(0);
    expect(half.survivors.length).toBe(half.members.length);
    const saved = realm.snapshot(w);
    expect(open(first, saved).realm?.packs.find((p) => p.spot.id === corner.spot.id)?.survivors).toEqual([]);
    // Whoever comes back later finds somebody again.
    expect(realm.elsewhere(w, level(1, 2, 5)).packs).toEqual({});
  });

  it('in big groups stay beaten after a fall, also in a saved game, but come back after a rest', () => {
    const w = open();
    const { realm } = w;
    const group = realm?.packs.find((p) => !p.spot.small && !p.spot.beside && !p.strong);
    if (!realm || !group) throw new Error('no big group');
    const find = (r: typeof realm | null) => r?.packs.find((p) => p.spot.id === group.spot.id);
    group.restore([]);
    // The page may close on the screen of a death.
    expect(realm.afterlife(w).packs).toEqual({ [group.spot.id]: [] });
    realm.wakeUp(w);
    expect(group.survivors).toEqual([]);
    const again = open(first, realm.snapshot(w));
    expect(find(again.realm)?.survivors).toEqual([]);
    goTo(again, data.camps[0].x, data.camps[0].z + 1.7);
    press(again, { interact: true });
    expect(find(again.realm)?.survivors.length).toBeGreaterThan(1);
  });

  it('get stronger with the depth of their home', () => {
    const w = open();
    const weak = w.spawn('miner', 40, 22, { floor: 1 });
    const strong = w.spawn('miner', 40, 22, { floor: 9 });
    expect(strong.maxHealth).toBeGreaterThan(weak.maxHealth * 1.2);
    expect(weak.maxHealth).toBe(ENEMIES.miner.health);
  });
});

describe('camps', () => {
  it('heal, bring back enemies and become the place to wake up', () => {
    const w = open(store);
    const [, camp] = store.realm.camps;
    goTo(w, camp.x, camp.z + 1.7);
    run(w, 0.5);
    expect(w.realm?.place.id).toBe('powder-store');
    w.player.health = 10;
    w.player.potions = 0;
    const events = [...w.drainEvents()];
    press(w, { interact: true });
    events.push(...w.drainEvents());
    expect(types(events)).toEqual(expect.arrayContaining(['camp', 'rest']));
    expect(w.player.health).toBe(w.player.maxHealth);
    expect(w.player.potions).toBe(POTION.most);
    expect(w.realm?.camp).toBe(camp.id);
    expect(w.realm?.night).toBe(1);
  });

  it('take the player to other burning fires only', () => {
    const w = open(store);
    expect(w.realm?.travel(w, 'camp-powder')).toBe(false);
    expect(w.realm?.travel(w, 'fire-1.3')).toBe(true);
    const lit = open(store, { camps: ['fire-1.3', 'camp-powder'] });
    expect(lit.realm?.travel(lit, 'camp-powder')).toBe(true);
    const camp = store.realm.camps.find((c) => c.id === 'camp-powder');
    expect(Math.hypot(lit.player.x - (camp?.x ?? 0), lit.player.z - (camp?.z ?? 0))).toBeLessThan(3);
    expect(lit.floor).toBe(3);
  });

  it('burn in front of the door too: the last rest before the way down', () => {
    const w = open(first);
    const { door } = data;
    const fire = data.camps.at(-1);
    if (!door || !fire) throw new Error('no door');
    // Nobody rests while the guards of the door are still after them.
    w.dismiss(() => true);
    for (const p of w.realm?.packs ?? []) p.members.length = p.survivors.length = 0;
    // In front of the door F opens the door, in front of the fire it lights the fire.
    goTo(w, door.x, door.z + 1.2);
    expect(w.realm?.near).toMatchObject({ use: 'door' });
    goTo(w, fire.x, fire.z + 1.7);
    expect(w.realm?.near).toMatchObject({ use: 'camp', id: 'fire-1.1-door' });
    press(w, { interact: true });
    expect(w.realm?.camp).toBe('fire-1.1-door');
    expect(w.realm?.fires).toContain('fire-1.1-door');
    goTo(w, 90, 66);
    w.player.takeHit(w, 9999, 0, true);
    run(w, 1);
    w.realm?.wakeUp(w);
    expect(Math.hypot(w.player.x - fire.x, w.player.z - fire.z)).toBeLessThan(3);
  });

  it('are listed level by level: the first one, the camp, and the one at the door', () => {
    const lit = ['camp-landing', 'fire-1.3-door', 'camp-powder', 'fire-1.2', 'fire-1.3', 'camp-adit'];
    expect(firesOf(1, lit)).toEqual([
      { level: 1, start: null, camp: 'camp-adit', door: null },
      { level: 2, start: 'fire-1.2', camp: null, door: null },
      { level: 3, start: 'fire-1.3', camp: 'camp-powder', door: 'fire-1.3-door' },
    ]);
    expect(firesOf(5, ['camp-door'])).toEqual([{ level: 1, start: null, camp: 'camp-door', door: null }]);
    expect(campName('fire-1.3-door')).toBe(TEXT.doorFire);
  });

  it('are where the player wakes after death: poorer, but with everything found', () => {
    const w = open(first, { gold: 100, chests: ['chest-adit-south'], cracks: ['crack-adit'] });
    goTo(w, 90, 66);
    w.player.takeHit(w, 9999, 0, true);
    run(w, 1);
    expect(w.player.state).toBe('dead');
    w.realm?.wakeUp(w);
    run(w, 0.1);
    expect(w.player.state).toBe('free');
    expect(w.player.health).toBe(w.player.maxHealth);
    expect(w.player.gold).toBe(100 - 100 * GOLD.lost);
    expect(Math.hypot(w.player.x - data.camps[0].x, w.player.z - data.camps[0].z)).toBeLessThan(3);
    const s = w.realm?.snapshot(w);
    expect(s?.chests).toEqual(['chest-adit-south']);
    expect(s?.cracks).toEqual(['crack-adit']);
    expect(s?.deaths).toBe(1);
    expect(field.isClosed('crack-adit')).toBe(false);
  });

  it('sell a sharper blade and thicker armour', () => {
    const w = open(first, { gold: 45 });
    const { hit } = w.player.stats;
    expect(w.realm?.buy(w, 'blade')).toBe(true);
    expect(w.realm?.buy(w, 'blade')).toBe(false);
    expect(w.player.gold).toBe(5);
    expect(w.player.stats.hit).toBeGreaterThan(hit);
    const again = open(first, w.realm?.snapshot(w));
    expect(again.player.stats.hit).toBe(w.player.stats.hit);
  });
});

describe('things to find', () => {
  it('chests pay once, always the same in the same game', () => {
    const chest = data.chests[0];
    const loot = (): number => {
      const w = open();
      goTo(w, chest.x, chest.z + 1);
      press(w, { interact: true });
      const first = w.player.gold;
      press(w, { interact: true });
      expect(w.player.gold).toBe(first);
      return first;
    };
    expect(loot()).toBeGreaterThanOrEqual(Math.floor(GOLD.chest[0] * GOLD.layer[0]));
    expect(loot()).toBe(loot());
  });

  it('the key for using things still counts at the end of a swing', () => {
    const chest = data.chests[0];
    const w = open();
    goTo(w, chest.x, chest.z + 1);
    press(w, { attack: true });
    run(w, 0.1);
    expect(w.player.state).toBe('attack');
    press(w, { interact: true });
    expect(w.realm?.chests[0].done).toBe(false);
    run(w, 0.5);
    expect(w.realm?.chests[0].done).toBe(true);
  });

  it('loose stones break under a heavy attack, not under a light one', () => {
    const w = open();
    const crack = data.cracks[0];
    const a = (crack.turn * Math.PI) / 180;
    const at = { x: crack.x - Math.sin(a) * 1.7, z: crack.z - Math.cos(a) * 1.7 };
    goTo(w, at.x, at.z);
    const aim = { aimX: crack.x, aimZ: crack.z };
    press(w, { attack: true, ...aim });
    run(w, 1, aim);
    expect(field.isClosed(crack.id)).toBe(true);
    press(w, { heavy: true, ...aim });
    const events = run(w, 1.4, aim);
    expect(events.some((e) => e.type === 'crack' && e.broken)).toBe(true);
    expect(field.isClosed(crack.id)).toBe(false);
  });

  it('loose stones break under the whirl of the twin hammers as well', () => {
    const w = open();
    w.player.gear.worn.weapon = { id: 900, base: 'twinhammers', rarity: 'rare', level: 1, affixes: [] };
    w.player.refresh();
    const crack = data.cracks[0];
    const a = (crack.turn * Math.PI) / 180;
    goTo(w, crack.x - Math.sin(a) * 1.7, crack.z - Math.cos(a) * 1.7);
    press(w, { heavy: true, aimX: crack.x, aimZ: crack.z });
    run(w, 1.4);
    expect(field.isClosed(crack.id)).toBe(false);
  });

  it('levers somewhere else open a treasure chamber for good', () => {
    const w = open(vault);
    const gate = vault.realm.gates.find((g) => g.lever);
    if (!gate?.lever) throw new Error('no lever');
    const [x, z] = gate.lever;
    expect(vault.field.isClosed(gate.id)).toBe(true);
    // Standing in front of the bars does not help.
    goTo(w, gate.x, gate.z + 1.4);
    w.drainEvents();
    press(w, { interact: true });
    expect(types(w.drainEvents())).toContain('sealed');
    expect(Math.hypot(x - gate.x, z - gate.z)).toBeGreaterThan(15);
    goTo(w, x, z + 0.8);
    expect(w.realm?.near?.use).toBe('lever');
    press(w, { interact: true });
    expect(vault.field.isClosed(gate.id)).toBe(false);
    expect(w.realm?.snapshot(w).gates).toEqual([gate.id]);
  });

  it('keepsakes make the hero tougher', () => {
    const w = open();
    const it = data.keepsakes[0];
    const before = w.player.maxHealth;
    goTo(w, it.x, it.z);
    press(w, { interact: true });
    expect(w.player.maxHealth).toBe(before + KEEPSAKE.health);
  });
});

describe('locked fights', () => {
  const spot = store.realm.ambushes[0];

  it('close behind the player, open after the victory and stay won', () => {
    const w = open(store);
    w.cheats.godMode = true;
    goTo(w, spot.x, spot.z);
    expect(types(w.drainEvents())).toContain('ambush');
    expect(store.field.isClosed(barId(spot.id, 0))).toBe(true);
    let elites = 0;
    for (let i = 0; i < 60 * 60 && w.realm?.ambushes[0].phase !== 'won'; i++) {
      press(w, {});
      for (const e of w.enemies)
        if (!e.home && e.state === 'approach') {
          if (e.elite) elites++;
          e.state = 'dead';
        }
    }
    expect(w.realm?.ambushes[0].phase).toBe('won');
    expect(elites).toBe(1);
    expect(store.field.isClosed(barId(spot.id, 0))).toBe(false);
    const again = open(store, w.realm?.snapshot(w));
    goTo(again, spot.x, spot.z);
    run(again, 1);
    expect(again.realm?.ambushes[0].phase).toBe('won');
  });

  it('start over after a death', () => {
    const w = open(store);
    goTo(w, spot.x, spot.z);
    run(w, AMBUSH.intro + 1);
    w.player.takeHit(w, 9999, 0, true);
    run(w, 0.5);
    w.realm?.wakeUp(w);
    expect(store.field.isClosed(barId(spot.id, 0))).toBe(false);
    expect(w.realm?.ambushes[0].phase).toBe('wait');
    expect(w.enemies).toHaveLength(0);
  });
});

describe('saving', () => {
  it('keeps everything through text and back', () => {
    const w = open(first, { gold: 12, upgrades: { blade: 2, armour: 1 }, keepsakes: ['keep-lamp'] });
    goTo(w, map.start[0] + 2, map.start[1] + 9);
    run(w, 1);
    const s = w.realm?.snapshot(w);
    const text = JSON.stringify(s);
    const again = open(first, JSON.parse(text) as RunState);
    expect(JSON.stringify(again.realm?.snapshot(again))).toBe(text);
    expect(again.realm?.fog.at(map.start[0] + 2, map.start[1] + 9)).toBe(true);
    expect(again.realm?.fog.at(data.keepsakes[0].x, data.keepsakes[0].z)).toBe(false);
    expect(text.length).toBeLessThan(3000);
  });

  it('continues at the last quiet spot, never inside a fight', () => {
    const w = open(store);
    run(w, 1);
    const [x, z] = [w.player.x, w.player.z];
    const [fight] = store.realm.ambushes;
    goTo(w, fight.x, fight.z);
    run(w, 3);
    const s = w.realm?.snapshot(w);
    expect(Math.hypot((s?.x ?? 0) - x, (s?.z ?? 0) - z)).toBeLessThan(0.5);
  });
});

describe('the trader', () => {
  const hub = level(1, 2);

  it('waits behind the door of every second level, with other things after some nights', () => {
    for (let n = 1; n <= LEVELS; n++) expect(level(1, n).realm.traders.length, `${n}`).toBe(n % 2 ? 0 : 1);
    const w = open(hub);
    const { trader } = w.realm ?? {};
    if (!trader) throw new Error('no trader');
    expect(hub.field.isClosed(trader.spot.id)).toBe(true);
    const goods = trader.goods.map((g) => g.item.id);
    trader.arrive(w, 1);
    expect(trader.goods.map((g) => g.item.id)).toEqual(goods);
    trader.arrive(w, TRADER.stays);
    expect(trader.goods.map((g) => g.item.id)).not.toEqual(goods);
  });

  it('brings a newer weapon of the kind that the hero carries', () => {
    const w = open(hub);
    const { trader } = w.realm ?? {};
    const hand = w.player.gear.worn.weapon;
    if (!trader || !hand) throw new Error('no trader, or bare hands');
    for (let visit = 1; visit < 8; visit++) {
      trader.arrive(w, TRADER.stays * visit);
      expect(trader.goods[0].item.base).toBe(hand.base);
    }
    w.player.gear.worn.weapon = { ...hand, base: 'hammer' };
    trader.arrive(w, TRADER.stays * 9);
    expect(trader.goods[0].item.base).toBe('hammer');
  });

  it('sells for gold, takes things back, and pays less than he asks', () => {
    const w = open(hub);
    const { trader } = w.realm ?? {};
    if (!trader) throw new Error('no trader');
    expect(trader.goods).toHaveLength(TRADER.goods);
    const { item, price } = trader.goods[0];
    expect(trader.buy(w, item.id)).toBe(false);
    w.player.gold = price + TRADER.potion;
    expect(trader.buy(w, item.id)).toBe(true);
    expect(w.player.gear.find(item.id)).toBeTruthy();
    w.player.potions = 0;
    expect(trader.buyPotion(w)).toBe(true);
    expect(w.player.gold).toBe(0);
    expect(trader.sell(w, item.id)).toBe(true);
    expect(w.player.gold).toBeLessThan(price / 3);
    expect(trader.goods.at(-1)?.item.id).toBe(item.id);
  });
});

describe('finds', () => {
  it('the first chest always holds a weapon', () => {
    for (let seed = 1; seed < 6; seed++) {
      const w = open(first, {}, seed);
      const chest = data.chests.find((c) => c.id === 'chest-adit-south');
      if (!chest) throw new Error('no chest');
      goTo(w, chest.x + 1, chest.z);
      press(w, { interact: true });
      expect(w.loot.list.some((f) => baseOf(f.item.base).slot === 'weapon')).toBe(true);
      const [it] = w.loot.list;
      goTo(w, it.x, it.z);
      run(w, 1);
      expect(w.player.gear.bag.length).toBeGreaterThan(0);
    }
  });

  it('a full bag leaves things on the ground, and they are still there after loading', () => {
    const w = open();
    while (w.player.gear.add({ id: w.loot.nextId++, base: 'ring', rarity: 'common', level: 1, affixes: [] }));
    const { x, z } = w.player;
    const item = w.loot.roll(w, w.lootRng, 'rich');
    w.loot.drop(w, item, x, z);
    const events = run(w, 1.5);
    expect(events.some((e) => e.type === 'bagFull')).toBe(true);
    const again = open(first, w.realm?.snapshot(w));
    expect(again.loot.list.map((f) => f.item.id)).toEqual([item.id]);
    expect(again.loot.nextId).toBeGreaterThan(item.id);
  });

  it('levels, equipment and the trader’s goods survive saving', () => {
    const w = open(level(1, 2));
    gainXp(w, 300);
    raise(w, 'agility');
    w.player.gear.add({
      id: 77,
      base: 'spear',
      rarity: 'epic',
      level: 6,
      affixes: [{ stat: 'damage', value: 0.1 }],
    });
    equip(w, 77);
    const saved = w.realm?.snapshot(w);
    const again = open(level(1, 2), structuredClone(saved));
    expect(again.player.growth.charLevel).toBe(w.player.growth.charLevel);
    expect(again.player.weapon.id).toBe('spear');
    expect(again.player.stats.moveSpeed).toBe(w.player.stats.moveSpeed);
    expect(again.realm?.trader?.goods).toEqual(w.realm?.trader?.goods);
    expect(again.realm?.snapshot(again)).toEqual(saved);
  });
});
