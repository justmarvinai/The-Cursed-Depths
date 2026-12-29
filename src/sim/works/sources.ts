import { WORK } from '../../content/works/numbers.ts';
import type { World } from '../world.ts';
import { boxGap, heroNear, Part, stands } from './part.ts';
import type { Works } from './works.ts';

export class Lever extends Part<'lever'> {
  constructor(spot: Lever['spot']) {
    super(spot);
    if (spot.on) {
      this.on = true;
      this.amount = 1;
    }
  }

  override get usable(): number {
    return this.on && this.spot.keeps ? 0 : WORK.reach;
  }

  override get lasts(): boolean {
    return !this.spot.back;
  }

  override use(world: World, works: Works): void {
    for (const id of this.spot.resets ?? []) works.part(id)?.reset(world);
    if (this.spot.back && this.on) this.since = 0;
    else this.turnTo(!this.on);
    this.say(world, this.on ? 'on' : 'off');
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { back } = this.spot;
    if (back && this.on && this.since > back && this.turnTo(false)) this.say(world, 'off');
    else if (back && this.on && Math.floor(this.since * 2) !== Math.floor((this.since - dt) * 2))
      this.say(world, 'tick');
    this.glide(this.on, WORK.lever, dt);
  }
}

/** Half of the width of a plate. */
export const PLATE_HALF = 0.72;

export class Plate extends Part<'plate'> {
  override get lasts(): boolean {
    return this.spot.keeps === true;
  }

  private pressed(world: World, works: Works): boolean {
    for (const s of works.stones) if (Math.hypot(s.x - this.x, s.z - this.z) < 0.6) return true;
    if (this.spot.stones) return false;
    const over = (x: number, z: number, r: number): boolean =>
      Math.max(Math.abs(x - this.x), Math.abs(z - this.z)) < PLATE_HALF + r * 0.4;
    const { player: p } = world;
    if (stands(world) && over(p.x, p.z, 0.4)) return true;
    if (works.echoes.some((e) => e.on && over(e.x, e.z, 0.4))) return true;
    return world.enemies.some(
      (e) => e.state !== 'dead' && e.state !== 'spawn' && !e.def.flying && over(e.x, e.z, e.radius),
    );
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    if (!(this.on && this.spot.keeps) && this.turnTo(this.pressed(world, works)))
      this.say(world, this.on ? 'down' : 'up');
    this.glide(this.on, WORK.plate, dt);
  }
}

export class Bell extends Part<'bell'> {
  override get usable(): number {
    return WORK.reach;
  }

  override get target(): number {
    return 0.45;
  }

  /** Swings for a moment, and tells everybody who counts. */
  ring(world: World, works: Works, mine: boolean): void {
    this.since = 0;
    this.say(world, `ring${this.spot.tone}`);
    if (mine) works.heard(world, this.id);
  }

  override use(world: World, works: Works): void {
    this.ring(world, works, true);
  }

  override struck(world: World, works: Works): void {
    this.ring(world, works, true);
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.on = this.since < 0.6;
    this.amount = Math.max(0, 1 - this.since / 1.6);
  }
}

/** Something that takes a while: a valve, a box full of cogs, somebody under stones. */
export class Labour<K extends 'valve' | 'box' | 'captive' = 'valve' | 'box' | 'captive'> extends Part<K> {
  private get kind(): 'valve' | 'box' | 'captive' {
    return (this.spot as { kind: 'valve' | 'box' | 'captive' }).kind;
  }

  override get usable(): number {
    return this.on ? 0 : WORK.reach + (this.kind === 'captive' ? 0.4 : 0);
  }

  override get lasts(): boolean {
    return true;
  }

  override use(world: World): void {
    world.player.labour(this.id, WORK[this.kind], this.x, this.z);
    this.say(world, 'begins');
  }

  /** The hero is at it. */
  worked(world: World, share: number): void {
    const before = Math.floor(this.amount * 5);
    this.amount = share;
    if (Math.floor(share * 5) !== before && share < 1) this.say(world, 'turns');
    if (share >= 1 && this.turnTo(true)) this.say(world, 'done');
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    // Whoever lets go too early has done nothing.
    if (!this.on && world.player.labours !== this.id && this.amount > 0)
      this.amount = Math.max(0, this.amount - dt * 2);
  }
}

export class Brazier extends Part<'brazier'> {
  constructor(spot: Brazier['spot']) {
    super(spot);
    if (spot.lit) this.restore();
  }

  override get usable(): number {
    return this.on && !this.spot.burns ? 0 : WORK.reach;
  }

  override get target(): number {
    return this.on && !this.spot.burns ? 0 : 0.5;
  }

  override get lasts(): boolean {
    return !this.spot.burns;
  }

  override restore(): void {
    this.on = true;
    this.amount = 1;
  }

  override use(world: World): void {
    if (this.turnTo(true)) this.say(world, 'lit');
    this.since = 0;
  }

  override struck(world: World): void {
    this.use(world);
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { burns } = this.spot;
    if (burns && this.on && this.since > burns && this.turnTo(false)) this.say(world, 'out');
    // The last seconds of a flame can be seen.
    const left = burns && this.on ? Math.min(1, (burns - this.since) / (burns * 0.45)) : 1;
    if (this.on) this.amount += (0.25 + left * 0.75 - this.amount) * Math.min(1, dt * 6);
    else this.glide(false, 0.5, dt);
  }
}

/** Half of the width of a tile. */
export const RUNE_HALF = 0.95;

export class Rune extends Part<'rune'> {
  private under = false;

  constructor(spot: Rune['spot']) {
    super(spot);
    this.on = spot.lit ?? false;
    this.amount = this.on ? 1 : 0;
  }

  override get rests(): boolean {
    return false;
  }

  flip(world: World): void {
    this.turnTo(!this.on);
    this.say(world, this.on ? 'lit' : 'out');
  }

  override reset(): void {
    this.on = this.spot.lit ?? false;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { player: p } = world;
    const over = stands(world) && Math.max(Math.abs(p.x - this.x), Math.abs(p.z - this.z)) < RUNE_HALF;
    if (over && !this.under && !works.solved(this.id)) {
      if (this.spot.turns) {
        this.flip(world);
        for (const id of this.spot.turns) works.runes.find((r) => r.id === id)?.flip(world);
      } else works.heard(world, this.id);
    }
    this.under = over;
    this.glide(this.on, 0.25, dt);
  }
}

export class Relic extends Part<'relic'> {
  override get usable(): number {
    return this.on ? 0 : WORK.reach;
  }

  override get lasts(): boolean {
    return true;
  }

  override use(world: World): void {
    if (this.turnTo(true)) this.say(world, 'taken');
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.glide(this.on, 0.45, dt);
  }
}

export class Altar extends Part<'altar'> {
  /** How many of the things it asks for already lie on it. */
  laid = 0;

  override get usable(): number {
    return this.on ? 0 : WORK.reach + 0.6;
  }

  override get lasts(): boolean {
    return this.laid > 0;
  }

  override get note(): string {
    return String(this.laid);
  }

  override restore(_world: World, note: string): void {
    this.laid = Math.min(this.spot.needs.length, Number(note) || 0);
    this.on = this.laid >= this.spot.needs.length;
    this.amount = this.laid / this.spot.needs.length;
  }

  override use(world: World, works: Works): void {
    const { needs } = this.spot;
    const carried = needs.filter((id) => works.part(id)?.on).length;
    if (carried <= this.laid) {
      this.say(world, 'empty');
      return;
    }
    this.laid = carried;
    if (carried < needs.length) this.say(world, 'laid');
    else if (this.turnTo(true)) this.say(world, 'done');
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const to = this.laid / this.spot.needs.length;
    this.amount += (to - this.amount) * Math.min(1, dt * 3);
  }
}

/** Something was right for a moment, and that is enough. */
export class Latch extends Part<'latch'> {
  override get lasts(): boolean {
    return true;
  }

  override get rests(): boolean {
    return false;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    if (!this.on && works.is(this.spot.when) && this.turnTo(true)) this.say(world, 'solved');
  }
}

/** Only something to look at. */
export class Clue extends Part<'clue'> {
  /** Tiles of its picture. */
  get tiles(): number {
    return this.spot.cols * this.spot.rows;
  }
}

/** Bells or tiles that want to be touched in the right order. */
export class Order extends Part<'order'> {
  /** How many were right so far. */
  count = 0;
  /** Seconds since a wrong one. */
  wrong = 99;
  /** The teller plays the tune: which note comes next, and when. */
  private telling = -1;
  private next = 0;

  override get usable(): number {
    return this.spot.teller && !this.on && this.telling < 0 ? WORK.reach : 0;
  }

  override get lasts(): boolean {
    return true;
  }

  override get rests(): boolean {
    return false;
  }

  override use(world: World): void {
    this.telling = 0;
    this.next = 0.35;
    this.count = 0;
    this.say(world, 'tells');
  }

  hears(world: World, id: string): void {
    const { of } = this.spot;
    if (this.on || !of.includes(id)) return;
    this.telling = -1;
    if (of[this.count] === id) {
      this.count++;
      if (this.count === of.length && this.turnTo(true)) this.say(world, 'solved');
      else this.say(world, 'right');
      return;
    }
    this.wrong = 0;
    this.count = 0;
    this.say(world, 'wrong');
    world.player.fail(world, 'riddle');
  }

  override reset(): void {
    if (!this.on) this.count = 0;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.wrong += dt;
    if (this.telling < 0) return;
    this.next -= dt;
    if (this.next > 0) return;
    const bell = works.bells.find((b) => b.id === this.spot.of[this.telling]);
    bell?.ring(world, works, false);
    this.telling++;
    this.next = 0.62;
    if (this.telling >= this.spot.of.length) this.telling = -1;
  }
}

/** A floor of tiles. Only some of them carry. */
export class SafePath extends Part<'path'> {
  /** Which tile was wrong, or -1. */
  wrong = -1;
  private last = -1;

  override get rests(): boolean {
    return false;
  }

  /** The number of the tile under a point, or -1. */
  tileAt(x: number, z: number): number {
    const { cols, rows, w, d } = this.spot;
    const c = Math.floor(((x - this.x + w) / (w * 2)) * cols);
    const r = Math.floor(((z - this.z + d) / (d * 2)) * rows);
    return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { player: p } = world;
    const { safe, off } = this.spot;
    if (this.on && this.since > 0.9) this.on = false;
    const tile =
      stands(world) && boxGap({ ...this.spot, angle: 0 }, p.x, p.z) < 0 ? this.tileAt(p.x, p.z) : -1;
    if (tile >= 0 && tile !== this.last && !works.is(off)) {
      const good = safe.includes(tile);
      this.wrong = good ? -1 : tile;
      if (!good) {
        this.on = true;
        this.since = 0;
        p.fail(world, 'riddle');
      }
      const { cols, rows, w, d } = this.spot;
      const at = [((tile % cols) + 0.5) / cols, (Math.floor(tile / cols) + 0.5) / rows];
      this.say(world, good ? 'right' : 'wrong', this.x + (at[0] * 2 - 1) * w, this.z + (at[1] * 2 - 1) * d);
    }
    this.last = tile;
  }
}

export const nearPart = (world: World, part: Part, reach: number): boolean =>
  heroNear(world, part.x, part.z, reach);
