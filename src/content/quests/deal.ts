import { Rng } from '../../shared/rng.ts';
import { TALES } from './tales.ts';
import type { QuestKind, Tale } from './types.ts';

/** One part of one tale that happens in a level. */
export interface Errand {
  tale: Tale;
  part: number;
}

/** Levels of a layer that can hold a tale. The tenth belongs to the boss. */
const LAST = 9;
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
  for (const tale of tales) {
    if (PARTS[tale.kind]) continue;
    if (tale.kind === 'pickaxe') {
      levels[1].push({ tale, part: 0 });
      continue;
    }
    let best: number[] = [];
    let least = Number.POSITIVE_INFINITY;
    for (let n = layer === 1 ? 2 : 1; n <= LAST; n++) {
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
