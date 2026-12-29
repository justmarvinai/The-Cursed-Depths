import { describe, expect, it } from 'vitest';
import { CHAMPION, CHAMPIONS, type ChampionId } from '../../src/content/champions.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { BLAST, CRACK_LINE } from '../../src/content/hazards.ts';
import { LEVEL } from '../../src/content/levels/numbers.ts';
import { SPILL } from '../../src/content/parts.ts';
import { HORDE } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { LONGSWORD } from '../../src/content/weapons.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { Pack } from '../../src/sim/realm/packs.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { emptyWorld, run } from './helpers.ts';
import { cavesOf, reach } from './levelChecks.ts';

const has = (events: readonly SimEvent[], type: SimEvent['type']): boolean =>
  events.some((e) => e.type === type);

/** Ready to attack at once. */
const eager = (w: World, kind: Enemy['def']['kind'], dz: number): Enemy => {
  const e = w.spawn(kind, w.player.x, w.player.z + dz);
  e.state = 'approach';
  e.cooldown = 0;
  e.facing = Math.PI;
  return e;
};

describe('fuse rat', () => {
  it('goes off next to the player and dies with it', () => {
    const w = emptyWorld();
    const rat = eager(w, 'fuseRat', 1.4);
    const events = run(w, 2.5);
    expect(has(events, 'blast')).toBe(true);
    expect(rat.state === 'dead' || !w.enemies.includes(rat)).toBe(true);
    expect(w.player.health).toBeLessThan(w.player.maxHealth);
  });

  it('leaves its bundle among its friends when it is killed in time', () => {
    const w = emptyWorld();
    w.player.place(0, -4);
    const rat = w.spawn('fuseRat', 0, 3);
    const friend = w.spawn('miner', 0.8, 3);
    rat.state = friend.state = 'approach';
    rat.cooldown = friend.cooldown = 99;
    rat.takeHit(w, 999, false, LONGSWORD.combo[0], 0);
    let blast = false;
    for (let i = 0; i < 150; i++) {
      // It would walk on to the player otherwise.
      friend.x = friend.px = 0.8;
      friend.z = friend.pz = 3;
      blast ||= has(run(w, 1 / 60), 'blast');
    }
    expect(blast).toBe(true);
    expect(friend.health).toBeLessThan(friend.maxHealth);
    expect(BLAST.dynamite.radius).toBeGreaterThan(1);
  });
});

describe('driller', () => {
  it('runs through whoever stays in front of it', () => {
    const w = emptyWorld();
    eager(w, 'driller', 5.5);
    const events = run(w, 2.6);
    expect(events.some((e) => e.type === 'strike' && e.attack === 'drillRun')).toBe(true);
    expect(w.player.health).toBeLessThan(w.player.maxHealth);
  });

  it('is stunned for a long moment when it meets a wall', () => {
    const w = emptyWorld();
    w.cheats.godMode = true;
    const e = eager(w, 'driller', 5.5);
    let stunned = 0;
    for (let i = 0; i < 60 * 4 && stunned === 0; i++) {
      // Steps aside at the last moment. The room ends behind the player.
      if (e.state === 'windup' && e.t > e.windup * 0.8) w.player.place(3.5, w.player.z);
      if (e.state === 'windup' && e.t > e.windup * 0.8) e.z = e.pz = -4;
      run(w, 1 / 60);
      if (e.state === 'stagger') stunned = e.staggerFor;
    }
    expect(stunned).toBeGreaterThan(1.2);
  });
});

describe('dowser', () => {
  it('lets the ground break open in a line that a step to the side avoids', () => {
    const hurtAt = (aside: number): number => {
      const w = emptyWorld();
      eager(w, 'dowser', 6);
      let moved = false;
      for (let i = 0; i < 60 * 2.4; i++) {
        const events = run(w, 1 / 60);
        if (!moved && has(events, 'strike')) {
          w.player.place(w.player.x + aside, w.player.z);
          moved = true;
        }
      }
      return w.player.maxHealth - w.player.health;
    };
    expect(hurtAt(0)).toBeGreaterThan(0);
    expect(hurtAt(CRACK_LINE.half + 0.8)).toBe(0);
  });
});

describe('shard crawler', () => {
  it('lands where the ring was, not where the player is now', () => {
    const w = emptyWorld();
    const e = eager(w, 'crawler', 5);
    let goal = { x: 0, z: 0 };
    for (let i = 0; i < 60 * 3; i++) {
      const events = run(w, 1 / 60);
      if (has(events, 'strike')) {
        goal = { ...e.goal };
        w.player.place(w.player.x + 3.5, w.player.z);
      }
      if (has(events, 'land')) break;
    }
    expect(Math.hypot(e.x - goal.x, e.z - goal.z)).toBeLessThan(0.3);
    expect(w.player.health).toBe(w.player.maxHealth);
    expect(e.state).toBe('recover');
  });
});

/** The levels in which the brakeman, Grettle and the crowds at the crystals live. */
const crossing = openLevel(5, 1, 5);
const hub = openLevel(5, 1, 2);
const crystals = openLevel(5, 1, 9);
const open = (to = crossing, seed = 5): World => new World(seed, to.map, to.field, newRun(seed, false, to));

describe('hordes', () => {
  it('climb out of the ground when many have fallen', () => {
    const w = open(crystals);
    w.cheats.godMode = true;
    // The largest group of the level
    const pack = [...(w.realm?.packs ?? [])].sort((a, b) => b.members.length - a.members.length)[0];
    w.player.place(pack.spot.x, pack.spot.z + 1);
    run(w, 1);
    const standing = pack.members.filter((m) => m.body).length;
    expect(standing).toBe(Math.min(HORDE.standing, pack.members.length));
    const waiting = pack.reserve;
    expect(waiting).toBeGreaterThan(1);
    let fell = 0;
    for (const m of pack.members)
      if (m.body && fell < standing * 0.6) {
        m.body.takeHit(w, 1e5, false, LONGSWORD.combo[0], 0);
        fell++;
      }
    const events = run(w, HORDE.gap + 1);
    expect(has(events, 'spawn')).toBe(true);
    expect(pack.reserve).toBeLessThan(waiting);
    let most = 0;
    for (let i = 0; i < 20; i++) {
      run(w, 0.5);
      most = Math.max(most, w.enemies.filter((e) => e.engaged && e.home?.pack === pack.spot.id).length);
    }
    expect(most).toBeLessThanOrEqual(HORDE.most);
  });

  it('are bigger further down', () => {
    const spot = { id: 'p', x: 0, z: 0, radius: 4, budget: 12, kinds: ['miner', 'rat', 'guard'] } as const;
    const size = (layer: number, depth: number): number => {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) sum += new Pack(spot, layer, depth, seed, 0).members.length;
      return sum / 40;
    };
    expect(size(1, 1)).toBeGreaterThan(4);
    expect(size(1, 9)).toBeGreaterThan(size(1, 1));
    expect(size(5, 9)).toBeGreaterThan(size(1, 9));
  });
});

// Feedback after 0.11.2: "add more enemies. bigger groups and more scattered around".
describe('those who came later', () => {
  it.each([1, 2, 3, 4, 5])('stand between all others, so nobody walks far alone in layer %i', (layer) => {
    // Whoever follows the way of a special level meets somebody in every hall anyway.
    for (const n of cavesOf(layer).filter((c) => c < 10)) {
      const to = openLevel(3, layer, n);
      const { realm, map, field } = to;
      const calm = [{ x: map.start[0], z: map.start[1] }, ...realm.camps, ...realm.traders];
      const walk = reach(to, map.start);
      let [all, alone] = [0, 0];
      for (let x = map.bounds[0]; x < map.bounds[2]; x += 2)
        for (let z = map.bounds[1]; z < map.bounds[3]; z += 2) {
          if (field.wallDistance(x, z) < 1.8 || !walk({ x, z }, 0.6)) continue;
          if (calm.some((c) => Math.hypot(c.x - x, c.z - z) < LEVEL.prowlers.calm + 1)) continue;
          all++;
          const near = Math.min(
            ...[...realm.packs, ...realm.ambushes].map((p) => Math.hypot(p.x - x, p.z - z)),
          );
          if (near > LEVEL.prowlers.reach + 1) alone++;
        }
      expect(all).toBeGreaterThan(100);
      expect(alone / all, `${layer}.${n}`).toBeLessThan(0.06);
    }
  });

  it('come after everybody else, so an old saved game finds its groups where they were', () => {
    for (const layer of [1, 2, 3, 4, 5]) {
      const { packs } = openLevel(
        3,
        layer,
        cavesOf(layer)
          .filter((c) => c < 10)
          .at(-1) ?? 1,
      ).realm;
      const late = packs.filter((p) => p.id.includes('-prowl'));
      expect(late.length, `${layer}`).toBeGreaterThan(2);
      expect(packs.slice(-late.length)).toEqual(late);
      // Whoever has beaten them once has done it for good, or every rest would fill the whole level again.
      expect(late.every((p) => p.small)).toBe(true);
    }
  });

  it('fight for themselves: they call no other group, and no other group calls them', () => {
    // Two enemies side by side who have not seen the hero. One of them does.
    const joins = (one: boolean, other: boolean, same = false): boolean => {
      const w = emptyWorld();
      w.player.place(0, 9);
      const [a, b] = [one, other].map((small, i) => {
        const home = { pack: same ? 'one' : `${i}`, x: i, z: 0, radius: 2, small };
        return w.spawn('miner', i, 0, { home });
      });
      expect([a.state, b.state]).toEqual(['idle', 'idle']);
      a.mind?.wake(w, a);
      expect(a.state).toBe('alert');
      return b.state === 'alert';
    };
    expect(joins(false, false)).toBe(true);
    expect(joins(true, false)).toBe(false);
    expect(joins(false, true)).toBe(false);
    expect(joins(true, true)).toBe(false);
    // Within the group everybody helps.
    expect(joins(true, true, true)).toBe(true);
  });

  it('leave the last way to a boss and the handmade scenes alone', () => {
    for (const layer of [1, 3, 5])
      expect(openLevel(3, layer, 10).realm.packs.some((p) => p.id.includes('-prowl'))).toBe(false);
  });
});

describe('champions', () => {
  const lair = (w: World, id: ChampionId) => {
    const pack = w.realm?.packs.find((p) => p.spot.champion === id);
    if (!pack) throw new Error(`${id} lives nowhere`);
    return pack;
  };

  it('live in one place each, with a name and a title', () => {
    const homes = PLANS.flatMap((l) => l.plans).flatMap((p) =>
      (p.packs ?? []).flatMap((o) => o.champion ?? []),
    );
    expect(new Set(homes).size).toBe(homes.length);
    for (const id of homes) {
      expect(TEXT.champion[id].name.length).toBeGreaterThan(3);
      expect(TEXT.champion[id].title.length).toBeGreaterThan(3);
      const def = CHAMPIONS[id];
      const { health, core } = ENEMIES[def.kind];
      // A shell counts as well.
      expect((def.health * health) / (core?.shell ?? 1)).toBeGreaterThan(200);
    }
    expect([...homes].sort()).toEqual(Object.keys(CHAMPIONS).sort());
  });

  it('call for help twice, leave cores and never come back', () => {
    const w = open();
    w.cheats.godMode = true;
    const pack = lair(w, 'brakeman');
    w.player.place(pack.spot.x, pack.spot.z + 1.5);
    run(w, 1);
    const boss = w.enemies.find((e) => e.elite?.champion === 'brakeman');
    if (!boss) throw new Error('not at home');
    expect(boss.elite?.modifiers).toEqual(CHAMPIONS.brakeman.modifiers);
    const calls: number[] = [];
    for (const share of CHAMPION.calls) {
      boss.health = boss.maxHealth * share - 1;
      calls.push(run(w, 0.3).filter((e) => e.type === 'call').length);
    }
    expect(calls).toEqual([1, 1]);
    boss.takeHit(w, 1e5, false, LONGSWORD.combo[0], 0);
    const events = run(w, 0.1);
    expect(events.some((e) => e.type === 'champion' && e.champion === 'brakeman')).toBe(true);
    const cores = events.filter((e) => e.type === 'coins' && e.kind === 'core');
    expect(cores).toHaveLength(SPILL.champion.cores);

    const saved = w.realm?.snapshot(w);
    expect(saved?.champions).toEqual(['brakeman']);
    const again = new World(5, crossing.map, crossing.field, saved);
    expect(again.realm?.goals.beaten).toBe(1);
    expect(lair(again, 'brakeman').members.some((m) => m.champion && m.alive)).toBe(false);
    expect(lair(again, 'brakeman').survivors.length).toBeGreaterThan(0);
  });

  it.each([1, 2, 3, 4, 5])('strong ones of layer %i call only small enemies as well', (layer) => {
    for (const level of [5, 8]) {
      const { map, field } = openLevel(1, layer, level);
      const w = new World(1, map, field);
      w.cheats.godMode = true;
      for (const pack of w.realm?.packs ?? []) {
        if (!pack.guard) continue;
        w.player.place(pack.spot.x, pack.spot.z);
        run(w, 0.1);
        for (const m of pack.members) if (!m.guard) m.alive = false;
        const leader = pack.members.find((m) => m.guard)?.body;
        if (!leader) continue;
        for (const share of CHAMPION.calls) {
          leader.health = leader.maxHealth * share - 1;
          run(w, 0.1);
        }
        const called = pack.members.filter((m) => m.called);
        expect(called.length, pack.spot.id).toBeGreaterThan(0);
        for (const m of called) expect(ENEMIES[m.kind].cost, pack.spot.id).toBeLessThan(CHAMPION.light);
      }
    }
  });

  it.each([1, 2, 3, 4, 5])('heavy ones do not become more in a crowd, layer %i', (layer) => {
    for (const seed of [1, 2, 3]) {
      const { map, field } = openLevel(seed, layer, 9);
      const w = new World(seed, map, field);
      for (const { members, spot } of w.realm?.packs ?? []) {
        const count = new Map<string, number>();
        for (const { kind } of members) count.set(kind, (count.get(kind) ?? 0) + 1);
        for (const { kind } of members) {
          const { cost, most } = ENEMIES[kind];
          if (cost >= HORDE.heavy) expect(count.get(kind), `${spot.id} ${kind}`).toBeLessThanOrEqual(most);
        }
      }
    }
  });

  it('only call small enemies, who leave again when the player walks away', () => {
    for (const spot of PLANS.flatMap((l) => l.plans).flatMap((p) => p.packs ?? []))
      if (spot.champion)
        expect(
          spot.kinds.some((k) => ENEMIES[k].cost < CHAMPION.light && ENEMIES[k].role !== 'support'),
          spot.id,
        ).toBe(true);
    const w = open(hub);
    w.cheats.godMode = true;
    const pack = lair(w, 'grettle');
    const { length } = pack.members;
    for (let visit = 0; visit < 3; visit++) {
      w.player.place(pack.spot.x, pack.spot.z + 1.5);
      run(w, 1);
      const boss = w.enemies.find((e) => e.elite?.champion === 'grettle');
      if (!boss) throw new Error('not at home');
      for (const m of pack.members) if (!m.champion) m.alive = false;
      boss.health = boss.maxHealth * CHAMPION.calls[0] - 1;
      run(w, 0.3);
      expect(pack.members.length).toBeGreaterThan(length);
      w.player.place(hub.map.start[0], hub.map.start[1]);
      run(w, 14);
      expect(pack.awake).toBe(false);
      expect(pack.members.length).toBe(length);
    }
  });
});
