import { PLAYER } from '../../content/balance.ts';
import { CRUMBLE, HATCH, PAD, WORK } from '../../content/works/numbers.ts';
import type { Beat, When } from '../../content/works/types.ts';
import { dirX, dirZ, smoothstep } from '../../shared/math.ts';
import type { Support } from '../room/field.ts';
import type { World } from '../world.ts';
import { boxGap, heroNear, Part, stands } from './part.ts';
import type { Works } from './works.ts';

/** Where a common clock stands for this one: seconds since its round has begun. */
export const beatOf = (works: Works, { every, from = 0 }: Beat): number =>
  (((works.clock + from) % every) + every) % every;

export class Gate extends Part<'gate'> {
  override get rests(): boolean {
    return false;
  }

  override get lasts(): boolean {
    return false;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    if (this.turnTo(works.is(this.spot.when))) this.say(world, this.on ? 'opens' : 'shuts');
    this.glide(this.on, WORK.gate, dt);
    world.field.setClosed(this.id, this.amount < 0.7);
  }

  /** A game that is loaded finds it as it has to be, without any noise. */
  settle(world: World, works: Works): void {
    this.on = works.is(this.spot.when);
    this.amount = this.on ? 1 : 0;
    world.field.setClosed(this.id, !this.on);
  }
}

/** Everything that carries somebody over a gap. */
abstract class Carrier<K extends 'bridge' | 'mover' | 'crumble' | 'hatch'> extends Part<K> {
  readonly support: Support;

  constructor(spot: Carrier<K>['spot']) {
    super(spot);
    const { x, z, w, d } = spot as { x: number; z: number; w: number; d: number };
    this.support = {
      x,
      z,
      w,
      d,
      angle: this.angle,
      sin: dirX(this.angle),
      cos: dirZ(this.angle),
      firm: false,
      vx: 0,
      vz: 0,
    };
  }

  override get rests(): boolean {
    return false;
  }

  protected under(world: World): boolean {
    const { player: p } = world;
    return stands(world) && boxGap(this.support, p.x, p.z) < 0.1;
  }
}

export class Bridge extends Carrier<'bridge'> {
  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    if (this.turnTo(works.is(this.spot.when))) this.say(world, this.on ? 'opens' : 'shuts');
    this.glide(this.on, WORK.bridge, dt);
    this.support.firm = this.amount > 0.85;
  }

  settle(_world: World, works: Works): void {
    this.on = works.is(this.spot.when);
    this.amount = this.on ? 1 : 0;
    this.support.firm = this.on;
  }
}

/** A platform that goes back and forth between a few points. */
export class Mover extends Carrier<'mover'> {
  /** Metres along its way, and the seconds it still waits. */
  private s = 0;
  private dir = 1;
  private waits = 0;
  private readonly lengths: number[];

  constructor(spot: Mover['spot']) {
    super(spot);
    const { path, ring } = spot;
    const all = ring ? [...path, path[0]] : path;
    this.lengths = all.slice(1).map((p, i) => Math.hypot(p[0] - all[i][0], p[1] - all[i][1]));
    this.s = (spot.from ?? 0) * this.lengths.reduce((a, b) => a + b, 0);
    this.place();
    this.px = this.x;
    this.pz = this.z;
    this.support.firm = true;
  }

  private place(): void {
    const { path } = this.spot;
    let s = this.s;
    for (let i = 0; i < this.lengths.length; i++) {
      const l = this.lengths[i];
      if (s > l && i < this.lengths.length - 1) {
        s -= l;
        continue;
      }
      const a = path[i];
      const b = path[(i + 1) % path.length];
      const k = Math.min(1, s / (l || 1));
      this.x = a[0] + (b[0] - a[0]) * k;
      this.z = a[1] + (b[1] - a[1]) * k;
      break;
    }
    this.support.x = this.x;
    this.support.z = this.z;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.px = this.x;
    this.pz = this.z;
    const { speed, wait, when, ring } = this.spot;
    const { support } = this;
    if (this.turnTo(!when || works.is(when))) this.say(world, this.on ? 'opens' : 'shuts');
    support.vx = support.vz = 0;
    if (!this.on) return;
    if (this.waits > 0) {
      this.waits -= dt;
      return;
    }
    const total = this.lengths.reduce((a, b) => a + b, 0);
    // Slows down in front of every stop.
    let left = this.dir > 0 ? this.s : total - this.s;
    let next = 0;
    for (const l of this.dir > 0 ? this.lengths : [...this.lengths].reverse()) {
      if (left < l - 1e-6) {
        next = l - left;
        break;
      }
      left -= l;
    }
    const ease = Math.min(1, 0.3 + Math.min(next, Math.max(0.05, left)) * 1.6);
    const by = Math.min(next, speed * ease * dt);
    this.s += by * this.dir;
    if (next - by < 1e-5) {
      this.waits = wait;
      if (ring && this.s >= total - 1e-5) this.s = 0;
      else if (!ring && (this.s >= total - 1e-5 || this.s <= 1e-5)) this.dir = -this.dir;
    }
    this.place();
    support.vx = (this.x - this.px) / dt;
    support.vz = (this.z - this.pz) / dt;
    works.carry(world, support, this.x - this.px, this.z - this.pz);
  }
}

export class Crumble extends Carrier<'crumble'> {
  private phase: 'whole' | 'shakes' | 'gone' = 'whole';

  get shakes(): number {
    return this.phase === 'shakes' ? this.since / CRUMBLE.holds : 0;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    if (this.phase === 'whole') {
      this.glide(false, CRUMBLE.back, dt);
      this.support.firm = this.amount < 0.2;
      if (!this.support.firm || !this.under(world)) return;
      this.phase = 'shakes';
      this.since = 0;
      this.say(world, 'shakes');
    } else if (this.phase === 'shakes' && this.since >= CRUMBLE.holds) {
      this.phase = 'gone';
      this.since = 0;
      this.support.firm = false;
      this.say(world, 'falls');
    } else if (this.phase === 'gone') {
      this.glide(true, 0.5, dt);
      if (this.since < CRUMBLE.gone) return;
      this.phase = 'whole';
      this.since = 0;
      this.say(world, 'back');
    }
  }
}

export class Hatch extends Carrier<'hatch'> {
  /** 0 to 1 while it shakes before it opens. */
  warns = 0;

  constructor(spot: Hatch['spot']) {
    super(spot);
    // Lids that lie next to each other are one floor while they are shut.
    this.support.w += HATCH.lap;
    this.support.d += HATCH.lap;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { beat, when } = this.spot;
    let open = when ? works.is(when) : false;
    this.warns = 0;
    if (beat) {
      const t = beatOf(works, beat);
      const from = beat.every * (1 - HATCH.open);
      open = t >= from;
      if (!open && t > from - HATCH.warn) this.warns = (t - from + HATCH.warn) / HATCH.warn;
    }
    if (this.warns > 0 && this.warns < dt / HATCH.warn + 1e-6 && heroNear(world, this.x, this.z, 12))
      this.say(world, 'shakes');
    if (this.turnTo(open) && heroNear(world, this.x, this.z, 14)) this.say(world, open ? 'opens' : 'shuts');
    this.glide(this.on, HATCH.swing, dt);
    this.support.firm = this.amount < 0.45;
  }

  settle(_world: World, works: Works): void {
    if (!this.spot.when) return;
    this.on = works.is(this.spot.when);
    this.amount = this.on ? 1 : 0;
    this.support.firm = !this.on;
  }
}

/** A mushroom, a spring or a hole full of steam: whoever steps on it flies. */
export class Pad extends Part<'pad'> {
  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.amount = Math.max(0, 1 - this.since / PAD.rest);
    if (
      this.since < PAD.rest ||
      !stands(world) ||
      !heroNear(world, this.x, this.z, PAD.reach - PLAYER.radius)
    )
      return;
    this.since = 0;
    const [x, z] = this.spot.to;
    world.player.leapTo(world, x, z, PAD.time, PAD.height);
    this.say(world, 'throws');
  }
}

/** Belts, wind and running water. */
export class Flow extends Part<'flow'> {
  override get rests(): boolean {
    return false;
  }

  private blows(works: Works): boolean {
    const { beat, when } = this.spot;
    if (when && !works.is(when as When)) return false;
    return !beat || beatOf(works, beat) > beat.every * 0.5;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { beat, w, d, speed, style } = this.spot;
    if (this.turnTo(this.blows(works)) && heroNear(world, this.x, this.z, 16))
      this.say(world, this.on ? 'opens' : 'shuts');
    // The wind can be heard and seen before it is strong.
    const coming =
      beat && !this.on ? smoothstep(beat.every * 0.5 - 0.8, beat.every * 0.5, beatOf(works, beat)) * 0.2 : 0;
    this.amount = this.on ? Math.min(1, this.amount + dt * 2.5) : Math.max(coming, this.amount - dt * 2.5);
    if (!this.on) return;
    const box = { x: this.x, z: this.z, w, d, angle: this.angle };
    const by = speed * this.amount * dt;
    const [vx, vz] = [dirX(this.angle) * by, dirZ(this.angle) * by];
    const { player: p } = world;
    const flies = style === 'wind';
    if ((stands(world) || (flies && p.state === 'dash')) && boxGap(box, p.x, p.z) < 0)
      world.field.move(p, vx, vz, PLAYER.radius, false, false);
    if (style === 'water') return;
    for (const e of world.enemies)
      if (e.state !== 'dead' && !e.def.rooted && !e.def.flying && boxGap(box, e.x, e.z) < 0)
        world.field.move(e, vx, vz, e.radius, false, true);
  }
}

/** A hatch with a ladder below it. The other end is somewhere else in the level. */
export class Ladder extends Part<'ladder'> {
  override get usable(): number {
    return WORK.reach;
  }

  override use(world: World, works: Works): void {
    if (this.spot.when && !works.is(this.spot.when)) {
      this.say(world, 'shut');
      return;
    }
    const [x, z] = this.spot.to;
    world.player.climb(x, z);
    this.say(world, 'climbs');
  }
}
