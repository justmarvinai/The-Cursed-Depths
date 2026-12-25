import { TALE_TEXT } from '../text/tales.ts';
import { QUEST } from './rules.ts';
import type { Tale, TaleList } from './types.ts';

/** Every tale of the game. Nobody meets the same person twice in one game, except for the thief. */
export const TALES: readonly Tale[] = [
  // The Old Mine
  { id: 'runa', kind: 'pickaxe', layer: 1, body: 'runa', thing: 'pickaxe', alive: true },
  { id: 'button', kind: 'lead', layer: 1, body: 'mole', alive: true },
  { id: 'oren', kind: 'lamps', layer: 1, body: 'boy' },
  { id: 'grete', kind: 'hold', layer: 1, body: 'woman', thing: 'soulWinch' },
  { id: 'tobias', kind: 'search', layer: 1, body: 'miner', thing: 'tinSoldier' },
  { id: 'anselm', kind: 'letter', layer: 1, body: 'elder' },
  { id: 'hannes', kind: 'wager', layer: 1, body: 'miner' },
  { id: 'magpie1', kind: 'thief', layer: 1, body: 'thief' },
  // The Frost Caverns
  { id: 'mila', kind: 'lead', layer: 2, body: 'child' },
  { id: 'jorunn', kind: 'hold', layer: 2, body: 'woman', thing: 'soulHearth' },
  { id: 'rasmus', kind: 'search', layer: 2, body: 'miner', thing: 'sledBell' },
  { id: 'alma', kind: 'melody', layer: 2, body: 'granny', thing: 'songIce' },
  { id: 'ansgar', kind: 'parts', layer: 2, body: 'miner', thing: 'bellPiece' },
  { id: 'ingrid', kind: 'wager', layer: 2, body: 'woman' },
  { id: 'magpie2', kind: 'thief', layer: 2, body: 'thief' },
  // The Lava Chambers
  { id: 'veit', kind: 'lead', layer: 3, body: 'elder' },
  { id: 'ada', kind: 'hold', layer: 3, body: 'child', thing: 'soulHearth' },
  { id: 'kilian', kind: 'search', layer: 3, body: 'miner', thing: 'glassBird' },
  { id: 'brand', kind: 'melody', layer: 3, body: 'miner', thing: 'songAnvil' },
  { id: 'pell', kind: 'lamps', layer: 3, body: 'elder' },
  { id: 'rook', kind: 'wager', layer: 3, body: 'miner' },
  { id: 'livia', kind: 'letter', layer: 3, body: 'woman' },
  { id: 'magpie3', kind: 'thief', layer: 3, body: 'thief' },
  // The Enchanted Jungle
  { id: 'fritz', kind: 'lead', layer: 4, body: 'miner' },
  { id: 'marthe', kind: 'hold', layer: 4, body: 'granny', thing: 'soulBlossom' },
  { id: 'ilse', kind: 'search', layer: 4, body: 'child', thing: 'moonSeed' },
  { id: 'jonas', kind: 'melody', layer: 4, body: 'miner', thing: 'songFlower' },
  { id: 'klara', kind: 'parts', layer: 4, body: 'woman', thing: 'herbPage' },
  { id: 'vera', kind: 'letter', layer: 4, body: 'granny' },
  { id: 'magpie4', kind: 'thief', layer: 4, body: 'thief' },
  // The Forgotten Tombs
  { id: 'ysolde', kind: 'lead', layer: 5, body: 'woman' },
  { id: 'malachai', kind: 'hold', layer: 5, body: 'elder', thing: 'soulShrine' },
  { id: 'nameless', kind: 'search', layer: 5, body: 'miner', thing: 'namePlate' },
  { id: 'albrecht', kind: 'lamps', layer: 5, body: 'elder' },
  { id: 'odrik', kind: 'wager', layer: 5, body: 'miner' },
  { id: 'minna', kind: 'parts', layer: 5, body: 'child', thing: 'crownPiece' },
  { id: 'magpie5', kind: 'thief', layer: 5, body: 'thief' },
];

const BY_ID = new Map(TALES.map((t) => [t.id, t]));
export const taleOf = (id: string): Tale => {
  const tale = BY_ID.get(id);
  if (!tale) throw new Error(`Unknown tale "${id}"`);
  return tale;
};

/** How many lines somebody has. The rules need the number, the words belong to the interface. */
export const linesOf = (id: string, list: 'ask' | 'thanks'): number => TALE_TEXT[id][list].length;

/** The words of one line. Part 1 of a letter is said by whoever waits for it. */
export function wordsOf(id: string, part: number, list: TaleList, line: number): string {
  const text = TALE_TEXT[id];
  if (list === 'wait') return ((part === 1 && text.other) || text).wait;
  return list === 'after' ? (text.after ?? text.wait) : text[list][line];
}

/** Seconds that somebody needs to read this without haste. */
export const readingTime = (words: string): number => QUEST.reads.least + words.length * QUEST.reads.letter;
