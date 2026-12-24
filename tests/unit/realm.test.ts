import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { baseOf } from '../../src/content/items/bases.ts';
import { TRADER } from '../../src/content/items/loot.ts';
import type { Spot } from '../../src/content/map.ts';
import { AMBUSH, CAMP, EXIT_REACH, GOLD, KEEPSAKE, LEVER, PACK } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { equip, gainXp, raise } from '../../src/sim/items/actions.ts';
import { barId } from '../../src/sim/realm/ambush.ts';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';

const { map, field } = openOldMine();
if (!map.realm) throw new Error('the old mine has no realm');
const data = map.realm;
const STEP = 0.4;
const COLS = Math.round(map.bounds[2] / STEP);
const ROWS = Math.round(map.bounds[3] / STEP);

/** Every spot the player can walk to from here. */
function reach([sx, sz]: Spot): (spot: Spot, near?: number) => boolean {
  const seen = new Uint8Array(COLS * ROWS);
  const start = Math.round(sz / STEP) * COLS + Math.round(sx / STEP);
  const queue = [start];
  seen[start] = 1;
  for (let i = queue.pop(); i !== undefined; i = queue.pop())
    for (const j of [i - 1, i + 1, i - COLS, i + COLS]) {
      if (seen[j] || field.distance((j % COLS) * STEP, Math.floor(j / COLS) * STEP) < PLAYER.radius) continue;
      seen[j] = 1;
      queue.push(j);
    }
  return ([x, z], near = 1) => {
    for (let r = Math.floor((z - near) / STEP); r <= (z + near) / STEP; r++)
      for (let c = Math.floor((x - near) / STEP); c <= (x + near) / STEP; c++)
        if (seen[r * COLS + c] && Math.hypot(c * STEP - x, r * STEP - z) <= near) return true;
    return false;
  };
}

const doors = (closed: boolean): void => {
  for (const d of [...data.gates, ...data.cracks]) field.setClosed(d.id, closed);
  for (const a of data.ambushes) for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
};

const open = (seed = 5, change: Partial<RunState> = {}): World =>
  new World(seed, map, field, { ...newRun(seed, false, 'camp-adit', map.start[0], map.start[1]), ...change });

/** Puts the player somewhere and lets the world notice. */
const goTo = (w: World, x: number, z: number): void => {
  w.player.place(x, z);
  press(w, {});
};

const types = (events: readonly SimEvent[]): string[] => events.map((e) => e.type);

describe('the old mine', () => {
  it('uses every id only once', () => {
    const ids = [
      ...data.places,
      ...data.camps,
      ...data.packs,
      ...data.chests,
      ...data.keepsakes,
      ...data.gates,
      ...data.cracks,
      ...data.ambushes,
    ].map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has a name for every place, camp and keepsake', () => {
    for (const p of data.places) expect(TEXT.places[p.id], p.id).toBeTruthy();
    for (const c of data.camps) expect(TEXT.camps[c.id], c.id).toBeTruthy();
    for (const k of data.keepsakes) expect(TEXT.keepsakes[k.id]?.note, k.id).toBeTruthy();
    expect(data.keepsakes).toHaveLength(9);
  });

  it('lets the player walk to everything that is not behind a door', () => {
    doors(true);
    const can = reach(map.start);
    // The Foreman's hall lies behind the gate with the three seals.
    for (const p of data.places)
      expect(can([(p.area[0] + p.area[2]) / 2, (p.area[1] + p.area[3]) / 2], 14), p.id).toBe(
        p.id !== 'foreman-hall',
      );
    for (const c of data.camps) expect(can([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(c.id !== 'camp-foreman');
    for (const p of data.packs) expect(can([p.x, p.z], 1.5), p.id).toBe(true);
    for (const a of data.ambushes) expect(can([a.x, a.z], 1.5), a.id).toBe(true);
    for (const g of data.gates)
      if (g.lever) expect(can([g.lever[0], g.lever[1]], LEVER.reach - 0.3), g.id).toBe(true);
  });

  it('really hides what lies behind doors', () => {
    doors(true);
    const can = reach(map.start);
    expect(can(data.exit as Spot, 2)).toBe(false);
    const hidden = data.chests.filter((c) => !can([c.x, c.z], 1.4));
    expect(hidden.map((c) => c.id).sort()).toEqual([
      'chest-adit-secret',
      'chest-crossing-east',
      'chest-foreman-door',
      'chest-powder-corner',
      'chest-sump-secret',
    ]);
  });

  it('opens everything in the end', () => {
    doors(false);
    const can = reach(map.start);
    expect(can(data.exit as Spot, EXIT_REACH)).toBe(true);
    for (const c of data.chests) expect(can([c.x, c.z], 1.4), c.id).toBe(true);
    for (const k of data.keepsakes) expect(can([k.x, k.z], KEEPSAKE.reach - 0.3), k.id).toBe(true);
  });

  it('has shortcuts: every gate and crack connects two sides', () => {
    for (const id of ['gate-adit', 'gate-crossing', 'crack-crystal']) {
      doors(true);
      const door = [...data.gates, ...data.cracks].find((d) => d.id === id);
      if (!door) throw new Error(id);
      const a = (door.turn * Math.PI) / 180;
      const [dx, dz] = [Math.sin(a) * 1.6, Math.cos(a) * 1.6];
      const can = reach(map.start);
      expect(can([door.x + dx, door.z + dz], 0.8), `${id} front`).toBe(true);
      expect(can([door.x - dx, door.z - dz], 0.8), `${id} back`).toBe(true);
      expect(can([door.x, door.z], 0.2), `${id} itself`).toBe(false);
    }
  });

  it('locks its arenas completely', () => {
    doors(true);
    for (const a of data.ambushes) {
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), true);
      expect(reach([a.x, a.z + 1.4])(map.start, 2), a.id).toBe(false);
      for (const s of a.spawns) expect(field.distance(s[0], s[1]), a.id).toBeGreaterThan(0.5);
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
      expect(reach([a.x, a.z + 1.4])(map.start, 2), a.id).toBe(true);
    }
  });

  it('leaves no trace when a door opens again', () => {
    doors(false);
    const before = field.solid.slice();
    doors(true);
    expect(field.solid).not.toEqual(before);
    doors(false);
    expect(field.solid).toEqual(before);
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
    const again = new World(5, map, field, saved);
    run(again, 0.2);
    expect(again.enemies.filter((e) => e.home?.pack === pack.spot.id)).toHaveLength(0);
    goTo(again, data.camps[0].x, data.camps[0].z + 1.7);
    press(again, { interact: true });
    expect(again.realm?.packs[0].survivors.length).toBe(all);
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
    const w = open();
    const camp = data.camps[1];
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
    expect(w.player.potions).toBe(3);
    expect(w.realm?.camp).toBe(camp.id);
    expect(w.realm?.night).toBe(1);
  });

  it('take the player to other burning fires only', () => {
    const w = open();
    expect(w.realm?.travel(w, 'camp-sump')).toBe(false);
    expect(w.realm?.travel(w, 'camp-adit')).toBe(true);
    const lit = open(5, { camps: ['camp-adit', 'camp-sump'] });
    expect(lit.realm?.travel(lit, 'camp-sump')).toBe(true);
    const camp = data.camps.find((c) => c.id === 'camp-sump');
    expect(Math.hypot(lit.player.x - (camp?.x ?? 0), lit.player.z - (camp?.z ?? 0))).toBeLessThan(3);
    expect(lit.floor).toBe(7);
  });

  it('are where the player wakes after death: poorer, but with everything found', () => {
    const w = open(5, { gold: 100, chests: ['chest-adit-south'], gates: ['gate-adit'] });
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
    expect(s?.gates).toEqual(['gate-adit']);
    expect(s?.deaths).toBe(1);
    expect(field.isClosed('gate-adit')).toBe(false);
  });

  it('sell a sharper blade and thicker armour', () => {
    const w = open(5, { gold: 45 });
    const { hit } = w.player.stats;
    expect(w.realm?.buy(w, 'blade')).toBe(true);
    expect(w.realm?.buy(w, 'blade')).toBe(false);
    expect(w.player.gold).toBe(5);
    expect(w.player.stats.hit).toBeGreaterThan(hit);
    const again = new World(5, map, field, w.realm?.snapshot(w));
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
    expect(loot()).toBeGreaterThan(15);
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

  it('levers open their gate for good', () => {
    const w = open();
    const gate = data.gates.find((g) => g.id === 'gate-adit');
    if (!gate?.lever) throw new Error('no lever');
    expect(field.isClosed(gate.id)).toBe(true);
    goTo(w, gate.lever[0], gate.lever[1] + 0.8);
    expect(w.realm?.near?.use).toBe('lever');
    press(w, { interact: true });
    expect(field.isClosed(gate.id)).toBe(false);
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
  const spot = data.ambushes[0];

  it('close behind the player, open after the victory and stay won', () => {
    const w = open();
    w.cheats.godMode = true;
    goTo(w, spot.x, spot.z);
    expect(types(w.drainEvents())).toContain('ambush');
    expect(field.isClosed(barId(spot.id, 0))).toBe(true);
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
    expect(field.isClosed(barId(spot.id, 0))).toBe(false);
    expect(w.realm?.sealsLeft).toBe(2);
    const again = new World(5, map, field, w.realm?.snapshot(w));
    goTo(again, spot.x, spot.z);
    run(again, 1);
    expect(again.realm?.ambushes[0].phase).toBe('won');
  });

  it('start over after a death', () => {
    const w = open();
    goTo(w, spot.x, spot.z);
    run(w, AMBUSH.intro + 1);
    w.player.takeHit(w, 9999, 0, true);
    run(w, 0.5);
    w.realm?.wakeUp(w);
    expect(field.isClosed(barId(spot.id, 0))).toBe(false);
    expect(w.realm?.ambushes[0].phase).toBe('wait');
    expect(w.enemies).toHaveLength(0);
  });

  it('hold the last gate until all three seals are broken', () => {
    const gate = data.gates.find((g) => g.id === 'gate-foreman');
    if (!gate) throw new Error('no gate');
    const push = (ambushes: string[]): SimEvent[] => {
      const w = open(5, { ambushes });
      goTo(w, gate.x, gate.z + 1.5);
      w.drainEvents();
      press(w, { interact: true });
      return w.drainEvents();
    };
    const early = push(['seal-powder']);
    expect(early.find((e) => e.type === 'sealed')).toMatchObject({ left: 2 });
    expect(field.isClosed(gate.id)).toBe(true);
    expect(types(push(['seal-powder', 'seal-fallen', 'seal-shaft']))).toContain('gate');
    expect(field.isClosed(gate.id)).toBe(false);
  });
});

describe('saving', () => {
  it('keeps everything through text and back', () => {
    const w = open(9, { gold: 12, upgrades: { blade: 2, armour: 1 }, keepsakes: ['keep-lamp'] });
    goTo(w, 90, 20);
    run(w, 1);
    const s = w.realm?.snapshot(w);
    const text = JSON.stringify(s);
    const again = new World(9, map, field, JSON.parse(text) as RunState);
    expect(JSON.stringify(again.realm?.snapshot(again))).toBe(text);
    expect(again.realm?.fog.at(90, 20)).toBe(true);
    expect(again.realm?.fog.at(90, 60)).toBe(false);
    expect(text.length).toBeLessThan(3000);
  });

  it('continues at the last quiet spot, never inside a fight', () => {
    const w = open();
    run(w, 1);
    const [x, z] = [w.player.x, w.player.z];
    goTo(w, data.ambushes[0].x, data.ambushes[0].z);
    run(w, 3);
    const s = w.realm?.snapshot(w);
    expect(Math.hypot((s?.x ?? 0) - x, (s?.z ?? 0) - z)).toBeLessThan(0.5);
  });
});

describe('the trader', () => {
  it('waits near the entrance first, and moves on after some nights', () => {
    const early = new Set<string>();
    for (let seed = 1; seed < 20; seed++) {
      const w = new World(seed, map, field, newRun(seed, false, 'camp-adit', 12, 16));
      early.add(w.realm?.trader?.spot.id ?? '');
    }
    expect([...early].sort()).toEqual(['trader-hub', 'trader-powder']);
    const w = open();
    const { trader } = w.realm ?? {};
    if (!trader) throw new Error('no trader');
    const first = trader.spot.id;
    expect(field.isClosed(first)).toBe(true);
    trader.arrive(w, TRADER.stays);
    expect(trader.spot.id).not.toBe(first);
    expect(field.isClosed(first)).toBe(false);
  });

  it('brings a newer weapon of the kind that the hero carries', () => {
    const w = open();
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
    const w = open();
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

  it('can be reached at every place, and nothing stands in his cart', () => {
    for (const t of data.traders) {
      for (const other of data.traders) field.setClosed(other.id, false);
      expect(field.distance(t.x, t.z), t.id).toBeGreaterThan(0.9);
      expect(field.distance(t.x, t.z + 1.4), t.id).toBeGreaterThan(0.6);
    }
  });
});

describe('finds', () => {
  it('the first chest always holds a weapon', () => {
    for (let seed = 1; seed < 6; seed++) {
      const w = new World(seed, map, field, newRun(seed, false, 'camp-adit', 12, 16));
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
    const again = new World(5, map, field, w.realm?.snapshot(w));
    expect(again.loot.list.map((f) => f.item.id)).toEqual([item.id]);
    expect(again.loot.nextId).toBeGreaterThan(item.id);
  });

  it('levels, equipment and the trader’s goods survive saving', () => {
    const w = open();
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
    const again = new World(5, map, field, structuredClone(saved));
    expect(again.player.growth.charLevel).toBe(w.player.growth.charLevel);
    expect(again.player.weapon.id).toBe('spear');
    expect(again.player.stats.moveSpeed).toBe(w.player.stats.moveSpeed);
    expect(again.realm?.trader?.goods).toEqual(w.realm?.trader?.goods);
    expect(again.realm?.snapshot(again)).toEqual(saved);
  });
});
