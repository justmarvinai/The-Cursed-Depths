import type { SaveStorage } from '../platform/storage.ts';
import type { QualityLevel } from '../render/quality.ts';
import { loadRecord, saveRecord } from './records.ts';

export type Action =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'attack'
  | 'heavy'
  | 'dash'
  | 'potion'
  | 'interact'
  | 'map'
  | 'quests'
  | 'inventory'
  | 'pause';
export type KeyMap = Record<Action, string>;
export type KeyPreset = 'standard' | 'gdd';

/** Key codes are positions on the keyboard, so WASD stays in place on every layout. */
export const KEY_PRESETS: Record<KeyPreset, KeyMap> = {
  standard: {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    attack: 'Mouse0',
    heavy: 'Mouse2',
    dash: 'Space',
    potion: 'KeyQ',
    interact: 'KeyF',
    map: 'KeyM',
    quests: 'KeyJ',
    inventory: 'KeyE',
    pause: 'Escape',
  },
  gdd: {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    attack: 'Mouse0',
    heavy: 'Space',
    dash: 'Mouse2',
    potion: 'KeyQ',
    interact: 'KeyF',
    map: 'KeyM',
    quests: 'KeyJ',
    inventory: 'KeyE',
    pause: 'Escape',
  },
};
export const ACTIONS = Object.keys(KEY_PRESETS.standard) as Action[];

export interface Settings {
  quality: QualityLevel;
  /** All from 0 to 1. */
  master: number;
  music: number;
  effects: number;
  ambience: number;
  /** Sounds of menus and buttons. */
  interface: number;
  shake: number;
  flash: number;
  damageNumbers: boolean;
  showFps: boolean;
  /** Lessons at the moment they are needed. */
  hints: boolean;
  /** The hero says a word about what happens. */
  remarks: boolean;
  keys: KeyMap;
}

export const DEFAULT_SETTINGS: Settings = {
  quality: 'high',
  master: 0.8,
  music: 0.7,
  effects: 1,
  ambience: 0.7,
  interface: 0.8,
  shake: 1,
  flash: 1,
  damageNumbers: true,
  showFps: false,
  hints: true,
  remarks: true,
  keys: KEY_PRESETS.standard,
};

const VERSION = 7;

/** Gives a new action its key. Whoever already uses that key for something else gets the next free one. */
function addKey(data: Record<string, unknown>, action: Action, wishes: readonly string[]): void {
  if (typeof data.keys !== 'object' || data.keys === null) return;
  const keys = data.keys as Record<string, unknown>;
  const used = new Set(Object.values(keys));
  keys[action] = wishes.find((k) => !used.has(k)) ?? wishes[0];
}

/** Version 2 added the potion, version 3 the keys for using things and for the map, version 4 the inventory,
 * version 5 music, the interface volume and hints, which start with their normal values.
 * Version 6 opens the equipment with E and uses things with F. Whoever chose keys of their own keeps them.
 * Version 7 added the quest log. */
const MIGRATIONS = {
  1: (data: Record<string, unknown>) => addKey(data, 'potion', ['KeyQ', 'KeyE', 'KeyF', 'KeyR', 'KeyC']),
  2: (data: Record<string, unknown>) => {
    addKey(data, 'interact', ['KeyE', 'KeyF', 'KeyR', 'KeyC', 'KeyG']);
    addKey(data, 'map', ['KeyM', 'Tab', 'KeyN', 'KeyB', 'KeyV']);
  },
  3: (data: Record<string, unknown>) =>
    addKey(data, 'inventory', ['KeyI', 'KeyC', 'Tab', 'KeyB', 'KeyG', 'KeyV']),
  4: () => {},
  5: (data: Record<string, unknown>) => {
    const keys = data.keys as Record<string, unknown> | null | undefined;
    if (keys?.interact !== 'KeyE' || keys.inventory !== 'KeyI') return;
    keys.inventory = 'KeyE';
    addKey(data, 'interact', ['KeyF', 'KeyR', 'KeyC', 'KeyG', 'KeyI']);
  },
  6: (data: Record<string, unknown>) =>
    addKey(data, 'quests', ['KeyJ', 'KeyL', 'KeyK', 'KeyO', 'KeyU', 'KeyN']),
};

export const loadSettings = (storage: SaveStorage): Settings =>
  loadRecord(storage, 'settings', VERSION, DEFAULT_SETTINGS, clean, MIGRATIONS);

function clean(raw: Record<string, unknown>, d: Settings): Settings {
  const share = (v: unknown, or: number): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : or);
  const flag = (v: unknown, or: boolean): boolean => (typeof v === 'boolean' ? v : or);
  const keys = { ...d.keys };
  const saved = (typeof raw.keys === 'object' && raw.keys !== null ? raw.keys : {}) as Record<
    string,
    unknown
  >;
  for (const a of ACTIONS) if (typeof saved[a] === 'string') keys[a] = saved[a];
  const q = raw.quality;
  return {
    quality: q === 'low' || q === 'medium' || q === 'high' || q === 'ultra' ? q : d.quality,
    master: share(raw.master, d.master),
    music: share(raw.music, d.music),
    effects: share(raw.effects, d.effects),
    ambience: share(raw.ambience, d.ambience),
    interface: share(raw.interface, d.interface),
    shake: share(raw.shake, d.shake),
    flash: share(raw.flash, d.flash),
    damageNumbers: flag(raw.damageNumbers, d.damageNumbers),
    showFps: flag(raw.showFps, d.showFps),
    hints: flag(raw.hints, d.hints),
    remarks: flag(raw.remarks, d.remarks),
    keys,
  };
}

export const saveSettings = (storage: SaveStorage, settings: Settings): void =>
  saveRecord(storage, 'settings', VERSION, settings);
