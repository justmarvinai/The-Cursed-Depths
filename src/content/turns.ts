import type { GrowthKind } from './growth.ts';
import { STAGE } from './realm.ts';

/** What travels along with the ground of another stage. */
export type SproutKind = 'green' | 'cold' | 'burnt' | 'dead' | 'mine';

/** How a level differs from its stage. */
export interface Turn {
  /** It covers so much at the first door, and so much at the last one. 0: nothing, 1: everything. */
  growth?: { kind: GrowthKind; low: number; high: number };
  sprouts?: { kind: SproutKind; low: number; high: number };
  /** Whose stone its walls are made of, by the look of the stage. */
  stone?: number;
  /** Deep water has come into its caves. */
  flooded?: true;
}

/** Looks, not positions: whose stone it is. */
const ROCK = 1;
const MASONRY = 5;

const both = (kind: GrowthKind, sprout: SproutKind, low: number, high: number): Turn => ({
  growth: { kind, low, high },
  sprouts: { kind: sprout, low, high },
});

/**
 * Nobody can say where one stage ends and the next one begins. The last levels of a stage already belong a little
 * to the next one, and the first one still remembers what was above it. Some levels in between are different too.
 */
export const TURNS: Readonly<Record<number, Readonly<Partial<Record<number, Turn>>>>> = {
  [STAGE.mine]: {
    3: { growth: { kind: 'algae', low: 0.12, high: 0.4 }, flooded: true },
    7: { growth: { kind: 'algae', low: 0.32, high: 0.46 } },
    8: both('moss', 'green', 0, 0.36),
    9: both('moss', 'green', 0.36, 0.72),
    10: both('moss', 'green', 0.62, 1),
  },
  [STAGE.jungle]: {
    1: both('gravel', 'mine', 0.8, 0),
    3: { growth: { kind: 'moss', low: 0.22, high: 0.36 }, stone: MASONRY },
    8: both('rime', 'cold', 0, 0.36),
    9: both('rime', 'cold', 0.36, 0.7),
    10: both('snow', 'cold', 0.6, 1),
  },
  [STAGE.frost]: {
    1: both('moss', 'green', 0.7, 0),
    2: { growth: { kind: 'ice', low: 0.7, high: 0.9 } },
    5: { growth: { kind: 'ice', low: 0.9, high: 0.5 } },
    7: { growth: { kind: 'snow', low: 0.5, high: 0.66 }, stone: ROCK },
    8: both('ash', 'burnt', 0, 0.3),
    9: both('ash', 'burnt', 0.3, 0.72),
    10: both('ash', 'burnt', 0.6, 1),
  },
  [STAGE.lava]: {
    1: both('rime', 'cold', 0.75, 0),
    7: { growth: { kind: 'ash', low: 0.42, high: 0.56 }, stone: MASONRY },
    8: both('bone', 'dead', 0, 0.34),
    9: both('bone', 'dead', 0.34, 0.74),
    10: both('bone', 'dead', 0.6, 1),
  },
  [STAGE.tombs]: {
    1: both('ash', 'burnt', 0.75, 0),
    5: { growth: { kind: 'bone', low: 0.4, high: 0.5 }, stone: ROCK },
  },
};

export const turnOf = (layer: number, level: number): Turn | null => TURNS[layer]?.[level] ?? null;
