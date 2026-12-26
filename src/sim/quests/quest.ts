import { QUEST } from '../../content/quests/rules.ts';
import { linesOf, readingTime, taleOf, wordsOf } from '../../content/quests/tales.ts';
import type { QuestRecord, QuestSpot, Tale, TaleList } from '../../content/quests/types.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf, damp } from '../../shared/math.ts';
import type { World } from '../world.ts';
import { reward } from './rewards.ts';

export type SoulMood = 'stands' | 'walks' | 'cowers' | 'sits' | 'stunned' | 'works';

/** Somebody who has something to ask. Souls are not solid, and nobody can hurt them. */
export interface Soul {
  x: number;
  z: number;
  facing: number;
  /** Metres per second, for the legs. */
  speed: number;
  mood: SoulMood;
  /** 0 nobody is there, 1 can be seen. */
  seen: number;
}

/** Things to use with the key: the soul itself, or something that belongs to its tale. */
export type QuestUse = 'soul' | 'thing';
export type Offer = (use: QuestUse, id: string, x: number, z: number, reach: number) => void;
export type QuestSign = 'soul' | 'errand';
export type Mark = (kind: QuestSign, x: number, z: number, pinned: boolean) => void;

/** What the line below the map shows. */
export interface Progress {
  tale: string;
  done: number;
  /** 0 if there is nothing to count. */
  all: number;
  /** Seconds that are left, or null. */
  left: number | null;
  /** The last step is another one: bring it back, or light the fire. */
  next: 'back' | 'light' | null;
}

export const newRecord = (): QuestRecord => ({ phase: 'new', got: [] });

/** One tale in one level. */
export abstract class Quest {
  readonly spot: QuestSpot;
  readonly tale: Tale;
  readonly record: QuestRecord;
  soul: Soul | null;
  /** Everything is done, and somebody wants to say thank you. */
  ready: boolean;
  /** Seconds since the soul has begun to go home, or -1. */
  home = -1;
  /** The line that was said last. */
  protected line = -1;
  /** What is being said, and the seconds until it has been read. */
  private saying: TaleList | null = null;
  private reads = 0;
  /** Seconds since somebody could say thank you, and since the hero is too far away for it. */
  private waits = 0;
  private alone = 0;

  constructor(spot: QuestSpot, record: QuestRecord) {
    this.spot = spot;
    this.tale = taleOf(spot.tale);
    this.record = record;
    this.ready = record.ready === true;
    this.soul = this.stays() ? this.person(spot.x, spot.z) : null;
  }

  /** Is somebody still there when the level is entered? */
  protected stays(): boolean {
    return this.record.phase !== 'done' || this.tale.alive === true;
  }

  protected person(x: number, z: number): Soul {
    const turn = ((this.spot.turn ?? 0) * Math.PI) / 180;
    return { x, z, facing: turn, speed: 0, mood: 'stands', seen: 0 };
  }

  get open(): boolean {
    return this.record.phase === 'open';
  }

  /** Words of this tale are on the screen. */
  get talks(): boolean {
    return this.saying !== null;
  }

  /** From how far away somebody says thank you. */
  protected get hears(): number {
    return QUEST.hears;
  }

  /** Does the hero have to bring something, or is everything done where it happened? */
  protected get wants(): boolean {
    return false;
  }

  step(world: World, dt: number): void {
    const { soul } = this;
    if (soul) this.live(world, soul, dt);
    this.run(world, dt);
    this.read(world, dt);
    if (this.ready) this.thank(world, dt);
  }

  /** Words disappear when there was time to read them. Thanks go on without a key. */
  private read(world: World, dt: number): void {
    if (this.saying === null) return;
    this.reads -= dt;
    if (this.reads > 0) return;
    if (this.saying === 'thanks' && this.ready) this.speak(world);
    // Whoever still asks for something waits for the hero.
    else if (this.line < 0) this.hush(world);
  }

  /** Nobody has to press a key to be thanked, and nobody can forget it. */
  private thank(world: World, dt: number): void {
    const { soul } = this;
    const p = world.player;
    if (!soul || p.state === 'dead') return;
    const d = Math.hypot(p.x - soul.x, p.z - soul.z);
    if (this.saying === 'thanks') {
      // The hero has better things to do. The reward stays here.
      if (d <= this.hears * QUEST.further) return;
      this.finish(world);
      this.hush(world);
      return;
    }
    const { realm } = world;
    // Nobody interrupts somebody else.
    const busy = !this.talks && realm?.errands.talks;
    if (!realm || busy || realm.threatened(world) || !this.speaks()) {
      this.waits = 0;
      return;
    }
    if (d < this.hears && (!this.wants || world.field.lineClear(p.x, p.z, soul.x, soul.z, 0.1))) {
      this.alone = 0;
      this.waits += dt;
      if (this.waits > QUEST.breath) this.speak(world);
      return;
    }
    this.waits = 0;
    if (this.wants) return;
    this.alone += dt;
    if (this.alone > QUEST.follows) this.appear(world);
  }

  /** Whatever this kind of tale does all the time. */
  protected run(_world: World, _dt: number): void {}

  private live(world: World, soul: Soul, dt: number): void {
    const p = world.player;
    const d = Math.hypot(p.x - soul.x, p.z - soul.z);
    if (this.home >= 0) {
      if (d > this.hears * QUEST.further) this.hush(world);
      // Nobody leaves in the middle of a sentence.
      if (!this.talks) this.home += dt;
      soul.seen = Math.max(0, 1 - this.home / QUEST.goes);
      if (soul.seen === 0) this.soul = null;
      return;
    }
    soul.seen += ((d < QUEST.shows ? 1 : 0) - soul.seen) * damp(this.tale.alive ? 20 : 2.4, dt);
    if (d < QUEST.leave * 1.4 && soul.mood !== 'walks')
      soul.facing += angleDelta(soul.facing, angleOf(p.x - soul.x, p.z - soul.z)) * damp(3, dt);
    if (this.saying && this.saying !== 'thanks' && d > QUEST.leave) this.hush(world);
  }

  /** The words disappear. */
  hush(world: World): void {
    if (!this.talks) return;
    // Whoever walks away in the middle hears it from the beginning.
    if (this.saying === 'ask') this.line = -1;
    this.saying = null;
    world.emit({ type: 'talkEnd' });
  }

  protected say(world: World, list: TaleList, line: number, more: boolean): void {
    const { x, z } = this.soul ?? this.spot;
    const { part } = this.spot;
    this.saying = list;
    this.reads = readingTime(wordsOf(this.tale.id, part, list, line));
    world.emit({ type: 'tell', tale: this.tale.id, part, list, line, more, x, z });
  }

  /** What the hero could do here now. */
  offer(offer: Offer): void {
    const { soul } = this;
    if (soul && this.home < 0 && this.speaks()) offer('soul', this.spot.id, soul.x, soul.z, QUEST.talk);
  }

  /** Everything is over, and somebody is still here. */
  protected get after(): boolean {
    return this.record.phase === 'done';
  }

  /** Nobody chats in the middle of a fight that they have asked for. */
  protected speaks(): boolean {
    return true;
  }

  use(world: World, use: QuestUse, id: string): void {
    if (use === 'thing') {
      this.take(world, id);
      return;
    }
    this.speak(world);
  }

  /** The next line of whatever somebody has to say now. */
  private speak(world: World): void {
    const { soul } = this;
    if (!soul) return;
    const list = this.after ? 'after' : this.ready ? 'thanks' : this.record.phase === 'new' ? 'ask' : 'wait';
    const last = list === 'ask' || list === 'thanks' ? linesOf(this.tale.id, list) - 1 : 0;
    this.line = Math.min(last, this.line + 1);
    const { x, z } = soul;
    this.say(world, list, this.line, this.line < last);
    if (this.line < last) return;
    this.line = -1;
    if (list === 'ask') {
      this.record.phase = 'open';
      world.emit({ type: 'quest', phase: 'begins', tale: this.tale.id, x, z });
      this.begin(world);
    } else if (list === 'wait') this.begin(world);
    else if (list === 'thanks') this.finish(world);
  }

  /** Something that belongs to the tale was used. */
  protected take(_world: World, _id: string): void {}

  /** The last word of the request has been said, or somebody wants to try again. */
  protected begin(_world: World): void {}

  /** Somebody comes to say thank you, a few steps away from the hero. */
  protected arrive(world: World): void {
    if (this.ready) return;
    this.ready = this.record.ready = true;
    this.line = -1;
    if (!this.soul) this.soul = this.person(this.spot.x, this.spot.z);
    const { soul } = this;
    const p = world.player;
    if (Math.hypot(soul.x - p.x, soul.z - p.z) > this.hears) this.appear(world);
    world.emit({ type: 'quest', phase: 'ready', tale: this.tale.id, x: soul.x, z: soul.z });
  }

  /** Suddenly beside the hero. Souls do not need a way. */
  protected appear(world: World): void {
    const { soul } = this;
    const p = world.player;
    this.alone = 0;
    if (!soul) return;
    for (let i = 0; i < 12; i++) {
      const a = p.facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
      const at = { x: p.x + Math.sin(a) * 2.3, z: p.z + Math.cos(a) * 2.3 };
      if (world.field.distance(at.x, at.z) < 0.4) continue;
      Object.assign(soul, at);
      break;
    }
    soul.facing = angleOf(p.x - soul.x, p.z - soul.z);
    soul.seen = 0;
  }

  protected finish(world: World): void {
    this.record.phase = 'done';
    this.ready = false;
    delete this.record.ready;
    const { soul } = this;
    const at = soul ?? this.spot;
    if (soul && !this.tale.alive) this.home = 0;
    reward(world, this.tale, at.x, at.z);
    world.emit({ type: 'quest', phase: 'done', tale: this.tale.id, x: at.x, z: at.z });
  }

  /**
   * The player opens a menu in the middle of a sentence. The words do not come back afterwards, and whoever was
   * just saying thank you has said enough. Only a request that is not finished goes on.
   */
  interrupt(world: World): void {
    if (!this.talks || (this.saying === 'ask' && this.line >= 0)) return;
    if (this.saying === 'thanks' && this.ready) this.finish(world);
    this.hush(world);
  }

  /** The hero is suddenly somewhere else. Whatever was going on is over. */
  leave(world: World): void {
    this.hush(world);
    this.line = -1;
    this.waits = this.alone = 0;
  }

  /** A swing of the hero. Returns whether it met something that belongs to this tale. */
  strike(_world: World, _within: Within, _weight: AttackWeight): boolean {
    return false;
  }

  /** Something heavy has hit the ground. */
  blast(_world: World, _within: Within): void {}

  marks(mark: Mark): void {
    const { soul } = this;
    if (soul && this.home < 0 && this.record.phase !== 'done') mark('soul', soul.x, soul.z, this.ready);
  }

  /** Nothing if there is nothing to tell. */
  progress(): Progress | null {
    // Whoever comes to say thank you does it at once. Nothing is left to do.
    if (!this.open || (this.ready && !this.wants)) return null;
    return { tale: this.tale.id, next: this.next, ...this.count() };
  }

  protected get next(): Progress['next'] {
    return this.ready ? 'back' : null;
  }

  protected count(): Omit<Progress, 'tale' | 'next'> {
    return { done: 0, all: 0, left: null };
  }
}

/** Does the present swing reach this point? `room` is the size of what stands there. */
export type Within = (x: number, z: number, room: number) => boolean;
