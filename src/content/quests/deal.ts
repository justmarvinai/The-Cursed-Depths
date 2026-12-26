import { Rng } from '../../shared/rng.ts';
import { STAGE } from '../realm.ts';
import { TALES } from './tales.ts';
import type { QuestKind, Tale } from './types.ts';

/** One part of one tale that happens in a level. */
export interface Errand {
  tale: Tale;
  part: number;
}

/** Levels of a layer that can hold a tale. The tenth belongs to the boss. */
const LAST = 9;
/**
 * Levels that are caves and nothing else. Whoever has to be led, hunted or looked for needs them: between
 * bridges, traps and riddles the way would be too short or too dangerous.
 */
export const CAVES: Readonly<Record<number, readonly number[]>> = {
  [STAGE.mine]: [1, 3, 9],
  [STAGE.jungle]: [1, 4, 7],
  [STAGE.frost]: [1, 5],
  [STAGE.lava]: [1, 5, 9],
  [STAGE.tombs]: [1, 9],
};
const ROAMING: ReadonlySet<QuestKind> = new Set(['pickaxe', 'lead', 'lamps', 'thief', 'search']);
/** Tales that lead through several levels, and how many parts they have. */
const PARTS: Partial<Record<QuestKind, number>> = { letter: 2, parts: 4 };

/**
 * Which tale happens in which level of a layer, for one game. The long ones come first, because their parts
 * need some distance. The others go where nothing happens yet, so no level has three while another has none.
 */
export function deal(seed: number, layer: number): Errand[][] {
  const rng = new Rng(seed * 7 + layer * 1013, 71);
  const levels: Errand[][] = Array.from({ length: LAST + 1 }, () => []);
  const tales = TALES.filter((t) => t.layer === layer);
  rng.shuffle(tales);
  const long = tales.filter((t) => PARTS[t.kind]);
  for (const tale of long) {
    if (tale.kind === 'letter') {
      const from = rng.int(2, 4);
      levels[from].push({ tale, part: 0 });
      levels[from + rng.int(2, 4)].push({ tale, part: 1 });
      continue;
    }
    // Who asks for them, and the three pieces, each a level or two further down
    let at = rng.int(1, 2);
    for (let part = 0; part < 4; part++) {
      levels[at].push({ tale, part });
      at = Math.min(LAST - (2 - part), at + rng.int(1, 3));
    }
  }
  // Those who need caves choose before the others, who are content with any level.
  const short = tales.filter((t) => !PARTS[t.kind]);
  for (const tale of [
    ...short.filter((t) => ROAMING.has(t.kind)),
    ...short.filter((t) => !ROAMING.has(t.kind)),
  ]) {
    if (tale.kind === 'pickaxe') {
      levels[1].push({ tale, part: 0 });
      continue;
    }
    let best: number[] = [];
    let least = Number.POSITIVE_INFINITY;
    // The very first level has enough to tell already.
    const first = layer === STAGE.mine ? 2 : 1;
    for (let n = first; n <= LAST; n++) {
      if (ROAMING.has(tale.kind) && !CAVES[layer]?.includes(n)) continue;
      if (levels[n].length > least) continue;
      if (levels[n].length < least) best = [];
      least = levels[n].length;
      best.push(n);
    }
    levels[rng.pick(best)].push({ tale, part: 0 });
  }
  return levels;
}

/** What happens in one level of a game. */
export const errandsOf = (seed: number, layer: number, level: number): readonly Errand[] =>
  deal(seed, layer)[level] ?? [];
