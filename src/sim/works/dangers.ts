import { enemyDamageScale, enemyHealthScale, PLAYER } from '../../content/balance.ts';
import { BLADE, BOULDER, CRUSHER, DART, THORNS } from '../../content/works/numbers.ts';
import type { Beat, When } from '../../content/works/types.ts';
import { angleOf, dirX, dirZ } from '../../shared/math.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { Cause } from '../entities/player.ts';
import type { World } from '../world.ts';
import { beatOf } from './machines.ts';
import { boxGap, heroNear, Part } from './part.ts';
import type { Works } from './works.ts';

const HERO = -1;
type Kind = 'dart' | 'crusher' | 'blade' | 'spikes' | 'boulder';

/** Traps of the ice are cold and those of the fire burn, but never so much that nobody gets on. */
const touch = (look: number): Cause => ({
  trap: true,
  ...(look === 2 ? { element: 'frost', chill: 0.12 } : look === 3 ? { element: 'fire' } : {}),
});

export abstract class Danger<K extends Kind> extends Part<K> {
  protected readonly victims = new Set<number>();
  /** What it does right now, for everybody who looks at it. */
  phase: 'rest' | 'warn' | 'strike' | 'up' = 'rest';
  t = 99;
  private wanted = false;

  /** Has somebody pulled its teeth? */
  dead = false;

  protected hurts(
    world: World,
    amount: number,
    enemy: number,
    angle: number,
    inside: (x: number, z: number, r: number) => boolean,
    knock = 4,
  ): void {
    const { player: p } = world;
    if (!this.victims.has(HERO) && p.lift < 1.6 && p.state !== 'fall' && inside(p.x, p.z, PLAYER.radius)) {
      this.victims.add(HERO);
      if (
        p.takeHit(world, amount * enemyDamageScale(world.layer, world.floor), angle, true, touch(world.look))
      )
        this.say(world, 'hurts', p.x, p.z);
    }
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || e.def.flying || this.victims.has(e.id) || !inside(e.x, e.z, e.radius)) continue;
      this.victims.add(e.id);
      const share = e.def.role === 'boss' ? 0.2 : 1;
      e.takeHit(
        world,
        Math.round(enemy * share * enemyHealthScale(world.layer, world.floor)),
        false,
        hazardHit(knock),
        angle,
        'hazard',
      );
    }
  }

  protected become(phase: Danger<K>['phase']): void {
    this.phase = phase;
    this.t = 0;
    if (phase === 'strike') this.victims.clear();
  }

  /** Would it hurt somebody who stands there at this time of the common clock? For those who can count. */
  abstract threat(clock: number, x: number, z: number, r: number): boolean;

  /** Seconds since its last round has begun, at this time of the common clock. */
  protected round(clock: number, beat: Beat | undefined): number {
    if (this.dead || !beat) return -1;
    const { every, from = 0 } = beat;
    return clock + from < every ? -1 : (clock + from) % every;
  }

  /** Is it time to begin? Either the clock says so, or somebody has touched something. */
  protected called(works: Works, spot: { beat?: Beat; when?: When; off?: When }, dt: number): boolean {
    this.dead = works.is(spot.off);
    if (this.dead) return false;
    if (spot.beat) {
      if (spot.when && !works.is(spot.when)) return false;
      const { every, from = 0 } = spot.beat;
      return Math.floor((works.clock + from) / every) !== Math.floor((works.clock + from - dt) / every);
    }
    const now = works.is(spot.when);
    const starts = now && !this.wanted;
    this.wanted = now;
    return starts;
  }
}

/** One bolt on its way. */
export interface Bolt {
  s: number;
  live: boolean;
}

/** A mouth in the wall. It breathes in first, then three bolts follow each other. */
export class Dart extends Danger<'dart'> {
  readonly count = this.spot.count ?? DART.count;
  readonly warn = this.spot.warn ?? DART.warn;
  readonly bolts: Bolt[] = Array.from({ length: this.count }, () => ({ s: 0, live: false }));
  private shot = 0;

  threat(clock: number, x: number, z: number, r: number): boolean {
    const t = this.round(clock, this.spot.beat) - this.warn;
    if (t < 0) return false;
    const [dx, dz] = [dirX(this.angle), dirZ(this.angle)];
    for (let i = 0; i < this.count; i++) {
      const s = 0.3 + (t - i * DART.gap) * DART.speed;
      if (s < 0.3 || s > this.spot.reach) continue;
      if (Math.hypot(x - this.x - dx * s, z - this.z - dz * s) < DART.half + r) return true;
    }
    return false;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.t += dt;
    if (this.phase === 'rest' && this.called(works, this.spot, dt)) {
      this.become('warn');
      if (heroNear(world, this.x, this.z, 13)) this.say(world, 'warns');
    } else if (this.phase === 'warn' && this.t >= this.warn) {
      this.become('strike');
      this.shot = 0;
    } else if (this.phase === 'strike') {
      if (this.shot < this.count && this.t >= this.shot * DART.gap) {
        const b = this.bolts[this.shot++];
        b.s = 0.3;
        b.live = true;
        if (heroNear(world, this.x, this.z, 14)) this.say(world, 'shoots');
      }
      if (this.shot >= this.count && this.bolts.every((b) => !b.live)) this.become('rest');
    }
    this.amount = this.phase === 'warn' ? this.t / this.warn : Math.max(0, this.amount - dt * 4);
    const [dx, dz] = [dirX(this.angle), dirZ(this.angle)];
    for (const b of this.bolts) {
      if (!b.live) continue;
      b.s += DART.speed * dt;
      const [x, z] = [this.x + dx * b.s, this.z + dz * b.s];
      const hit = this.victims.size;
      this.hurts(
        world,
        DART.player,
        DART.enemy,
        this.angle,
        (ox, oz, r) => Math.hypot(ox - x, oz - z) < DART.half + r * 0.85,
        2,
      );
      const stone = works.stones.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) < 0.75);
      if (b.s < this.spot.reach && this.victims.size === hit && !stone && world.field.distance(x, z) > 0.05)
        continue;
      b.live = false;
      this.say(world, 'lands', x, z);
    }
  }
}

/** A block that falls from the ceiling. Its shadow grows first, and while it lies there nobody gets through. */
export class Crusher extends Danger<'crusher'> {
  threat(clock: number, x: number, z: number, r: number): boolean {
    const t = this.round(clock, this.spot.beat) - CRUSHER.warn - CRUSHER.fall;
    return (
      t > -0.05 &&
      t < CRUSHER.stays + CRUSHER.rise * 0.4 &&
      boxGap({ ...this.spot, angle: this.angle }, x, z) < r * 0.5
    );
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.t += dt;
    const close = heroNear(world, this.x, this.z, 13);
    if (this.phase === 'rest' && this.called(works, this.spot, dt)) {
      this.become('warn');
      if (close) this.say(world, 'warns');
    } else if (this.phase === 'warn' && this.t >= CRUSHER.warn) this.become('strike');
    else if (this.phase === 'strike') {
      this.amount = Math.min(1, this.t / CRUSHER.fall);
      if (this.amount >= 1) {
        if (close && this.t - dt < CRUSHER.fall) this.say(world, 'lands');
        const box = { x: this.x, z: this.z, w: this.spot.w, d: this.spot.d, angle: this.angle };
        const { player: p } = world;
        const away = angleOf(p.x - this.x, p.z - this.z);
        if (this.t < CRUSHER.fall + 0.1)
          this.hurts(
            world,
            CRUSHER.player,
            CRUSHER.enemy,
            away,
            (x, z, r) => boxGap(box, x, z) < r * 0.35,
            7,
          );
      }
      if (this.t >= CRUSHER.fall + CRUSHER.stays) this.become('up');
    } else if (this.phase === 'up') {
      this.amount = Math.max(0, 1 - this.t / CRUSHER.rise);
      if (this.amount === 0) this.become('rest');
    }
    if (this.amount < 0.65) return;
    const { player: p } = world;
    if (p.lift < 1.6 && p.state !== 'dead') this.bar(world, p, PLAYER.radius);
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (e.targetable && !e.def.flying) this.bar(world, e, e.radius);
    }
  }

  /** Whoever stands in it is pushed out on the side where there is ground. */
  private bar(world: World, body: { x: number; z: number }, r: number): void {
    const { w, d } = this.spot;
    if (boxGap({ x: this.x, z: this.z, w, d, angle: this.angle }, body.x, body.z) >= r * 0.3) return;
    const [s, c] = [dirX(this.angle), dirZ(this.angle)];
    const [ox, oz] = [body.x - this.x, body.z - this.z];
    const along = ox * c - oz * s;
    const over = ox * s + oz * c;
    const a = (Math.sign(along) || 1) * (w + r * 0.3);
    const b = (Math.sign(over) || 1) * (d + r * 0.3);
    const ways: [number, number, number][] = [
      [Math.abs(a - along), this.x + a * c + over * s, this.z - a * s + over * c],
      [Math.abs(b - over), this.x + along * c + b * s, this.z - along * s + b * c],
    ];
    ways.sort((one, two) => one[0] - two[0]);
    const [, x, z] = ways.find(([, px, pz]) => world.field.distance(px, pz) >= r * 0.9) ?? ways[0];
    body.x = x;
    body.z = z;
  }
}

/** An axe on a long pole. It never stops, so everybody can count with it. */
export class Blade extends Danger<'blade'> {
  /** Where the edge is, from -1 to 1. */
  at = 0;

  threat(clock: number, x: number, z: number, r: number): boolean {
    const { beat, reach } = this.spot;
    if (this.dead) return false;
    const at = Math.sin(((clock + (beat.from ?? 0)) / beat.every) * Math.PI * 2);
    if (Math.abs(at) > 0.95) return false;
    const [dx, dz] = [dirX(this.angle), dirZ(this.angle)];
    const [px, pz] = [x - this.x - dx * at * reach, z - this.z - dz * at * reach];
    return (
      Math.abs(px * dx + pz * dz) < BLADE.wide + r * 0.8 && Math.abs(px * dz - pz * dx) < BLADE.half + r * 0.8
    );
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.dead = works.is(this.spot.off);
    const before = this.at;
    const { beat, reach } = this.spot;
    // Whoever has stopped it sees it swing out.
    this.amount = this.dead ? Math.max(0, this.amount - dt * 0.7) : Math.min(1, this.amount + dt * 2);
    this.at = Math.sin((beatOf(works, beat) / beat.every) * Math.PI * 2) * this.amount;
    if (this.dead) return;
    if (Math.sign(before) !== Math.sign(this.at)) {
      this.victims.clear();
      if (heroNear(world, this.x, this.z, 10)) this.say(world, 'swings');
    }
    const [dx, dz] = [dirX(this.angle), dirZ(this.angle)];
    const s = this.at * reach;
    const [x, z] = [this.x + dx * s, this.z + dz * s];
    // At both ends it hangs high above everybody.
    if (Math.abs(this.at) > 0.93) return;
    const push = this.angle + (this.at > before ? 0 : Math.PI);
    this.hurts(
      world,
      BLADE.player,
      BLADE.enemy,
      push,
      (ox, oz, r) => {
        const [px, pz] = [ox - x, oz - z];
        const along = Math.abs(px * dx + pz * dz);
        const side = Math.abs(px * dz - pz * dx);
        return along < BLADE.wide + r * 0.6 && side < BLADE.half + r * 0.6;
      },
      6,
    );
  }
}

/** A field of spikes in the floor. */
export class Thorns extends Danger<'spikes'> {
  threat(clock: number, x: number, z: number, r: number): boolean {
    const t = this.round(clock, this.spot.beat) - THORNS.warn;
    return t > -0.05 && t < THORNS.up + 0.05 && boxGap({ ...this.spot, angle: this.angle }, x, z) < r * 0.4;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.t += dt;
    const close = heroNear(world, this.x, this.z, 12);
    if (this.phase === 'rest' && this.called(works, this.spot, dt)) {
      this.become('warn');
      if (close) this.say(world, 'warns');
    } else if (this.phase === 'warn' && this.t >= THORNS.warn) {
      this.become('strike');
      if (close) this.say(world, 'lands');
    } else if (this.phase === 'strike') {
      const { w, d } = this.spot;
      const box = { x: this.x, z: this.z, w, d, angle: this.angle };
      const { player: p } = world;
      this.hurts(
        world,
        THORNS.player,
        THORNS.enemy,
        angleOf(p.vx || p.x - this.x, p.vz || p.z - this.z),
        (x, z, r) => boxGap(box, x, z) < r * 0.2,
        2,
      );
      if (this.t >= THORNS.up) this.become('rest');
    }
    const to = this.phase === 'strike' ? 1 : this.phase === 'warn' ? 0.16 : 0;
    this.amount += (to - this.amount) * Math.min(1, dt * (to === 1 ? 30 : 9));
  }
}

/** A round stone that rolls down a lane. */
export class Boulder extends Danger<'boulder'> {
  /** Metres it has rolled. */
  s = 0;

  get length(): number {
    return Math.hypot(this.spot.to[0] - this.spot.x, this.spot.to[1] - this.spot.z);
  }

  override get rests(): boolean {
    return false;
  }

  threat(clock: number, x: number, z: number, r: number): boolean {
    const t = this.round(clock, this.spot.beat) - BOULDER.warn;
    if (t < 0) return false;
    // It gets faster at first.
    const early = (BOULDER.speed - 2) / 7;
    const s = t < early ? 2 * t + 3.5 * t * t : 2 * early + 3.5 * early * early + (t - early) * BOULDER.speed;
    const { spot, length } = this;
    if (s > length + 0.4) return false;
    const [dx, dz] = [(spot.to[0] - spot.x) / length, (spot.to[1] - spot.z) / length];
    return Math.hypot(x - spot.x - dx * s, z - spot.z - dz * s) < BOULDER.radius + r;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.t += dt;
    this.px = this.x;
    this.pz = this.z;
    const { spot, length } = this;
    if (this.phase === 'rest' && this.called(works, spot, dt)) {
      this.become('warn');
      if (heroNear(world, spot.x, spot.z, 26)) this.say(world, 'warns', spot.x, spot.z);
    } else if (this.phase === 'warn' && this.t >= BOULDER.warn) {
      this.become('strike');
      this.s = 0;
    }
    if (this.phase !== 'strike') {
      this.x = this.px = spot.x;
      this.z = this.pz = spot.z;
      return;
    }
    this.s += Math.min(BOULDER.speed, 2 + this.t * 7) * dt;
    const k = Math.min(1, this.s / length);
    const [dx, dz] = [(spot.to[0] - spot.x) / length, (spot.to[1] - spot.z) / length];
    this.x = spot.x + dx * length * k;
    this.z = spot.z + dz * length * k;
    const side = Math.sign((world.player.x - this.x) * dz - (world.player.z - this.z) * dx) || 1;
    this.hurts(
      world,
      BOULDER.player,
      BOULDER.enemy,
      angleOf(dx + dz * side, dz - dx * side),
      (x, z, r) => Math.hypot(x - this.x, z - this.z) < BOULDER.radius + r * 0.6,
      8,
    );
    if (k < 1) return;
    this.say(world, 'lands');
    this.become('rest');
  }
}
