import { create } from 'zustand';
import { storage } from '../platform/storage.ts';
import { loadRecords, type Records } from '../save/records.ts';
import { loadSettings, type Settings, saveSettings } from '../save/settings.ts';

export type Screen = 'loading' | 'title' | 'playing' | 'paused' | 'dead' | 'error';

export interface Summary {
  wave: number;
  kills: number;
  time: number;
  best: boolean;
}

export interface Hud {
  health: number;
  maxHealth: number;
  /** 0 just used, 1 ready. */
  dash: number;
  potions: number;
  /** 0 to 1 while drinking, otherwise -1. */
  drinking: number;
  wave: number;
  kills: number;
  /** The hero stands behind this part of the interface, so it turns see-through. */
  covers: '' | 'left' | 'right';
}

interface UiState {
  screen: Screen;
  /** Loading progress, 0 to 1, and what is being done. */
  progress: number;
  step: string;
  hud: Hud;
  banner: { id: number; text: string; kind: 'wave' | 'cleared' | 'room' } | null;
  /** Counts up when the player wants to drink but has nothing left. */
  emptyPotion: number;
  summary: Summary | null;
  settings: Settings;
  records: Records;
  settingsOpen: boolean;
  devOpen: boolean;
  fps: number;
  error: string;
  set: (patch: Partial<Omit<UiState, 'set' | 'change'>>) => void;
  change: (patch: Partial<Settings>) => void;
}

export const useUi = create<UiState>()((set, get) => ({
  screen: 'loading',
  progress: 0,
  step: '',
  hud: { health: 100, maxHealth: 100, dash: 1, potions: 1, drinking: -1, wave: 0, kills: 0, covers: '' },
  emptyPotion: 0,
  banner: null,
  summary: null,
  settings: loadSettings(storage),
  records: loadRecords(storage),
  settingsOpen: false,
  devOpen: false,
  fps: 0,
  error: '',
  set: (patch) => set(patch),
  change: (patch) => {
    const settings = { ...get().settings, ...patch };
    saveSettings(storage, settings);
    set({ settings });
  },
}));
