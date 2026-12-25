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

/** All sidequests of a level, and what the hero knows about those in other levels. */
export class Errands {
  readonly list: readonly Quest[];
  private readonly records: Map<string, QuestRecord>;
  private readonly layer: number;

  constructor(spots: readonly QuestSpot[], layer: number, saved: Readonly<Record<string, QuestRecord>>) {
    this.layer = layer;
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
    this.list[Number(i)]?.use(world, use, what);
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

  /** What is going on: first in this level, then what leads into another one. */
  get open(): Progress[] {
    const out: Progress[] = [];
    for (const q of this.list) {
      const p = q.progress();
      if (p) out.push(p);
    }
    for (const [id, r] of this.records) {
      if (r.phase !== 'open' || taleOf(id).layer !== this.layer) continue;
      if (this.list.some((q) => q.tale.id === id)) continue;
      const parts = taleOf(id).kind === 'parts';
      out.push({ tale: id, done: r.got.length, all: parts ? 3 : 0, left: null });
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
