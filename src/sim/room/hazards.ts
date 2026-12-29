import { enemyDamageScale, enemyHealthScale, PLAYER } from '../../content/balance.ts';
import { CHILL, WALL_SPEARS } from '../../content/frost.ts';
import { BLAST, CART, KEG, ROCKFALL, SPIKES } from '../../content/hazards.ts';
import type { Den, GameMap } from '../../content/map.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf, dirX, dirZ } from '../../shared/math.ts';
import { RailPath } from '../../shared/rail.ts';
import { explode } from '../combat/blast.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { Cause } from '../entities/player.ts';
import type { World } from '../world.ts';

const TRAP: Cause = { trap: true };

export interface SpikeTrap {
  id: number;
  x: number;
  z: number;
  /** Half width and half depth of the plate. */
  w: number;
  d: number;
  /** Direction in radians. Spears of a wall come out this way. */
  angle: number;
  wall: boolean;
  state: 'idle' | 'warn' | 'up' | 'rest';
  t: number;
  readonly struck: Set<number>;
}

export interface Keg {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  homeX: number;
  homeZ: number;
  state: 'whole' | 'lit' | 'gone';
  fuse: number;
  vx: number;
  vz: number;
  /** Metres rolled so far, for drawing. */
  rolled: number;
}

/** A cart far away from everything, hidden inside the rock. */
export const AWAY = -999;

export interface Cart {
  state: 'away' | 'warn' | 'moving';
  t: number;
  /** Metres along the track. */
  s: number;
  dir: 1 | -1;
  x: number;
  z: number;
  px: number;
  pz: number;
  angle: number;
  readonly struck: Set<number>;
}

export interface Rock {
  id: number;
  x: number;
  z: number;
  t: number;
}

export interface Mire {
  x: number;
  z: number;
  radius: number;
  left: number;
}

export interface RailTrack {
  id: number;
  rail: RailPath;
  cart: Cart | null;
  /** The dark chambers at its beginning and at its end. */
  dens: readonly [Den | null, Den | null];
  /** Waits for somebody who rings the bell. */
  called: boolean;
}

/** Traps further away than this from the player rest. */
const ACTIVE = 24;
/** Runaway carts of the open world start when the player is this close to their track. */
const HEARD = 9;

const PLAYER_ID = -1;
const at = { x: 0, z: 0, angle: 0 };

type Rolling = Pick<Cart, 'x' | 'z' | 'angle' | 'struck'>;

/** Out of the way of a cart: forward and to the side. */
const aside = (c: Rolling, x: number, z: number): number =>
  c.angle + (Math.sign(angleDelta(c.angle, angleOf(x - c.x, z - c.z))) || 1) * 0.9;

/** Whoever stands on the ground in front of a cart is hit once. */
export function runOver(world: World, c: Rolling): void {
  const count = world.enemies.length;
  for (let i = 0; i < count; i++) {
    const e = world.enemies[i];
    if (e.def.flying || !e.targetable || c.struck.has(e.id)) continue;
    if (Math.hypot(e.x - c.x, e.z - c.z) > CART.radius + e.radius * 0.8) continue;
    c.struck.add(e.id);
    const amount = e.crushedFor('cart') ?? CART.enemy * enemyHealthScale(world.layer, world.floor);
    e.takeHit(world, Math.round(amount), false, hazardHit(CART.knockback), aside(c, e.x, e.z), 'hazard');
    world.emit({ type: 'cartHit', x: e.x, z: e.z, angle: c.angle });
    e.crushed(world, 'cart');
  }
}

/** Everything in a room that hurts whoever is careless, player and enemy alike. */
export class Hazards {
  readonly spikes: SpikeTrap[] = [];
  readonly kegs: Keg[] = [];
  readonly rocks: Rock[] = [];
  readonly mires: Mire[] = [];
  readonly tracks: RailTrack[];
  private readonly map: GameMap;
  private rockTimer = 2.5;
  private nextRock = 1;

  constructor(map: GameMap) {
    this.map = map;
    const traps = map.traps ?? {};
    (traps.spikes ?? []).forEach(([x, z, w = 0.9, d = 0.9], id) => {
      this.spikes.push({
        id,
        x,
        z,
        w,
        d,
        angle: 0,
        wall: false,
        state: 'idle',
        t: 0,
        struck: new Set(),
      });
    });
    for (const [x, z, turn] of traps.spears ?? []) {
      const angle = (turn * Math.PI) / 180;
      const { w, d } = WALL_SPEARS;
      this.spikes.push({
        id: this.spikes.length,
        x: x + dirX(angle) * d,
        z: z + dirZ(angle) * d,
        w,
        d,
        angle,
        wall: true,
        state: 'idle',
        t: 0,
        struck: new Set(),
      });
    }
    (traps.kegs ?? []).forEach(([x, z], id) => {
      this.kegs.push({
        id,
        x,
        z,
        px: x,
        pz: z,
        homeX: x,
        homeZ: z,
        state: 'whole',
        fuse: 0,
        vx: 0,
        vz: 0,
        rolled: 0,
      });
    });
    this.tracks = map.tracks.map((t, id) => ({
      id,
      rail: new RailPath(t.points, Math.max(160, Math.ceil(railLength(t.points) * 3))),
      cart:
        t.carts || traps.carts
          ? {
              state: 'away',
              t: 4,
              s: 0,
              dir: 1,
              x: AWAY,
              z: 0,
              px: AWAY,
              pz: 0,
              angle: 0,
              struck: new Set(),
            }
          : null,
      dens: t.dens ?? [null, null],
      called: t.carts === 'called',
    }));
  }

  /** New kegs stand ready when a fight begins. */
  refill(): void {
    for (const k of this.kegs)
      if (k.state === 'gone') {
        k.x = k.px = k.homeX;
        k.z = k.pz = k.homeZ;
        k.vx = k.vz = k.rolled = 0;
        k.state = 'whole';
      }
  }

  clear(): void {
    this.rocks.length = 0;
    this.mires.length = 0;
    for (const s of this.spikes) s.state = 'idle';
    for (const k of this.kegs) k.state = 'gone';
    for (const { cart } of this.tracks) {
      if (!cart) continue;
      cart.state = 'away';
      cart.t = 4;
      cart.x = cart.px = AWAY;
    }
    this.refill();
  }

  step(world: World, dt: number): void {
    const p = world.player;
    const near = (t: { x: number; z: number }): boolean =>
      Math.abs(t.x - p.x) < ACTIVE && Math.abs(t.z - p.z) < ACTIVE;
    for (const s of this.spikes) if (near(s)) this.stepSpikes(world, s, dt);
    for (const k of this.kegs) if (near(k)) this.stepKeg(world, k, dt);
    const fighting = !world.realm && world.fighting;
    for (const t of this.tracks) if (t.cart) this.stepCart(world, t, t.cart, dt, fighting);
    this.stepRocks(world, dt, fighting);
    for (let i = this.mires.length - 1; i >= 0; i--) {
      this.mires[i].left -= dt;
      if (this.mires[i].left <= 0) this.mires.splice(i, 1);
    }
  }

  private hurtPlayer(world: World, amount: number, angle: number): boolean {
    return world.player.takeHit(
      world,
      amount * enemyDamageScale(world.layer, world.floor),
      angle,
      true,
      TRAP,
    );
  }

  // ---- Floor spikes: a step on the plate clicks, then they strike

  private onPlate(s: SpikeTrap, x: number, z: number, radius: number): boolean {
    const dx = x - s.x;
    const dz = z - s.z;
    const side = Math.abs(dx * dirZ(s.angle) - dz * dirX(s.angle));
    const along = Math.abs(dx * dirX(s.angle) + dz * dirZ(s.angle));
    return side < s.w + radius * 0.5 && along < s.d + radius * 0.5;
  }

  private stepSpikes(world: World, s: SpikeTrap, dt: number): void {
    s.t += dt;
    const p = world.player;
    if (s.state === 'idle') {
      let pressed = p.state !== 'dead' && this.onPlate(s, p.x, p.z, 0);
      // Enemies know their mine and step lightly, unless somebody throws them onto the plate.
      for (const e of world.enemies)
        if (!e.def.flying && e.state !== 'dead' && e.thrown && this.onPlate(s, e.x, e.z, 0)) pressed = true;
      if (!pressed) return;
      s.state = 'warn';
      s.t = 0;
      world.emit({ type: 'spikes', trap: s.id, x: s.x, z: s.z, phase: 'click' });
    } else if (s.state === 'warn' && s.t >= SPIKES.warn) {
      s.state = 'up';
      s.t = 0;
      s.struck.clear();
      world.emit({ type: 'spikes', trap: s.id, x: s.x, z: s.z, phase: 'strike' });
    }
    if (s.state === 'up') {
      if (s.t < SPIKES.active) {
        if (!s.struck.has(PLAYER_ID) && this.onPlate(s, p.x, p.z, PLAYER.radius)) {
          s.struck.add(PLAYER_ID);
          const angle = s.wall ? s.angle : angleOf(p.x - s.x, p.z - s.z);
          if (this.hurtPlayer(world, SPIKES.player, angle) && world.look === 2)
            p.chill.add(world, CHILL.perHit);
        }
        const count = world.enemies.length;
        for (let i = 0; i < count; i++) {
          const e = world.enemies[i];
          if (e.def.flying || !e.targetable || s.struck.has(e.id) || !this.onPlate(s, e.x, e.z, e.radius))
            continue;
          s.struck.add(e.id);
          const amount = SPIKES.enemy * enemyHealthScale(world.layer, world.floor);
          e.takeHit(world, Math.round(amount), false, hazardHit(2), angleOf(e.x - s.x, e.z - s.z), 'hazard');
        }
      } else if (s.t >= SPIKES.active + SPIKES.hold) {
        s.state = 'rest';
        s.t = 0;
        world.emit({ type: 'spikes', trap: s.id, x: s.x, z: s.z, phase: 'down' });
      }
    } else if (s.state === 'rest' && s.t >= SPIKES.rest) s.state = 'idle';
  }

  // ---- Powder kegs: a hit lights and rolls them

  private lightKeg(world: World, k: Keg, fuse: number): void {
    if (k.state !== 'whole') {
      if (k.state === 'lit') k.fuse = Math.min(k.fuse, fuse);
      return;
    }
    k.state = 'lit';
    k.fuse = fuse;
    world.emit({ type: 'kegLit', keg: k.id, x: k.x, z: k.z, radius: BLAST.keg.radius, duration: fuse });
  }

  /** An explosion lights the kegs around it. */
  light(world: World, x: number, z: number, radius: number): void {
    for (const k of this.kegs)
      if (k.state !== 'gone' && Math.hypot(k.x - x, k.z - z) < radius + KEG.radius)
        this.lightKeg(world, k, BLAST.chainDelay);
  }

  /** The player's blade meets a keg. */
  strike(
    world: World,
    x: number,
    z: number,
    facing: number,
    reach: number,
    lo: number,
    hi: number,
    weight: AttackWeight,
    done: Set<number>,
  ): boolean {
    let any = false;
    for (const k of this.kegs) {
      const key = -10 - k.id;
      if (k.state === 'gone' || done.has(key)) continue;
      const d = Math.hypot(k.x - x, k.z - z);
      const rel = angleDelta(facing, angleOf(k.x - x, k.z - z));
      if (d > reach + KEG.radius || (d > 0.9 && (rel < lo - 0.25 || rel > hi + 0.25))) continue;
      done.add(key);
      any = true;
      // Rolls away from the player. The start speed is chosen so that it stops after the wanted distance.
      const speed = KEG.roll[weight] * 3.2;
      const a = d > 0.05 ? angleOf(k.x - x, k.z - z) : facing;
      k.vx = dirX(a) * speed;
      k.vz = dirZ(a) * speed;
      this.lightKeg(world, k, KEG.fuse);
    }
    return any;
  }

  private stepKeg(world: World, k: Keg, dt: number): void {
    k.px = k.x;
    k.pz = k.z;
    if (k.state === 'gone') return;
    const v = Math.hypot(k.vx, k.vz);
    if (v > 0.05) {
      if (world.field.move(k, k.vx * dt, k.vz * dt, KEG.radius)) {
        k.vx *= 0.5;
        k.vz *= 0.5;
      }
      k.rolled += v * dt;
      const f = Math.exp(-3.2 * dt);
      k.vx *= f;
      k.vz *= f;
    }
    if (k.state !== 'lit') return;
    k.fuse -= dt;
    if (k.fuse > 0) return;
    k.state = 'gone';
    explode(world, 'keg', k.x, k.z);
  }

  // ---- Mine cart: the rails hum, then it comes

  /** Somebody rings the bell: a cart comes along this track. Returns false if one is already on its way. */
  callCart(world: World, id: number, dir: 1 | -1, wait = 0): boolean {
    const track = this.tracks[id];
    const c = track?.cart;
    if (c?.state !== 'away') return false;
    this.warn(world, track, c, dir, wait);
    return true;
  }

  private warn(world: World, { rail }: RailTrack, c: Cart, dir: 1 | -1, wait: number): void {
    const spot = this.nearest(rail, world.player.x, world.player.z);
    c.state = 'warn';
    c.t = CART.warn + wait;
    c.dir = dir;
    c.struck.clear();
    world.emit({ type: 'cartWarn', duration: c.t, x: spot.x, z: spot.z });
  }

  /** In practice carts run during fights. In the open world they run whenever somebody is near the track. */
  private stepCart(world: World, track: RailTrack, c: Cart, dt: number, fighting: boolean): void {
    const { rail } = track;
    c.px = c.x;
    c.pz = c.z;
    c.t -= dt;
    if (c.state === 'away') {
      if (track.called) return;
      const awake = world.realm ? this.nearest(rail, world.player.x, world.player.z).far < HEARD : fighting;
      if (!awake) c.t = Math.max(c.t, 2);
      if (c.t <= 0) this.warn(world, track, c, world.trapRng.sign(), 0);
      return;
    }
    if (c.state === 'warn') {
      if (c.t > 0) return;
      c.state = 'moving';
      c.s = c.dir === 1 ? 0 : rail.length;
      rail.at(c.s, at);
      c.px = c.x = at.x;
      c.pz = c.z = at.z;
    }
    c.s += c.dir * CART.speed * dt;
    if (c.s < 0 || c.s > rail.length) {
      c.state = 'away';
      c.t = world.trapRng.range(CART.every[0], CART.every[1]);
      c.x = c.px = AWAY;
      return;
    }
    rail.at(c.s, at);
    c.x = at.x;
    c.z = at.z;
    c.angle = c.dir === 1 ? at.angle : at.angle + Math.PI;
    const p = world.player;
    if (!c.struck.has(PLAYER_ID) && Math.hypot(p.x - c.x, p.z - c.z) < CART.radius + PLAYER.radius * 0.6) {
      c.struck.add(PLAYER_ID);
      if (this.hurtPlayer(world, CART.player, aside(c, p.x, p.z)))
        world.emit({ type: 'cartHit', x: p.x, z: p.z, angle: c.angle });
    }
    runOver(world, c);
    this.light(world, c.x, c.z, CART.radius);
  }

  private nearest(rail: RailPath, x: number, z: number): { x: number; z: number; far: number } {
    let best = rail.points[0];
    let far = Number.POSITIVE_INFINITY;
    for (const p of rail.points) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d >= far) continue;
      far = d;
      best = p;
    }
    return { x: best.x, z: best.z, far };
  }

  // ---- Collapsing ceiling: dust first, then the rock

  private stepRocks(world: World, dt: number, fighting: boolean): void {
    const p = world.player;
    // Out in the open world only the ceiling above the player matters.
    const areas = (this.map.traps?.rockfall ?? []).filter(
      ([x, z, r]) => !world.realm || Math.hypot(p.x - x, p.z - z) < r + 2,
    );
    if (areas.length > 0 && (fighting || (world.realm && p.state !== 'dead'))) {
      this.rockTimer -= dt;
      if (this.rockTimer <= 0) {
        this.rockTimer = world.trapRng.range(ROCKFALL.every[0], ROCKFALL.every[1]);
        this.dropRock(world, areas);
      }
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      r.t += dt;
      if (r.t < ROCKFALL.warn) continue;
      this.rocks.splice(i, 1);
      this.land(world, r);
    }
  }

  private dropRock(world: World, areas: readonly (readonly [number, number, number])[]): void {
    const rng = world.trapRng;
    const spot = { x: 0, z: 0 };
    // Often close to the player, so standing still is never safe below a loose ceiling.
    const p = world.player;
    const under = areas.filter(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r);
    if (under.length > 0 && rng.chance(0.6)) {
      spot.x = p.x + rng.range(-0.9, 0.9);
      spot.z = p.z + rng.range(-0.9, 0.9);
    } else {
      const [x, z, r] = rng.pick(areas);
      const a = rng.range(0, 6.283);
      const d = Math.sqrt(rng.range(0, 1)) * r;
      spot.x = x + dirX(a) * d;
      spot.z = z + dirZ(a) * d;
    }
    this.dropAt(world, spot.x, spot.z);
  }

  /** Part of the ceiling comes down here in a moment. */
  dropAt(world: World, x: number, z: number): void {
    const spot = { x, z };
    world.field.resolve(spot, 0.6);
    const rock: Rock = { id: this.nextRock++, x: spot.x, z: spot.z, t: 0 };
    this.rocks.push(rock);
    world.emit({
      type: 'rockWarn',
      rock: rock.id,
      x: rock.x,
      z: rock.z,
      radius: ROCKFALL.radius,
      duration: ROCKFALL.warn,
    });
  }

  private land(world: World, r: Rock): void {
    world.emit({ type: 'rockFall', rock: r.id, x: r.x, z: r.z, radius: ROCKFALL.radius });
    const p = world.player;
    if (Math.hypot(p.x - r.x, p.z - r.z) < ROCKFALL.radius + PLAYER.radius * 0.4)
      this.hurtPlayer(world, ROCKFALL.player, angleOf(p.x - r.x, p.z - r.z));
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || Math.hypot(e.x - r.x, e.z - r.z) > ROCKFALL.radius + e.radius * 0.4) continue;
      const amount = e.crushedFor('rock') ?? ROCKFALL.enemy * enemyHealthScale(world.layer, world.floor);
      const angle = angleOf(e.x - r.x, e.z - r.z);
      e.takeHit(world, Math.round(amount), false, hazardHit(ROCKFALL.knockback), angle, 'hazard');
      e.crushed(world, 'rock');
    }
    this.light(world, r.x, r.z, ROCKFALL.radius);
  }

  // ---- Cursed ground

  addMire(world: World, x: number, z: number, radius: number, life: number): void {
    this.mires.push({ x, z, radius, left: life });
    world.emit({ type: 'mire', x, z, radius, duration: life });
  }

  inMire(x: number, z: number): boolean {
    for (const m of this.mires) if (Math.hypot(x - m.x, z - m.z) < m.radius) return true;
    return false;
  }

  /** Kegs are solid until they are gone. Pushes a body out of them. */
  blockBodies(body: { x: number; z: number }, radius: number): void {
    for (const k of this.kegs) {
      if (k.state === 'gone') continue;
      const dx = body.x - k.x;
      const dz = body.z - k.z;
      const d = Math.hypot(dx, dz);
      const min = radius + KEG.radius;
      if (d >= min || d < 1e-4) continue;
      body.x += (dx / d) * (min - d);
      body.z += (dz / d) * (min - d);
    }
  }
}

const railLength = (points: readonly (readonly [number, number])[]): number =>
  points.reduce(
    (n, p, i) => (i === 0 ? 0 : n + Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1])),
    0,
  );
