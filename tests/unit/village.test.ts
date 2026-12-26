import { describe, expect, it } from 'vitest';
import { Ledger } from '../../src/app/ledger.ts';
import { type LessonId, Lessons } from '../../src/app/lessons.ts';
import { Opening } from '../../src/app/opening.ts';
import { speech } from '../../src/app/story.ts';
import { VILLAGE_TEXT } from '../../src/content/text/village.ts';
import { SHOTS } from '../../src/content/village/opening.ts';
import { BOARDS, COLLAPSE, TALK } from '../../src/content/village/rules.ts';
import { loadRecords } from '../../src/save/records.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { openAshfold } from '../../src/sim/village/ashfold.ts';
import { World } from '../../src/sim/world.ts';
import { memory, press, run } from './helpers.ts';

const { map, field } = openAshfold();
const arrive = (): World => new World(3, map, field);
const story = (w: World) => {
  if (!w.prologue) throw new Error('No village');
  return w.prologue;
};
const of = <T extends SimEvent['type']>(list: SimEvent[], type: T) =>
  list.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
/** Walks towards a point like a player who only looks at it. */
function walk(w: World, x: number, z: number, seconds = 12): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const p = w.player;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 0.3) break;
    press(w, { moveX: (x - p.x) / d, moveZ: (z - p.z) / d });
    out.push(...w.drainEvents());
  }
  return out;
}

describe('the village', () => {
  it('has a clear road from the start to the boards, and nobody stands in the way', () => {
    const w = arrive();
    walk(w, 0.4, 11);
    walk(w, 0, -7);
    expect(w.player.z).toBeLessThan(-6.5);
    // The boards hold.
    walk(w, 0, -12, 2);
    expect(w.player.z).toBeGreaterThan(map.village?.boards.z ?? 0);
  });

  it('everybody can be reached and has something to say', () => {
    for (const v of map.village?.villagers ?? []) {
      const w = arrive();
      const { x, z } = v;
      const free = [0, 1, 2, 3, 4, 5, 6, 7]
        .map((i) => ({ x: x + Math.sin(i * 0.785) * 1.3, z: z + Math.cos(i * 0.785) * 1.3 }))
        .find((at) => field.distance(at.x, at.z) > 0.5);
      expect(free, v.id).toBeDefined();
      if (!free) continue;
      w.player.place(free.x, free.z);
      run(w, 0.1);
      expect(story(w).near?.id).toBe(v.id);
      for (let line = 0; line < 3; line++) {
        press(w, { interact: true });
        expect(of(w.drainEvents(), 'talk')).toMatchObject([{ who: v.id, line }]);
        run(w, 0.6);
      }
    }
  });

  it('whoever walks away has stopped listening', () => {
    const w = arrive();
    const [odo] = map.village?.villagers ?? [];
    w.player.place(odo.x + 1.2, odo.z + 0.8);
    run(w, 0.1);
    press(w, { interact: true });
    run(w, 0.2);
    expect(story(w).speaker?.id).toBe('odo');
    const events = walk(w, odo.x + TALK.leave + 1.5, odo.z + 1.4);
    expect(of(events, 'talkEnd')).toHaveLength(1);
    expect(story(w).speaker).toBeNull();
  });

  it('blows break the boards, a heavy one counts twice', () => {
    for (const heavy of [false, true]) {
      const w = arrive();
      w.player.place(0, -7.1);
      const at = { aimX: 0, aimZ: -12 };
      let blows = 0;
      for (let i = 0; i < 8 && !story(w).open; i++) {
        press(w, { ...at, attack: !heavy, heavy });
        blows += of([...w.drainEvents(), ...run(w, 1.6, at)], 'boards').length;
      }
      expect(story(w).open).toBe(true);
      expect(blows).toBe(Math.ceil(BOARDS.blows / (heavy ? BOARDS.heavy : 1)));
    }
  });

  it('behind the boards the mine swallows the hero', () => {
    const w = arrive();
    w.player.place(0, -7.1);
    for (let i = 0; i < 6 && !story(w).open; i++) {
      press(w, { attack: true, aimX: 0, aimZ: -12 });
      run(w, 0.8, { aimX: 0, aimZ: -12 });
    }
    const events = [...walk(w, 0, -11, 4), ...run(w, COLLAPSE.dark + 0.2)];
    expect(events.map((e) => e.type).filter((t) => /Mine|collapse|swallowed/.test(t))).toEqual([
      'enterMine',
      'collapse',
      'swallowed',
    ]);
  });

  it('knows whether somebody has been here before', () => {
    const first = speech('odo', 0, 'first');
    expect(first).toEqual({ text: VILLAGE_TEXT.talk.odo[0], more: true });
    expect(speech('odo', 0, 'won').text).toBe(VILLAGE_TEXT.greeting.won.odo);
    expect(speech('odo', 1, 'won').text).toBe(VILLAGE_TEXT.talk.odo[1]);
    // The last line is repeated.
    expect(speech('lene', 99, 'again')).toEqual({ text: VILLAGE_TEXT.talk.lene.at(-1), more: false });
  });
});

describe('the opening scene', () => {
  const play = (w: World, scene: Opening, seconds: number): number => {
    let cuts = 0;
    for (let t = 0; t < seconds && !scene.done; t += 1 / 60) {
      if (scene.step(w, 1 / 60)) cuts++;
      const input = idleInput();
      scene.control(w, input);
      w.step(input);
    }
    return cuts;
  };

  it('has one line for every picture and ends where the game begins', () => {
    expect(VILLAGE_TEXT.opening).toHaveLength(SHOTS.length);
    const w = arrive();
    const scene = new Opening();
    const all = SHOTS.reduce((n, s) => n + s.time, 0);
    expect(play(w, scene, all + 1)).toBe(SHOTS.length);
    expect(scene.done).toBe(true);
    expect(scene.fade).toBe(1);
    expect(Math.hypot(w.player.x - map.start[0], w.player.z - map.start[1])).toBeLessThan(0.8);
  });

  it('can be skipped at any time', () => {
    const w = arrive();
    const scene = new Opening();
    play(w, scene, 3);
    scene.skip();
    play(w, scene, 0.5);
    expect(scene.done).toBe(true);
    expect([w.player.x, w.player.z]).toEqual(map.start);
  });
});

describe('lessons', () => {
  const shown = (l: Lessons): LessonId | null => l.now?.id ?? null;

  it('teach walking first, then striking in front of the boards, and never repeat what was done', () => {
    const storage = memory();
    const w = arrive();
    const l = new Lessons(storage);
    for (let i = 0; i < 90; i++) l.update(w, 1 / 60);
    expect(shown(l)).toBe('move');
    for (let i = 0; i < 90; i++) {
      press(w, { moveZ: -1 });
      l.update(w, 1 / 60);
    }
    expect(shown(l)).toBeNull();
    w.player.place(0, -7);
    for (let i = 0; i < 120; i++) l.update(w, 1 / 60);
    expect(shown(l)).toBe('attack');
    press(w, { attack: true, aimX: 0, aimZ: -12 });
    for (const e of [...w.drainEvents(), ...run(w, 0.5)]) l.handle(e, w);
    expect(shown(l)).not.toBe('attack');

    const later = new Lessons(storage);
    w.player.place(0, 10);
    for (let i = 0; i < 200; i++) later.update(w, 1 / 60);
    expect(shown(later)).toBeNull();
    later.forget();
    for (let i = 0; i < 200; i++) later.update(w, 1 / 60);
    expect(shown(later)).toBe('move');
  });

  it('explain the cold, the ice around the hero and the plates, each when it happens', () => {
    const w = arrive();
    const l = new Lessons(memory());
    const { x, z } = w.player;
    l.learn('move');
    l.handle({ type: 'heroFrozen', x, z }, w);
    expect(shown(l)).toBe('struggle');
    l.handle({ type: 'struggle', x, z }, w);
    expect(shown(l)).toBeNull();
    l.handle({ type: 'heroFrozen', x, z }, w);
    expect(shown(l)).toBeNull();
    w.player.chill.value = 0.6;
    for (let i = 0; i < 120; i++) l.update(w, 1 / 60);
    expect(shown(l)).toBe('cold');
    const golem = w.spawn('iceGolem', x + 2, z);
    golem.enter('approach');
    l.update(w, 1 / 60);
    expect(shown(l)).toBe('plates');
  });

  it('a big blow close by teaches the dash, and only once', () => {
    const w = arrive();
    const l = new Lessons(memory());
    const { x, z } = w.player;
    const blow = {
      type: 'windup',
      enemy: 1,
      kind: 'miner',
      attack: 'overhead',
      duration: 1,
      heavy: true,
    } as const;
    expect(l.handle({ ...blow, x: x + 12, z }, w)).toBe(false);
    expect(l.handle({ ...blow, x: x + 2, z }, w)).toBe(true);
    expect(shown(l)).toBe('dash');
    l.handle({ type: 'dash', x, z, angle: 0, hollow: false }, w);
    expect(shown(l)).toBeNull();
    expect(l.handle({ ...blow, x: x + 2, z }, w)).toBe(false);
  });

  it('stay silent when they are switched off', () => {
    const w = arrive();
    const l = new Lessons(memory());
    l.on = false;
    for (let i = 0; i < 300; i++) l.update(w, 1 / 60);
    expect(shown(l)).toBeNull();
  });
});

describe('the ledger', () => {
  it('counts every game once and forgets nothing', () => {
    const storage = memory();
    const ledger = new Ledger(storage);
    ledger.started();
    expect(ledger.started().games).toBe(2);
    // The village itself does not count.
    expect(ledger.note(arrive())).toBeNull();
    expect(loadRecords(storage)).toMatchObject({ games: 2, slain: 0, deaths: 0 });
  });

  it('counts the whole time that somebody plays, wherever the hero is', () => {
    const storage = memory();
    const ledger = new Ledger(storage);
    let notes = 0;
    for (let i = 0; i < 60 * 40; i++) if (ledger.lives(1 / 60)) notes++;
    expect(notes).toBe(2);
    // An hour with the page in the background is not an hour of playing.
    ledger.lives(3600);
    expect(ledger.remember()?.total).toBeCloseTo(41, 3);
    expect(ledger.remember()).toBeNull();
    // The next day goes on where this one has ended.
    const next = new Ledger(storage);
    next.lives(1);
    expect(next.remember()?.total).toBeCloseTo(42, 3);
    expect(loadRecords(storage)).toMatchObject({ played: 0 });
  });
});
