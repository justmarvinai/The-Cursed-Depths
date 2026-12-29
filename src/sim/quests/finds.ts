import { LAMPS, PARTS, SEARCH } from '../../content/quests/rules.ts';
import type { QuestRecord, QuestSpot } from '../../content/quests/types.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';
import { Mob } from './mob.ts';
import { type Offer, type Progress, Quest } from './quest.ts';

/** Three lost things lie somewhere in the level. They can be heard before they can be seen. */
export class SearchQuest extends Quest {
  private hum = 0;

  has(i: number): boolean {
    return this.record.got.includes(i);
  }

  protected override run(world: World, dt: number): void {
    if (this.record.phase === 'done' || this.ready) return;
    if (this.record.got.length === SEARCH.count) {
      this.arrive(world);
      return;
    }
    this.hum -= dt;
    if (this.hum > 0) return;
    const p = world.player;
    this.spot.points.forEach(([x, z], i) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (this.hum > 0 || this.has(i) || d > SEARCH.hums) return;
      // The closer, the more often
      this.hum = 0.5 + d * 0.22;
      world.emit({ type: 'thing', phase: 'hums', tale: this.tale.id, x, z });
    });
  }

  override offer(offer: Offer): void {
    super.offer(offer);
    if (this.record.phase === 'done') return;
    this.spot.points.forEach(([x, z], i) => {
      if (!this.has(i)) offer('thing', String(i), x, z, SEARCH.reach);
    });
  }

  /** Whoever finds something before anybody has asked for it knows at least that somebody will. */
  protected override take(world: World, id: string): void {
    const i = Number(id);
    const [x, z] = this.spot.points[i] ?? [];
    if (x === undefined || z === undefined || this.has(i)) return;
    if (this.record.phase === 'new') this.record.phase = 'open';
    this.record.got.push(i);
    world.emit({ type: 'thing', phase: 'taken', tale: this.tale.id, x, z });
  }

  protected override count(): Omit<Progress, 'tale' | 'next'> {
    return { done: this.record.got.length, all: SEARCH.count, left: null };
  }
}

/** Five lamps that burn for a short time have to burn together. */
export class LampsQuest extends Quest {
  /** Seconds that each lamp still burns. */
  readonly burns: number[] = this.spot.points.map(() => 0);
  /** All of them burn, and they will not go out any more. */
  get lit(): boolean {
    return this.ready || this.record.phase === 'done';
  }

  /** Long enough for whoever runs, and does not stop to fight. */
  readonly time: number = this.spot.points.reduce<number>(
    (sum, [x, z], i, all) =>
      i === 0 ? sum : sum + Math.hypot(x - all[i - 1][0], z - all[i - 1][1]) * 1.25 * LAMPS.perMetre,
    LAMPS.more,
  );

  protected override run(world: World, dt: number): void {
    if (!this.open || this.lit) return;
    const p = world.player;
    let all = true;
    this.spot.points.forEach(([x, z], i) => {
      const burnt = this.burns[i];
      this.burns[i] = Math.max(0, burnt - dt);
      if (burnt > 0 && this.burns[i] === 0) this.tell(world, 'out', i);
      if (p.state !== 'dead' && burnt < this.time - 0.6 && Math.hypot(p.x - x, p.z - z) < LAMPS.reach) {
        if (burnt === 0) this.tell(world, 'lit', i);
        this.burns[i] = this.time;
      }
      if (this.burns[i] === 0) all = false;
    });
    if (all) this.arrive(world);
  }

  private tell(world: World, phase: 'lit' | 'out', i: number): void {
    const [x, z] = this.spot.points[i];
    const n = this.burns.filter((b) => b > 0).length;
    world.emit({ type: 'soulLamp', phase, x, z, n: phase === 'lit' ? n + 1 : n });
  }

  override leave(world: World): void {
    super.leave(world);
    this.burns.fill(0);
  }

  override marks(mark: Parameters<Quest['marks']>[0]): void {
    super.marks(mark);
    if (this.open && !this.lit)
      this.spot.points.forEach(([x, z], i) => {
        if (this.burns[i] === 0) mark('errand', x, z, true);
      });
  }

  protected override count(): Omit<Progress, 'tale' | 'next'> {
    const burning = this.burns.filter((b) => b > 0);
    return {
      done: this.lit ? LAMPS.count : burning.length,
      all: LAMPS.count,
      left: this.lit || burning.length === 0 ? null : Math.ceil(Math.min(...burning)),
    };
  }
}

/** Something has broken into three pieces, and each lies in another level. Part 0 is whoever asks for them. */
export class PartsQuest extends Quest {
  readonly mob = new Mob();

  constructor(spot: QuestSpot, record: QuestRecord) {
    super(spot, record);
    if (spot.part > 0) this.soul = null;
  }

  /** The piece still lies here. */
  get lies(): boolean {
    return this.spot.part > 0 && this.record.phase !== 'done' && !this.record.got.includes(this.spot.part);
  }

  protected override run(world: World, dt: number): void {
    this.mob.step(world, dt, world.player.x, world.player.z);
    if (this.record.phase === 'done' || this.ready || this.spot.part === 0) return;
    if (this.record.got.length < PARTS.count || this.mob.size > 0) return;
    // Only where the last piece was found, not in the levels before.
    if (this.record.got.at(-1) === this.spot.part) this.arrive(world);
  }

  override offer(offer: Offer): void {
    super.offer(offer);
    if (this.lies) offer('thing', String(this.spot.part), this.spot.x, this.spot.z, PARTS.reach);
  }

  protected override take(world: World): void {
    if (!this.lies) return;
    if (this.record.phase === 'new') this.record.phase = 'open';
    this.record.got.push(this.spot.part);
    const { x, z } = this.spot;
    world.emit({ type: 'thing', phase: 'taken', tale: this.tale.id, x, z });
    this.mob.call(world, PARTS.budget(world.floor));
  }

  override leave(world: World): void {
    super.leave(world);
    this.mob.clear(world);
  }

  override marks(mark: Parameters<Quest['marks']>[0]): void {
    super.marks(mark);
    if (this.lies) mark('errand', this.spot.x, this.spot.z, false);
  }

  protected override count(): Omit<Progress, 'tale' | 'next'> {
    return { done: this.record.got.length, all: PARTS.count, left: null };
  }
}

/** Part 0 has written a letter, part 1 waits for it without knowing. */
export class LetterQuest extends Quest {
  constructor(spot: QuestSpot, record: QuestRecord) {
    super(spot, record);
    this.ready = spot.part === 1 && record.phase === 'open';
  }

  override use(world: World, use: 'soul' | 'thing', id: string): void {
    const { soul } = this;
    if (this.spot.part === 0 || this.ready || !soul) {
      super.use(world, use, id);
      return;
    }
    // Nobody has a letter yet.
    this.say(world, 'wait', 0, false);
  }

  protected override get wants(): boolean {
    return true;
  }

  override marks(mark: Parameters<Quest['marks']>[0]): void {
    const { soul } = this;
    if (soul && this.home < 0 && this.record.phase !== 'done') mark('soul', soul.x, soul.z, false);
  }
}

/** The very first errand: somebody big has taken a pickaxe, and its owner would like to have it back. */
export class PickaxeQuest extends Quest {
  /** Whoever carries it at the moment. */
  carrier: Enemy | null = null;
  /** Where it lies once he has fallen. */
  lies: { x: number; z: number } | null = null;

  /** She has a broken leg, so she cannot come. */
  protected override get wants(): boolean {
    return true;
  }

  /** The hero has it, but it is not theirs yet. */
  get borrowed(): boolean {
    return this.record.phase !== 'done' && this.record.got.length > 0;
  }

  protected override run(world: World): void {
    if (this.record.phase === 'done') {
      // Once a boss has fallen, she has gone on to where the next stage begins.
      if (world.realm?.fallen.size) this.soul = null;
      return;
    }
    if (this.borrowed) {
      this.ready = true;
      return;
    }
    const { realm } = world;
    if (!realm || this.lies) return;
    const [px, pz] = this.spot.points[0];
    const pack = realm.packs.find((p) => p.spot.x === px && p.spot.z === pz);
    if (this.carrier && this.carrier.state !== 'dead' && world.enemies.includes(this.carrier)) return;
    if (pack?.strong) {
      this.carrier = world.enemies.find((e) => e.strong && e.home?.pack === pack.spot.id) ?? null;
      return;
    }
    // Wherever he fell. In an older game that may have happened long ago.
    const at = this.carrier ? { x: this.carrier.x, z: this.carrier.z } : { x: px, z: pz };
    world.field.resolve(at, 0.5, false, true);
    this.lies = at;
    this.carrier = null;
    world.emit({ type: 'thing', phase: 'falls', tale: this.tale.id, ...at });
  }

  override offer(offer: Offer): void {
    super.offer(offer);
    if (this.lies && !this.borrowed) offer('thing', 'pickaxe', this.lies.x, this.lies.z, 1.7);
  }

  protected override take(world: World): void {
    if (!this.lies || this.borrowed) return;
    this.record.got.push(1);
    if (this.record.phase === 'new') this.record.phase = 'open';
    const { x, z } = this.lies;
    this.lies = null;
    this.ready = true;
    world.emit({ type: 'thing', phase: 'taken', tale: this.tale.id, x, z });
  }

  protected override finish(world: World): void {
    super.finish(world);
    world.player.pick = true;
  }

  override marks(mark: Parameters<Quest['marks']>[0]): void {
    super.marks(mark);
    if (!this.open || this.borrowed) return;
    if (this.lies) mark('errand', this.lies.x, this.lies.z, true);
    else if (this.carrier) mark('errand', this.carrier.x, this.carrier.z, true);
    else mark('errand', this.spot.points[0][0], this.spot.points[0][1], true);
  }
}
