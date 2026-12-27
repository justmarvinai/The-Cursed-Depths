import { enemyDamageScale, enemyHealthScale, PLAYER } from '../../content/balance.ts';
import type { GameMap, Spot } from '../../content/map.ts';
import type { ShadowHall } from '../../content/rooms/types.ts';
import { CANDLE, DARK, LANTERN, RIFT, SHADOW, VOID, WELL, WISP } from '../../content/tomb.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ, lerp } from '../../shared/math.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { World } from '../world.ts';

/** A crack in the floor. It tears open when somebody steps on it. */
export interface Rift {
  id: number;
  x: number;
  z: number;
  /** Direction of its length. */
  angle: number;
  half: number;
  state: 'shut' | 'warn' | 'open' | 'rest';
  t: number;
  /** Made by somebody. It is gone after it has closed. */
  once: boolean;
  /** For those: the damage it does to the hero, already scaled. */
  damage: number;
  readonly struck: Set<number>;
}

/** Something that pulls everybody in and bursts. */
export interface Well {
  id: number;
  x: number;
  z: number;
  state: 'rest' | 'warn' | 'pull';
  t: number;
  once: boolean;
  damage: number;
}

export interface Candle {
  id: number;
  x: number;
  z: number;
  lit: boolean;
  /** Seconds it still burns. */
  left: number;
  /** Metres that it shines now. */
  radius: number;
  hall: Hall | null;
}

/** A hall that belongs to the shadow, or did once. */
export interface Hall extends ShadowHall {
  /** The candles in it. */
  readonly candles: Candle[];
  /** Seconds since it is free, or nothing. */
  free: number | null;
}

/** Darkness on its way through a hall. */
export interface Cloud {
  id: number;
  points: readonly Spot[];
  length: number;
  radius: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Metres from the beginning of its way, and in which direction it goes. */
  at: number;
  way: 1 | -1;
  waits: number;
}

/** The curse without a body. It looks for a new one. */
export interface Wisp {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  angle: number;
  wait: number;
  left: number;
  damage: number;
}

/** Traps further away than this rest. */
const HEARD = 22;
const HERO = -1;

const lengthOf = (points: readonly Spot[]): number => {
  let l = 0;
  for (let i = 1; i < points.length; i++)
    l += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return l;
};

/** Candles that burn in this hall right now. */
export const burning = (h: Hall): number => h.candles.filter((c) => c.lit).length;

const inside = ({ area: [x0, z0, x1, z1] }: ShadowHall, x: number, z: number): boolean =>
  x > x0 && x < x1 && z > z0 && z < z1;

/** The void, light and darkness, and everything else that is wrong with the tomb. */
export class Gloom {
  readonly rifts: Rift[];
  readonly wells: Well[];
  readonly candles: Candle[];
  readonly clouds: Cloud[];
  readonly halls: Hall[];
  /** What is left in the lantern of the hero, 0 to 1. */
  oil = 1;
  /** Stands in the dark right now, and nothing but the lantern shines there. */
  inShadow = false;
  /** Seconds until the shadow bites the next time. */
  private hunger: number = LANTERN.mercy;
  readonly wisps: Wisp[] = [];
  /** How dark it is around the hero, 0 to 1, now and one step ago. */
  dark = 0;
  pdark = 0;
  /** Darkness that somebody has called over a hall: left, top, right and bottom edge. */
  night: readonly [number, number, number, number] | null = null;
  /** That darkness eats the light of the lantern as well. */
  hungry = false;
  /** A light that somebody carries through the dark. */
  carried: { x: number; z: number; px: number; pz: number; radius: number } | null = null;
  private nextId: number;

  constructor(map: GameMap) {
    const { traps } = map;
    this.rifts = (traps?.rifts ?? []).map(([x, z, turn], id) => ({
      id,
      x,
      z,
      angle: (turn * Math.PI) / 180,
      half: RIFT.half,
      state: 'shut',
      t: 0,
      once: false,
      damage: 0,
      struck: new Set(),
    }));
    this.wells = (traps?.wells ?? []).map(([x, z], id) => ({
      id,
      x,
      z,
      state: 'rest',
      // Never all at once.
      t: 1.4 + ((id * 1.7) % 3.4),
      once: false,
      damage: 0,
    }));
    this.halls = (traps?.shadows ?? []).map((h) => ({ ...h, candles: [], free: null }));
    this.candles = (traps?.candles ?? []).map(([x, z], id) => {
      const hall = this.halls.find((h) => inside(h, x, z)) ?? null;
      const c: Candle = { id, x, z, lit: false, left: 0, radius: hall ? SHADOW.radius : CANDLE.radius, hall };
      hall?.candles.push(c);
      return c;
    });
    this.clouds = (traps?.glooms ?? []).map(({ points, radius }, id) => {
      const length = lengthOf(points);
      const at = (id * 7.3) % Math.max(1, length);
      const c: Cloud = { id, points, length, radius, x: 0, z: 0, px: 0, pz: 0, at, way: 1, waits: 0 };
      this.place(c);
      c.px = c.x;
      c.pz = c.z;
      return c;
    });
    this.nextId = 1000;
  }

  /** What fights leave behind. */
  clear(): void {
    this.wisps.length = 0;
    this.night = null;
    this.hungry = false;
    this.carried = null;
    for (let i = this.rifts.length - 1; i >= 0; i--) if (this.rifts[i].once) this.rifts.splice(i, 1);
    for (let i = this.wells.length - 1; i >= 0; i--) if (this.wells[i].once) this.wells.splice(i, 1);
  }

  // ---- Light and darkness

  private place(c: Cloud): void {
    let far = c.at;
    const { points } = c;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const l = Math.hypot(bx - ax, bz - az);
      if (far > l && i < points.length - 1) {
        far -= l;
        continue;
      }
      const t = clamp(far / (l || 1), 0, 1);
      c.x = lerp(ax, bx, t);
      c.z = lerp(az, bz, t);
      return;
    }
    [c.x, c.z] = points[0];
  }

  private stepClouds(dt: number): void {
    for (const c of this.clouds) {
      c.px = c.x;
      c.pz = c.z;
      if (c.waits > 0) {
        c.waits -= dt;
        continue;
      }
      c.at += c.way * DARK.speed * dt;
      if (c.at <= 0 || c.at >= c.length) {
        c.at = clamp(c.at, 0, c.length);
        c.way = c.way === 1 ? -1 : 1;
        c.waits = DARK.waits;
      }
      this.place(c);
    }
  }

  /** Does a candle shine here? */
  lit(x: number, z: number, margin = 0): boolean {
    for (const c of this.candles) if (c.lit && Math.hypot(x - c.x, z - c.z) < c.radius + margin) return true;
    const l = this.carried;
    if (l && Math.hypot(x - l.x, z - l.z) < l.radius + margin) return true;
    return false;
  }

  /** How dark it is at this point, 0 to 1, before anybody's eyes get used to it. */
  darkAt(x: number, z: number): number {
    let dark = 0;
    const n = this.night;
    if (n && x > n[0] && x < n[2] && z > n[1] && z < n[3]) dark = 1;
    for (const h of this.halls) {
      if (h.free !== null) continue;
      const [x0, z0, x1, z1] = h.area;
      dark = Math.max(dark, clamp(Math.min(x - x0, x1 - x, z - z0, z1 - z) / SHADOW.edge, 0, 1));
    }
    for (const c of this.clouds)
      dark = Math.max(dark, clamp((c.radius - Math.hypot(x - c.x, z - c.z)) / DARK.edge, 0, 1));
    return dark;
  }

  light(world: World, c: Candle, seconds: number = c.hall ? SHADOW.lasts : CANDLE.lasts): void {
    const fresh = !c.lit;
    c.lit = true;
    c.left = Math.max(c.left, seconds);
    if (c.hall) c.radius = SHADOW.radius;
    if (fresh) world.emit({ type: 'candle', candle: c.id, x: c.x, z: c.z, radius: c.radius, lit: true });
    const { hall } = c;
    if (!hall || hall.free !== null || burning(hall) < hall.needs) return;
    this.release(world, hall);
    world.emit({ type: 'dawn', hall: hall.id, x: c.x, z: c.z });
  }

  /** The shadow has left this hall, and its candles never go out again. */
  release(world: World, hall: Hall): void {
    hall.free = 0;
    for (const c of hall.candles) this.light(world, c, Number.POSITIVE_INFINITY);
  }

  /** Halls that somebody has freed before. */
  restore(world: World, free: readonly string[]): void {
    for (const h of this.halls) if (free.includes(h.id)) this.release(world, h);
  }

  /** The hall around this point that still belongs to the shadow. */
  hallAt(x: number, z: number): Hall | null {
    return this.halls.find((h) => h.free === null && inside(h, x, z)) ?? null;
  }

  snuff(world: World, c: Candle): void {
    if (!c.lit) return;
    c.lit = false;
    c.left = 0;
    world.emit({ type: 'candle', candle: c.id, x: c.x, z: c.z, radius: c.radius, lit: false });
  }

  private stepLight(world: World, dt: number): void {
    for (const c of this.candles) {
      if (!c.lit) continue;
      c.left -= dt;
      if (c.hall) c.radius = lerp(SHADOW.least, SHADOW.radius, clamp((c.left / SHADOW.lasts) * 1.6, 0, 1));
      if (c.left <= 0) this.snuff(world, c);
    }
    for (const h of this.halls) if (h.free !== null) h.free += dt;
    const p = world.player;
    this.pdark = this.dark;
    const goal = this.darkAt(p.x, p.z);
    const step = dt / DARK.falls;
    this.dark += clamp(goal - this.dark, -step, step);
    // Light burns every shadow away.
    if (p.dread.left > 0 && this.lit(p.x, p.z)) p.dread.lift(world);
    this.burn(world, goal, dt);
  }

  /** The lantern burns down in the dark. Without it, the shadow bites. */
  private burn(world: World, dark: number, dt: number): void {
    const p = world.player;
    if (p.state === 'dead') return;
    const shone = this.lit(p.x, p.z);
    // In the night of a spirit the fight itself is about the light.
    // Behind the mirror even the darkness is blind.
    this.inShadow = dark > 0.5 && !shone && p.beyond <= 0 && (!this.night || this.hungry);
    const before = this.oil;
    const change = this.inShadow ? -1 / LANTERN.burns : 1 / (shone ? LANTERN.light : LANTERN.fills);
    this.oil = clamp(before + change * dt, 0, 1);
    const tell = (now: 'low' | 'out' | 'back'): void => world.emit({ type: 'lantern', x: p.x, z: p.z, now });
    if (!this.inShadow) {
      if (before === 0) tell('back');
      this.hunger = LANTERN.mercy;
      return;
    }
    if (before >= LANTERN.low && this.oil < LANTERN.low) tell('low');
    if (before > 0 && this.oil === 0) tell('out');
    if (this.oil > 0) return;
    this.hunger -= dt;
    if (this.hunger > 0) return;
    this.hunger += LANTERN.tick;
    p.gnaw(world, LANTERN.bite);
  }

  /** Metres that the lantern keeps the darkness away. */
  get reach(): number {
    const [full, last] = LANTERN.reach;
    return this.oil === 0 ? last * 0.55 : lerp(last, full, Math.sqrt(this.oil));
  }

  // ---- Cracks

  /** Somebody tears the floor open here. `damage` is what it does to the hero, already scaled. */
  tear(world: World, x: number, z: number, angle: number, half: number, damage: number, warn: number): Rift {
    const r: Rift = {
      id: this.nextId++,
      x,
      z,
      angle,
      half,
      state: 'warn',
      t: warn,
      once: true,
      damage,
      struck: new Set(),
    };
    this.rifts.push(r);
    this.tellRift(world, r, 'warn', warn);
    return r;
  }

  private tellRift(world: World, r: Rift, phase: 'warn' | 'open' | 'shut', duration: number): void {
    const { id, x, z, angle, half, once } = r;
    world.emit({ type: 'rift', rift: id, x, z, angle, half, phase, duration, once });
  }

  /** Metres from the middle line of a crack. */
  static fromRift(r: Rift, x: number, z: number): number {
    const [dx, dz] = [x - r.x, z - r.z];
    const along = clamp(dx * dirX(r.angle) + dz * dirZ(r.angle), -r.half, r.half);
    return Math.hypot(dx - dirX(r.angle) * along, dz - dirZ(r.angle) * along);
  }

  private stepRift(world: World, r: Rift, dt: number): void {
    const p = world.player;
    if (r.state === 'shut') {
      if (p.state === 'dead' || p.state === 'dash' || Math.abs(p.x - r.x) > HEARD) return;
      if (Gloom.fromRift(r, p.x, p.z) > RIFT.wakes) return;
      r.state = 'warn';
      r.t = RIFT.warn;
      this.tellRift(world, r, 'warn', r.t);
      return;
    }
    r.t -= dt;
    if (r.t <= 0) {
      if (r.state === 'warn') {
        r.state = 'open';
        r.t = RIFT.open;
        r.struck.clear();
        this.tellRift(world, r, 'open', r.t);
      } else if (r.state === 'open') {
        r.state = 'rest';
        r.t = RIFT.rest;
        this.tellRift(world, r, 'shut', r.t);
      } else r.state = 'shut';
    }
    if (r.state === 'open') this.bite(world, r);
  }

  private bite(world: World, r: Rift): void {
    const p = world.player;
    /** Away from the crack, to whichever side somebody stands on. */
    const aside = (x: number, z: number): number => {
      const across = (x - r.x) * dirZ(r.angle) - (z - r.z) * dirX(r.angle);
      return r.angle + (across >= 0 ? Math.PI / 2 : -Math.PI / 2);
    };
    if (
      !r.struck.has(HERO) &&
      p.state !== 'dead' &&
      p.state !== 'dash' &&
      Gloom.fromRift(r, p.x, p.z) < RIFT.wide + PLAYER.radius * 0.35
    ) {
      const amount = r.once ? r.damage : RIFT.player * enemyDamageScale(world.layer, world.floor);
      if (p.takeHit(world, amount, aside(p.x, p.z), true, { element: 'shadow' })) r.struck.add(HERO);
    }
    // What the spirit tears open does not hurt its own people.
    if (r.once) return;
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || e.def.flying || e.def.wades || r.struck.has(e.id)) continue;
      if (Gloom.fromRift(r, e.x, e.z) > RIFT.wide + e.radius * 0.5) continue;
      r.struck.add(e.id);
      const amount = Math.round(RIFT.enemy * enemyHealthScale(world.layer, world.floor));
      e.takeHit(world, amount, false, hazardHit(RIFT.knockback), aside(e.x, e.z), 'hazard', 'shadow');
    }
  }

  // ---- Places that pull

  /** Somebody bends the ground here. `damage` is what it does to the hero, already scaled. */
  bend(world: World, x: number, z: number, damage: number, warn: number = WELL.warn): Well {
    const w: Well = { id: this.nextId++, x, z, state: 'warn', t: warn, once: true, damage };
    this.wells.push(w);
    this.tellWell(world, w, 'warn', warn);
    return w;
  }

  private tellWell(world: World, w: Well, phase: 'warn' | 'pull' | 'burst', duration: number): void {
    const radius = phase === 'burst' ? WELL.burst : WELL.radius;
    world.emit({ type: 'well', well: w.id, x: w.x, z: w.z, phase, radius, duration });
  }

  private stepWell(world: World, w: Well, dt: number): boolean {
    const p = world.player;
    if (!w.once && w.state === 'rest' && (Math.abs(p.x - w.x) > HEARD || Math.abs(p.z - w.z) > HEARD))
      return true;
    w.t -= dt;
    if (w.t <= 0) {
      if (w.state === 'rest') {
        w.state = 'warn';
        w.t = WELL.warn;
        this.tellWell(world, w, 'warn', w.t);
      } else if (w.state === 'warn') {
        w.state = 'pull';
        w.t = WELL.pull;
        this.tellWell(world, w, 'pull', w.t);
      } else {
        this.tellWell(world, w, 'burst', 0);
        this.burst(world, w);
        if (w.once) return false;
        w.state = 'rest';
        w.t = world.trapRng.range(WELL.rest[0], WELL.rest[1]);
      }
    }
    if (w.state === 'pull') this.pull(world, w, dt);
    return true;
  }

  private pull(world: World, w: Well, dt: number): void {
    const p = world.player;
    // It begins gently and does not let go in the last moment.
    const grown = clamp((WELL.pull - w.t) / 0.5, 0, 1);
    const drag = (
      x: number,
      z: number,
      [near, rim]: readonly [number, number],
    ): readonly [number, number] => {
      const d = Math.hypot(w.x - x, w.z - z);
      if (d > WELL.radius || d < 0.15) return [0, 0];
      const go = Math.min(d, lerp(near, rim, d / WELL.radius) * grown * dt) / d;
      return [(w.x - x) * go, (w.z - z) * go];
    };
    if (
      p.state !== 'dead' &&
      p.state !== 'dash' &&
      p.state !== 'fall' &&
      !p.stats.powers.has('rootwalkers-boots')
    ) {
      const [dx, dz] = drag(p.x, p.z, WELL.hero);
      // It never pulls the hero over an edge. Blows do that.
      if (dx || dz) world.field.move(p, dx, dz, PLAYER.radius, false, true);
    }
    for (const e of world.enemies) {
      if (!e.targetable || e.def.role === 'boss') continue;
      const [dx, dz] = drag(e.x, e.z, WELL.others);
      const braced = w.once || e.thrown ? 1 : WELL.braced;
      const light = clamp(1.7 / (0.8 + e.mass), 0.3, 1) * braced;
      if (dx || dz) world.field.move(e, dx * light, dz * light, e.radius, e.def.flying);
    }
  }

  /** The people of the tomb walk around these places, so nobody dies in them before the fight. */
  shun(x: number, z: number, want: { x: number; z: number }): void {
    const room = WELL.radius + WELL.shy;
    for (const w of this.wells) {
      const [dx, dz] = [x - w.x, z - w.z];
      const d = Math.hypot(dx, dz);
      if (w.once || d > room || d < 1e-3) continue;
      const [ox, oz] = [dx / d, dz / d];
      // Only what leads towards the middle is taken away, so everybody still finds a way around it.
      const inward = -(want.x * ox + want.z * oz);
      const calm = w.state === 'rest' ? 0.35 : 1;
      const push = Math.max(0, inward) + (1 - d / room) * 1.2;
      want.x += ox * push * calm;
      want.z += oz * push * calm;
    }
  }

  private burst(world: World, w: Well): void {
    const p = world.player;
    const d = Math.hypot(p.x - w.x, p.z - w.z);
    if (p.state !== 'dead' && d < WELL.burst + PLAYER.radius * 0.4) {
      const amount = w.once ? w.damage : WELL.player * enemyDamageScale(world.layer, world.floor);
      p.takeHit(world, amount, d > 0.05 ? angleOf(p.x - w.x, p.z - w.z) : p.facing, true, {
        element: 'shadow',
      });
    }
    if (w.once) return;
    const amount = Math.round(WELL.enemy * enemyHealthScale(world.layer, world.floor));
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      const far = Math.hypot(e.x - w.x, e.z - w.z);
      if (!e.targetable || e.state === 'idle' || far > WELL.burst + e.radius * 0.5) continue;
      const angle = far > 0.05 ? angleOf(e.x - w.x, e.z - w.z) : e.facing;
      e.takeHit(world, amount, false, hazardHit(WELL.knockback), angle, 'hazard', 'shadow');
    }
  }

  // ---- The curse on its way to another body

  free(world: World, x: number, z: number, damage: number, wait: number = WISP.wait): void {
    if (this.wisps.length >= WISP.most) return;
    const p = world.player;
    const angle = angleOf(p.x - x, p.z - z);
    const w: Wisp = { id: this.nextId++, x, z, px: x, pz: z, angle, wait, left: WISP.lasts, damage };
    this.wisps.push(w);
    world.emit({ type: 'wisp', wisp: w.id, x, z, wait });
  }

  private endWisp(world: World, i: number, how: 'cut' | 'hit' | 'fades'): void {
    const [w] = this.wisps.splice(i, 1);
    world.emit({ type: 'wispEnd', wisp: w.id, x: w.x, z: w.z, how });
  }

  private stepWisps(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i];
      w.px = w.x;
      w.pz = w.z;
      if (w.wait > 0) {
        w.wait -= dt;
        continue;
      }
      w.left -= dt;
      const to = angleOf(p.x - w.x, p.z - w.z);
      const off = angleDelta(w.angle, to);
      w.angle += clamp(off, -WISP.turn * dt, WISP.turn * dt);
      w.x += dirX(w.angle) * WISP.speed * dt;
      w.z += dirZ(w.angle) * WISP.speed * dt;
      const d = Math.hypot(p.x - w.x, p.z - w.z);
      if (p.state !== 'dead' && d < WISP.half + PLAYER.radius * 0.8) {
        if (p.takeHit(world, w.damage, w.angle, false, { element: 'shadow' })) {
          this.endWisp(world, i, 'hit');
          continue;
        }
      }
      // Light and rock are the end of it.
      if (w.left <= 0 || world.field.wallDistance(w.x, w.z) < 0.05 || this.lit(w.x, w.z, -0.6))
        this.endWisp(world, i, 'fades');
    }
  }

  // ---- The void

  /** Right after the hero has moved, before anybody else can push them back to the edge. */
  footing(world: World): void {
    const { field, player: p } = world;
    if (
      !field.hollow ||
      p.state === 'dead' ||
      p.flies ||
      p.state === 'climb' ||
      p.state === 'ride' ||
      p.state === 'fall'
    )
      return;
    const over = field.chasmDistance(p.x, p.z);
    if (over > VOID.rim) p.fall(world);
    else if (over < -VOID.firm && field.distance(p.x, p.z) > PLAYER.radius) p.remember(p.x, p.z);
  }

  // ---- What the hero does to all of it

  /** A blade lights candles and cuts what flies. The angles are relative to where the hero looks. */
  strike(
    world: World,
    x: number,
    z: number,
    facing: number,
    reach: number,
    lo: number,
    hi: number,
    done: Set<number>,
  ): boolean {
    let any = false;
    const meets = (t: { x: number; z: number }, size: number): boolean => {
      const d = Math.hypot(t.x - x, t.z - z);
      if (d > reach + size) return false;
      const rel = angleDelta(facing, angleOf(t.x - x, t.z - z));
      return d < size + 0.3 || (rel > lo - 0.25 && rel < hi + 0.25);
    };
    for (let i = this.wisps.length - 1; i >= 0; i--)
      if (meets(this.wisps[i], 0.5)) {
        this.endWisp(world, i, 'cut');
        any = true;
      }
    for (const c of this.candles) {
      const key = -70_000 - c.id;
      if (done.has(key) || !meets(c, 0.4)) continue;
      done.add(key);
      this.light(world, c, this.night ? CANDLE.lasts * 0.6 : undefined);
      any = true;
    }
    return any;
  }

  step(world: World, dt: number): void {
    this.stepClouds(dt);
    this.stepLight(world, dt);
    for (let i = this.rifts.length - 1; i >= 0; i--) {
      const r = this.rifts[i];
      this.stepRift(world, r, dt);
      if (r.once && r.state === 'rest') this.rifts.splice(i, 1);
    }
    for (let i = this.wells.length - 1; i >= 0; i--)
      if (!this.stepWell(world, this.wells[i], dt)) this.wells.splice(i, 1);
    this.stepWisps(world, dt);
  }
}
