import { PLAYER } from '../../content/balance.ts';
import { ECHO, STORM, TIDE } from '../../content/works/numbers.ts';
import { clamp, dirX, dirZ } from '../../shared/math.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { World } from '../world.ts';
import { boxGap, Part, stands } from './part.ts';
import { Brazier } from './sources.ts';
import type { Works } from './works.ts';

/** Snow from every side. The cold creeps into everybody who does not stand near a fire. */
export class Storm extends Part<'storm'> {
  /** Is the hero out in it right now, and how near is the warmth of a fire, 0 to 1? */
  out = false;
  warmth = 0;
  private frozen = false;
  private calm = 0;

  override get rests(): boolean {
    return false;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { player: p } = world;
    const { w, d, off } = this.spot;
    const inside = !works.is(off) && boxGap({ x: this.x, z: this.z, w, d, angle: 0 }, p.x, p.z) < 0;
    if (this.turnTo(inside)) this.say(world, inside ? 'howls' : 'fades', p.x, p.z);
    this.glide(inside, 1.6, dt);
    this.calm = inside ? this.calm + dt : 0;
    if (this.calm > STORM.gusts) {
      this.calm = 0;
      this.say(world, 'blows', p.x, p.z);
    }
    this.warmth = 0;
    if (!inside || p.state === 'dead') {
      this.out = false;
      return;
    }
    for (const b of works.parts) {
      if (!(b instanceof Brazier) || !b.on) continue;
      this.warmth = Math.max(this.warmth, 1 - clamp(Math.hypot(b.x - p.x, b.z - p.z) / STORM.warm, 0, 1));
    }
    this.out = this.warmth <= 0;
    if (this.out) p.chill.add(world, STORM.cold * dt);
    else p.chill.warm(STORM.thaws * dt);
    const frozen = p.chill.frozen > 0;
    if (frozen && !this.frozen) p.gnaw(world, STORM.bites);
    this.frozen = frozen;
  }
}

/** Lava that climbs up a lane behind somebody who runs. */
export class Tide extends Part<'tide'> {
  phase: 'waits' | 'comes' | 'over' = 'waits';
  /** Metres that it has come so far. */
  front = 0;
  pfront = 0;
  readonly long: number;
  private readonly ux: number;
  private readonly uz: number;

  constructor(spot: Tide['spot']) {
    super(spot);
    const [dx, dz] = [spot.to[0] - spot.x, spot.to[1] - spot.z];
    this.long = Math.hypot(dx, dz);
    this.ux = dx / this.long;
    this.uz = dz / this.long;
  }

  override get rests(): boolean {
    return false;
  }

  /** Metres along the lane, and metres beside it. */
  along(x: number, z: number): number {
    return (x - this.x) * this.ux + (z - this.z) * this.uz;
  }

  private beside(x: number, z: number): number {
    return Math.abs((x - this.x) * this.uz - (z - this.z) * this.ux);
  }

  override reset(): void {
    if (this.phase === 'over') return;
    this.phase = 'waits';
    this.front = this.pfront = 0;
    this.on = false;
  }

  override get lasts(): boolean {
    return true;
  }

  override restore(): void {
    this.on = true;
    this.phase = 'over';
    this.front = this.pfront = 0;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.pfront = this.front;
    const { player: p } = world;
    const s = this.along(p.x, p.z);
    const inside = this.beside(p.x, p.z) < this.spot.half + 1;
    if (this.phase === 'waits') {
      // Whoever it has taken sees it go back first.
      this.front = Math.max(0, this.front - TIDE.sinks * 2 * dt);
      if (this.front > 0 || !stands(world) || !inside || s < TIDE.wakes || s > this.long * 0.5) return;
      this.phase = 'comes';
      this.since = 0;
      this.say(world, 'comes');
      return;
    }
    if (this.phase === 'over') {
      // It sinks back to where it came from, and stays there.
      this.front = Math.max(0, this.front - TIDE.sinks * dt);
      return;
    }
    if (this.since < TIDE.grace) return;
    // It never lets anybody win by far: whoever is quick only gets a head start.
    const lead = s - this.front;
    const pace = this.spot.speed * (lead > TIDE.lead ? TIDE.hurries : 1);
    const before = Math.floor(this.front / 5);
    this.front += pace * dt;
    if (Math.floor(this.front / 5) !== before) this.say(world, 'roars', ...this.edge());
    for (const e of world.enemies)
      if (e.targetable && !e.def.flying && this.covers(e.x, e.z))
        e.takeHit(world, Math.ceil(e.health), false, hazardHit(2), Math.atan2(this.ux, this.uz), 'hazard');
    if (s > this.long - 0.5 || (this.front > this.long && !inside)) {
      this.phase = 'over';
      this.turnTo(true);
      this.say(world, 'ends', p.x, p.z);
      return;
    }
    if (inside && s < this.front && s > -2 && p.state !== 'dead' && p.state !== 'fall') this.swallow(world);
    // Somebody who has turned back and left the lane is let go.
    if (this.front > this.long) this.reset();
  }

  /** Where its glowing edge is right now. */
  edge(): [number, number] {
    return [this.x + this.ux * this.front, this.z + this.uz * this.front];
  }

  covers(x: number, z: number): boolean {
    const s = this.along(x, z);
    return this.phase === 'comes' && s < this.front && s > -1 && this.beside(x, z) < this.spot.half + 1;
  }

  /** Back to the beginning of the lane, and a good part of the health is gone. */
  private swallow(world: World): void {
    const { player: p } = world;
    this.say(world, 'takes', p.x, p.z);
    p.remember(this.spot.from[0], this.spot.from[1]);
    p.wither(world, Math.round(p.maxHealth * TIDE.costs));
    p.fall(world);
    this.phase = 'waits';
  }
}

const HISTORY = 512;

/** Repeats every step of the hero a few seconds later. It presses plates, and it hurts whoever meets it. */
export class Echo extends Part<'echo'> {
  facing = 0;
  pfacing = 0;
  /** Metres a second, for its legs. */
  speed = 0;
  private readonly path = new Float32Array(HISTORY * 3);
  private n = 0;
  private t = 0;
  private rest = 0;
  private walked = 0;

  override get rests(): boolean {
    return false;
  }

  override reset(): void {
    this.n = 0;
    this.on = false;
    this.t = this.rest = 0;
  }

  /** Where it will be soon: 0 is now, 1 is where the hero stands. */
  ahead(k: number): readonly [number, number] | null {
    const i = Math.floor((this.t - this.spot.delay * (1 - k)) * ECHO.ticks);
    if (i < 0 || i >= this.n) return null;
    const o = (i % HISTORY) * 3;
    return [this.path[o], this.path[o + 1]];
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    const { player: p } = world;
    const { w, d, delay } = this.spot;
    this.px = this.x;
    this.pz = this.z;
    this.pfacing = this.facing;
    this.rest = Math.max(0, this.rest - dt);
    const home = { x: this.spot.x, z: this.spot.z, w, d, angle: 0 };
    if (boxGap(home, p.x, p.z) > 0 || p.state === 'dead' || p.state === 'fall') {
      if (this.turnTo(false)) this.say(world, 'fades');
      this.reset();
      this.glide(false, 0.6, dt);
      return;
    }
    this.t += dt;
    // Ten places in a second are enough: in between it walks straight on.
    while (this.n < this.t * ECHO.ticks) {
      this.path.set([p.x, p.z, p.facing], (this.n % HISTORY) * 3);
      this.n++;
    }
    const at = (this.t - delay) * ECHO.ticks;
    if (at < 0) {
      this.glide(false, 0.6, dt);
      return;
    }
    const i = Math.min(this.n - 2, Math.floor(at));
    if (i < 0) return;
    const [a, b] = [(i % HISTORY) * 3, ((i + 1) % HISTORY) * 3];
    const k = clamp(at - i, 0, 1);
    const [ax, az, bx, bz] = [this.path[a], this.path[a + 1], this.path[b], this.path[b + 1]];
    this.x = ax + (bx - ax) * k;
    this.z = az + (bz - az) * k;
    this.facing = this.path[b + 2];
    this.speed = Math.hypot(bx - ax, bz - az) * ECHO.ticks;
    if (this.turnTo(true)) {
      this.px = this.x;
      this.pz = this.z;
      this.say(world, 'rises');
    }
    this.glide(true, 0.6, dt);
    // Its steps can be heard, so that nobody has to turn around.
    this.walked += this.speed * dt;
    if (this.walked > ECHO.step) {
      this.walked = 0;
      this.say(world, 'steps');
    }
    if (this.rest > 0 || !stands(world)) return;
    const gap = Math.hypot(p.x - this.x, p.z - this.z);
    if (gap > ECHO.reach + PLAYER.radius) return;
    this.rest = ECHO.rest;
    this.say(world, 'touches');
    const push = gap > 0.05 ? Math.atan2(p.x - this.x, p.z - this.z) : this.facing;
    p.gnaw(world, ECHO.costs);
    world.field.move(p, dirX(push) * 0.5, dirZ(push) * 0.5, PLAYER.radius, false, true);
  }
}
