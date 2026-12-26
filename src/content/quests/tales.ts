import { STAGE } from '../realm.ts';
import { TALE_TEXT } from '../text/tales.ts';
import { QUEST } from './rules.ts';
import type { Tale, TaleList } from './types.ts';

/** Every tale of the game. Nobody meets the same person twice in one game, except for the thief. */
export const TALES: readonly Tale[] = [
  // The Old Mine
  { id: 'runa', kind: 'pickaxe', layer: STAGE.mine, body: 'runa', thing: 'pickaxe', alive: true },
  { id: 'button', kind: 'lead', layer: STAGE.mine, body: 'mole', alive: true },
  { id: 'oren', kind: 'lamps', layer: STAGE.mine, body: 'boy' },
  { id: 'grete', kind: 'hold', layer: STAGE.mine, body: 'woman', thing: 'soulWinch' },
  { id: 'tobias', kind: 'search', layer: STAGE.mine, body: 'miner', thing: 'tinSoldier' },
  { id: 'anselm', kind: 'letter', layer: STAGE.mine, body: 'elder' },
  { id: 'hannes', kind: 'wager', layer: STAGE.mine, body: 'miner' },
  { id: 'magpie1', kind: 'thief', layer: STAGE.mine, body: 'thief' },
  // The Frost Caverns
  { id: 'mila', kind: 'lead', layer: STAGE.frost, body: 'child' },
  { id: 'jorunn', kind: 'hold', layer: STAGE.frost, body: 'woman', thing: 'soulHearth' },
  { id: 'rasmus', kind: 'search', layer: STAGE.frost, body: 'miner', thing: 'sledBell' },
  { id: 'alma', kind: 'melody', layer: STAGE.frost, body: 'granny', thing: 'songIce' },
  { id: 'ansgar', kind: 'parts', layer: STAGE.frost, body: 'miner', thing: 'bellPiece' },
  { id: 'ingrid', kind: 'wager', layer: STAGE.frost, body: 'woman' },
  { id: 'magpie2', kind: 'thief', layer: STAGE.frost, body: 'thief' },
  // The Lava Chambers
  { id: 'veit', kind: 'lead', layer: STAGE.lava, body: 'elder' },
  { id: 'ada', kind: 'hold', layer: STAGE.lava, body: 'child', thing: 'soulHearth' },
  { id: 'kilian', kind: 'search', layer: STAGE.lava, body: 'miner', thing: 'glassBird' },
  { id: 'brand', kind: 'melody', layer: STAGE.lava, body: 'miner', thing: 'songAnvil' },
  { id: 'pell', kind: 'lamps', layer: STAGE.lava, body: 'elder' },
  { id: 'rook', kind: 'wager', layer: STAGE.lava, body: 'miner' },
  { id: 'livia', kind: 'letter', layer: STAGE.lava, body: 'woman' },
  { id: 'magpie3', kind: 'thief', layer: STAGE.lava, body: 'thief' },
  // The Enchanted Jungle
  { id: 'fritz', kind: 'lead', layer: STAGE.jungle, body: 'miner' },
  { id: 'marthe', kind: 'hold', layer: STAGE.jungle, body: 'granny', thing: 'soulBlossom' },
  { id: 'ilse', kind: 'search', layer: STAGE.jungle, body: 'child', thing: 'moonSeed' },
  { id: 'jonas', kind: 'melody', layer: STAGE.jungle, body: 'miner', thing: 'songFlower' },
  { id: 'klara', kind: 'parts', layer: STAGE.jungle, body: 'woman', thing: 'herbPage' },
  { id: 'vera', kind: 'letter', layer: STAGE.jungle, body: 'granny' },
  { id: 'magpie4', kind: 'thief', layer: STAGE.jungle, body: 'thief' },
  // The Forgotten Tombs
  { id: 'ysolde', kind: 'lead', layer: STAGE.tombs, body: 'woman' },
  { id: 'malachai', kind: 'hold', layer: STAGE.tombs, body: 'elder', thing: 'soulShrine' },
  { id: 'nameless', kind: 'search', layer: STAGE.tombs, body: 'miner', thing: 'namePlate' },
  { id: 'albrecht', kind: 'lamps', layer: STAGE.tombs, body: 'elder' },
  { id: 'odrik', kind: 'wager', layer: STAGE.tombs, body: 'miner' },
  { id: 'minna', kind: 'parts', layer: STAGE.tombs, body: 'child', thing: 'crownPiece' },
  { id: 'magpie5', kind: 'thief', layer: STAGE.tombs, body: 'thief' },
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
