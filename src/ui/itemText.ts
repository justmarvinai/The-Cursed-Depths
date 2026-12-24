import { AFFIXES } from '../content/items/affixes.ts';
import { BURIED, BURNT, FROSTED, GROWN, makeOf } from '../content/items/look.ts';
import type { Bonus, Item } from '../content/items/types.ts';
import { TEXT } from '../content/text/en.ts';

const WHOLE = new Set(['critHeal', 'killHeal', ...AFFIXES.filter((a) => a.whole).map((a) => a.stat)]);

/** "Sharp Longsword of the Ox": the first bonus stands before the name, the second one after it. */
export function nameOf(item: Item): string {
  const { unique, base, frostBase, lavaBase, jungleBase, tombBase, words } = TEXT.item;
  const made: Readonly<Record<number, typeof base>> = {
    [FROSTED]: frostBase,
    [BURNT]: lavaBase,
    [GROWN]: jungleBase,
    [BURIED]: tombBase,
  };
  const names = made[makeOf(item)] ?? base;
  if (item.unique) return unique[item.unique].name;
  const [first, second] = item.affixes;
  const before = first ? `${words[first.stat][0]} ` : '';
  const after = second ? ` of ${words[second.stat][1]}` : '';
  return `${before}${names[item.base]}${after}`;
}

/** 0.045 becomes "4.5%", 0.12 becomes "12%". */
export const percent = (v: number): string => {
  const n = Math.abs(v) * 100;
  return `${n < 9.95 && Math.abs(n - Math.round(n)) > 0.049 ? n.toFixed(1) : Math.round(n)}%`;
};

/** A bonus as number and words. Guards count downwards: "8% less damage taken". */
export function bonusWords({ stat, value }: Bonus): { amount: string; words: string; bad: boolean } {
  const { stat: names, slowerDash } = TEXT.item;
  const amount = WHOLE.has(stat) ? String(Math.round(Math.abs(value) * 10) / 10) : percent(value);
  if (stat === 'dashCooldown' && value < 0) return { amount, words: slowerDash, bad: true };
  const sign =
    value < 0 ? '−' : stat === 'guard' || stat === 'lowGuard' || stat === 'dashCooldown' ? '' : '+';
  return { amount: `${sign}${amount}`, words: names[stat], bad: value < 0 };
}
