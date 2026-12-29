import { describe, expect, it } from 'vitest';
import type { WonderSpot } from '../../src/content/map.ts';
import { STAGE } from '../../src/content/realm.ts';
import { BLESSING, BLESSINGS, CRITTERS, GONG, WELL } from '../../src/content/wonders.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Level } from '../../src/sim/realm/layers.ts';
import { wishPrice } from '../../src/sim/realm/wonders.ts';
import type { World } from '../../src/sim/world.ts';
import { plain, run } from './helpers.ts';
import { cavesOf, enter, level, reach } from './levelChecks.ts';

type Kind = WonderSpot['kind'];
const of = <T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);

/** The first level of a layer that has such a thing. */
function find(kind: Kind, layer = 1): { to: Level; spot: WonderSpot } {
  for (let seed = 3; seed < 6; seed++)
    for (let at = 2; at < 10; at++) {
      const to = level(layer, at, seed);
      const spot = to.realm.wonders.find((w) => w.kind === kind);
      if (spot) return { to, spot };
    }
  throw new Error(`no ${kind}`);
}
/** The hero stands in front of it, and nobody else is there. */
function stand(kind: Kind, layer = 1): { w: World; spot: WonderSpot } {
  const { to, spot } = find(kind, layer);
  const w = enter(to);
  for (const p of w.realm?.packs ?? []) p.restore([]);
  const { x, z, turn } = spot;
  const a = (turn * Math.PI) / 180;
  w.player.place(x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5);
  run(w, 0.1);
  return { w, spot };
}
const strike = (w: World, x: number, z: number): boolean =>
  w.realm?.strike(w, x, z + 1.2, Math.PI, 2, -1, 1, 'light', new Set()) ?? false;

describe('things that answer', () => {
  it.each([1, 2, 3, 4, 5])('stand in every level of layer %i where everybody can reach them', (layer) => {
    for (const at of [1, 5, 9]) {
      const to = level(layer, at, 5);
      const { wonders, critters } = to.realm;
      expect(wonders.length, `level ${at}`).toBeGreaterThan(0);
      expect(critters.length, `animals in level ${at}`).toBeGreaterThan(4);
      const can = reach(to, to.map.start, true);
      for (const s of wonders) {
        expect(can(s, 1.9), `${s.id} in level ${at}`).toBe(true);
      }
      expect(new Set(wonders.map((s) => s.id)).size).toBe(wonders.length);
      for (const [x, z] of critters) {
        expect(to.field.wallDistance(x, z)).toBeGreaterThan(0.3);
        expect(to.field.lavaDistance(x, z)).toBeLessThan(0);
        expect(to.field.chasmDistance(x, z)).toBeLessThan(0);
      }
    }
  });

  it('give each layer an animal of its own', () => {
    const kinds = ['mine', 'frost', 'lava', 'jungle', 'tombs'].map(
      (l) => enter(level(STAGE[l as keyof typeof STAGE], 1, 5)).realm?.critters.kind,
    );
    expect(kinds).toEqual([...CRITTERS]);
  });
});

describe('an altar', () => {
  it('gives its blessing once, and a saved game remembers it', () => {
    const { w, spot } = stand('shrine');
    expect(w.realm?.near).toMatchObject({ use: 'shrine', id: spot.id });
    const events = run(w, 0.1, { interact: true });
    expect(of(events, 'shrine')).toHaveLength(1);
    expect(w.player.blessing.id).toBe(spot.gift);
    expect(w.realm?.near?.use).not.toBe('shrine');
    expect(w.realm?.wonders.done).toEqual([`${spot.id}#0`]);
  });

  it('makes blows harder, feet faster, and stops when the time is over', () => {
    const { w } = stand('shrine');
    const { blessing } = w.player;
    blessing.take(w, 'hammer');
    expect(blessing.damage).toBeCloseTo(1 + BLESSING.hammer.damage);
    blessing.take(w, 'wind');
    expect(blessing.damage).toBe(1);
    expect(blessing.pace).toBeGreaterThan(1);
    expect(blessing.dash).toBeLessThan(1);
    for (const id of BLESSINGS) {
      blessing.take(w, id);
      expect(blessing.left).toBe(BLESSING[id].time);
      blessing.left = 0.3;
      const events = run(w, 0.5);
      expect(
        of(events, 'blessing')
          .map((e) => e.phase)
          .at(-1),
      ).toBe('ends');
      expect(of(run(w, 1), 'blessing')).toEqual([]);
      expect(blessing.id).toBeNull();
    }
  });

  it('turns three blows into nothing, and the fourth one hurts', () => {
    const w = plain(stand('shrine').w);
    const { player: p } = w;
    p.blessing.take(w, 'stone');
    const before = p.health;
    let warded = 0;
    for (let i = 0; i < BLESSING.stone.holds; i++) {
      p.takeHit(w, 20, 0, false);
      expect(p.health).toBe(before);
      warded += of(run(w, 1), 'warded').length;
    }
    expect(warded).toBe(BLESSING.stone.holds);
    p.takeHit(w, 20, 0, false);
    expect(p.health).toBeLessThan(before);
  });

  it('closes wounds', () => {
    const { w } = stand('shrine');
    const { player: p } = w;
    p.health = 5;
    p.blessing.take(w, 'hearth');
    expect(p.health).toBe(p.maxHealth);
    p.health = p.maxHealth / 2;
    run(w, 5);
    expect(p.health / p.maxHealth).toBeCloseTo(0.5 + BLESSING.hearth.heals * 5, 1);
  });
});

describe('a wishing well', () => {
  it('takes no wish without gold', () => {
    const { w } = stand('well');
    w.player.gold = wishPrice(1) - 1;
    const [e] = of(run(w, 0.1, { interact: true }), 'wish');
    expect(e.phase).toBe('poor');
    expect(w.player.gold).toBe(wishPrice(1) - 1);
    expect(w.realm?.wonders.done).toEqual([]);
  });

  it('answers as often as it has wishes, and in the same way in the same game', () => {
    const answers = [0, 1].map(() => {
      const { w, spot } = stand('well');
      w.cheats.godMode = true;
      const wishes: unknown[] = [];
      for (let i = 0; i < WELL.wishes; i++) {
        w.player.gold = 5000;
        w.player.place(spot.x, spot.z + 1.6);
        run(w, 0.1);
        run(w, 0.1, { interact: true });
        expect(w.player.gold).toBe(5000 - wishPrice(1));
        const events = run(w, WELL.falls + 0.2);
        const [answer] = of(events, 'wish');
        expect(answer.phase).toBe('answers');
        wishes.push(answer.wish);
      }
      expect(w.realm?.wonders.done).toHaveLength(WELL.wishes);
      expect(w.realm?.near?.use).not.toBe('well');
      return wishes;
    });
    expect(answers[0]).toEqual(answers[1]);
  });

  it('gives back what it may give, and wakes what sleeps down there', () => {
    const seen = new Set<string>();
    const { to, spot } = find('well');
    for (let seed = 1; seed < 60 && seen.size < 6; seed++) {
      const realm = { ...to.realm, wonders: [{ ...spot, id: `well-${seed}` }] };
      const w = enter({ ...to, realm, map: { ...to.map, realm } });
      for (const p of w.realm?.packs ?? []) p.restore([]);
      w.cheats.godMode = true;
      const { player: p } = w;
      p.place(spot.x, spot.z + 1.6);
      p.gold = 1000;
      p.health = 30;
      run(w, 0.1);
      const pay = run(w, 0.1, { interact: true });
      const [answer] = of([...pay, ...run(w, WELL.falls + 0.2)], 'wish').slice(-1);
      const wish = answer.wish ?? '';
      if (seen.has(wish)) continue;
      seen.add(wish);
      if (wish === 'gems') expect(p.shards).toBe(answer.amount);
      if (wish === 'heals') expect(p.health).toBe(p.maxHealth);
      if (wish === 'blesses') expect(p.blessing.id).not.toBeNull();
      if (wish === 'gold') {
        run(w, 3);
        expect(p.gold).toBeGreaterThan(1000);
      }
      if (wish === 'guests') {
        run(w, 2.5);
        expect(w.enemies.length).toBeGreaterThan(0);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(WELL.odds).sort());
  });
});

describe('a gong', () => {
  it('dazes everybody close by and wakes the others, but not twice in a row', () => {
    const { to, spot } = find('gong');
    const w = enter(to);
    w.cheats.godMode = true;
    const { x, z } = spot;
    w.player.place(x, z + 1.4);
    run(w, 0.1);
    w.enemies.length = 0;
    const near = w.spawn('miner', x + 3, z);
    run(w, 2);
    near.x = x + 3;
    expect(strike(w, x, z)).toBe(true);
    const [first] = of(run(w, 0.05), 'gong');
    expect(first.loud).toBe(true);
    expect(near.state).toBe('stagger');
    for (const p of w.realm?.packs ?? [])
      if (Math.hypot(p.spot.x - x, p.spot.z - z) < GONG.wakes) expect(p.awake, p.spot.id).toBe(true);
    strike(w, x, z);
    expect(of(run(w, 0.05), 'gong')[0].loud).toBe(false);
    run(w, GONG.rests);
    strike(w, x, z);
    expect(of(run(w, 0.05), 'gong')[0].loud).toBe(true);
  });
});

describe('crystals', () => {
  it('sing in every layer, and others answer, quieter each time', { timeout: 40_000 }, () => {
    for (const layer of [1, 2, 3, 4, 5]) {
      const w = enter(level(layer, cavesOf(layer)[1], 5));
      w.cheats.godMode = true;
      const list = w.realm?.chimes.list ?? [];
      expect(list.length, `layer ${layer}`).toBeGreaterThan(5);
      const [first] = [...list].sort((a, b) => crowd(b) - crowd(a));
      function crowd(c: (typeof list)[number]): number {
        return list.filter((o) => Math.hypot(o.x - c.x, o.z - c.z) < 9).length;
      }
      w.player.place(first.x, first.z + 1.2);
      expect(strike(w, first.x, first.z)).toBe(true);
      const songs = of(run(w, 4), 'chime');
      const answers = songs.filter((s) => s.loud < 1);
      expect(answers.length, `answers in layer ${layer}`).toBeGreaterThan(0);
      expect(songs[0].loud).toBe(1);
      // They fall silent again.
      expect(of(run(w, 3), 'chime')).toHaveLength(0);
    }
  });
});

describe('small animals', () => {
  it.each([1, 2, 3, 4, 5])('of layer %i run away and hide, and never into a rock', (layer) => {
    const w = enter(level(layer, 3, 5));
    for (const p of w.realm?.packs ?? []) p.restore([]);
    w.cheats.godMode = true;
    const { list } = w.realm?.critters ?? { list: [] };
    const [c] = list;
    w.player.place(c.x, c.z);
    const events = run(w, 0.5);
    expect(of(events, 'critter').length).toBeGreaterThan(0);
    expect(c.mood === 'flees' || c.mood === 'hidden').toBe(true);
    run(w, 3);
    expect(c.mood).toBe('hidden');
    expect(c.out).toBe(0);
    for (const o of list) expect(w.field.wallDistance(o.x, o.z)).toBeGreaterThan(0);
  });
});
