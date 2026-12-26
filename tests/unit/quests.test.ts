import { describe, expect, it, vi } from 'vitest';
import { Lessons } from '../../src/app/lessons.ts';
import { CAVES, deal } from '../../src/content/quests/deal.ts';
import { HOLD, LAMPS, LEAD, MELODY, QUEST, THIEF, WAGER } from '../../src/content/quests/rules.ts';
import { readingTime, TALES } from '../../src/content/quests/tales.ts';
import { HOW, STORIES } from '../../src/content/text/stories.ts';
import { TALE_TEXT } from '../../src/content/text/tales.ts';
import { cleanQuests } from '../../src/save/quests.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { LampsQuest, PartsQuest, PickaxeQuest } from '../../src/sim/quests/finds.ts';
import type { MelodyQuest, WagerQuest } from '../../src/sim/quests/games.ts';
import type { ThiefQuest } from '../../src/sim/quests/thief.ts';
import type { HoldQuest, LeadQuest } from '../../src/sim/quests/walks.ts';
import { findWay } from '../../src/sim/quests/way.ts';
import { openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { memory, run } from './helpers.ts';
import { BLOW, Errand, levelOf, taleFor } from './questLevels.ts';

const phases = (events: SimEvent[]): string[] =>
  events.filter((e): e is Extract<SimEvent, { type: 'quest' }> => e.type === 'quest').map((e) => e.phase);
/** The longest that anybody needs to read all of their thanks. */
const patience = (tale: string): number =>
  TALE_TEXT[tale].thanks.reduce((s, line) => s + readingTime(line), QUEST.breath + 0.5);

/** What is told at the end without any key, and what the hero gets for it. */
function thanks(e: Errand): void {
  const { gold, shards } = e.w.player;
  const { xp, charLevel } = e.w.player.growth;
  expect(e.q.ready).toBe(true);
  e.w.dismiss(() => true);
  if (['pickaxe', 'letter'].includes(e.q.tale.kind)) e.visit();
  const words = run(e.w, patience(e.tale));
  const told = words.flatMap((o) => (o.type === 'tell' ? [`${o.list}${o.line}`] : []));
  // The first line may have been said while the test was still counting.
  const all = TALE_TEXT[e.tale].thanks.map((_, i) => `thanks${i}`);
  expect(told.length).toBeGreaterThan(all.length - 2);
  expect(told).toEqual(all.slice(all.length - told.length));
  expect(phases(words).at(-1)).toBe('done');
  expect(e.q.record.phase).toBe('done');
  // Nothing stays on the screen.
  const types = words.map((o) => o.type);
  expect(types.lastIndexOf('talkEnd')).toBeGreaterThan(types.lastIndexOf('tell'));
  expect(e.q.talks).toBe(false);
  expect(e.w.realm?.errands.open.some((o) => o.tale === e.tale)).toBe(false);
  expect(e.w.realm?.errands.log.find((o) => o.tale === e.tale)?.done).toBe(true);
  const p = e.w.player;
  expect(p.gold + (e.w.realm?.coins.length ?? 0) + p.shards).toBeGreaterThan(gold + shards);
  expect(p.growth.charLevel * 1e6 + p.growth.xp).toBeGreaterThan(charLevel * 1e6 + xp);
  run(e.w, QUEST.goes);
  if (!e.q.tale.alive) {
    expect(e.q.soul).toBeNull();
    return;
  }
  // Whoever is alive stays, and still talks.
  const events = e.hear();
  expect(events.some((o) => o.type === 'tell' && o.list === 'after')).toBe(true);
  expect(phases(events)).toEqual([]);
}

describe('the tales', () => {
  it('have words for everything that they need', () => {
    for (const t of TALES) {
      const text = TALE_TEXT[t.id];
      expect(text, t.id).toBeTruthy();
      expect(text.name && text.role && text.wait && text.task, t.id).toBeTruthy();
      expect(text.thanks.length, t.id).toBeGreaterThan(0);
      if (t.alive) expect(text.after, t.id).toBeTruthy();
      if (t.kind !== 'thief') expect(text.ask.length, t.id).toBeGreaterThan(1);
      if (t.kind === 'letter') expect(text.other, t.id).toBeTruthy();
      if (['search', 'parts', 'melody', 'pickaxe'].includes(t.kind)) expect(text.thing, t.id).toBeTruthy();
    }
    // Only the thief comes again and again.
    const others = TALES.filter((t) => t.kind !== 'thief');
    expect(new Set(others.map((t) => TALE_TEXT[t.id].task)).size).toBe(others.length);
  });

  it('are different in every layer, and every level of every game has at most three', () => {
    for (const layer of [1, 2, 3, 4, 5]) {
      const kinds = new Set(TALES.filter((t) => t.layer === layer).map((t) => t.kind));
      expect(kinds.size).toBeGreaterThan(5);
      for (let seed = 1; seed < 40; seed++) {
        const levels = deal(seed, layer).slice(1);
        const told = new Set(levels.flat().map((e) => e.tale.id));
        expect(told.size).toBe(TALES.filter((t) => t.layer === layer).length);
        expect(Math.max(...levels.map((l) => l.length))).toBeLessThan(4);
        // Whoever has to be led or looked for lives in caves. The others also wait between riddles and bridges.
        expect(levels.filter((l) => l.length === 0).length, `${layer}/${seed}`).toBeLessThan(4);
        levels.forEach((l, i) => {
          const roaming = l.some((e) => /pickaxe|lead|lamps|thief|search/.test(e.tale.kind));
          if (roaming) expect(CAVES[layer], `${layer}.${i + 1}`).toContain(i + 1);
        });
        for (const l of levels) expect(new Set(l.map((e) => e.tale.id)).size).toBe(l.length);
        for (const t of ['letter', 'parts'] as const) {
          const at = levels.flatMap((l, n) => l.filter((e) => e.tale.kind === t).map((e) => [e.part, n]));
          for (const [part, n] of at)
            for (const [other, m] of at) if (part < other) expect(n).toBeLessThan(m);
        }
      }
      expect(deal(5, layer)).toEqual(deal(5, layer));
    }
    expect(deal(1, 1)[1].map((e) => e.tale.id)).toEqual(['runa']);
  });

  it('know which levels are caves', () => {
    for (const { layer, courses, plans } of PLANS)
      if (plans.length > 1)
        expect(CAVES[layer]).toEqual(plans.flatMap((p, i) => (p.bosses || courses?.[i + 1] ? [] : [i + 1])));
  });

  it('survive a saved game that somebody has played with', () => {
    expect(cleanQuests('nonsense')).toEqual({});
    expect(cleanQuests({ nobody: { phase: 'open' }, runa: { phase: 'won' } })).toEqual({});
    expect(
      cleanQuests({
        button: { phase: 'open', got: [0, 0, 2, 'x', 99], gold: -4, potions: 3, item: { id: 1 } },
      }),
    ).toEqual({ button: { phase: 'open', got: [0, 2], potions: 3 } });
  });
});

describe('the pickaxe of Runa', () => {
  const e = new Errand('runa', 0, {}, false);
  const q = e.q as PickaxeQuest;
  const { w } = e;

  it('hangs on the back of somebody strong, far away from her', () => {
    const near = (w.realm?.packs ?? []).filter(
      (p) => Math.hypot(p.spot.x - q.spot.x, p.spot.z - q.spot.z) < 14,
    );
    for (const p of near) p.restore([]);
    w.dismiss(() => true);
    expect(phases(e.hear())).toEqual(['begins']);
    const [x, z] = q.spot.points[0];
    const pack = w.realm?.packs.find((p) => p.spot.x === x && p.spot.z === z);
    expect(pack?.strong).toBe(true);
    expect(Math.hypot(x - q.spot.x, z - q.spot.z)).toBeGreaterThan(12);
    e.stand(x + 3, z);
    run(w, 1);
    expect(q.carrier?.strong).toBe(true);
    expect(w.realm?.errands.open).toHaveLength(1);
  });

  it('hangs on somebody with hands, in every game', () => {
    expect(q.carrier?.def.kind).toBe('miner');
    for (const seed of [2, 5, 7, 11, 19]) {
      const { realm } = openLevel(seed, 1, 1);
      const [x, z] = realm.quests.find((s) => s.tale === 'runa')?.points[0] ?? [0, 0];
      const pack = realm.packs.find((p) => p.x === x && p.z === z);
      expect(pack, `${seed}`).toMatchObject({ guard: true, bearer: 'miner' });
    }
  });

  it('falls when he falls, and belongs to the hero once she has had it back', () => {
    expect(w.player.pick).toBe(false);
    const { carrier } = q;
    // Some of the strong ones have a shield around them.
    for (let i = 0; i < 4; i++) {
      carrier?.takeHit(w, 1e6, false, BLOW, 0, 'player');
      run(w, 0.2);
    }
    for (const p of w.realm?.packs ?? []) p.restore([]);
    w.dismiss(() => true);
    expect(q.lies).not.toBeNull();
    e.stand(q.lies?.x ?? 0, (q.lies?.z ?? 0) + 1);
    e.use();
    expect(q.borrowed).toBe(true);
    expect(w.player.pick).toBe(false);
    e.hear();
    expect(w.player.pick).toBe(true);
    // She is alive, so she stays.
    run(w, 5);
    expect(q.soul).not.toBeNull();
  });

  it('gets the first gems out of the rock, right beside her', () => {
    const vein = w.realm?.veins.list.find((v) => v.spot.first);
    if (!vein) throw new Error('No vein');
    expect(Math.hypot(vein.spot.x - q.spot.x, vein.spot.z - q.spot.z)).toBeLessThan(8);
    const a = (vein.spot.turn * Math.PI) / 180;
    e.stand(vein.spot.x + Math.sin(a) * 1.1, vein.spot.z + Math.cos(a) * 1.1);
    e.use();
    expect(w.player.state).toBe('dig');
    run(w, 2.2);
    expect(vein.left).toBe(0);
    expect(w.player.state).toBe('free');
    expect(w.player.shards).toBeGreaterThan(3);
    const saved = w.realm?.snapshot(w);
    expect(saved?.pick).toBe(true);
    expect(saved?.ores).toContain(vein.spot.id);
    expect(saved?.quests.runa.phase).toBe('done');
  });
});

describe('a gem without a pickaxe', () => {
  it('stays in the rock', () => {
    const e = new Errand('runa');
    const { w } = e;
    const vein = w.realm?.veins.list[0];
    if (!vein) throw new Error('No vein');
    const a = (vein.spot.turn * Math.PI) / 180;
    e.stand(vein.spot.x + Math.sin(a) * 1.1, vein.spot.z + Math.cos(a) * 1.1);
    const events = e.use();
    expect(w.player.state).toBe('free');
    expect(events.some((o) => o.type === 'ore' && o.phase === 'needs')).toBe(true);
    expect(vein.left).toBe(3);
  });
});

describe('somebody who wants to go to the fire', () => {
  it('walks in the footsteps of the hero, hides from enemies, and is hunted twice', () => {
    const e = new Errand(taleFor('lead'));
    const q = e.q as LeadQuest;
    const { w } = e;
    e.hear();
    const [x, z] = q.spot.points[0];
    const way = findWay(w.field, w.player, { x, z });
    expect(way).not.toBeNull();
    const arrived = (): boolean => w.realm?.errands.open[0]?.next === 'light';
    let hunted = 0;
    let afraid = 0;
    let steps = 0;
    for (const at of way ?? []) {
      while (Math.hypot(at.x - w.player.x, at.z - w.player.z) > 0.5 && steps++ < 9000) {
        const d = Math.hypot(at.x - w.player.x, at.z - w.player.z);
        const far = q.soul ? Math.hypot(q.soul.x - w.player.x, q.soul.z - w.player.z) : 0;
        // Whoever leads somebody looks back now and then.
        const go = far < 6 ? 1 : 0;
        w.step(e.still({ moveX: ((at.x - w.player.x) / d) * go, moveZ: ((at.z - w.player.z) / d) * go }));
        for (const o of w.drainEvents()) {
          if (o.type === 'quest' && o.phase === 'hunted') hunted++;
          if (o.type === 'soulFeels' && o.afraid) afraid++;
        }
        if (steps % 90 === 0) e.beat();
        if (arrived()) break;
      }
      if (arrived()) break;
    }
    // Cold ashes warm nobody.
    expect(q.ready).toBe(false);
    expect(w.realm?.errands.open[0].next).toBe('light');
    w.dismiss(() => true);
    e.stand(x, z + 1.6);
    expect(e.use().some((o) => o.type === 'camp')).toBe(true);
    run(w, 0.2);
    expect(q.ready).toBe(true);
    expect(hunted).toBeGreaterThan(0);
    expect(hunted).toBeLessThanOrEqual(LEAD.hunts.length);
    expect(afraid).toBeGreaterThan(0);
    expect(Math.hypot((q.soul?.x ?? 0) - x, (q.soul?.z ?? 0) - z)).toBeLessThan(LEAD.home + 0.2);
    thanks(e);
  });
});

describe('something that needs time', () => {
  it('is kept alive inside the light, and lost outside', () => {
    const e = new Errand(taleFor('hold'));
    const q = e.q as HoldQuest;
    const { w } = e;
    e.hear();
    expect(q.running).toBe(true);
    let waves = 0;
    let came = 0;
    for (let i = 0; i < 200 && q.running; i++) {
      e.stand(q.spot.x - 0.4, q.spot.z + 1);
      for (const o of run(w, 0.5)) if (o.type === 'hold' && o.phase === 'wave') waves++;
      came = Math.max(came, w.enemies.length);
      if (i % 5 === 0) e.beat();
    }
    // The first one comes at once.
    expect(waves).toBeGreaterThanOrEqual(HOLD.waves.length - 1);
    expect(came).toBeGreaterThan(1);
    expect(w.enemies.filter((o) => o.state !== 'dead')).toHaveLength(0);
    thanks(e);
  });

  it('can be tried again, but nobody grows rich from trying', () => {
    const e = new Errand(taleFor('hold'));
    const q = e.q as HoldQuest;
    e.hear();
    e.stand(q.spot.x - 0.4, q.spot.z + 1);
    run(e.w, 3);
    const { points } = e.w.realm?.camps[0] ? { points: e.w.realm.camps[0].spot } : { points: q.spot };
    e.stand(points.x, points.z + 2);
    run(e.w, HOLD.lost + 1);
    expect(q.running).toBe(false);
    expect(q.meter).toBe(0);
    expect(q.record.phase).toBe('open');
    e.hear();
    expect(q.running).toBe(true);
    e.stand(q.spot.x - 0.4, q.spot.z + 1);
    run(e.w, 3);
    expect(e.w.enemies.length).toBeGreaterThan(0);
    expect(e.w.enemies.filter((o) => o.state !== 'dead').every((o) => o.raised)).toBe(true);
  });
});

describe('lost things', () => {
  it('are found one after another, and whoever has lost them comes to the last one', () => {
    const e = new Errand(taleFor('search'));
    const { q, w } = e;
    e.hear();
    expect(w.realm?.errands.open[0]).toMatchObject({ done: 0, all: 3 });
    let hums = 0;
    q.spot.points.forEach(([x, z], i) => {
      e.stand(x, z);
      for (const o of run(w, 2)) if (o.type === 'thing' && o.phase === 'hums') hums++;
      e.use();
      expect(q.record.got).toHaveLength(i + 1);
    });
    expect(hums).toBeGreaterThan(2);
    run(w, 1);
    const last = w.player;
    expect(Math.hypot((q.soul?.x ?? 99) - last.x, (q.soul?.z ?? 99) - last.z)).toBeLessThan(4);
    thanks(e);
  });
});

describe('words on the screen', () => {
  const found = (): Errand => {
    const e = new Errand(taleFor('search'));
    e.hear();
    for (const [x, z] of e.q.spot.points) {
      e.stand(x, z);
      e.use();
    }
    return e;
  };
  const ends = (events: SimEvent[]): boolean => events.some((o) => o.type === 'talkEnd');

  it('disappear when there was time to read them', () => {
    const e = new Errand(taleFor('search'));
    e.visit();
    e.use();
    // The story goes on when the hero wants it to.
    expect(ends(run(e.w, 20))).toBe(false);
    expect(e.q.talks).toBe(true);
    e.hear();
    expect(ends(run(e.w, 12))).toBe(true);
    // Somebody who has nothing to give yet
    const early = new Errand(taleFor('letter'), 1);
    early.hear();
    expect(ends(run(early.w, 12))).toBe(true);
  });

  it('begin again if the hero walks away in the middle of a story', () => {
    const e = new Errand(taleFor('search'));
    e.visit();
    e.use();
    const { x, z } = e.w.player;
    e.stand(e.q.spot.points[0][0], e.q.spot.points[0][1]);
    expect(e.q.talks).toBe(false);
    e.stand(x, z);
    expect(e.use().find((o) => o.type === 'tell')).toMatchObject({ list: 'ask', line: 0 });
  });

  it('do not hold back somebody who has no time to be thanked', () => {
    const e = found();
    for (let i = 0; i < 40 && !e.q.talks; i++) run(e.w, 0.1);
    expect(e.q.talks).toBe(true);
    const [x, z] = e.q.spot.points[0];
    e.w.drainEvents();
    e.w.player.place(x, z);
    const events = run(e.w, 0.2);
    expect(phases(events)).toEqual(['done']);
    expect(ends(events)).toBe(true);
    expect(e.w.realm?.errands.open).toEqual([]);
  });

  // Feedback after 0.11.2: the thanks of the thief came back whenever the quest log was closed.
  it('do not come back after a menu, but a request that is not finished does', () => {
    const e = found();
    const { errands } = e.w.realm ?? {};
    if (!errands) throw new Error('No realm');
    for (let i = 0; i < 40 && !e.q.talks; i++) run(e.w, 0.1);
    const { gold, shards } = e.w.player;
    e.w.drainEvents();
    expect(errands.interrupt(e.w)).toBe(false);
    const events = [...e.w.drainEvents(), ...run(e.w, 12)];
    expect(phases(events)).toEqual(['done']);
    expect(events.some((o) => o.type === 'tell')).toBe(false);
    // The reward is not lost.
    const p = e.w.player;
    expect(p.gold + (e.w.realm?.coins.length ?? 0) + p.shards).toBeGreaterThan(gold + shards);

    const other = new Errand(taleFor('search'));
    other.visit();
    other.use();
    expect(other.w.realm?.errands.interrupt(other.w)).toBe(true);
    expect(other.q.talks).toBe(true);
    // After its last line there is nothing to wait for.
    other.hear();
    expect(other.w.realm?.errands.interrupt(other.w)).toBe(false);
    expect(other.q.open).toBe(true);
  });

  it('wait for the end of a fight, and follow whoever has gone on', () => {
    const e = found();
    const { realm } = e.w;
    if (!realm) throw new Error('No realm');
    const hunted = vi.spyOn(realm, 'threatened').mockReturnValue(true);
    run(e.w, 0.1);
    e.q.leave(e.w);
    const [x, z] = e.q.spot.points[0];
    e.w.player.place(x, z);
    expect(run(e.w, 8).some((o) => o.type === 'tell')).toBe(false);
    hunted.mockRestore();
    expect(run(e.w, QUEST.follows + QUEST.breath + 0.5).some((o) => o.type === 'tell')).toBe(true);
    expect(Math.hypot((e.q.soul?.x ?? 99) - x, (e.q.soul?.z ?? 99) - z)).toBeLessThan(4);
  });
});

describe('the list of all promises', () => {
  it('knows where every one of them leads', () => {
    const letter = taleFor('letter');
    const parts = taleFor('parts');
    const e = new Errand('tobias', 0, {
      button: { phase: 'done', got: [] },
      [letter]: { phase: 'open', got: [] },
      [parts]: { phase: 'open', got: [1] },
    });
    const at = (tale: string) => e.w.realm?.errands.log.find((o) => o.tale === tale);
    expect(at('tobias')).toBeUndefined();
    e.hear();
    expect(at('tobias')).toMatchObject({ done: false, layer: 1, level: levelOf('tobias').level });
    expect(at('button')).toMatchObject({ done: true, level: levelOf('button').level });
    expect(at(letter)).toMatchObject({ done: false, level: levelOf(letter, 1).level });
    // The next piece, not the one that the hero has.
    expect(at(parts)).toMatchObject({
      layer: TALES.find((t) => t.id === parts)?.layer,
      got: 1,
      level: levelOf(parts, 2).level,
    });
    const order = e.w.realm?.errands.log.map((o) => o.layer * 100 + o.level) ?? [];
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('knows what a thief still has', () => {
    const { id } = TALES.find((t) => t.kind === 'thief' && t.layer === 1) ?? TALES[0];
    const e = new Errand('tobias', 0, { [id]: { phase: 'open', got: [], gold: 85 } });
    expect(e.w.realm?.errands.promised).toBe(true);
    expect(e.w.realm?.errands.log).toMatchObject([{ tale: id, taken: { gold: 85 } }]);
    expect(new Errand('tobias').w.realm?.errands.promised).toBe(false);
  });

  it('is explained after the first promise, once nobody speaks any more', () => {
    const e = new Errand('tobias');
    const lessons = new Lessons(memory());
    for (const id of ['camp', 'map', 'attack', 'heavy'] as const) lessons.learn(id);
    const wait = (seconds: number): void => {
      for (let i = 0; i < seconds * 60; i++) lessons.update(e.w, 1 / 60);
    };
    wait(3);
    expect(lessons.now).toBeNull();
    e.hear();
    run(e.w, 12);
    wait(3);
    expect(lessons.now?.id).toBe('quests');
  });

  it('has a story with an ending for everybody, and an explanation for every kind', () => {
    expect(Object.keys(STORIES).sort()).toEqual(TALES.map((t) => t.id).sort());
    for (const { id, kind } of TALES) {
      const { lore, end } = STORIES[id];
      // A page of the quest log has room for about this much.
      expect(lore.length, id).toBeGreaterThan(90);
      expect(lore.length, id).toBeLessThan(330);
      expect(end.length, id).toBeGreaterThan(30);
      expect(end.length, id).toBeLessThan(190);
      expect(HOW[kind].length, kind).toBeGreaterThan(40);
    }
  });

  it('shows below the map only what can be done here or further down', () => {
    const letter = taleFor('letter');
    const quests = {
      [letter]: { phase: 'open' as const, got: [] },
      oren: { phase: 'open' as const, got: [] },
    };
    const shown = (tale: string, part = 0) =>
      new Errand(tale, part, quests).w.realm?.errands.open.map((o) => o.tale);
    const to = levelOf(letter, 1).level;
    for (const { id } of TALES.filter((t) => t.layer === 1 && t.id !== letter && t.id !== 'oren')) {
      const { level } = levelOf(id);
      const lines = shown(id) ?? [];
      expect(lines.includes(letter), `${id} in level ${level}`).toBe(level <= to);
      expect(lines.includes('oren')).toBe(level === levelOf('oren').level);
    }
  });
});

describe('five lamps', () => {
  it('burn together only if somebody runs', () => {
    const e = new Errand(taleFor('lamps'));
    const q = e.q as LampsQuest;
    const { w } = e;
    e.hear();
    // The last one first, and then nothing for a while.
    e.stand(q.spot.points[4][0], q.spot.points[4][1]);
    run(w, 0.2);
    expect(q.burns[4]).toBeGreaterThan(0);
    e.stand(q.spot.x, q.spot.z + 1);
    run(w, q.time + 0.5);
    expect(q.burns[4]).toBe(0);
    // Now one after another, as fast as the hero runs.
    let from = { x: w.player.x, z: w.player.z };
    let seconds = 0;
    for (const [x, z] of q.spot.points) {
      const way = findWay(w.field, from, { x, z });
      expect(way).not.toBeNull();
      for (const at of way ?? []) {
        while (Math.hypot(at.x - w.player.x, at.z - w.player.z) > 0.4) {
          if (at === way?.at(-1) && Math.hypot(at.x - w.player.x, at.z - w.player.z) < LAMPS.reach) break;
          const d = Math.hypot(at.x - w.player.x, at.z - w.player.z);
          w.step(e.still({ moveX: (at.x - w.player.x) / d, moveZ: (at.z - w.player.z) / d }));
          seconds += 1 / 60;
          if (seconds > 120) throw new Error('Too far');
        }
      }
      from = { x: w.player.x, z: w.player.z };
    }
    run(w, 0.1);
    expect(q.lit).toBe(true);
    thanks(e);
  });
});

describe('a song', () => {
  it('is played, and answered with the hand or with the blade', () => {
    const e = new Errand(taleFor('melody'));
    const q = e.q as MelodyQuest;
    const { w } = e;
    e.hear();
    for (let round = 0; round < MELODY.rounds.length; round++) {
      const song: number[] = [];
      for (let i = 0; i < 80 && q.phase !== 'listens'; i++)
        for (const o of run(w, 0.1)) if (o.type === 'note' && !o.own) song.push(o.voice);
      expect(song).toHaveLength(MELODY.rounds[round]);
      if (round === 1) {
        // A wrong note, and it is played once more.
        const [x, z] = q.spot.points[(song[0] + 1) % 4];
        e.stand(x, z);
        const events = e.use();
        expect(events.some((o) => o.type === 'melody' && !o.right)).toBe(true);
        for (let i = 0; i < 80 && q.phase !== 'listens'; i++) run(w, 0.1);
      }
      for (const n of song) {
        const [x, z] = q.spot.points[n];
        e.stand(x, z);
        if (round === 2) w.realm?.strike(w, w.player.x, w.player.z, 0, 1.4, -3, 3, 'light', new Set());
        else e.use();
      }
    }
    expect(q.ready).toBe(true);
    thanks(e);
  });
});

describe('a bet', () => {
  it('is lost when the sand has run through, and won by whoever is quick', () => {
    const e = new Errand(taleFor('wager'));
    const q = e.q as WagerQuest;
    const { w } = e;
    e.hear();
    run(w, WAGER.time + 0.5);
    expect(q.running).toBe(false);
    expect(q.ready).toBe(false);
    e.hear();
    for (let i = 0; i < 60 && q.running; i++) {
      run(w, 0.6);
      e.beat();
    }
    expect(q.ready).toBe(true);
    thanks(e);
  });
});

describe('a letter', () => {
  it('leads into another level, and nobody there knows of it before', () => {
    const tale = taleFor('letter');
    const early = new Errand(tale, 1);
    const events = early.hear();
    expect(phases(events)).toEqual([]);
    expect(early.q.record.phase).toBe('new');
    const from = new Errand(tale);
    from.hear();
    const quests = from.w.realm?.snapshot(from.w).quests ?? {};
    expect(quests[tale].phase).toBe('open');
    const to = new Errand(tale, 1, quests);
    expect(to.w.realm?.errands.open[0].tale).toBe(tale);
    thanks(to);
  });
});

describe('three pieces in three levels', () => {
  it('are found one after another, and each of them is guarded', () => {
    const tale = taleFor('parts');
    const from = new Errand(tale);
    from.hear();
    let quests = from.w.realm?.snapshot(from.w).quests ?? {};
    for (const part of [1, 2, 3]) {
      const e = new Errand(tale, part, quests);
      const q = e.q as PartsQuest;
      expect(q.lies).toBe(true);
      expect(q.soul).toBeNull();
      e.stand(q.spot.x, q.spot.z + 0.8);
      e.use();
      expect(q.lies).toBe(false);
      run(e.w, 3);
      expect(e.w.enemies.length).toBeGreaterThan(1);
      for (let i = 0; i < 20 && q.mob.size > 0; i++) {
        run(e.w, 0.8);
        e.beat();
      }
      run(e.w, 0.5);
      expect(q.ready).toBe(part === 3);
      quests = e.w.realm?.snapshot(e.w).quests ?? {};
      if (part === 3) thanks(e);
    }
  });
});

describe('the thief', () => {
  const tale = TALES.find((t) => t.kind === 'thief' && t.layer === 1)?.id ?? '';
  const robbed = (): { e: Errand; q: ThiefQuest; events: SimEvent[] } => {
    const e = new Errand(tale);
    const q = e.q as ThiefQuest;
    e.w.player.gold = 200;
    e.stand(q.spot.points[0][0], q.spot.points[0][1]);
    const events = run(e.w, THIEF.rests + 4);
    return { e, q, events };
  };

  it('comes from behind with a warning, takes gold, and runs', () => {
    const { e, q, events } = robbed();
    const comes = events.findIndex((o) => o.type === 'thief' && o.phase === 'comes');
    const stolen = events.findIndex((o) => o.type === 'stolen');
    expect(comes).toBeGreaterThan(-1);
    expect(stolen).toBeGreaterThan(comes);
    expect(e.w.player.gold).toBe(200 - Math.ceil(200 * THIEF.gold.share));
    expect(['runs', 'waits']).toContain(q.state);
    // What he holds is in the saved game.
    expect(e.w.realm?.snapshot(e.w).quests[tale].gold).toBe(80);
  });

  it('gives everything back after three hits', () => {
    const { e, q } = robbed();
    const { w } = e;
    for (let i = 0; i < THIEF.hits; i++) {
      run(w, THIEF.stops + 1);
      const { soul } = q;
      if (!soul) throw new Error('He is gone');
      w.player.place(soul.x + 0.6, soul.z + 0.6);
      expect(w.realm?.strike(w, w.player.x, w.player.z, 0, 1.6, -3.2, 3.2, 'light', new Set())).toBe(true);
    }
    expect(q.state).toBe('caught');
    expect(w.player.gold).toBeGreaterThanOrEqual(200);
    thanks(e);
  });

  it('sits in his hole when somebody comes back later', () => {
    const e = new Errand(tale, 0, { [tale]: { phase: 'open', got: [], gold: 80 } });
    expect((e.q as ThiefQuest).state).toBe('waits');
    expect(e.w.realm?.snapshot(e.w).quests[tale].gold).toBe(80);
  });

  it('can be caught with empty hands', () => {
    const e = new Errand(tale);
    const q = e.q as ThiefQuest;
    const { w } = e;
    w.player.gold = 200;
    e.stand(q.spot.points[0][0], q.spot.points[0][1]);
    for (let i = 0; i < 1200 && q.state !== 'creeps'; i++) w.step(e.still());
    const { soul } = q;
    if (!soul) throw new Error('He does not come');
    w.realm?.strike(w, soul.x, soul.z + 0.8, 0, 1.6, -3.2, 3.2, 'light', new Set());
    expect(q.state).toBe('caught');
    expect(w.player.gold).toBe(200);
  });
});
