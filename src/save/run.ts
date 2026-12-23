import { UPGRADES } from '../content/realm.ts';
import type { SaveStorage } from '../platform/storage.ts';
import { Growth } from '../sim/entities/growth.ts';
import type { RunState } from '../sim/realm/state.ts';
import { cleanBelongings } from './items.ts';

/** Two places take turns. If the browser dies while writing one, the other still holds the game. */
const SLOTS = ['run-a', 'run-b'] as const;
/** A new format needs a new number and a step in `MIGRATIONS`. */
export const RUN_VERSION = 2;

type Raw = Record<string, unknown>;
/** One step per old version. Each turns the data of that version into the next one. */
const MIGRATIONS: Readonly<Record<number, (data: Raw) => void>> = {
  // 0.4 brought equipment and levels. Whoever has already fought gets the experience for it.
  1: (data) => {
    const growth = new Growth();
    growth.gain(num(data.kills, 0) * 6);
    data.charLevel = growth.charLevel;
    data.xp = growth.xp;
    data.points = growth.points;
  },
};

interface Envelope {
  version: number;
  /** Counts up with every save, so the newest one is known. */
  serial: number;
  sum: number;
  data: string;
}

/** Finds damaged saves. This is no protection against cheating. */
function checksum(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const num = (v: unknown, or: number, lo = 0, hi = 1e9): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
const words = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((w): w is string => typeof w === 'string'))] : [];
const flag = (v: unknown): boolean => v === true;

/** Never trusts what was stored: every value is checked. */
function clean(raw: Raw): RunState | null {
  if (typeof raw.camp !== 'string' || typeof raw.seed !== 'number' || typeof raw.x !== 'number') return null;
  const bought = (typeof raw.upgrades === 'object' && raw.upgrades !== null ? raw.upgrades : {}) as Raw;
  const packs: RunState['packs'] = {};
  if (typeof raw.packs === 'object' && raw.packs !== null)
    for (const [id, list] of Object.entries(raw.packs as Raw))
      if (Array.isArray(list)) packs[id] = list.filter((n): n is number => Number.isInteger(n) && n >= 0);
  return {
    seed: num(raw.seed, 1),
    hard: flag(raw.hard),
    x: num(raw.x, 0, -1e4, 1e4),
    z: num(raw.z, 0, -1e4, 1e4),
    camp: raw.camp,
    health: num(raw.health, 0),
    potions: num(raw.potions, 0, 0, 99),
    gold: Math.floor(num(raw.gold, 0)),
    upgrades: {
      blade: Math.floor(num(bought.blade, 0, 0, UPGRADES.blade.price.length)),
      armour: Math.floor(num(bought.armour, 0, 0, UPGRADES.armour.price.length)),
    },
    time: num(raw.time, 0),
    kills: num(raw.kills, 0),
    deaths: num(raw.deaths, 0),
    night: num(raw.night, 0),
    camps: words(raw.camps),
    chests: words(raw.chests),
    gates: words(raw.gates),
    cracks: words(raw.cracks),
    keepsakes: words(raw.keepsakes),
    ambushes: words(raw.ambushes),
    places: words(raw.places),
    finished: flag(raw.finished),
    packs,
    fog: typeof raw.fog === 'string' ? raw.fog : '',
    ...cleanBelongings(raw),
  };
}

function read(storage: SaveStorage, slot: string): { serial: number; run: RunState } | null {
  const text = storage.read(slot);
  if (!text) return null;
  try {
    const e = JSON.parse(text) as Envelope;
    if (typeof e.data !== 'string' || checksum(e.data) !== e.sum) return null;
    const data = JSON.parse(e.data) as Raw;
    for (let v = e.version; v !== RUN_VERSION; v++) {
      const step = MIGRATIONS[v];
      if (!step) return null;
      step(data);
    }
    const run = clean(data);
    return run ? { serial: num(e.serial, 0), run } : null;
  } catch {
    return null;
  }
}

/** The newest game that can be read, or nothing. */
export function loadRun(storage: SaveStorage): RunState | null {
  let best: { serial: number; run: RunState } | null = null;
  for (const slot of SLOTS) {
    const found = read(storage, slot);
    if (found && (!best || found.serial > best.serial)) best = found;
  }
  return best?.run ?? null;
}

export function saveRun(storage: SaveStorage, run: RunState): void {
  const serials = SLOTS.map((slot) => read(storage, slot)?.serial ?? -1);
  const older = serials[0] <= serials[1] ? 0 : 1;
  const data = JSON.stringify(run);
  storage.write(
    SLOTS[older],
    JSON.stringify({
      version: RUN_VERSION,
      serial: Math.max(...serials) + 1,
      sum: checksum(data),
      data,
    } satisfies Envelope),
  );
}

export function eraseRun(storage: SaveStorage): void {
  for (const slot of SLOTS) storage.remove(slot);
}
