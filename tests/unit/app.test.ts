import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { react } from '../../src/audio/reactions.ts';
import { makeAmbience, makeSound, SOUNDS, type SoundName } from '../../src/audio/sounds.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import type { SaveStorage } from '../../src/platform/storage.ts';
import { addRun, loadRecords, NO_RECORDS } from '../../src/save/records.ts';
import {
  ACTIONS,
  DEFAULT_SETTINGS,
  KEY_PRESETS,
  loadSettings,
  saveSettings,
} from '../../src/save/settings.ts';
import { decodeModel, encodeModel, type ModelData } from '../../src/shared/modelFormat.ts';
import { World } from '../../src/sim/world.ts';

const ROOT = join(import.meta.dirname, '../..');

function memory(start: Record<string, string> = {}): SaveStorage {
  const map = new Map(Object.entries(start));
  return {
    read: (k) => map.get(k) ?? null,
    write: (k, v) => void map.set(k, v),
    remove: (k) => void map.delete(k),
  };
}

const filesIn = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dir, f));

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
    const { potion: _, interact: __, map: ___, inventory: ____, ...before } = KEY_PRESETS.standard;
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
      interact: 'KeyE',
      map: 'Tab',
      inventory: 'KeyI',
    });
    const { inventory: _____, ...third } = KEY_PRESETS.standard;
    const busy = JSON.stringify({ version: 3, data: { keys: { ...third, map: 'KeyI' } } });
    expect(loadSettings(memory({ settings: busy })).keys).toMatchObject({ map: 'KeyI', inventory: 'KeyC' });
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
    expect(loadRecords(s)).toEqual({ bestWave: 4, bestKills: 32, bestTime: 95, runs: 3 });
  });
});

describe('models', () => {
  it('come back from the file exactly as they were stored', () => {
    const m: ModelData = {
      header: { name: 'x', vertices: 3, indices: 3, shadow: 3, min: [0, 1, 2], size: 2, bones: ['a'] },
      position: new Int16Array([1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0]),
      detail: new Int16Array(12).fill(5),
      normal: new Int8Array(12).fill(-7),
      color: new Uint8Array(12).fill(200),
      surface: new Uint8Array(12).fill(3),
      skinIndex: new Uint8Array(12),
      skinWeight: new Uint8Array(12).fill(255),
      index: new Uint32Array([0, 1, 2]),
      shadow: new Uint32Array([2, 1, 0]),
    };
    const bytes = encodeModel(m);
    expect(decodeModel(bytes.slice().buffer)).toEqual(m);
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
