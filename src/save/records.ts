import type { SaveStorage } from '../platform/storage.ts';

/** Every record carries a version. A new format needs a new number and a step in `migrate`. */
interface Envelope {
  version: number;
  data: unknown;
}

export function loadRecord<T extends object>(
  storage: SaveStorage,
  key: string,
  version: number,
  defaults: T,
  clean: (raw: Record<string, unknown>, defaults: T) => T,
  /** One step per old version. Each turns the data of that version into the next one. */
  migrate: Readonly<Record<number, (data: Record<string, unknown>) => void>> = {},
): T {
  const text = storage.read(key);
  if (!text) return { ...defaults };
  try {
    const envelope = JSON.parse(text) as Envelope;
    if (typeof envelope.data !== 'object' || envelope.data === null) return { ...defaults };
    const data = envelope.data as Record<string, unknown>;
    for (let v = envelope.version; v !== version; v++) {
      const step = migrate[v];
      if (!step) return { ...defaults };
      step(data);
    }
    return clean(data, defaults);
  } catch {
    return { ...defaults };
  }
}

export function saveRecord(storage: SaveStorage, key: string, version: number, data: object): void {
  storage.write(key, JSON.stringify({ version, data } satisfies Envelope));
}

// ---- Statistics

/** The best victories over one boss. Only true for bosses that were beaten at least once. */
export interface BossBest {
  wins: number;
  /** Seconds of the shortest fight. */
  fight: number;
  /** Shortest playing time from the first step in the mine to the victory. */
  time: number;
  /** Fewest deaths in one game before the victory. */
  deaths: number;
  /** Beaten in a game with one life. */
  hard: boolean;
}

export interface Records {
  // Practice
  bestWave: number;
  bestKills: number;
  bestTime: number;
  runs: number;
  /** Seconds that somebody has played this game at all, in the village and in every menu of the hero as well. */
  total: number;
  // The mine, over all games
  games: number;
  slain: number;
  deaths: number;
  /** Seconds in the mine. Time stands still there while a menu is open. */
  played: number;
  charLevel: number;
  bosses: Readonly<Record<string, BossBest>>;
}

/** Version 2 (0.5) added everything about the open world, version 3 (0.11.3) the whole time. */
const RECORDS_VERSION = 3;
export const NO_RECORDS: Records = {
  bestWave: 0,
  bestKills: 0,
  bestTime: 0,
  runs: 0,
  total: 0,
  games: 0,
  slain: 0,
  deaths: 0,
  played: 0,
  charLevel: 0,
  bosses: {},
};
/** Missing numbers are filled in while cleaning. The time of old games in the mine is not lost. */
const MIGRATIONS = {
  1: (): void => {},
  2: (data: Record<string, unknown>): void => {
    data.total = data.played;
  },
};

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

export const loadRecords = (storage: SaveStorage): Records =>
  loadRecord(
    storage,
    'records',
    RECORDS_VERSION,
    NO_RECORDS,
    (raw) => ({
      bestWave: count(raw.bestWave),
      bestKills: count(raw.bestKills),
      bestTime: count(raw.bestTime),
      runs: count(raw.runs),
      total: count(raw.total),
      games: count(raw.games),
      slain: count(raw.slain),
      deaths: count(raw.deaths),
      played: count(raw.played),
      charLevel: count(raw.charLevel),
      bosses: bests(raw.bosses),
    }),
    MIGRATIONS,
  );

function bests(raw: unknown): Records['bosses'] {
  const out: Record<string, BossBest> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const [id, b] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof b !== 'object' || b === null) continue;
    const { wins, fight, time, deaths, hard } = b as Record<string, unknown>;
    if (count(wins) === 0) continue;
    out[id] = {
      wins: count(wins),
      fight: count(fight),
      time: count(time),
      deaths: count(deaths),
      hard: hard === true,
    };
  }
  return out;
}

/** Changes some of the numbers and writes them down. */
export function updateRecords(storage: SaveStorage, change: (old: Records) => Partial<Records>): Records {
  const old = loadRecords(storage);
  const records = { ...old, ...change(old) };
  saveRecord(storage, 'records', RECORDS_VERSION, records);
  return records;
}

/** The better of two victories in every respect. */
export function bestOf(old: BossBest | undefined, now: Omit<BossBest, 'wins'>): BossBest {
  if (!old) return { ...now, wins: 1 };
  return {
    wins: old.wins + 1,
    fight: Math.min(old.fight, now.fight),
    time: Math.min(old.time, now.time),
    deaths: Math.min(old.deaths, now.deaths),
    hard: old.hard || now.hard,
  };
}

/** Adds a finished run and says whether it was the best one so far. */
export function addRun(
  storage: SaveStorage,
  run: { wave: number; kills: number; time: number },
): { records: Records; best: boolean } {
  let best = false;
  const records = updateRecords(storage, (old) => {
    best = run.wave > old.bestWave || (run.wave === old.bestWave && run.kills > old.bestKills);
    return {
      bestWave: Math.max(old.bestWave, run.wave),
      bestKills: Math.max(old.bestKills, run.kills),
      bestTime: Math.max(old.bestTime, run.time),
      runs: old.runs + 1,
    };
  });
  return { records, best };
}
