import { enemyDamageScale } from '../../content/balance.ts';
import { RIDE, RIDE_REACH } from '../../content/works/numbers.ts';
import type { RideLeg, RideThing } from '../../content/works/types.ts';
import { angleDelta, angleOf, clamp, damp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import type { PlayerInput } from '../core/input.ts';
import type { World } from '../world.ts';
import { Part } from './part.ts';
import type { Works } from './works.ts';

/**
 * One stretch, measured once: how far each of its points is from the start, and which way it goes there. Between
 * two points it is a curve, or everything that rides on it would turn in jerks.
 */
class Line {
  readonly leg: RideLeg;
  readonly length: number;
  private readonly far: number[] = [0];
  /** Directions at the points, one unit long. */
  readonly ways: [number, number][] = [];
  private near = 0;

  constructor(leg: RideLeg) {
    this.leg = leg;
    const { path } = leg;
    for (let i = 1; i < path.length; i++)
      this.far.push(this.far[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    this.length = this.far[this.far.length - 1];
    for (let i = 0; i < path.length; i++) {
      // The longer neighbour counts more: a straight stays straight up to its end.
      const [a, b, c] = [path[Math.max(0, i - 1)], path[i], path[Math.min(path.length - 1, i + 1)]];
      const [p, q] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
      const [x, z] = [(b[0] - a[0]) * p + (c[0] - b[0]) * q, (b[1] - a[1]) * p + (c[1] - b[1]) * q];
      const l = Math.hypot(x, z) || 1;
      this.ways.push([x / l, z / l]);
    }
  }

  /** Two stretches that meet have the same direction there. */
  join(next: Line, trunk: boolean): void {
    const [end, start] = [this.ways[this.ways.length - 1], next.ways[0]];
    if (trunk) next.ways[0] = end;
    else this.ways[this.ways.length - 1] = start;
  }

  /** Place and direction so many metres from the start, `side` metres to the right of the middle. */
  at(s: number, side: number, out: Pose): Pose {
    const { path } = this.leg;
    const { far } = this;
    let i = Math.min(this.near, path.length - 2);
    while (i > 0 && far[i] > s) i--;
    while (i < path.length - 2 && far[i + 1] < s) i++;
    this.near = i;
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const l = far[i + 1] - far[i] || 1;
    const k = clamp((s - far[i]) / l, 0, 1);
    const [ux, uz] = this.ways[i];
    const [vx, vz] = this.ways[i + 1];
    const [k2, k3] = [k * k, k * k * k];
    const h0 = k3 - 2 * k2 + k;
    const h = 3 * k2 - 2 * k3;
    const h1 = k3 - k2;
    let dx = ((bx - ax) * 6 * (k - k2)) / l + ux * (3 * k2 - 4 * k + 1) + vx * (3 * k2 - 2 * k);
    let dz = ((bz - az) * 6 * (k - k2)) / l + uz * (3 * k2 - 4 * k + 1) + vz * (3 * k2 - 2 * k);
    const d = Math.hypot(dx, dz) || 1;
    dx /= d;
    dz /= d;
    out.x = ax + (bx - ax) * h + (ux * h0 + vx * h1) * l - dz * side;
    out.z = az + (bz - az) * h + (uz * h0 + vz * h1) * l + dx * side;
    out.angle = angleOf(dx, dz);
    return out;
  }
}

export interface Pose {
  x: number;
  z: number;
  angle: number;
}

/** Something on the way, and what has become of it. */
export interface Met {
  readonly spot: RideThing;
  /** Broken, taken, struck or behind the hero. */
  gone: boolean;
  /** Open, for a gate, and fallen, for a stone from the ceiling. */
  open: boolean;
  /** Seconds since that has changed. */
  since: number;
}

const at: Pose = { x: 0, z: 0, angle: 0 };

/** A cart on rails, a raft, a sled or a boat that carries the hero past everything that lies in the way. */
export class Ride extends Part<'ride'> {
  readonly lines: readonly Line[];
  readonly things: readonly (readonly Met[])[];
  phase: 'waits' | 'rides' | 'falls' | 'over' = 'waits';
  leg = 0;
  /** Metres on this leg, and metres to the right of its middle. */
  s = 0;
  side = 0;
  speed = 0;
  facing = 0;
  pfacing = 0;
  /** Which rail it is on or jumps to, and how far that jump has come. */
  lane = 0;
  hop = 1;
  private hopFrom = 0;
  private held = 0;
  /** Metres in a second to the side, for whatever has no rails. */
  drift = 0;
  /** Seconds that the hero still ducks, and seconds since the last blow has begun. */
  ducks = 0;
  swing = 9;
  /** Radians, where the last blow goes. */
  swingAt = 0;
  /** Somebody sits on the back of it: seconds until the next bite, or nothing. */
  rider: number | null = null;
  /** Metres to what rolls behind it. */
  gap: number = RIDE.chase.gap;
  /** Seconds since the last crash, for everybody who looks. */
  shaken = 9;
  private t = 0;

  constructor(spot: Ride['spot']) {
    super(spot);
    this.lines = spot.legs.map((l) => new Line(l));
    spot.legs.forEach(({ next }, i) => {
      for (const n of next) this.lines[i].join(this.lines[n], next.length > 1);
    });
    this.things = spot.legs.map((l) =>
      l.things.map((thing) => ({ spot: thing, gone: false, open: false, since: 9 })),
    );
    this.wait();
  }

  override get lasts(): boolean {
    return true;
  }

  override get rests(): boolean {
    return false;
  }

  /** At the start and, once it has been there, at the end as well. */
  override get usable(): number {
    if (this.phase === 'rides' || this.phase === 'falls') return 0;
    return RIDE.reach + (this.spot.rails ? 0 : 1);
  }

  /** Where somebody can climb on. Behind the end of the line it goes back as well. */
  get stops(): readonly (readonly [number, number])[] {
    return this.on ? [this.spot.from, this.spot.to] : [[this.x, this.z]];
  }

  get line(): Line {
    return this.lines[this.leg];
  }

  /** Metres that are still to go, by the shortest way. */
  get left(): number {
    // Nobody brakes where nobody knows that the line is broken.
    if (this.line.leg.broken) return 999;
    let sum = this.line.length - this.s;
    for (let i = this.leg, n = 0; n < 30; n++) {
      const next = this.spot.legs[i].next;
      if (next.length === 0) return sum;
      i = next.find((l) => !this.spot.legs[l].broken) ?? next[0];
      sum += this.lines[i].length;
    }
    return sum;
  }

  private wait(): void {
    this.phase = 'waits';
    this.leg = 0;
    this.s = this.side = this.speed = this.drift = 0;
    this.lane = 0;
    this.hop = 1;
    this.rider = null;
    this.ducks = 0;
    this.gap = RIDE.chase.gap;
    this.put();
    this.px = this.x;
    this.pz = this.z;
    this.pfacing = this.facing;
  }

  /** `share`: how much of the way to its new direction it turns at once. */
  private put(share = 1): void {
    this.line.at(this.s, this.side, at);
    this.x = at.x;
    this.z = at.z;
    this.facing += angleDelta(this.facing, at.angle) * share;
  }

  override restore(): void {
    this.on = true;
    this.phase = 'over';
    this.leg = this.spot.legs.findIndex((l) => l.next.length === 0 && !l.broken);
    this.s = this.line.length;
    this.put();
    this.px = this.x;
    this.pz = this.z;
    this.pfacing = this.facing;
  }

  /** Whoever fell on the way finds everything as it was before. */
  override reset(): void {
    if (this.on) {
      this.restore();
      return;
    }
    for (const list of this.things)
      for (const m of list) Object.assign(m, { gone: false, open: false, since: 9 });
    this.wait();
  }

  override use(world: World): void {
    const { player: p } = world;
    if (this.on) {
      // Somebody pushes, and the ride back takes no longer than a blink.
      const { from, to } = this.spot;
      const back = Math.hypot(p.x - to[0], p.z - to[1]) < Math.hypot(p.x - from[0], p.z - from[1]);
      this.leg = back ? 0 : this.spot.legs.findIndex((l) => l.next.length === 0 && !l.broken);
      this.s = back ? 0 : this.line.length;
      p.climb(...(back ? from : to));
      this.put();
      this.say(world, 'back');
      return;
    }
    this.phase = 'rides';
    this.t = 0;
    p.ride();
    this.say(world, 'begins');
  }

  /** Metres to the side at which this lane lies. */
  private of(lane: number): number {
    return lane * this.spot.span;
  }

  /** Called by the hero, once in every step: they are the ones who hold on to it. */
  drive(world: World, input: PlayerInput, dt: number): void {
    const { player: p } = world;
    this.px = this.x;
    this.pz = this.z;
    this.pfacing = this.facing;
    this.t += dt;
    this.shaken += dt;
    this.swing += dt;
    this.ducks = Math.max(0, this.ducks - dt);
    if (this.phase === 'falls') {
      this.plunge(world);
      return;
    }
    this.steer(world, input, dt);
    if (input.dash && this.ducks <= RIDE.duck.again) {
      this.ducks = RIDE.duck.time;
      this.say(world, 'ducks');
    }
    if (input.attack && this.swing > RIDE.swing.every) {
      this.swing = 0;
      this.swingAt = angleOf(input.aimX - this.x, input.aimZ - this.z);
      this.say(world, 'swings');
    }
    const rest = this.left;
    const wanted =
      rest < RIDE.brakes ? Math.max(1.6, (this.spot.speed * rest) / RIDE.brakes) : this.spot.speed;
    const pull = this.speed < wanted ? RIDE.pull : RIDE.brake;
    this.speed += clamp(wanted - this.speed, -pull * dt, pull * dt);
    const before = this.s;
    this.s += this.speed * dt;
    // Where two rails meet, or a wave.
    if (Math.floor(this.s / RIDE.joint) !== Math.floor(before / RIDE.joint) && this.speed > 1.5)
      this.say(world, `rolls-${this.spot.style}-${this.speed.toFixed(0)}`);
    this.meet(world, before, dt);
    if (p.state !== 'ride') return;
    this.follow(world, dt);
    this.bite(world, dt);
    if (this.phase === 'rides' && this.s >= this.line.length) this.goOn(world);
    this.put(damp(RIDE.turns, dt));
    p.x = this.x;
    p.z = this.z;
    const aims = this.swing < RIDE.swing.time;
    p.facing = turnTowards(p.facing, aims ? this.swingAt : this.facing, (aims ? 22 : 9) * dt);
  }

  private steer(world: World, input: PlayerInput, dt: number): void {
    // To the right of the way, as it looks from above. Up is up, wherever the way goes.
    const right = -dirZ(this.facing) * input.moveX + dirX(this.facing) * input.moveZ;
    if (!this.spot.rails) {
      this.drift += clamp(right * RIDE.free.speed - this.drift, -RIDE.free.pull * dt, RIDE.free.pull * dt);
      this.side = clamp(this.side + this.drift * dt, -this.spot.span, this.spot.span);
      if (Math.abs(this.side) >= this.spot.span) this.drift = 0;
      this.lane = this.side / this.spot.span;
      return;
    }
    if (this.hop < 1) {
      this.hop = Math.min(1, this.hop + dt / RIDE.hop.time);
      const k = this.hop * this.hop * (3 - 2 * this.hop);
      this.side = this.hopFrom + (this.of(this.lane) - this.hopFrom) * k;
      if (this.hop === 1) this.say(world, 'lands');
    }
    const want = Math.abs(right) > 0.5 ? Math.sign(right) : 0;
    if (want === 0) this.held = 0;
    else {
      const fresh = this.held <= 0;
      this.held = fresh ? RIDE.hop.again : this.held - dt;
      const to = clamp(this.lane + want, -1, 1);
      if (fresh && to !== this.lane && this.hop > 0.6) {
        this.hopFrom = this.side;
        this.lane = to;
        this.hop = 0;
        this.say(world, 'hops');
      }
    }
  }

  /** How high the vehicle is right now, while it jumps from rail to rail. */
  get lift(): number {
    if (this.phase === 'falls') return -Math.min(9, this.t * this.t * 14);
    if (this.phase === 'rides')
      for (const { spot } of this.things[this.leg]) {
        if (spot.kind !== 'leap') continue;
        const k = (this.s - spot.at) / spot.long;
        if (k > 0 && k < 1) return 4 * k * (1 - k) * RIDE.leap;
      }
    return this.hop < 1 ? Math.sin(this.hop * Math.PI) * RIDE.hop.height : 0;
  }

  private meet(world: World, before: number, dt: number): void {
    const { hits, sees, gold } = RIDE;
    const reach = RIDE_REACH;
    for (const m of this.things[this.leg]) {
      m.since += dt;
      if (m.gone) continue;
      const { spot } = m;
      if (spot.kind === 'leap') {
        if (spot.at > before && spot.at <= this.s) this.say(world, 'hops');
        if (spot.at + spot.long > before && spot.at + spot.long <= this.s) this.say(world, 'lands');
        continue;
      }
      const ahead = spot.at - this.s;
      const beside = Math.abs(this.side - this.of(spot.lane));
      const passes = spot.at > before - 0.001 && spot.at <= this.s;
      if (spot.kind === 'fall' && !m.open && ahead < sees.fall && ahead > -1) {
        this.change(world, m, 'falls');
        continue;
      }
      if (spot.kind === 'gate' && !m.open) {
        const target = spot.at - spot.before - this.s;
        if (this.strikes && Math.abs(target) < reach.ahead + 0.6 && beside < reach.side + 1.2)
          this.change(world, m, 'opens');
        else if (passes) this.crash(world, m, hits.gate);
        continue;
      }
      const near = beside < (spot.kind === 'gold' ? reach.takes : reach.touches);
      if (spot.kind === 'crate' || spot.kind === 'flyer') {
        // The wings come closer twice as fast.
        const far = spot.kind === 'flyer' ? ahead * (1 + sees.flies) : ahead;
        if (this.strikes && far < reach.ahead && far > -1.2 && beside < reach.side) {
          m.gone = true;
          m.since = 0;
          this.tell(world, spot.kind === 'crate' ? 'breaks' : 'kills', m);
          if (spot.kind === 'crate') world.realm?.scatter(world, this.x, this.z, gold.crate);
          continue;
        }
      }
      if (!passes) continue;
      if (spot.kind === 'boarder') {
        m.gone = true;
        this.rider = RIDE.boarder.first;
        this.tell(world, 'boards', m);
      } else if (spot.kind === 'beam') {
        if (this.ducks <= 0) this.crash(world, m, hits.beam);
      } else if (!near) continue;
      else if (spot.kind === 'gold' || spot.kind === 'crate') {
        m.gone = true;
        m.since = 0;
        this.tell(world, spot.kind === 'gold' ? 'takes' : 'breaks', m);
        world.realm?.scatter(world, this.x, this.z, spot.kind === 'gold' ? gold.heap : gold.crate);
        if (spot.kind === 'crate') this.speed *= 0.85;
      } else if (spot.kind === 'flyer') {
        if (this.ducks <= 0) this.crash(world, m, hits.flyer, false);
      } else if (spot.kind === 'block' || spot.kind === 'fall') this.crash(world, m, hits[spot.kind]);
    }
  }

  /** Is the blade on its way right now? */
  private get strikes(): boolean {
    return this.swing > RIDE.swing.from && this.swing < RIDE.swing.until;
  }

  private change(world: World, m: Met, what: string): void {
    m.open = true;
    m.since = 0;
    this.tell(world, what, m);
  }

  private tell(world: World, what: string, m: Met): void {
    const { kind, at: s, lane } = m.spot;
    const from = kind === 'gate' && what === 'opens' ? s - m.spot.before : s;
    this.line.at(from, this.of(lane), at);
    this.say(world, `${kind}-${what}`, at.x, at.z);
  }

  private crash(world: World, m: Met, amount: number, slows = true): void {
    m.gone = true;
    m.since = 0;
    this.tell(world, 'hits', m);
    this.hurt(world, amount);
    if (slows) this.speed *= RIDE.slows;
  }

  private hurt(world: World, amount: number): void {
    const { player: p } = world;
    this.shaken = 0;
    p.takeHit(world, amount * enemyDamageScale(world.layer, world.floor), this.facing + Math.PI, true, {
      trap: true,
    });
  }

  /** Something large rolls behind. Every crash lets it come closer. */
  private follow(world: World, dt: number): void {
    const { chase, hits } = RIDE;
    if (!this.line.leg.chased || this.gap > 900 || this.left < RIDE.brakes) return;
    this.gap = Math.min(chase.gap, this.gap + (this.speed - this.spot.speed * chase.speed) * dt);
    if (this.gap > 0) return;
    // It runs over the back of the cart, and breaks into pieces.
    this.gap = 999;
    this.say(world, 'crushed');
    this.hurt(world, hits.chase);
  }

  private bite(world: World, dt: number): void {
    if (this.rider === null) return;
    if (this.strikes) {
      this.rider = null;
      this.say(world, 'boarder-kills');
      return;
    }
    this.rider -= dt;
    if (this.rider > 0) return;
    this.rider = RIDE.boarder.every;
    this.say(world, 'boarder-bites');
    world.player.gnaw(world, RIDE.boarder.share);
  }

  /** The end of a stretch: a fork, the end of the line, or nothing but air. */
  private goOn(world: World): void {
    const { leg } = this.line;
    if (leg.broken) {
      this.phase = 'falls';
      this.t = 0;
      this.say(world, 'falls');
      return;
    }
    if (leg.next.length === 0) {
      this.arrive(world);
      return;
    }
    this.s -= this.line.length;
    this.leg = leg.next.length > 1 && this.side > 0 ? leg.next[1] : leg.next[0];
    if (this.line.leg.chased) {
      this.gap = RIDE.chase.gap;
      this.say(world, 'chased');
    }
  }

  private plunge(world: World): void {
    if (this.t < RIDE.falls) return;
    const { legs } = this.spot;
    const other = legs.find((l) => l.next.length > 1 && l.next.includes(this.leg));
    this.leg = other?.next.find((l) => l !== this.leg) ?? 0;
    this.phase = 'rides';
    this.s = this.t = 0;
    this.speed = this.spot.speed * 0.5;
    this.side = this.of(this.lane);
    this.put();
    this.px = this.x;
    this.pz = this.z;
    world.player.place(this.x, this.z);
    world.player.ride();
    this.say(world, 'returns');
    world.player.gnaw(world, RIDE.hits.fall_share);
  }

  private arrive(world: World): void {
    this.phase = 'over';
    this.on = true;
    this.since = 0;
    this.speed = 0;
    this.s = this.line.length;
    this.rider = null;
    this.put();
    world.player.alight(world, ...this.spot.to);
    this.say(world, 'arrives');
  }

  /** A saved game never stands in the middle of a ride, but whoever was carried away from it does. */
  override step(world: World, _works: Works, dt: number): void {
    this.since += dt;
    const { state } = world.player;
    if (this.phase !== 'rides' && this.phase !== 'falls') {
      this.px = this.x;
      this.pz = this.z;
      this.pfacing = this.facing;
      return;
    }
    if (state !== 'ride' && state !== 'dead') this.reset();
  }

  /** Where something on the way is right now, for the picture. */
  place(leg: number, spot: RideThing, out: Pose): Pose {
    const line = this.lines[leg];
    let s = spot.at;
    if (spot.kind === 'flyer' && leg === this.leg) s += clamp(spot.at - this.s, -4, 30) * RIDE.sees.flies;
    return line.at(clamp(s, 0, line.length), this.of(spot.lane), out);
  }

  /** How far the hero is turned away from the way. */
  get twist(): number {
    return angleDelta(this.facing, this.swingAt);
  }
}
