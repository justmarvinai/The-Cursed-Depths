import type { Item } from '../items/types.ts';
import type { Marked, Spot } from '../map.ts';

/** What a sidequest asks for. Each kind plays differently. */
export type QuestKind =
  'pickaxe' | 'thief' | 'lead' | 'hold' | 'search' | 'lamps' | 'melody' | 'wager' | 'letter' | 'parts';

/** Whose body it is. */
export type SoulBody = 'miner' | 'woman' | 'granny' | 'child' | 'boy' | 'elder' | 'thief' | 'runa' | 'mole';

/** What somebody has to say at the beginning, in between, at the end, and later. */
export type TaleList = 'ask' | 'wait' | 'thanks' | 'after';

/** One small story: who asks, and for what. Its words are in `text/tales.ts`. */
export interface Tale {
  id: string;
  kind: QuestKind;
  layer: number;
  body: SoulBody;
  /** What it is about: the wheel, the tin soldiers, the crystals that sing. */
  thing?: string;
  /** Not a soul, but somebody who breathes. */
  alive?: true;
}

/** A place in a level that belongs to a tale. */
export interface QuestSpot extends Marked {
  tale: string;
  /** Tales that lead through several levels have several parts. The first one is 0. */
  part: number;
  /** Where somebody looks, in degrees. */
  turn?: number;
  /** What else belongs to it: a fire, lamps, lost things, hiding places. */
  points: readonly Spot[];
}

/** What a saved game knows about a tale. */
export interface QuestRecord {
  phase: 'new' | 'open' | 'done';
  /** Numbers that are already done: lost things, pieces, rounds. */
  got: number[];
  /** Nothing is missing any more, but nobody has said thank you yet. */
  ready?: true;
  /** What a thief has taken. */
  gold?: number;
  potions?: number;
  item?: Item;
}
