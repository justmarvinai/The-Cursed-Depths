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

export interface Records {
  bestWave: number;
  bestKills: number;
  bestTime: number;
  runs: number;
}

const RECORDS_VERSION = 1;
export const NO_RECORDS: Records = { bestWave: 0, bestKills: 0, bestTime: 0, runs: 0 };

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

export const loadRecords = (storage: SaveStorage): Records =>
  loadRecord(storage, 'records', RECORDS_VERSION, NO_RECORDS, (raw) => ({
    bestWave: count(raw.bestWave),
    bestKills: count(raw.bestKills),
    bestTime: count(raw.bestTime),
    runs: count(raw.runs),
  }));

/** Adds a finished run and says whether it was the best one so far. */
export function addRun(
  storage: SaveStorage,
  run: { wave: number; kills: number; time: number },
): { records: Records; best: boolean } {
  const old = loadRecords(storage);
  const best = run.wave > old.bestWave || (run.wave === old.bestWave && run.kills > old.bestKills);
  const records: Records = {
    bestWave: Math.max(old.bestWave, run.wave),
    bestKills: Math.max(old.bestKills, run.kills),
    bestTime: Math.max(old.bestTime, run.time),
    runs: old.runs + 1,
  };
  saveRecord(storage, 'records', RECORDS_VERSION, records);
  return { records, best };
}
