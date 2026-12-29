import { PLAYER } from '../content/balance.ts';
import type { Spot } from '../content/map.ts';
import { HATCH, LEAP, PAD, STONE } from '../content/works/numbers.ts';
import type { Step } from '../content/works/types.ts';
import { idleInput, type PlayerInput } from '../sim/core/input.ts';
import { Danger } from '../sim/works/dangers.ts';
import { Flow, Hatch, Mover } from '../sim/works/machines.ts';
import { type AnyPart, boxGap } from '../sim/works/part.ts';
import { PLATE_HALF, Plate, RUNE_HALF } from '../sim/works/sources.ts';
import type { World } from '../sim/world.ts';
import { holdOn } from './rider.ts';

const CELL = 0.5;
/** Metres for one step of a plan through traps, and seconds. */
const STRIDE = 0.3;
/** What somebody can do in one moment: on, sideways, wait, back. */
const STEPS: readonly Spot[] = [
  [1, 0],
  [0, 1],
  [0, -1],
  [0, 0],
  [-1, 0],
];
const TICK = STRIDE / (PLAYER.runSpeed * 0.96);
/** A way only counts if there is a little room and a little time to spare: metres and seconds. */
const SPARE = { room: 0.05, time: 0.05 } as const;
/** Seconds by which a jump may begin at another moment than it was planned. */
const JITTER = 0.09;
/** Slabs that touch each other are no gap. Between them the ground is just as firm as the game asks for. */
const EDGE = LEAP.edge - 0.02;

/** Where a step leads to, if it leads anywhere. */
export const goalOf = (s: Step): Spot | null =>
  'go' in s ? s.go : 'find' in s ? s.find : 'leap' in s ? s.leap : 'dash' in s ? s.dash : null;

/**
 * Somebody who has read the plan of a level: walks from chamber to chamber, pulls the right levers and waits for
 * the right moments. For tests, for travellers that measure the difficulty, and for pictures.
 */
export class Guide {
  private readonly all: readonly Step[];
  private readonly todo: Step[];
  /** So many steps of the plan are behind somebody. */
  reached = 0;
  private since = 0;
  /** Corners of the longest way in this step. Whoever has come back from the dead may have a long walk. */
  private longest = 0;
  /** Used something: how often so far. */
  private pressed = 0;
  /** Where to stand at which moment, for a way through traps. */
  private timed: { from: number; at: Spot[] } | null = null;
  private path: Spot[] | null = null;
  private leaping = false;
  private stoneAt: Spot | null = null;
  private halted = 0;
  /** The last rock somebody has jumped to. */
  private firm: Spot | null = null;
  /** All rocks since somebody stood on firm ground. */
  private readonly trail: Spot[] = [];
  private was: Spot = [0, 0];
  /** What it could not do, for whoever wants to know. */
  stuck: Step | null = null;
  /** Does somebody run into the next traps without a look? A careful one never does. */
  hasty: () => boolean = () => false;
  private blind = false;
  private open: Step | null = null;

  constructor(world: World) {
    this.all = world.works.plan?.guide ?? [];
    this.todo = [...this.all];
  }

  get done(): boolean {
    return this.todo.length === 0;
  }

  get next(): Step | undefined {
    return this.todo[0];
  }

  /**
   * Somebody was thrown past a machine that a door asks for. Goes on from the last place before it, and says where
   * that is. Null if nothing was left out.
   */
  missed({ works }: World): Spot | null {
    const left = this.all.findIndex(
      (s) =>
        'use' in s &&
        works.parts.some(
          (o) => o.id === s.use && (o.spot.kind === 'box' || o.spot.kind === 'valve') && !o.on,
        ),
    );
    const from = this.all.slice(0, Math.max(0, left)).findLastIndex((s) => 'go' in s);
    const step = this.all[from];
    if (!step || !('go' in step)) return null;
    this.todo.splice(0, this.todo.length, ...this.all.slice(from));
    this.reached = from;
    this.resume();
    return step.go;
  }

  private finish(): void {
    const last = this.todo.shift();
    // A riddle that is not solved yet does not count.
    if (last && !(this.open === last)) this.reached = Math.max(this.reached, this.all.indexOf(last) + 1);
    this.open = null;
    if (last && 'leap' in last) {
      this.firm = last.leap;
      this.trail.push(last.leap);
    } else {
      this.firm = null;
      this.trail.length = 0;
    }
    this.since = 0;
    this.longest = 0;
    this.pressed = 0;
    this.timed = null;
    this.path = null;
    this.leaping = false;
    this.stoneAt = null;
    this.blind = this.hasty();
  }

  /** Does something wait where this pad throws to? */
  private hotLanding(w: World, [x, z]: Spot, gap: number): boolean {
    const pad = w.works.parts.find((o) => o.spot.kind === 'pad' && Math.hypot(o.x - x, o.z - z) < 0.3);
    if (pad?.spot.kind !== 'pad') return false;
    const [tx, tz] = pad.spot.to;
    const parts = this.around(w, [[tx, tz]], 1).filter((o) => o instanceof Danger);
    const lands = w.works.clock + Math.max(0, gap - PAD.reach) / PLAYER.runSpeed + PAD.time;
    for (let t = -0.1; t < 0.6; t += 0.05) if (this.bad(parts, lands + t, tx, tz)) return true;
    return false;
  }

  /** Somebody else has moved the hero, or time has passed: everything on the way has to be looked at again. */
  resume(): void {
    this.since = 0;
    this.longest = 0;
    this.timed = null;
    this.path = null;
    this.leaping = false;
  }

  /**
   * Begins in the middle of the way, wherever the hero stands: at the last place somebody has been to and can
   * simply walk to now, or else at the nearest one.
   */
  join({ player: p, works }: World, near: (to: Spot) => boolean = () => false): void {
    const { all, todo } = this;
    const ridden = (s?: Step): boolean =>
      s !== undefined && 'ride' in s && works.rides.some((r) => r.id === s.ride && r.on);
    const can = (s: Step): boolean => ('go' in s && near(s.go)) || ('find' in s && near(s.find));
    let first = all.slice(0, this.reached + 1).findLastIndex(can);
    if (first < 0) first = all.findIndex(can);
    // Nobody goes back to a boat that has brought them over already.
    while (first >= 0 && ridden(all[first + 1])) {
      const beyond = all.findIndex((s, i) => i > first + 1 && can(s));
      if (beyond < 0) break;
      first = beyond;
    }
    if (first >= 0) {
      todo.splice(0, todo.length, ...all.slice(first));
      return;
    }
    let best = 0;
    let least = Number.POSITIVE_INFINITY;
    this.todo.forEach((s, i) => {
      const at = goalOf(s);
      const d = at ? Math.hypot(at[0] - p.x, at[1] - p.z) : Number.POSITIVE_INFINITY;
      if (d >= least) return;
      least = d;
      best = i;
    });
    this.todo.splice(0, best);
  }

  /** What to do in this step of the simulation. */
  think(w: World, dt: number): PlayerInput {
    const input = idleInput();
    const { player: p } = w;
    input.aimX = p.x + Math.sin(p.facing);
    input.aimZ = p.z + Math.cos(p.facing);
    const step = this.todo[0];
    if (!step || p.state === 'dead') return input;
    this.since += dt;
    this.longest = Math.max(this.longest, this.path?.length ?? 0);
    this.stuck = this.since > 40 + this.longest * 0.15 ? step : null;
    if (this.act(w, step, input)) this.finish();
    return input;
  }

  /** Straight towards a point. True as soon as it is there. */
  private walk(w: World, [x, z]: Spot, input: PlayerInput, near = 0.3): boolean {
    const { player: p } = w;
    const [dx, dz] = [x - p.x, z - p.z];
    const d = Math.hypot(dx, dz);
    if (d < near) return true;
    const slow = Math.min(1, 0.35 + d);
    input.moveX = (dx / d) * slow;
    input.moveZ = (dz / d) * slow;
    input.aimX = x;
    input.aimZ = z;
    return false;
  }

  private act(w: World, s: Step, input: PlayerInput): boolean {
    const { player: p, works } = w;
    if ('unless' in s) {
      if (!works.is(s.unless)) {
        if (s.again) {
          // Candles go out while somebody fights. Then all of it once more.
          this.todo.unshift(...s.steps);
          return false;
        }
        this.todo.splice(1, 0, ...s.steps);
        this.open = s;
      }
      return true;
    }
    if ('go' in s) return this.go(w, s.go, input);
    if ('dash' in s) return this.sneak(w, [...(s.via ?? []), s.dash], input, s.wide);
    if ('find' in s) return this.find(w, s.find, input);
    if ('wait' in s) return works.is(s.wait);
    if ('stay' in s) return this.since > s.stay;
    if ('light' in s) return this.kindle(w, s.light, input);
    if ('calm' in s)
      return !w.enemies.some(
        (e) => (e.engaged || e.state === 'spawn') && Math.hypot(e.x - p.x, e.z - p.z) < 16,
      );
    if ('drained' in s) return w.field.basins.every((b) => b.level <= 0.02 || b.level === 1);
    if ('use' in s) return this.use(w, s.use, input);
    if ('tidy' in s) {
      const lever = works.part(s.tidy)?.spot;
      const list = lever?.kind === 'lever' ? (lever.resets ?? []) : [];
      const moved = works.stones.some(
        (o) => list.includes(o.id) && (o.moving || Math.hypot(o.x - o.spot.x, o.z - o.spot.z) > 0.2),
      );
      return !moved || (this.use(w, s.tidy, input) && false);
    }
    if ('set' in s) {
      if (works.part(s.set)?.on === s.on) return true;
      if (this.since > this.pressed * 0.6) {
        this.pressed++;
        input.interact = true;
      }
      return false;
    }
    if ('leap' in s) return this.leap(w, s.leap, input, s.still === true);
    if ('board' in s) return this.board(w, s, input);
    if ('ashore' in s) {
      if (!this.leaping) this.stay(w, input);
      const landed =
        w.field.chasmDistance(p.x, p.z) < -0.3 && Math.hypot(p.x - s.ashore[0], p.z - s.ashore[1]) < 2.4;
      if (!this.leaping && !landed && Math.hypot(p.x - s.from[0], p.z - s.from[1]) > 1.1) return false;
      return this.leap(w, s.ashore, input, false);
    }
    if ('fly' in s) {
      // Another pad may throw them somewhere else on the way: that one does not count.
      if (p.state === 'leap') this.leaping ||= Math.hypot(p.x - s.fly[0], p.z - s.fly[1]) < 1.2;
      else if (this.leaping) return true;
      const gap = Math.hypot(p.x - s.fly[0], p.z - s.fly[1]);
      if (!this.leaping && gap > 3) this.find(w, s.fly, input);
      else if (!this.leaping && gap < PAD.reach + 0.6 && this.hotLanding(w, s.fly, gap)) return false;
      else this.walk(w, s.fly, input, 0.05);
      return false;
    }
    if ('smash' in s) return this.smash(w, s.smash, input);
    if ('ride' in s) return this.ride(w, s.ride, input);
    return this.push(w, s, input);
  }

  /** Is there free ground all the way? */
  private sees({ player: p, field }: World, tx: number, tz: number): boolean {
    const [dx, dz] = [tx - p.x, tz - p.z];
    const n = Math.ceil(Math.hypot(dx, dz) / 0.3);
    for (let i = 1; i < n; i++) {
      const [x, z] = [p.x + (dx * i) / n, p.z + (dz * i) / n];
      if (field.distance(x, z) <= PLAYER.radius + 0.05 || field.peril(x, z) >= -0.2) return false;
    }
    return true;
  }

  /** Straight on, or around the corner if rock stands between. */
  private go(w: World, to: Spot, input: PlayerInput): boolean {
    if (w.player.state !== 'free') return false;
    this.path ??= this.sees(w, ...to) ? [to] : this.route(w, to);
    return this.find(w, to, input);
  }

  private use(w: World, id: string, input: PlayerInput): boolean {
    const { player: p, works, realm } = w;
    // The horn that calls a siege is no part of the machines.
    if (works.siege?.spot.id === id && works.siege.phase !== 'wait') return true;
    const part = works.part(id) ?? works.siege;
    if (!part) return true;
    const kind = 'kind' in part.spot ? part.spot.kind : 'horn';
    const lasting = kind !== 'bell' && kind !== 'order' && kind !== 'brazier' && kind !== 'altar';
    // A lever that jumps back is never done, only used.
    const jumps = 'kind' in part.spot && part.spot.kind === 'lever' && part.spot.back !== undefined;
    if (lasting && !jumps && 'on' in part && part.on) return true;
    if (p.state === 'labour') return false;
    if (this.pressed > 0 && this.since > 0.25 && !lasting) return kind !== 'order' || this.since > 5;
    if (realm?.near?.id !== id) {
      const { x, z } = 'x' in part ? part : part.spot;
      const gap = Math.hypot(p.x - x, p.z - z);
      // The last metres straight ahead, unless there is a corner of rock.
      if (gap > 5 || (gap > 2.2 && !this.sees(w, x, z))) this.find(w, [x, z], input);
      else this.walk(w, [x, z], input, 0.6);
      return false;
    }
    if (p.state === 'free' && (this.pressed === 0 || this.since > this.pressed)) {
      input.interact = true;
      this.pressed++;
      this.since = lasting ? this.since : 0;
    }
    return false;
  }

  /** Climbs on, dodges what comes, and gets off at the end. */
  private ride(w: World, id: string, input: PlayerInput): boolean {
    const ride = w.works.rides.find((r) => r.id === id);
    const { player: p } = w;
    if (!ride) return true;
    if (ride.on) {
      // It has been there before, so it only has to be pushed.
      const [[ax, az], [bx, bz]] = [ride.spot.from, ride.spot.to];
      if (Math.hypot(p.x - bx, p.z - bz) < Math.hypot(p.x - ax, p.z - az)) return p.state === 'free';
      if (w.realm?.near?.id !== id) this.walk(w, [ax, az], input, 0.4);
      else input.interact = p.state === 'free';
      return false;
    }
    if (p.state !== 'ride') return this.use(w, id, input) && false;
    holdOn(ride, input);
    return false;
  }

  private smash(w: World, id: string, input: PlayerInput): boolean {
    const { player: p, realm } = w;
    const crack = realm?.cracks.find((c) => c.spot.id === id);
    if (!crack || crack.done) return true;
    input.aimX = crack.spot.x;
    input.aimZ = crack.spot.z;
    if (Math.hypot(crack.spot.x - p.x, crack.spot.z - p.z) > 1.7)
      this.walk(w, [crack.spot.x, crack.spot.z], input);
    else if (p.state === 'free' && p.heavyCooldown <= 0) input.heavy = true;
    return false;
  }

  // ---- Through the air

  /** Up to a candle, and a light blow at it. */
  private kindle(w: World, [x, z]: Spot, input: PlayerInput): boolean {
    const { player: p, gloom } = w;
    const candle = gloom.candles.find((o) => Math.hypot(o.x - x, o.z - z) < 0.6);
    if (!candle || candle.lit) return true;
    if (Math.hypot(p.x - x, p.z - z) > 1.7) {
      this.find(w, [x, z + (z > p.z ? -1.4 : 1.4)], input);
      return false;
    }
    input.aimX = x;
    input.aimZ = z;
    input.attack = true;
    return false;
  }

  private leap(w: World, to: Spot, input: PlayerInput, still: boolean): boolean {
    const { player: p, field } = w;
    if (p.state === 'leap' || p.state === 'dash') {
      this.leaping = true;
      return false;
    }
    if (p.state !== 'free') {
      this.leaping = false;
      return false;
    }
    const [dx, dz] = [to[0] - p.x, to[1] - p.z];
    const d = Math.hypot(dx, dz);
    // Up to the edge first
    let edge = 0;
    while (edge < d && field.peril(p.x + (dx / d) * edge, p.z + (dz / d) * edge) < -EDGE) edge += 0.1;
    if (edge >= d) return this.walk(w, to, input, 0.45);
    this.leaping = false;
    // Blown back further than anybody can jump: the rock in between comes first.
    const safe = (k: number): boolean => field.peril(p.x + (dx / d) * k, p.z + (dz / d) * k) < -EDGE;
    let over = edge + 0.1;
    while (over < edge + LEAP.distance && !safe(over)) over += 0.1;
    if (over >= edge + LEAP.distance && !this.trail.includes(to)) {
      const back = this.trail.findLast((s) => {
        const far = Math.hypot(s[0] - p.x, s[1] - p.z);
        return far > 1.5 && far <= LEAP.distance + 1.5;
      });
      if (back) {
        this.leap(w, back, input, still);
        return false;
      }
    }
    if (still && this.windy(w, to)) {
      // Back to the middle of the rock, against the wind.
      if (this.firm) this.walk(w, this.firm, input, 0.15);
      return false;
    }
    // Something swings or flies across the gap.
    if (edge <= LEAP.before && this.crossed(w, dx / d, dz / d, d)) return false;
    input.moveX = dx / d;
    input.moveZ = dz / d;
    input.aimX = to[0];
    input.aimZ = to[1];
    // The feet stop on their own a little before some edges.
    this.halted = Math.hypot(p.x - this.was[0], p.z - this.was[1]) < 0.02 ? this.halted + 1 : 0;
    this.was = [p.x, p.z];
    if (edge > 0.7 && (this.halted < 6 || edge > LEAP.before)) return false;
    if (p.dashCooldown <= 0) input.dash = true;
    else input.moveX = input.moveZ = 0;
    return false;
  }

  /** Would something hit somebody who jumps now, or right after they have come down? */
  private crossed(w: World, dx: number, dz: number, d: number): boolean {
    const { player: p, works } = w;
    const parts = this.around(w, [[p.x, p.z]], 5).filter((o) => o instanceof Danger);
    if (parts.length === 0) return false;
    for (let t = 0; t < LEAP.time + 0.5; t += 0.04) {
      const s = Math.min(d, (t / LEAP.time) * LEAP.distance);
      // A foot can leave the ground a moment sooner or later.
      for (const off of [-JITTER, 0, JITTER])
        if (this.bad(parts, works.clock + t + off, p.x + dx * s, p.z + dz * s)) return true;
    }
    return false;
  }

  /** Does something blow on the way right now, or very soon? */
  private windy({ works, player: p }: World, [x, z]: Spot): boolean {
    return works.parts.some((f) => {
      if (!(f instanceof Flow) || f.spot.style !== 'wind') return false;
      const area = { x: f.x, z: f.z, w: f.spot.w, d: f.spot.d, angle: 0 };
      if ([0.1, 0.4, 0.7, 1].every((k) => boxGap(area, p.x + (x - p.x) * k, p.z + (z - p.z) * k) > 0.3))
        return false;
      const { beat } = f.spot;
      if (!beat) return false;
      const t = (works.clock + (beat.from ?? 0)) % beat.every;
      return t > beat.every * 0.5 - 0.7;
    });
  }

  /** Stays in the middle of whatever carries. */
  private stay({ works, player: p }: World, input: PlayerInput): void {
    for (const m of works.parts) {
      if (!(m instanceof Mover) || boxGap(m.support, p.x, p.z) > 0.2) continue;
      const [dx, dz] = [m.x - p.x, m.z - p.z];
      if (Math.hypot(dx, dz) < 0.3) return;
      input.moveX = dx * 0.6;
      input.moveZ = dz * 0.6;
      return;
    }
  }

  private board(w: World, s: { board: string; at: Spot }, input: PlayerInput): boolean {
    const { player: p, works } = w;
    if (p.state === 'leap' || p.state === 'dash') return false;
    const names = s.board.split('|');
    const list = works.parts.filter((m): m is Mover => m instanceof Mover && names.includes(m.id));
    const on = list.find((m) => boxGap(m.support, p.x, p.z) < -0.25);
    if (on) return true;
    this.stay(w, input);
    // The one that carries the hero has to be where the next one passes.
    if (Math.hypot(p.x - s.at[0], p.z - s.at[1]) > 6.5) return false;
    let best: Mover | null = null;
    let near = LEAP.distance - 1.3;
    for (const m of list) {
      const { support: o } = m;
      const gap = boxGap({ ...o, x: o.x + o.vx * LEAP.time, z: o.z + o.vz * LEAP.time }, p.x, p.z);
      if (gap < near) {
        near = gap;
        best = m;
      }
    }
    if (!best) return false;
    const { support: o } = best;
    this.leap(w, [o.x + o.vx * LEAP.time, o.z + o.vz * LEAP.time], input, false);
    return false;
  }

  // ---- Around everything that must not be touched

  private find(w: World, to: Spot, input: PlayerInput): boolean {
    this.path ??= this.route(w, to);
    if (w.player.state !== 'free') return false;
    while (this.path.length > 0 && this.walk(w, this.path[0], input, this.path.length > 1 ? 0.22 : 0.3))
      this.path.shift();
    if (this.path.length === 0) return true;
    // Something stands right on that spot: next to it will do.
    if (this.since > 5 && this.path.length === 1 && Math.hypot(to[0] - w.player.x, to[1] - w.player.z) < 0.75)
      return true;
    // Somebody has pushed the hero away.
    if (this.since > 6 && Math.floor(this.since * 60) % 240 === 0) this.path = this.route(w, to);
    return false;
  }

  /** `tight`: out of the narrowest corner between barrels, where a fight may have ended. */
  private route(w: World, [tx, tz]: Spot, tight = false): Spot[] {
    const { field, works, player: p } = w;
    const cols = Math.ceil(w.map.bounds[2] / CELL) + 1;
    const rows = Math.ceil(w.map.bounds[3] / CELL) + 1;
    const index = (x: number, z: number): number => Math.round(z / CELL) * cols + Math.round(x / CELL);
    const free = (x: number, z: number): boolean => {
      const room = tight && Math.hypot(x - p.x, z - p.z) < 1.4 ? 0.15 : PLAYER.radius + 0.03;
      if (field.distance(x, z) < room || field.peril(x, z) > -0.3) return false;
      const over = (o: { x: number; z: number }, half: number, px: number, pz: number): boolean =>
        Math.abs(px - o.x) < half && Math.abs(pz - o.z) < half;
      if (works.stones.some((s) => over(s, STONE.half + PLAYER.radius + 0.02, x, z))) return false;
      return !works.runes.some(
        (r) =>
          over(r, RUNE_HALF + 0.12, x, z) && !over(r, RUNE_HALF, tx, tz) && !over(r, RUNE_HALF, p.x, p.z),
      );
    };
    const from = new Int32Array(cols * rows).fill(-1);
    const start = index(p.x, p.z);
    const goal = index(tx, tz);
    const queue = [start];
    from[start] = start;
    for (const i of queue) {
      if (i === goal) break;
      for (const j of [i - 1, i + 1, i - cols, i + cols]) {
        if (j < 0 || j >= from.length || from[j] >= 0) continue;
        if (j !== goal && !free((j % cols) * CELL, Math.floor(j / cols) * CELL)) continue;
        from[j] = i;
        queue.push(j);
      }
    }
    if (from[goal] < 0) return tight ? [[tx, tz]] : this.route(w, [tx, tz], true);
    const out: Spot[] = [[tx, tz]];
    for (let i = from[goal]; i !== start && i !== goal; i = from[i])
      out.unshift([(i % cols) * CELL, Math.floor(i / cols) * CELL]);
    return out;
  }

  private push(w: World, s: { push: string; dx: number; dz: number }, input: PlayerInput): boolean {
    const { works, player: p } = w;
    const stone = works.stones.find((o) => o.id === s.push);
    if (!stone) return true;
    if (stone.moving) {
      this.stoneAt = [stone.x, stone.z];
      this.path = null;
      return false;
    }
    if (this.stoneAt) return true;
    const far = STONE.half + PLAYER.radius;
    const behind: Spot = [stone.x - s.dx * (far + 0.12), stone.z - s.dz * (far + 0.12)];
    if (!this.path || this.path.length > 0) {
      this.find(w, behind, input);
      return false;
    }
    if (Math.hypot(p.x - behind[0], p.z - behind[1]) > 0.8) this.path = null;
    input.moveX = s.dx;
    input.moveZ = s.dz;
    return false;
  }

  // ---- Through traps

  /** When it makes sense to look for a way again. */
  private again = 0;

  /** Whatever could hurt somebody on the way from one corner of a box to the other. */
  private around(w: World, spots: readonly Spot[], wide: number): AnyPart[] {
    const [xs, zs] = [spots.map((s) => s[0]), spots.map((s) => s[1])];
    const [x0, x1] = [Math.min(...xs) - wide, Math.max(...xs) + wide];
    const [z0, z1] = [Math.min(...zs) - wide, Math.max(...zs) + wide];
    return w.works.parts.filter(
      (p) =>
        (p instanceof Danger || p instanceof Hatch || (p instanceof Plate && !p.spot.stones)) &&
        Math.max(x0 - p.x, p.x - x1, z0 - p.z, p.z - z1) < 14 + (p.spot.kind === 'dart' ? p.spot.reach : 0),
    );
  }

  /** Nothing of a part ever reaches further than this from its middle. */
  private reachOf({ spot }: AnyPart): number {
    if (spot.kind === 'dart' || spot.kind === 'blade') return spot.reach + 1.4;
    if (spot.kind === 'boulder') return Math.hypot(spot.to[0] - spot.x, spot.to[1] - spot.z) + 2;
    return 'd' in spot ? Math.hypot(spot.w, spot.d) + 0.8 : 2;
  }

  /** Would this place hurt at this moment, or let somebody fall? */
  private bad(parts: readonly AnyPart[], clock: number, x: number, z: number): boolean {
    for (const part of parts) {
      const far = this.reachOf(part);
      if (Math.abs(x - part.x) > far || Math.abs(z - part.z) > far) continue;
      if (part instanceof Danger && part.threat(clock, x, z, PLAYER.radius + SPARE.room)) return true;
      if (part instanceof Plate && Math.max(Math.abs(x - part.x), Math.abs(z - part.z)) < PLATE_HALF + 0.2)
        return true;
      // Nobody walks up to an open lid closer than this.
      if (!(part instanceof Hatch) || boxGap(part.support, x, z) > 0.25) continue;
      const { beat } = part.spot;
      const t = beat ? (clock + (beat.from ?? 0)) % beat.every : 0;
      if (beat && (t > beat.every * (1 - HATCH.open) - 0.08 || t < 0.16)) return true;
    }
    return false;
  }

  /**
   * Looks for a way along a line on which nothing ever hits: when to go, when to wait, when to step back.
   * `wide` metres to both sides may be used as well.
   */
  private plan(w: World, way: readonly Spot[], wide = 0): Spot[] | null {
    const { player: p, works } = w;
    const spots: Spot[] = [[p.x, p.z]];
    const sides: Spot[] = [];
    for (const to of way) {
      const [x, z] = spots[spots.length - 1];
      const d = Math.hypot(to[0] - x, to[1] - z);
      const k = Math.max(1, Math.ceil(d / STRIDE));
      for (let i = 1; i <= k; i++) spots.push([x + ((to[0] - x) * i) / k, z + ((to[1] - z) * i) / k]);
      while (sides.length < spots.length) sides.push([-(to[1] - z) / (d || 1), (to[0] - x) / (d || 1)]);
    }
    const n = spots.length;
    const m = Math.floor(wide / STRIDE);
    const lanes = 2 * m + 1;
    const goal = m * n + n - 1;
    const parts = this.around(w, spots, wide);
    const last = spots[n - 1];
    const at = (key: number): Spot => {
      const i = key % n;
      const side = (Math.floor(key / n) - m) * STRIDE;
      return [spots[i][0] + sides[i][0] * side, spots[i][1] + sides[i][1] * side];
    };
    const size = n * lanes;
    const from = new Map<number, number>([[m * n, -1]]);
    let row = [m * n];
    for (let t = 1; t < Math.ceil(26 / TICK); t++) {
      const next: number[] = [];
      const clock = works.clock + t * TICK;
      const closed = new Set<number>();
      for (const here of row) {
        const i = here % n;
        const l = Math.floor(here / n);
        for (const [di, dl] of STEPS) {
          const j = here + di + dl * n;
          const key = t * size + j;
          if (i + di < 0 || i + di >= n || l + dl < 0 || l + dl >= lanes) continue;
          if (from.has(key) || closed.has(key)) continue;
          const [x, z] = at(j);
          const late = t * TICK > SPARE.time ? SPARE.time : 0;
          if (
            this.bad(parts, clock, x, z) ||
            this.bad(parts, clock - late, x, z) ||
            this.bad(parts, clock + late, x, z)
          ) {
            closed.add(key);
            continue;
          }
          from.set(key, (t - 1) * size + here);
          next.push(j);
          if (j !== goal && Math.hypot(x - last[0], z - last[1]) > 0.35) continue;
          const out: Spot[] = [];
          for (let k = key; k >= size; k = from.get(k) ?? -1) out.unshift(at(k % size));
          return out;
        }
      }
      row = next;
      if (row.length === 0) return null;
    }
    return null;
  }

  private sneak(w: World, way: readonly Spot[], input: PlayerInput, wide?: number): boolean {
    const { player: p, works } = w;
    if (p.state !== 'free') {
      // Somebody was hit after all, or fell. From here everything has to be thought through again.
      this.timed = null;
      return false;
    }
    if (!this.timed) {
      // Nothing safe to be seen for a long time: then straight through.
      if (this.since > 30 || this.blind) return this.walk(w, way[way.length - 1], input);
      if (works.clock < this.again) return false;
      const at = this.plan(w, way, wide);
      if (!at) {
        this.again = works.clock + 0.4;
        return false;
      }
      this.timed = { from: works.clock, at };
    }
    const t = (works.clock - this.timed.from) / TICK;
    const i = Math.min(this.timed.at.length - 1, Math.floor(t + 0.6));
    const [x, z] = this.timed.at[i];
    const last = i === this.timed.at.length - 1;
    if (this.walk(w, [x, z], input, 0.05)) return last;
    const [dx, dz] = [x - p.x, z - p.z];
    const d = Math.hypot(dx, dz);
    const fast = Math.min(1, d / (STRIDE * 0.8));
    input.moveX = (dx / d) * fast;
    input.moveZ = (dz / d) * fast;
    // Something has pushed the hero out of step.
    if (d > 1.4) this.timed = null;
    return last && d < 0.3;
  }
}
