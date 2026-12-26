import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { react } from '../../src/audio/reactions.ts';
import { makeAmbience, makeSound, SOUNDS, type SoundName } from '../../src/audio/sounds.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { addRun, bestOf, loadRecords, NO_RECORDS } from '../../src/save/records.ts';
import {
  ACTIONS,
  DEFAULT_SETTINGS,
  KEY_PRESETS,
  loadSettings,
  saveSettings,
} from '../../src/save/settings.ts';
import { decodeModel, encodeModel, type ModelData } from '../../src/shared/modelFormat.ts';
import { Rng } from '../../src/shared/rng.ts';
import { World } from '../../src/sim/world.ts';
import { forget, useUi } from '../../src/ui/store.ts';
import { memory } from './helpers.ts';

const ROOT = join(import.meta.dirname, '../..');

const filesIn = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dir, f));

// The number in the corner of the screen comes from package.json. It is only of use if somebody raises it.
it('the version is the one on top of the changelog', () => {
  const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8');
  const { version } = JSON.parse(read('package.json')) as { version: string };
  expect(read('CHANGELOG.md').match(/^## \[(\d+\.\d+\.\d+)\]/m)?.[1]).toBe(version);
});

describe('boundaries', () => {
  it('the simulation knows nothing about drawing, sound or the browser', () => {
    for (const file of filesIn('src/sim')) {
      const code = readFileSync(join(ROOT, file), 'utf8');
      const imports = [...code.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      for (const i of imports)
        expect(i, file).not.toMatch(/three|react|zustand|\/(render|ui|audio|app|platform|input)\//);
      expect(code, file).not.toMatch(/Math\.random|Date\.now|performance\.now|\bwindow\b|\bdocument\b/);
    }
  });

  it('only the platform folder touches browser storage', () => {
    for (const file of filesIn('src'))
      if (!file.startsWith(join('src', 'platform')))
        expect(readFileSync(join(ROOT, file), 'utf8'), file).not.toMatch(
          /localStorage|sessionStorage|indexedDB/,
        );
  });
});

describe('settings', () => {
  it('survive a round trip', () => {
    const s = memory();
    const mine = { ...DEFAULT_SETTINGS, shake: 0.25, damageNumbers: false, keys: KEY_PRESETS.gdd };
    saveSettings(s, mine);
    expect(loadSettings(s)).toEqual(mine);
  });

  it('fall back to defaults when the save is damaged or from the future', () => {
    expect(loadSettings(memory({ settings: '{nonsense' }))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(memory({ settings: '{"version":99,"data":{}}' }))).toEqual(DEFAULT_SETTINGS);
    const odd =
      '{"version":1,"data":{"quality":"mega","master":7,"keys":{"dash":4},"damageNumbers":"yes","holdAttack":true}}';
    expect(loadSettings(memory({ settings: odd }))).toEqual(DEFAULT_SETTINGS);
  });

  it('old versions get the new keys, without using a key twice', () => {
    const old = (keys: object): string => JSON.stringify({ version: 1, data: { shake: 0.5, keys } });
    const {
      potion: _,
      interact: __,
      map: ___,
      inventory: ____,
      quests: ______,
      ...before
    } = KEY_PRESETS.standard;
    const s = loadSettings(memory({ settings: old(before) }));
    expect(s.keys).toEqual(KEY_PRESETS.standard);
    expect(s.shake).toBe(0.5);
    const taken = loadSettings(memory({ settings: old({ ...before, dash: 'KeyQ' }) }));
    expect(taken.keys.dash).toBe('KeyQ');
    expect(taken.keys.potion).toBe('KeyE');
    expect(taken.keys.interact).toBe('KeyF');
    const second = JSON.stringify({ version: 2, data: { keys: { ...before, potion: 'KeyM' } } });
    expect(loadSettings(memory({ settings: second })).keys).toMatchObject({
      potion: 'KeyM',
      interact: 'KeyF',
      map: 'Tab',
      inventory: 'KeyE',
    });
    const { inventory: _____, ...third } = KEY_PRESETS.standard;
    const busy = JSON.stringify({ version: 3, data: { keys: { ...third, map: 'KeyI' } } });
    expect(loadSettings(memory({ settings: busy })).keys).toMatchObject({ map: 'KeyI', inventory: 'KeyC' });
  });

  it('the equipment moved to E, but only for those who never chose keys of their own', () => {
    // Nobody had a quest log then.
    const { quests: _, ...known } = KEY_PRESETS.standard;
    const fifth = (keys: object) =>
      loadSettings(
        memory({
          settings: JSON.stringify({ version: 5, data: { keys: { ...known, ...keys } } }),
        }),
      ).keys;
    const old = { interact: 'KeyE', inventory: 'KeyI' };
    expect(fifth(old)).toEqual(KEY_PRESETS.standard);
    // F already belongs to something else, so using things gets the next free key.
    expect(fifth({ ...old, dash: 'KeyF' })).toMatchObject({
      dash: 'KeyF',
      inventory: 'KeyE',
      interact: 'KeyR',
    });
    const own = { interact: 'KeyE', inventory: 'Tab' };
    expect(fifth(own)).toMatchObject(own);
  });

  it('the quest log opens with J, unless somebody already uses it for something else', () => {
    const { quests: _, ...sixth } = KEY_PRESETS.standard;
    const load = (keys: object) =>
      loadSettings(memory({ settings: JSON.stringify({ version: 6, data: { keys } }) })).keys;
    expect(load(sixth)).toEqual(KEY_PRESETS.standard);
    expect(load({ ...sixth, map: 'KeyJ' })).toMatchObject({ map: 'KeyJ', quests: 'KeyL' });
  });

  it('every key preset covers every action without using a key twice', () => {
    for (const preset of Object.values(KEY_PRESETS)) {
      const used = ACTIONS.map((a) => preset[a]);
      expect(new Set(used).size).toBe(ACTIONS.length);
    }
  });
});

describe('records', () => {
  it('start empty and keep the best run', () => {
    const s = memory();
    expect(loadRecords(s)).toEqual(NO_RECORDS);
    expect(addRun(s, { wave: 4, kills: 20, time: 90 }).best).toBe(true);
    expect(addRun(s, { wave: 3, kills: 31, time: 70 }).best).toBe(false);
    expect(addRun(s, { wave: 4, kills: 32, time: 95 }).best).toBe(true);
    expect(loadRecords(s)).toEqual({
      ...NO_RECORDS,
      bestWave: 4,
      bestKills: 32,
      bestTime: 95,
      runs: 3,
    });
  });

  it('from before 0.5 are kept', () => {
    const old = '{"version":1,"data":{"bestWave":9,"bestKills":80,"bestTime":400,"runs":12}}';
    expect(loadRecords(memory({ records: old }))).toEqual({
      ...NO_RECORDS,
      bestWave: 9,
      bestKills: 80,
      bestTime: 400,
      runs: 12,
    });
  });

  it('from before 0.11.3 start the whole time with the time in the mine', () => {
    const old = '{"version":2,"data":{"games":3,"played":5400,"deaths":7,"bosses":{}}}';
    expect(loadRecords(memory({ records: old }))).toMatchObject({ played: 5400, total: 5400, deaths: 7 });
  });

  it('remember the best of all victories over a boss', () => {
    const first = bestOf(undefined, { fight: 120, time: 9000, deaths: 7, hard: false });
    expect(bestOf(first, { fight: 95, time: 9900, deaths: 0, hard: true })).toEqual({
      wins: 2,
      fight: 95,
      time: 9000,
      deaths: 0,
      hard: true,
    });
  });
});

describe('messages', () => {
  it('are forgotten one by one, so nothing comes back after a menu', () => {
    const { set } = useUi.getState();
    const banner = { id: 1, text: 'Thief!', sub: '', kind: 'danger' } as const;
    set({ banner, toast: { id: 2, text: 'A line' } });
    forget(1);
    expect(useUi.getState()).toMatchObject({ banner: null, toast: { id: 2 } });
    // A newer one stays when the time of an older one is over.
    set({ banner: { ...banner, id: 3 } });
    forget(1);
    expect(useUi.getState().banner?.id).toBe(3);
    forget(2);
    forget(3);
    expect(useUi.getState()).toMatchObject({ banner: null, toast: null });
  });
});

describe('models', () => {
  /** A strip of triangles with wild numbers in it. */
  const strip = (n: number, bones: string[]): ModelData => {
    const rng = new Rng(9);
    const wild = (list: Int16Array | Int8Array | Uint8Array, from: number, to: number) =>
      list.map(() => Math.round(rng.range(from, to)));
    const index = Array.from({ length: n - 2 }, (_, t) => (t % 2 ? [t + 1, t, t + 2] : [t, t + 1, t + 2]));
    return {
      header: {
        name: 'x',
        vertices: n,
        indices: (n - 2) * 3,
        crowd: 3,
        shadow: 6,
        min: [0, 1, 2],
        size: 2,
        steps: 32767,
        bones,
      },
      position: wild(new Int16Array(n * 4), 0, 32767).map((v, i) => (i % 4 === 3 ? v % 3 : v)) as Int16Array,
      normal: wild(new Int8Array(n * 4), -127, 127).map((v, i) => (i % 4 === 3 ? 0 : v)) as Int8Array,
      color: wild(new Uint8Array(n * 4), 0, 255) as Uint8Array,
      surface: wild(new Uint8Array(n * 4), 0, 255) as Uint8Array,
      skinIndex: wild(new Uint8Array(bones.length ? n * 4 : 0), 0, 255) as Uint8Array,
      skinWeight: wild(new Uint8Array(bones.length ? n * 4 : 0), 0, 255) as Uint8Array,
      index: new Uint32Array(index.flat()),
      crowd: new Uint32Array([2, 0, n - 1]),
      shadow: new Uint32Array([0, n - 1, 5, n - 2, 0, 1]),
    };
  };

  it('come back from the file exactly as they were stored', () => {
    for (const m of [strip(70_000, []), strip(300, ['a'])])
      expect(decodeModel(encodeModel(m).slice().buffer)).toEqual(m);
  });

  it('refuse to be stored when the vertices are in the wrong order', () => {
    const m = strip(9, []);
    m.index.reverse();
    expect(() => encodeModel(m)).toThrow('order');
  });
});

describe('sounds', () => {
  it('every enemy attack has its own warning', () => {
    const world = new World(1);
    const heard: SoundName[] = [];
    const ear = { play: (name: SoundName) => void heard.push(name), push: () => {} };
    for (const def of Object.values(ENEMIES))
      for (const a of def.attacks)
        react(
          ear,
          {
            type: 'windup',
            enemy: 1,
            kind: def.kind,
            attack: a.id,
            x: 0,
            z: 0,
            duration: a.windup,
            heavy: a.heavy,
          },
          world,
        );
    expect(new Set(heard).size).toBe(Object.values(ENEMIES).flatMap((d) => d.attacks).length);
  });

  const names = Object.keys(SOUNDS) as SoundName[];
  it.each(names)('%s is audible, clean and never clips', (name) => {
    const s = makeSound(name, 0);
    let peak = 0;
    let energy = 0;
    for (const v of s) {
      if (!Number.isFinite(v)) throw new Error('invalid sample');
      peak = Math.max(peak, Math.abs(v));
      energy += v * v;
    }
    expect(peak).toBeGreaterThan(0.5);
    expect(peak).toBeLessThanOrEqual(1);
    expect(Math.sqrt(energy / s.length)).toBeGreaterThan(0.02);
    // Both ends are silent, otherwise the speaker clicks.
    expect(Math.abs(s[0])).toBeLessThan(0.02);
    expect(Math.abs(s[s.length - 1])).toBeLessThan(0.02);
  });

  it('variants differ, the same variant is always the same', () => {
    expect(makeSound('hit', 0)).toEqual(makeSound('hit', 0));
    expect(makeSound('hit', 0)).not.toEqual(makeSound('hit', 1));
  });

  it('the ambience loops without a jump', () => {
    const a = makeAmbience(0);
    expect(Math.abs(a[0] - a[a.length - 1])).toBeLessThan(0.05);
  });
});
