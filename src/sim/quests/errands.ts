import { deal } from '../../content/quests/deal.ts';
import { PARTS } from '../../content/quests/rules.ts';
import { taleOf } from '../../content/quests/tales.ts';
import type { QuestRecord, QuestSpot } from '../../content/quests/types.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import type { World } from '../world.ts';
import { LampsQuest, LetterQuest, PartsQuest, PickaxeQuest, SearchQuest } from './finds.ts';
import { MelodyQuest, WagerQuest } from './games.ts';
import {
  type Mark,
  newRecord,
  type Offer,
  type Progress,
  type Quest,
  type QuestUse,
  type Within,
} from './quest.ts';
import { ThiefQuest } from './thief.ts';
import { HoldQuest, LeadQuest } from './walks.ts';

const KINDS = {
  pickaxe: PickaxeQuest,
  thief: ThiefQuest,
  lead: LeadQuest,
  hold: HoldQuest,
  search: SearchQuest,
  lamps: LampsQuest,
  melody: MelodyQuest,
  wager: WagerQuest,
  letter: LetterQuest,
  parts: PartsQuest,
} as const;

/** Keys in the list of what a swing has already met. */
const KEY = -4000;
/** Lines below the map. */
const LINES = 3;

/** What the log knows about one sidequest. */
export interface Entry {
  tale: string;
  done: boolean;
  /** Everything is found, but nobody has said thank you yet. */
  ready: boolean;
  /** Pieces or lost things that the hero has. */
  got: number;
  /** Where it leads now. */
  layer: number;
  level: number;
  /** What a thief still has. */
  taken: Pick<QuestRecord, 'gold' | 'potions' | 'scraps'> | null;
}

/** All sidequests of a level, and what the hero knows about those in other levels. */
export class Errands {
  readonly list: readonly Quest[];
  private readonly records: Map<string, QuestRecord>;
  private readonly seed: number;
  private readonly layer: number;
  private readonly level: number;
  /** In which levels the parts of a tale are. */
  private readonly parts = new Map<string, { part: number; level: number }[]>();

  constructor(
    spots: readonly QuestSpot[],
    { seed, layer, level }: { seed: number; layer: number; level: number },
    saved: Readonly<Record<string, QuestRecord>>,
  ) {
    this.seed = seed;
    this.layer = layer;
    this.level = level;
    this.records = new Map(Object.entries(saved).map(([id, r]) => [id, { ...r, got: [...r.got] }]));
    this.list = spots.map((spot) => {
      let record = this.records.get(spot.tale);
      if (!record) {
        record = newRecord();
        this.records.set(spot.tale, record);
      }
      return new KINDS[taleOf(spot.tale).kind](spot, record);
    });
  }

  step(world: World, dt: number): void {
    for (const q of this.list) q.step(world, dt);
  }

  offer(offer: (use: QuestUse, id: string, x: number, z: number, reach: number) => void): void {
    this.list.forEach((q, i) => {
      const own: Offer = (use, id, x, z, reach) =>
        offer(use, `${i}/${use === 'soul' ? '' : id}`, x, z, reach);
      q.offer(own);
    });
  }

  use(world: World, use: QuestUse, id: string): void {
    const [i, what] = id.split('/');
    const quest = this.list[Number(i)];
    if (!quest) return;
    // Only one of them speaks at a time.
    if (use === 'soul') for (const q of this.list) if (q !== quest) q.hush(world);
    quest.use(world, use, what);
  }

  /** Somebody is speaking. */
  get talks(): boolean {
    return this.list.some((q) => q.talks);
  }

  /** A menu covers the words. Says whether somebody still has something to say. */
  interrupt(world: World): boolean {
    for (const q of this.list) q.interrupt(world);
    return this.talks;
  }

  /** The quest that a target belongs to. */
  of(id: string): Quest | null {
    return this.list[Number(id.split('/')[0])] ?? null;
  }

  strike(world: World, within: Within, weight: AttackWeight, done: Set<number>): boolean {
    let any = false;
    this.list.forEach((q, i) => {
      if (done.has(KEY - i) || !q.strike(world, within, weight)) return;
      done.add(KEY - i);
      any = true;
    });
    return any;
  }

  blast(world: World, within: Within): void {
    for (const q of this.list) q.blast(world, within);
  }

  marks(mark: Mark): void {
    for (const q of this.list) q.marks(mark);
  }

  /** The level that a tale leads to: the next piece, whoever waits for a letter, or where it was told. */
  private where(id: string, r: QuestRecord): number {
    const { kind, layer } = taleOf(id);
    let parts = this.parts.get(id);
    if (!parts) {
      parts = deal(this.seed, layer).flatMap((l, level) =>
        l.filter((e) => e.tale.id === id).map((e) => ({ part: e.part, level })),
      );
      this.parts.set(id, parts);
    }
    const last = parts.length - 1;
    const next =
      kind === 'letter' && r.phase !== 'new'
        ? last
        : kind === 'parts'
          ? ([1, 2, 3].find((n) => !r.got.includes(n)) ?? last)
          : 0;
    return parts.find((e) => e.part === next)?.level ?? 1;
  }

  /** The hero has promised something to somebody. */
  get promised(): boolean {
    for (const r of this.records.values()) if (r.phase !== 'new') return true;
    return false;
  }

  /** Everything that the hero has ever promised, in the order of the levels. */
  get log(): Entry[] {
    const out: Entry[] = [];
    for (const [tale, r] of this.records) {
      if (r.phase === 'new') continue;
      const { layer } = taleOf(tale);
      out.push({
        ...{ tale, layer, level: this.where(tale, r) },
        ...{ done: r.phase === 'done', ready: r.ready === true, got: r.got.length },
        taken:
          r.gold || r.potions || r.scraps ? { gold: r.gold, potions: r.potions, scraps: r.scraps } : null,
      });
    }
    return out.sort((a, b) => a.layer - b.layer || a.level - b.level || (a.tale < b.tale ? -1 : 1));
  }

  /** What can be done here: first what belongs to this level, then what leads further down. */
  get open(): Progress[] {
    const out: Progress[] = [];
    for (const q of this.list) {
      const p = q.progress();
      if (p) out.push(p);
    }
    for (const [id, r] of this.records) {
      if (r.phase !== 'open' || taleOf(id).layer !== this.layer) continue;
      if (this.list.some((q) => q.tale.id === id)) continue;
      const { kind } = taleOf(id);
      if ((kind !== 'parts' && kind !== 'letter') || this.where(id, r) < this.level) continue;
      out.push({
        ...{ tale: id, done: r.got.length, all: kind === 'parts' ? PARTS.count : 0 },
        ...{ left: null, next: null },
      });
    }
    return out.slice(0, LINES);
  }

  leave(world: World): void {
    for (const q of this.list) q.leave(world);
  }

  save(): Record<string, QuestRecord> {
    const out: Record<string, QuestRecord> = {};
    for (const [id, r] of this.records)
      if (r.phase !== 'new' || r.got.length > 0) out[id] = { ...r, got: [...r.got] };
    return out;
  }
}
