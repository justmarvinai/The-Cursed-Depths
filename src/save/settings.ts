import type { SaveStorage } from '../platform/storage.ts';
import type { QualityLevel } from '../render/quality.ts';
import { loadRecord, saveRecord } from './records.ts';

export type Action = 'up' | 'down' | 'left' | 'right' | 'attack' | 'heavy' | 'dash' | 'pause';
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
    pause: 'Escape',
  },
};
export const ACTIONS = Object.keys(KEY_PRESETS.standard) as Action[];

export interface Settings {
  quality: QualityLevel;
  /** All from 0 to 1. */
  master: number;
  effects: number;
  ambience: number;
  shake: number;
  flash: number;
  holdAttack: boolean;
  damageNumbers: boolean;
  showFps: boolean;
  keys: KeyMap;
}

export const DEFAULT_SETTINGS: Settings = {
  quality: 'high',
  master: 0.8,
  effects: 1,
  ambience: 0.7,
  shake: 1,
  flash: 1,
  holdAttack: false,
  damageNumbers: true,
  showFps: false,
  keys: KEY_PRESETS.standard,
};

const VERSION = 1;

export const loadSettings = (storage: SaveStorage): Settings =>
  loadRecord(storage, 'settings', VERSION, DEFAULT_SETTINGS, (raw, d) => {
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
      effects: share(raw.effects, d.effects),
      ambience: share(raw.ambience, d.ambience),
      shake: share(raw.shake, d.shake),
      flash: share(raw.flash, d.flash),
      holdAttack: flag(raw.holdAttack, d.holdAttack),
      damageNumbers: flag(raw.damageNumbers, d.damageNumbers),
      showFps: flag(raw.showFps, d.showFps),
      keys,
    };
  });

export const saveSettings = (storage: SaveStorage, settings: Settings): void =>
  saveRecord(storage, 'settings', VERSION, settings);
