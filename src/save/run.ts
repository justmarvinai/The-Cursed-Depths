import { CHAMPIONS, type ChampionId } from '../content/champions.ts';
import { BAG } from '../content/items/loot.ts';
import { LAYERS, STAGE, UPGRADES } from '../content/realm.ts';
import type { SaveStorage } from '../platform/storage.ts';
import { Growth } from '../sim/entities/growth.ts';
import { widen } from '../sim/realm/fog.ts';
import { depthOfCamp, keepsakesOf, levelsOf, PLANS } from '../sim/realm/layers.ts';
import type { RunState } from '../sim/realm/state.ts';
import { cleanBelongings } from './items.ts';
import { cleanQuests } from './quests.ts';

/** Two places take turns. If the browser dies while writing one, the other still holds the game. */
const SLOTS = ['run-a', 'run-b'] as const;
/** A new format needs a new number and a step in `MIGRATIONS`. */
export const RUN_VERSION = 10;

type Raw = Record<string, unknown>;
/** Until 0.11.3 the jungle was the fourth layer. Where each old number is now. */
const MOVED: Readonly<Record<number, number>> = { 1: 1, 2: 3, 3: 4, 4: 2, 5: 5, 6: 6 };
/** The old number of a layer that is known by its new one. */
const before = (layer: number): number => Number(Object.keys(MOVED).find((l) => MOVED[Number(l)] === layer));
/** The levels that 0.11.6 built anew, most of them because their obstacles became harder. */
const REBUILT = [
  ...['1.4', '1.5', '1.8', '2.2', '2.5', '2.6', '2.8', '3.2', '3.8', '3.9'],
  ...['4.3', '4.4', '4.8', '5.3', '5.5', '5.8'],
] as const;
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
  // 0.5 made the mine wider: the Foreman's hall lies east of everything else.
  2: (data) => {
    if (typeof data.fog === 'string') data.fog = widen(data.fog, 44, 60, 80);
    data.entered = true;
    data.finished = false;
  },
  // 0.6 put hordes and champions into the depths. Who lives where is new, so everybody is back.
  // It also opened the second layer.
  3: (data) => {
    data.packs = {};
    data.champions = [];
    data.layer = 1;
    data.finished = false;
    data.fogs = typeof data.fog === 'string' ? { 'old-mine': data.fog } : {};
    if (Array.isArray(data.loot))
      for (const f of data.loot) if (typeof f === 'object' && f !== null) (f as Raw).layer = 1;
  },
  // 0.9 remembers whether the flame of the Lanternbearer's Grace still burns.
  // Until then a game was finished behind the last boss there was. Now only the end of the story counts.
  4: (data) => {
    data.grace = true;
    data.finished = false;
  },
  // 0.10 dug the mine anew: every layer has ten levels, and no two games have the same ones. The hero keeps all
  // that they are and carry. They go on at the beginning of their layer, or below it if its boss is beaten.
  5: (data) => {
    const won = (typeof data.bosses === 'object' && data.bosses !== null ? data.bosses : {}) as Raw;
    const old = ['foreman', 'warden', 'flameColossus', 'ancientRoot'];
    const layer = Math.floor(num(data.layer, 1, 1, 5));
    const boss = won[old[layer - 1]];
    const beaten = typeof boss === 'object' && boss !== null && (boss as Raw).won === true;
    data.layer = beaten ? layer + 1 : layer;
    data.level = 1;
    // Nowhere yet: whoever opens the game puts them at the first fire.
    data.camp = '';
    data.x = data.z = 0;
    data.loot = [];
    data.trader = null;
    data.packs = {};
    data.fogs = {};
    data.finished = false;
    // The spirit has moved one layer further down, and whoever has seen the end may see it again.
    delete won.unquietOne;
    for (const list of ['chests', 'gates', 'cracks', 'ambushes', 'champions', 'places', 'guards'])
      data[list] = [];
    // What was found above stays, and its fires still burn. Here, everything waits to be found again.
    const below = Array.from({ length: LAYERS }, (_, i) => i + 1).filter((l) => l >= Number(data.layer));
    const again = new Set(below.flatMap((l) => keepsakesOf(MOVED[l])));
    data.keepsakes = words(data.keepsakes).filter((k) => !again.has(k));
    data.camps = words(data.camps).filter((c) => before(depthOfCamp(c).layer) < Number(data.layer));
  },
  // 0.11 filled the levels with more people, with things that break, and with errands. The caves are not the same
  // any more, so the hero goes on at the first fire of their level.
  6: (data) => {
    data.camp = '';
    data.x = data.z = 0;
    data.loot = [];
    data.fogs = {};
    data.packs = {};
    data.smashed = {};
    data.quests = {};
    data.shards = 0;
    data.ores = [];
    data.shrines = [];
    // The owner of the pickaxe waits in the very first level. Whoever is far below keeps being able to go back.
    data.pick = false;
  },
  // 0.11.2 made the standing mine carts useful. Nobody has touched one yet.
  7: (data) => {
    data.carts = [];
  },
  // 0.11.5 put the jungle behind the mine and gave most levels a task of their own. The hero keeps all that they
  // are and carry, everybody they have beaten, and the way: fires at the beginning of a level still burn, and
  // open doors stay open. Inside the levels everything is new.
  8: (data) => {
    const old = Math.floor(num(data.layer, 1, 1, 6));
    const won = (typeof data.bosses === 'object' && data.bosses !== null ? data.bosses : {}) as Raw;
    const beaten = (boss: string): boolean => {
      const b = won[boss];
      return typeof b === 'object' && b !== null && (b as Raw).won === true;
    };
    const now = (id: string): string =>
      id.replace(/^(fire|door|back)-(\d)\./, (_, what, l) => `${what}-${MOVED[Number(l)] ?? l}.`);
    // Handmade fires were in the middle of a level. Only the very first one of a layer has kept its place.
    const first = new Set(PLANS.flatMap((p) => p.plans[0].camps?.map((c) => c.id) ?? []));
    const camps = words(data.camps);
    const seen = camps.some((c) => c.startsWith('fire-4.') || c === 'camp-gate');
    data.camps = camps.map(now).filter((c) => c.startsWith('fire-') || first.has(c));
    data.gates = words(data.gates)
      .map(now)
      .filter((g) => /^(door|back|gate-grave)/.test(g));
    data.layer = MOVED[old];
    if ((old === 2 || old === 3) && !seen) {
      // The jungle lies above them now, and they have never seen it.
      data.layer = STAGE.jungle;
      data.level = 1;
    } else if (old === 4 && beaten('flameColossus')) {
      // They have already been in the ice and in the fire. The way on is not longer for them than it was.
      data.camps = [...words(data.camps), 'camp-door'];
    }
    data.camp = '';
    data.x = data.z = 0;
    data.loot = [];
    data.trader = null;
    data.packs = {};
    data.smashed = {};
    // An empty map still says that somebody has been there.
    data.fogs = Object.fromEntries(Object.keys(texts(data.fogs)).map((id) => [id, '']));
    for (const list of ['chests', 'cracks', 'hollows', 'ambushes', 'guards', 'risen', 'freed', 'ores'])
      data[list] = [];
    data.shrines = [];
    data.carts = [];
    data.works = [];
    // Promises that were kept stay kept. Whatever the thief has in his bag comes back by itself.
    const tales = (typeof data.quests === 'object' && data.quests !== null ? data.quests : {}) as Raw;
    const bag: unknown[] = Array.isArray(data.bag) ? [...data.bag] : [];
    for (const [id, tale] of Object.entries(tales)) {
      if (typeof tale !== 'object' || tale === null || (tale as Raw).phase === 'done') continue;
      const { gold, potions, item } = tale as Raw;
      // No room in the bag: the thief keeps it until somebody catches him.
      if (item && bag.length >= BAG) continue;
      data.gold = num(data.gold, 0) + num(gold, 0);
      data.potions = num(data.potions, 0) + num(potions, 0);
      if (item) bag.push(item);
      delete tales[id];
    }
    data.quests = tales;
    data.bag = bag;
  },
  // 0.11.6 made the levels with obstacles harder, so they look different inside. Everything that was found or
  // beaten there is forgotten. Fires still burn, open doors stay open, and all other levels are as they were.
  9: (data) => {
    const anew = (id: string): boolean =>
      REBUILT.some((l) => id.startsWith(l) && !/^\d/.test(id.slice(l.length)));
    const at = `${num(data.layer, 1)}.${num(data.level, 1)}`;
    const maps = new Set(
      REBUILT.map((l) => {
        const [layer, level] = l.split('.').map(Number);
        return `${PLANS[layer - 1].id}-${level}`;
      }),
    );
    for (const list of [
      'chests',
      'cracks',
      'hollows',
      'guards',
      'risen',
      'freed',
      'ores',
      'shrines',
      'works',
    ])
      data[list] = words(data[list]).filter((id) => !anew(id));
    // Doors have the name of their level at the end, gates at the beginning.
    data.gates = words(data.gates).filter((id) => !anew(id));
    data.carts = words(data.carts).filter((id) => ![...maps].some((m) => id.startsWith(`${m}-`)));
    data.fogs = Object.fromEntries(
      Object.entries(texts(data.fogs)).map(([id, fog]) => [id, maps.has(id) ? '' : fog]),
    );
    data.smashed = Object.fromEntries(Object.entries(texts(data.smashed)).filter(([id]) => !maps.has(id)));
    if (Array.isArray(data.loot))
      data.loot = data.loot.filter((f: unknown) => {
        if (typeof f !== 'object' || f === null) return false;
        const { layer, level } = f as Raw;
        return !anew(`${layer}.${level}`);
      });
    if (!anew(at)) return;
    data.camp = '';
    data.x = data.z = 0;
    data.packs = {};
    data.trader = null;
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

/** A list of texts with names. */
function texts(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const [id, text] of Object.entries(raw as Raw)) if (typeof text === 'string') out[id] = text;
  return out;
}

function bosses(raw: unknown): RunState['bosses'] {
  const out: RunState['bosses'] = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const [id, b] of Object.entries(raw as Raw)) {
    if (typeof b !== 'object' || b === null) continue;
    const { tries, won, time, paid, taken } = b as Raw;
    out[id] = {
      tries: num(tries, 0),
      won: flag(won),
      time: num(time, 0),
      paid: flag(won) && flag(paid),
      taken: flag(won) && flag(taken),
    };
  }
  return out;
}

/** Never trusts what was stored: every value is checked. */
function clean(raw: Raw): RunState | null {
  if (typeof raw.camp !== 'string' || typeof raw.seed !== 'number' || typeof raw.x !== 'number') return null;
  const bought = (typeof raw.upgrades === 'object' && raw.upgrades !== null ? raw.upgrades : {}) as Raw;
  const packs: RunState['packs'] = {};
  if (typeof raw.packs === 'object' && raw.packs !== null)
    for (const [id, list] of Object.entries(raw.packs as Raw))
      if (Array.isArray(list)) packs[id] = list.filter((n): n is number => Number.isInteger(n) && n >= 0);
  const layer = Math.floor(num(raw.layer, 1, 1, LAYERS));
  return {
    seed: num(raw.seed, 1),
    hard: flag(raw.hard),
    layer,
    level: Math.floor(num(raw.level, 1, 1, levelsOf(layer))),
    x: num(raw.x, 0, -1e4, 1e4),
    z: num(raw.z, 0, -1e4, 1e4),
    camp: raw.camp,
    health: num(raw.health, 0),
    potions: num(raw.potions, 0, 0, 99),
    grace: raw.grace === true,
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
    hollows: words(raw.hollows),
    keepsakes: words(raw.keepsakes),
    ambushes: words(raw.ambushes),
    champions: words(raw.champions).filter((c): c is ChampionId => c in CHAMPIONS),
    guards: words(raw.guards),
    risen: words(raw.risen),
    freed: words(raw.freed),
    places: words(raw.places),
    bosses: bosses(raw.bosses),
    entered: flag(raw.entered),
    finished: flag(raw.finished),
    packs,
    fogs: texts(raw.fogs),
    smashed: texts(raw.smashed),
    quests: cleanQuests(raw.quests),
    pick: flag(raw.pick),
    shards: Math.floor(num(raw.shards, 0, 0, 9999)),
    ores: words(raw.ores),
    shrines: words(raw.shrines),
    carts: words(raw.carts),
    works: words(raw.works),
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
