import { describe, expect, it } from 'vitest';
import { WAVES } from '../../src/content/balance.ts';
import { ELITE, ELITE_MODIFIERS } from '../../src/content/elites.ts';
import { ENEMIES, ENEMY_KINDS, type EnemyKind, MIN_WARNING } from '../../src/content/enemies.ts';
import { BLAST, CART, DYNAMITE, KEG, POTION, ROCKFALL, SPIKES, STATUS } from '../../src/content/hazards.ts';
import { HORDE } from '../../src/content/realm.ts';
import { RAIL_HUB, ROOMS, type RoomTraps } from '../../src/content/rooms.ts';
import { LONGSWORD } from '../../src/content/weapons.ts';
import { RailPath } from '../../src/shared/rail.ts';
import { Rng } from '../../src/shared/rng.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import type { SpawnOptions } from '../../src/sim/entities/enemy.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { groupCost, planEncounter } from '../../src/sim/run/encounter.ts';
import { World } from '../../src/sim/world.ts';
import { emptyWorld, field, press, run } from './helpers.ts';

const slash = LONGSWORD.combo[0];
const last = LONGSWORD.combo[2];
const { heavy } = LONGSWORD;

/** Awake, facing the player, and it leaves the first move to us. */
const stand = (w: World, kind: EnemyKind, dz: number, dx = 0, options?: SpawnOptions) => {
  const e = w.spawn(kind, w.player.x + dx, w.player.z + dz, options);
  e.state = 'approach';
  e.cooldown = 99;
  return e;
};

const trapRoom = (traps: RoomTraps): World => {
  const w = new World(3, { ...RAIL_HUB, traps }, field);
  w.waves.enabled = false;
  w.player.place(0, 1);
  return w;
};

describe('timber guard', () => {
  it('blocks light attacks from the front, but not from behind', () => {
    const w = emptyWorld();
    const e = stand(w, 'guard', 1.8);
    // The player stands at smaller z, so the hit travels towards +z.
    expect(e.takeHit(w, 10, false, slash, 0)).toBe(false);
    expect(e.health).toBe(e.maxHealth);
    expect(e.takeHit(w, 10, false, slash, Math.PI)).toBe(true);
    expect(e.health).toBe(e.maxHealth - 10);
    expect(w.drainEvents().some((x) => x.type === 'block')).toBe(true);
  });

  it('is open for a while after a heavy attack broke the guard', () => {
    const w = emptyWorld();
    const e = stand(w, 'guard', 1.8);
    e.takeHit(w, 20, false, heavy, 0);
    expect(e.state).toBe('stagger');
    expect(e.takeHit(w, 10, false, slash, 0)).toBe(true);
    run(w, (ENEMIES.guard.guard?.broken ?? 0) + 0.3);
    expect(e.guarding).toBe(true);
    expect(e.takeHit(w, 10, false, slash, e.facing + Math.PI)).toBe(false);
  });

  it('is open after its own attack', () => {
    const w = emptyWorld();
    const e = stand(w, 'guard', 1.8);
    e.attack = ENEMIES.guard.attacks[0];
    e.state = 'recover';
    expect(e.takeHit(w, 10, false, slash, 0)).toBe(true);
  });
});

describe('gloom bat', () => {
  it('flies over props and leaves again after a dive', () => {
    const w = emptyWorld(4);
    w.cheats.godMode = true;
    const e = w.spawn('bat', 4.6, -4.6);
    let dives = 0;
    for (let i = 0; i < 60 * 16; i++) {
      press(w, {});
      if (e.state === 'attack' && e.t === 0) dives++;
      expect(w.field.wallDistance(e.x, e.z)).toBeGreaterThan(-0.1);
    }
    expect(dives).toBeGreaterThan(2);
  });

  it('is stunned when it dives into rock', () => {
    const w = emptyWorld();
    const e = stand(w, 'bat', 0);
    e.x = -10;
    e.z = 3;
    e.attack = ENEMIES.bat.attacks[0];
    e.state = 'windup';
    e.windup = 0.01;
    e.facing = -Math.PI / 2;
    w.player.place(8, 1);
    run(w, 0.7);
    expect(e.state).toBe('stagger');
  });
});

describe('powder man', () => {
  it('throws dynamite that leaves enough time to walk away', () => {
    const w = emptyWorld();
    const e = stand(w, 'powder', 6);
    e.cooldown = 0;
    const events = run(w, 3);
    const thrown = events.find((x) => x.type === 'bombThrown');
    expect(thrown).toBeDefined();
    const time = DYNAMITE.flight + DYNAMITE.fuse;
    expect(time * 5.2 * 0.7).toBeGreaterThan(BLAST.dynamite.radius);
    expect(events.some((x) => x.type === 'blast')).toBe(true);
    expect(events.some((x) => x.type === 'playerHurt' && x.heavy)).toBe(true);
  });

  it('gets its dynamite back when the player hits it', () => {
    const w = emptyWorld();
    const e = stand(w, 'powder', 6);
    w.bombs.throwAt(w, e.x, e.z, w.player.x, w.player.z + 1);
    run(w, DYNAMITE.flight - 0.02);
    press(w, { attack: true });
    const events = run(w, 1.2);
    expect(events.some((x) => x.type === 'bombReturned')).toBe(true);
    expect(events.some((x) => x.type === 'playerHurt')).toBe(false);
    expect(e.state).toBe('dead');
  });
});

describe('lantern bearer', () => {
  it('makes others faster and stronger, but only nearby and while alive', () => {
    const w = emptyWorld();
    const near = stand(w, 'miner', 5);
    const far = stand(w, 'miner', 0, -9);
    const lantern = stand(w, 'lantern', 5, 2);
    press(w, {});
    expect(near.auraSpeed).toBeGreaterThan(1.1);
    expect(near.damage).toBeGreaterThan(far.damage);
    expect(far.auraSpeed).toBe(1);
    lantern.takeHit(w, 999, false, slash, 0);
    press(w, {});
    expect(near.auraSpeed).toBe(1);
  });

  it('runs from the player, but slower than the player', () => {
    const w = emptyWorld();
    const e = stand(w, 'lantern', 3);
    const before = Math.hypot(e.x - w.player.x, e.z - w.player.z);
    run(w, 1);
    expect(Math.hypot(e.x - w.player.x, e.z - w.player.z)).toBeGreaterThan(before + 1);
    expect(ENEMIES.lantern.speed).toBeLessThan(5.2 * 0.8);
  });
});

describe('elites', () => {
  it.each(ENEMY_KINDS)('%s: bigger and tougher, and never warns shorter than allowed', (kind) => {
    for (const elite of ELITE_MODIFIERS) {
      const w = emptyWorld(9);
      w.cheats.godMode = true;
      const plain = w.spawn(kind, 0, 5);
      const e = w.spawn(kind, 3, 1, { elite });
      expect(e.maxHealth).toBeGreaterThan(plain.maxHealth * 3);
      expect(e.radius).toBeGreaterThan(plain.radius);
      e.health = e.maxHealth * 0.4;
      for (const x of run(w, 8))
        if (x.type === 'windup' && x.enemy === e.id)
          expect(x.duration).toBeGreaterThanOrEqual(MIN_WARNING[x.heavy ? 'heavy' : 'light'] - 1e-6);
    }
  });

  it('shielded: only a strong blow breaks the shield, and it comes back', () => {
    const w = emptyWorld();
    const e = stand(w, 'miner', 4, 0, { elite: 'shielded' });
    for (let i = 0; i < 9; i++) expect(e.takeHit(w, 999, false, slash, 0)).toBe(false);
    expect(e.elite?.shield).toBeGreaterThan(0);
    e.takeHit(w, 999, false, last, 0);
    expect(e.elite?.shield).toBe(0);
    expect(e.health).toBe(e.maxHealth);
    e.takeHit(w, 5, false, slash, 0);
    expect(e.health).toBe(e.maxHealth - 5);
    w.cheats.godMode = true;
    run(w, ELITE.shielded.returnsAfter + 0.2);
    expect(e.elite?.shield).toBeGreaterThan(0);
  });

  it('splitting: becomes two weaker copies that do not split again', () => {
    const w = emptyWorld();
    const e = stand(w, 'miner', 2, 0, { elite: 'splitting' });
    e.takeHit(w, 9999, false, heavy, 0);
    const copies = w.enemies.filter((n) => n.state !== 'dead');
    expect(copies).toHaveLength(2);
    for (const c of copies) {
      expect(c.maxHealth).toBeLessThan(ENEMIES.miner.health);
      expect(c.elite).toBeNull();
    }
  });

  it('vampiric: heals only from hits that land', () => {
    const w = emptyWorld();
    const e = stand(w, 'miner', 1.6, 0, { elite: 'vampiric' });
    e.health = 50;
    e.attack = ENEMIES.miner.attacks[1];
    e.state = 'windup';
    e.windup = 0.05;
    run(w, 0.4);
    expect(e.health).toBeGreaterThan(60);
  });

  it('volatile and cursed ground: leave something behind while walking', () => {
    for (const [elite, type] of [
      ['volatile', 'chargeDropped'],
      ['cursedGround', 'mire'],
    ] as const) {
      const w = emptyWorld();
      w.cheats.godMode = true;
      stand(w, 'miner', 0, -9, { elite });
      expect(run(w, 4).some((x) => x.type === type)).toBe(true);
    }
  });

  it('commander: others hit harder; swift: faster; enraged: faster when hurt', () => {
    const w = emptyWorld();
    const other = stand(w, 'miner', 5);
    const plain = other.damage;
    stand(w, 'miner', 5, 2, { elite: 'commander' });
    const swift = stand(w, 'miner', 5, 4, { elite: 'swift' });
    const angry = stand(w, 'miner', 5, -4, { elite: 'enraged' });
    const calm = angry.speed;
    press(w, {});
    expect(other.damage).toBeCloseTo(plain * ELITE.commander.damage);
    expect(swift.speed).toBeCloseTo(ENEMIES.miner.speed * ELITE.swift.speed);
    angry.health = 10;
    press(w, {});
    expect(angry.speed).toBeGreaterThan(calm);
  });
});

describe('traps', () => {
  it('spikes click first, and a player who keeps walking is safe', () => {
    const w = trapRoom({ spikes: [[0, 1]] });
    const start = run(w, 0.1);
    expect(start.some((e) => e.type === 'spikes' && e.phase === 'click')).toBe(true);
    const after = run(w, SPIKES.warn + 0.4, { moveX: 1 });
    expect(after.some((e) => e.type === 'spikes' && e.phase === 'strike')).toBe(true);
    expect(after.some((e) => e.type === 'playerHurt')).toBe(false);
    // Standing still is not.
    const lazy = trapRoom({ spikes: [[0, 1]] });
    expect(run(lazy, SPIKES.warn + 0.3).some((e) => e.type === 'playerHurt')).toBe(true);
  });

  it('spikes hurt enemies that follow the player over them, but not bats', () => {
    const w = trapRoom({ spikes: [[0, 1]] });
    const e = stand(w, 'miner', 0.4, 0.3);
    const bat = stand(w, 'bat', 0.4, -0.3);
    e.status.frozen = 0;
    press(w, {});
    w.player.place(4, 1);
    for (let i = 0; i < 40; i++) {
      e.x = 0;
      e.z = 1;
      bat.x = 0;
      bat.z = 1;
      press(w, {});
    }
    expect(e.health).toBeLessThan(e.maxHealth);
    expect(bat.health).toBe(bat.maxHealth);
  });

  it('kegs burn first, then hurt everyone around and light other kegs', () => {
    const w = trapRoom({
      kegs: [
        [0, 2.6],
        [2, 3.4],
      ],
    });
    const e = stand(w, 'miner', 4.2);
    press(w, { heavy: true });
    const events = run(w, KEG.fuse + 1.6);
    expect(events.filter((x) => x.type === 'kegLit')).toHaveLength(2);
    const blasts = events.filter((x) => x.type === 'blast');
    expect(blasts).toHaveLength(2);
    expect(e.state).toBe('dead');
    // They stand there again when the next fight starts.
    w.hazards.refill();
    expect(w.hazards.kegs.every((k) => k.state === 'whole')).toBe(true);
  });

  it('mine carts hum long enough to leave the rails, and run over enemies', () => {
    const w = trapRoom({ carts: true });
    const e = stand(w, 'miner', 0);
    const rail = new RailPath(RAIL_HUB.tracks[0].points);
    const at = { x: 0, z: 0, angle: 0 };
    rail.at(rail.length / 2, at);
    w.player.place(0, 4);
    let warned = 0;
    let hit = 0;
    for (let i = 0; i < 60 * 20 && !hit; i++) {
      e.x = at.x;
      e.z = at.z;
      press(w, {});
      for (const x of w.drainEvents()) {
        if (x.type === 'cartWarn') warned = w.time;
        if (x.type === 'cartHit') hit = w.time;
      }
    }
    expect(warned).toBeGreaterThan(0);
    expect(hit - warned).toBeGreaterThan(CART.warn);
    expect(e.state).toBe('dead');
  });

  it('the ceiling warns with dust before it falls', () => {
    const w = trapRoom({ rockfall: [[0, 1, 5]] });
    stand(w, 'miner', 0, -9);
    const seen: { type: string; at: number }[] = [];
    for (let i = 0; i < 60 * 12; i++) {
      press(w, {});
      for (const x of w.drainEvents())
        if (x.type === 'rockWarn' || x.type === 'rockFall') seen.push({ type: x.type, at: w.time });
    }
    const [warn, fall] = [seen.find((x) => x.type === 'rockWarn'), seen.find((x) => x.type === 'rockFall')];
    expect((fall?.at ?? 0) - (warn?.at ?? 0)).toBeGreaterThan(ROCKFALL.warn - 0.05);
  });

  it('throwing an enemy against rock hurts and dazes it', () => {
    const w = emptyWorld();
    const e = stand(w, 'miner', 0);
    e.x = -3;
    while (w.field.distance(e.x, e.z) > 0.9) e.z -= 0.05;
    e.takeHit(w, 1, false, heavy, Math.PI);
    const events = run(w, 0.4);
    expect(events.some((x) => x.type === 'wallSlam')).toBe(true);
    expect(e.health).toBeLessThan(e.maxHealth - 1);
    expect(e.state).toBe('stagger');
  });
});

describe('status effects', () => {
  it('frost slows, then freezes, then leaves a pause', () => {
    const w = emptyWorld();
    const e = stand(w, 'miner', 6);
    const normal = e.speed;
    e.status.add(w, e, 'frost');
    expect(e.speed).toBeCloseTo(normal * STATUS.frost.slow);
    for (let i = 0; i < 3; i++) e.status.add(w, e, 'frost');
    expect(e.status.frozen).toBeGreaterThan(1);
    expect(e.state).toBe('stagger');
    run(w, STATUS.frost.frozen + 0.1);
    for (let i = 0; i < 5; i++) e.status.add(w, e, 'frost');
    expect(e.status.frozen).toBe(0);
  });

  it('fire burns for its full damage and spreads when the victim dies', () => {
    const w = emptyWorld();
    const e = stand(w, 'miner', 6);
    e.status.add(w, e, 'fire');
    run(w, STATUS.fire.lasts + 0.2);
    expect(e.maxHealth - e.health).toBeCloseTo(STATUS.fire.perSecond * STATUS.fire.lasts, 0);
    const a = stand(w, 'rat', 6, 3);
    const b = stand(w, 'rat', 6, 4.2);
    a.status.add(w, a, 'fire');
    a.takeHit(w, 99, false, slash, 0);
    expect(b.status.burn).toBeGreaterThan(0);
  });

  it('poison stacks up to five times', () => {
    const w = emptyWorld();
    const e = stand(w, 'guard', 6);
    for (let i = 0; i < 9; i++) e.status.add(w, e, 'poison');
    expect(e.status.poison).toBe(STATUS.poison.stacks);
    run(w, 1.1);
    expect(e.health).toBeLessThan(e.maxHealth - 5);
  });

  it('a heavy attack uses up the shadow mark for extra damage', () => {
    const w = emptyWorld();
    const e = stand(w, 'guard', 1.8);
    w.player.stats.elements.shadow = 0.1;
    e.status.mark = 5;
    press(w, { heavy: true });
    const events = run(w, 0.8);
    expect(events.some((x) => x.type === 'shadowBurst')).toBe(true);
    const hit = events.find((x) => x.type === 'hit');
    expect(hit?.type === 'hit' ? hit.amount : 0).toBeGreaterThan(30);
  });
});

describe('potions', () => {
  it('heal slowly, survive a hit, and a dash keeps what was drunk', () => {
    const w = emptyWorld();
    w.player.health = 20;
    press(w, { potion: true });
    expect(w.player.state).toBe('drink');
    expect(w.player.potions).toBe(POTION.start - 1);
    w.player.takeHit(w, 5, 0, true);
    expect(w.player.state).toBe('drink');
    run(w, POTION.time + 0.2);
    expect(w.player.health).toBeCloseTo(20 - 5 + 35, 0);

    const half = emptyWorld();
    half.player.health = 20;
    press(half, { potion: true });
    run(half, POTION.time / 2);
    press(half, { dash: true, moveX: 1 });
    run(half, 1);
    expect(half.player.health).toBeGreaterThan(30);
    expect(half.player.health).toBeLessThan(45);
  });

  it('are not wasted at full health, and nobody carries more than three', () => {
    const w = emptyWorld();
    press(w, { potion: true });
    expect(w.player.potions).toBe(1);
    for (let i = 0; i < 5; i++) w.dropPotion(w.player.x, w.player.z);
    run(w, 1);
    expect(w.player.potions).toBe(POTION.most);
    expect(w.pickups.length).toBe(3);
  });

  it('say so when there is none', () => {
    const w = emptyWorld();
    w.player.potions = 0;
    w.player.health = 10;
    press(w, { potion: true });
    expect(w.drainEvents().some((e) => e.type === 'noPotion')).toBe(true);
    expect(w.player.state).toBe('free');
  });
});

describe('encounters', () => {
  it('spend the budget on groups that make sense', () => {
    for (let seed = 0; seed < 300; seed++) {
      const rng = new Rng(seed, 1);
      const budget = 6 + (seed % 30);
      const elite = seed % 3 === 0 && budget >= 9;
      const groups = planEncounter(rng, { budget, kinds: ENEMY_KINDS, elite });
      const cost = groups.reduce((n, g) => n + groupCost(g), 0);
      expect(cost).toBeLessThanOrEqual(budget + 0.01);
      expect(cost).toBeGreaterThan(budget * 0.4);
      const count = (k: EnemyKind) => groups.filter((g) => g.kind === k).reduce((n, g) => n + g.count, 0);
      for (const k of ENEMY_KINDS) expect(count(k)).toBeLessThanOrEqual(ENEMIES[k].most + 1);
      const front = ENEMY_KINDS.filter((k) => ENEMIES[k].front).reduce((n, k) => n + count(k), 0);
      expect(front, JSON.stringify(groups)).toBeGreaterThan(0);
      if (elite) expect(groups.some((g) => g.elite)).toBe(true);
    }
  });

  it('never put a second heavy one beside a heavy leader', () => {
    const rng = new Rng(5, 1);
    const kinds: EnemyKind[] = ['lavaGolem', 'cinderPriest', 'fireDemon', 'salamander', 'ashHound'];
    const golems = (leader?: EnemyKind) =>
      Array.from({ length: 40 }, () =>
        planEncounter(rng, { budget: 20, kinds, crowd: 1.8, ...(leader && { leader }) }),
      ).filter((groups) => groups.some((g) => ENEMIES[g.kind].cost >= HORDE.heavy)).length;
    expect(golems()).toBeGreaterThan(5);
    expect(golems('lavaGolem')).toBe(0);
    expect(golems('salamander')).toBeGreaterThan(5);
  });

  it('introduce each new kind in its own wave', () => {
    for (const kind of ENEMY_KINDS) {
      const wave = ENEMIES[kind].fromWave;
      // Those of deeper layers never come to the practice rooms.
      if (wave < 3 || wave > 99) continue;
      const w = new World(wave, RAIL_HUB, field);
      w.cheats.godMode = true;
      w.waves.jumpTo(wave);
      const events = run(w, 6);
      expect(
        events.some((e) => e.type === 'spawn' && e.kind === kind),
        kind,
      ).toBe(true);
    }
  });
});

describe('the way through the rooms', () => {
  const store = ROOMS.get('mine-powder-store');
  if (!store) throw new Error('room is missing');
  const storeField = new RoomField(store);

  /** Clears waves without fighting until the predicate holds. */
  const clear = (w: World, until: (e: SimEvent) => boolean): SimEvent | undefined => {
    for (let i = 0; i < 60 * 240; i++) {
      w.enemies.length = 0;
      w.step(idleInput());
      const found = w.drainEvents().find(until);
      if (found) return found;
    }
    return undefined;
  };

  it('opens after every fourth wave, gives a potion and waits for the player', () => {
    const w = new World(5, RAIL_HUB, field);
    w.waves.route = [RAIL_HUB.id, store.id];
    const potions = w.player.potions;
    const done = clear(w, (e) => e.type === 'roomDone');
    expect(done).toEqual({ type: 'roomDone', next: 'mine-powder-store' });
    expect(w.waves.wave).toBe(WAVES.perRoom);
    expect(w.player.potions).toBe(potions + 1);
    run(w, 5);
    expect(w.waves.wave).toBe(WAVES.perRoom);

    w.enterRoom(store, storeField);
    expect([w.player.x, w.player.z]).toEqual([...store.start]);
    expect(w.hazards.kegs).toHaveLength(store.traps?.kegs?.length ?? 0);
    run(w, WAVES.arriveDelay + 0.1);
    expect(w.waves.wave).toBe(WAVES.perRoom + 1);
  });

  it('leaves nothing dangerous behind, but no potion either', () => {
    const w = emptyWorld();
    w.spawn('rat', 3, 3);
    w.bombs.drop(w, 1, 1);
    w.dropPotion(-6, -1);
    const potions = w.player.potions;
    w.enterRoom(store, storeField);
    expect([w.enemies.length, w.bombs.list.length, w.pickups.length]).toEqual([0, 0, 0]);
    expect(w.player.potions).toBe(potions + 1);
  });
});
