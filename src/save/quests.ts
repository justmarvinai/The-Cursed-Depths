import { TALES } from '../content/quests/tales.ts';
import type { QuestRecord } from '../content/quests/types.ts';
import { cleanItem } from './items.ts';

const PHASES = ['new', 'open', 'done'] as const;
const count = (v: unknown, most: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.floor(Math.min(most, Math.max(0, v))) : 0;

/** Only tales that exist, and only what belongs to them. What the thief holds is never lost. */
export function cleanQuests(raw: unknown): Record<string, QuestRecord> {
  const out: Record<string, QuestRecord> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  const all = raw as Record<string, unknown>;
  for (const { id } of TALES) {
    const r = all[id];
    if (typeof r !== 'object' || r === null) continue;
    const { phase, got, gold, potions, item } = r as Record<string, unknown>;
    const known = PHASES.find((p) => p === phase);
    if (!known) continue;
    const piece = cleanItem(item);
    out[id] = {
      phase: known,
      got: Array.isArray(got)
        ? [...new Set(got.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 9))]
        : [],
      ...(r !== null && (r as Record<string, unknown>).ready === true && { ready: true as const }),
      ...(count(gold, 1e9) > 0 && { gold: count(gold, 1e9) }),
      ...(count(potions, 99) > 0 && { potions: count(potions, 99) }),
      ...(piece && { item: piece }),
    };
  }
  return out;
}
