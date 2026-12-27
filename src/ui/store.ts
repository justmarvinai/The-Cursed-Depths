import { create } from 'zustand';
import type { LessonId } from '../app/lessons.ts';
import type { Item } from '../content/items/types.ts';
import type { BlessingId } from '../content/wonders.ts';
import type { RideStyle } from '../content/works/types.ts';
import { storage } from '../platform/storage.ts';
import { loadRecords, type Records } from '../save/records.ts';
import { type Action, loadSettings, type Settings, saveSettings } from '../save/settings.ts';
import type { Goals } from '../sim/realm/realm.ts';

export type Screen =
  | 'loading'
  | 'title'
  /** The scene before a new game. */
  | 'opening'
  /** Dark for a moment, on the way to somewhere else. */
  | 'passage'
  | 'playing'
  | 'paused'
  | 'camp'
  | 'map'
  /** Everybody who has asked for something. */
  | 'quests'
  /** Equipment and character. */
  | 'hero'
  | 'trader'
  | 'forge'
  /** A keepsake was picked up. */
  | 'found'
  | 'ending'
  | 'dead'
  | 'error';

export interface PracticeSummary {
  mode: 'practice';
  wave: number;
  kills: number;
  time: number;
  best: boolean;
}

export interface WorldSummary {
  mode: 'world';
  place: string;
  kills: number;
  time: number;
  deaths: number;
  lost: number;
  hard: boolean;
}

export type Summary = PracticeSummary | WorldSummary;

export interface Hud {
  health: number;
  maxHealth: number;
  /** Share of all health that the poison in the blood will still take. */
  venom: number;
  /** Seconds that a shadow stays on the hero, rounded up. The next heavy blow hurts more. */
  dread: number;
  /** What is left in the lantern, 0 to 1. Null where there is no darkness. */
  lantern: number | null;
  /** Candles that burn in this hall, and how many the shadow is afraid of, like "1 / 3". Empty outside. */
  candles: string;
  /** The flame of the Lanternbearer's Grace: does it still burn? Null if nobody wears it. */
  grace: boolean | null;
  /** 0 just used, 1 ready. */
  dash: number;
  /** The same for the heavy attack. */
  heavy: number;
  potions: number;
  /** 0 to 1 while drinking, otherwise -1. */
  drinking: number;
  wave: number;
  kills: number;
  gold: number;
  /** Id of the place, empty in practice rooms. */
  place: string;
  /** 1 to 10, or 0 where there are no levels. */
  level: number;
  /** What the door to the next level asks for. */
  goals: Goals | null;
  /** What is left of the last breath, 0 to 1. Nothing while the hero is above the water. */
  air: number | null;
  /** The waves in a hall: which one it is, and how many are left. */
  siege: string;
  /** What the hero rides on right now. */
  ride: RideStyle | '';
  /** Promises to others, one per line. */
  errands: string;
  /** Gems in the pouch, or null before anybody can dig for them. */
  shards: number | null;
  /** What an altar has given, the share of its time that is left, and blows that still do nothing. */
  gift: BlessingId | null;
  giftLeft: number;
  giftHolds: number;
  charLevel: number;
  /** Share of the experience for the next level, 0 to 1. */
  xp: number;
  /** Attribute points that wait to be spent. */
  points: number;
  /** The boss that is being fought, empty otherwise. */
  boss: string;
  /** Share of his health, 0 to 1. */
  bossHealth: number;
  /** He is dazed: this is the moment to hit him. */
  bossOpen: boolean;
}

/** A piece that was just picked up. */
export interface Find {
  id: number;
  item: Item;
  better: boolean;
}

/** The saved game, as the title shows it. */
export interface Saved {
  /** Name of the place where it goes on. */
  place: string;
  time: number;
  hard: boolean;
}

/** One line that somebody says. `key` changes with every line. */
export interface Speech {
  name: string;
  role: string;
  key: string;
  text: string;
  more: boolean;
}

export type BannerKind = 'wave' | 'cleared' | 'room' | 'place' | 'danger';

/** The caption of the opening scene. `out` while the black bars leave. */
export interface Scene {
  line: string;
  out: boolean;
}

/** Large words in the middle of the screen. */
export interface Banner {
  id: number;
  text: string;
  sub: string;
  kind: BannerKind;
}

/** One line that helps for a moment. */
export interface Toast {
  id: number;
  text: string;
}

interface UiState {
  screen: Screen;
  /** The big clear map lies over the game. */
  wideMap: boolean;
  /** Loading progress, 0 to 1, and what is being done. */
  progress: number;
  step: string;
  saved: Saved | null;
  hud: Hud;
  banner: Banner | null;
  toast: Toast | null;
  scene: Scene | null;
  /** Where the way through the dark leads. Whoever `walks` through a door sees the name only if it takes long. */
  descent: { layer: number; level: number; name: string; walks: boolean } | null;
  /** The first sentences about a new stage, while somebody already plays in it. */
  tidings: Toast | null;
  /** Somebody is speaking. `more` says whether there is something else to hear. */
  talk: Speech | null;
  /** What the player learns now. */
  lesson: { id: LessonId; keys: readonly Action[] } | null;
  /** Counts up when the player wants to drink but has nothing left. */
  emptyPotion: number;
  /** Grows when a heavy attack was asked for before it was ready. */
  tooEarly: number;
  found: { id: string; layer: number; count: number; all: number } | null;
  /** Counts up when a menu has changed something in the world: bought, put on, learned. */
  changes: number;
  /** The last pieces that were picked up, the newest at the end. */
  finds: readonly Find[];
  summary: Summary | null;
  /** At the end of the story: the names move past. */
  roll: boolean;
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
  wideMap: false,
  progress: 0,
  step: '',
  saved: null,
  hud: {
    health: 100,
    maxHealth: 100,
    venom: 0,
    dread: 0,
    lantern: null,
    candles: '',
    grace: null,
    dash: 1,
    heavy: 1,
    potions: 1,
    drinking: -1,
    wave: 0,
    kills: 0,
    gold: 0,
    place: '',
    level: 0,
    goals: null,
    air: null,
    siege: '',
    ride: '',
    errands: '',
    shards: null,
    gift: null,
    giftLeft: 0,
    giftHolds: 0,
    charLevel: 1,
    xp: 0,
    points: 0,
    boss: '',
    bossHealth: 1,
    bossOpen: false,
  },
  emptyPotion: 0,
  tooEarly: 0,
  banner: null,
  toast: null,
  scene: null,
  descent: null,
  tidings: null,
  talk: null,
  lesson: null,
  found: null,
  changes: 0,
  finds: [],
  summary: null,
  roll: false,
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

let messages = 0;

/** Large words in the middle of the screen. */
export const announce = (text: string, kind: BannerKind, sub = ''): void =>
  useUi.getState().set({ banner: { id: ++messages, text, sub, kind } });

/** Tells something about a new stage while the first steps are taken. */
export const narrate = (text: string): void => useUi.getState().set({ tidings: { id: ++messages, text } });

/** Shows a piece at the edge of the screen for a moment. */
export const showFind = (item: Item, better: boolean): void => {
  const { finds, set } = useUi.getState();
  set({ finds: [...finds.slice(-3), { id: ++messages, item, better }] });
};

/** A short hint at the bottom of the screen. */
export const hint = (text: string): void => useUi.getState().set({ toast: { id: ++messages, text } });

/** Everything that was on the screen once is gone for good. Nothing comes back after a menu was closed. */
export const forget = (id: number): void => {
  const { banner, toast, tidings, finds, set } = useUi.getState();
  if (banner?.id === id) set({ banner: null });
  if (toast?.id === id) set({ toast: null });
  if (tidings?.id === id) set({ tidings: null });
  if (finds.some((f) => f.id === id)) set({ finds: finds.filter((f) => f.id !== id) });
};
