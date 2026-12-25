import { MELODY, WAGER } from '../../content/quests/rules.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { Rng } from '../../shared/rng.ts';
import { hash } from '../realm/packs.ts';
import type { World } from '../world.ts';
import { Mob } from './mob.ts';
import { type Offer, type Progress, Quest, type Soul, type Within } from './quest.ts';

/** Four voices. Somebody plays a few notes, and the hero answers. */
export class MelodyQuest extends Quest {
  round = 0;
  phase: 'rests' | 'plays' | 'listens' = 'rests';
  /** Seconds since each voice has sounded, for its glow. */
  readonly rang: number[] = MELODY.notes.map(() => 9);
  /** The song in this game. Every round uses more of it. */
  private song: number[] = [];
  private at = 0;
  private wait = 0;

  protected override person(x: number, z: number): Soul {
    return super.person(x, z);
  }

  /** The same song for the whole tale, never the same voice twice in a row. */
  private compose(world: World): void {
    const rng = new Rng(hash(`${world.realm?.seed}/${this.tale.id}`), 77);
    this.song = [];
    for (let i = 0; i < Math.max(...MELODY.rounds); i++) {
      const others = MELODY.notes.map((_, n) => n).filter((n) => n !== this.song.at(-1));
      this.song.push(rng.pick(others));
    }
  }

  protected override begin(world: World): void {
    if (this.song.length === 0) this.compose(world);
    this.play();
  }

  private play(): void {
    this.phase = 'plays';
    this.at = 0;
    this.wait = MELODY.wait;
  }

  protected override run(world: World, dt: number): void {
    for (let i = 0; i < this.rang.length; i++) this.rang[i] += dt;
    if (this.phase === 'rests') return;
    const p = world.player;
    if (Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > MELODY.radius + 5) {
      this.phase = 'rests';
      return;
    }
    if (this.phase !== 'plays') return;
    this.wait -= dt;
    if (this.wait > 0) return;
    if (this.at < MELODY.rounds[this.round]) {
      this.sound(world, this.song[this.at], false);
      this.at++;
      this.wait = MELODY.gap;
      return;
    }
    this.phase = 'listens';
    this.at = 0;
  }

  private sound(world: World, voice: number, own: boolean): void {
    const [x, z] = this.spot.points[voice];
    this.rang[voice] = 0;
    const { thing = '' } = this.tale;
    world.emit({ type: 'note', x, z, voice, thing, own });
  }

  /** The hero touches one of the voices. */
  private answer(world: World, voice: number): void {
    // While nobody listens it only sounds beautiful.
    this.sound(world, voice, true);
    if (this.phase !== 'listens') return;
    if (voice !== this.song[this.at]) {
      world.emit({ type: 'melody', right: false, x: this.spot.x, z: this.spot.z });
      this.play();
      this.wait = MELODY.wait * 1.6;
      return;
    }
    this.at++;
    if (this.at < MELODY.rounds[this.round]) return;
    this.round++;
    world.emit({ type: 'melody', right: true, x: this.spot.x, z: this.spot.z });
    if (this.round < MELODY.rounds.length) {
      this.play();
      return;
    }
    this.phase = 'rests';
    this.arrive(world);
  }

  override offer(offer: Offer): void {
    super.offer(offer);
    // The blade answers as well as the hand.
    if (this.phase === 'listens')
      this.spot.points.forEach(([x, z], i) => {
        offer('thing', String(i), x, z, MELODY.reach);
      });
  }

  protected override take(world: World, id: string): void {
    this.answer(world, Number(id));
  }

  override strike(world: World, within: Within, _weight: AttackWeight): boolean {
    // One swing plays one note, or a wide one would always be wrong.
    let best = -1;
    let near = Number.POSITIVE_INFINITY;
    const p = world.player;
    this.spot.points.forEach(([x, z], i) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > near || !within(x, z, 0.55)) return;
      near = d;
      best = i;
    });
    if (best < 0) return false;
    this.answer(world, best);
    return true;
  }

  protected override speaks(): boolean {
    return this.phase === 'rests';
  }

  override leave(world: World): void {
    super.leave(world);
    this.phase = 'rests';
  }

  protected override count(): Omit<Progress, 'tale' | 'ready'> {
    return { done: this.round, all: MELODY.rounds.length, left: null };
  }
}

/** A bet: so many enemies before the sand has run through. */
export class WagerQuest extends Quest {
  readonly mob = new Mob();
  running = false;
  /** Seconds that are left. */
  sand: number = WAGER.time;
  beaten = 0;
  private wanted = 0;
  private called = 0;

  protected override begin(world: World): void {
    this.running = true;
    this.sand = WAGER.time;
    this.beaten = this.called = 0;
    this.wanted = WAGER.kills(world.floor);
    this.mob.count();
    this.emit(world, 'starts');
  }

  protected override run(world: World, dt: number): void {
    const { x, z } = this.spot;
    const p = world.player;
    this.mob.step(world, dt, x, z, 3.4, WAGER.radius);
    if (!this.running) return;
    this.beaten += this.mob.count();
    this.sand -= dt;
    if (this.beaten >= this.wanted) {
      this.running = false;
      this.mob.clear(world);
      this.emit(world, 'won');
      this.arrive(world);
      return;
    }
    // Everybody else in the cave may join in. That is the risk of the gambler.
    if (p.state === 'dead' || this.sand <= 0 || Math.hypot(p.x - x, p.z - z) > WAGER.radius * 3) {
      this.running = false;
      this.mob.clear(world);
      this.mob.again = true;
      this.emit(world, 'lost');
      return;
    }
    if (this.mob.size < WAGER.most / 2 && this.called < 60) {
      this.called++;
      this.mob.call(world, 2 + world.floor * 0.25, WAGER.gap);
    }
  }

  private emit(world: World, phase: 'starts' | 'won' | 'lost'): void {
    world.emit({ type: 'wager', phase, tale: this.tale.id, x: this.spot.x, z: this.spot.z });
  }

  protected override speaks(): boolean {
    return !this.running;
  }

  override leave(world: World): void {
    super.leave(world);
    this.running = false;
    this.mob.clear(world);
  }

  protected override count(): Omit<Progress, 'tale' | 'ready'> {
    return this.running
      ? { done: Math.min(this.beaten, this.wanted), all: this.wanted, left: Math.ceil(this.sand) }
      : { done: 0, all: 0, left: null };
  }
}
