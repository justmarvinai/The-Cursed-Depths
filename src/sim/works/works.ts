import type { GameMap } from '../../content/map.ts';
import { XP } from '../../content/progress.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { WATER, WORK } from '../../content/works/numbers.ts';
import type { PartSpot, TaskSpot, When, WorksPlan } from '../../content/works/types.ts';
import { angleDelta, angleOf } from '../../shared/math.ts';
import { gainXp } from '../items/actions.ts';
import type { RoomField, Support } from '../room/field.ts';
import type { World } from '../world.ts';
import { Brood } from './brood.ts';
import { Blade, Boulder, Crusher, Dart, Thorns } from './dangers.ts';
import { Bridge, Crumble, Flow, Gate, Hatch, Ladder, Mover, Pad } from './machines.ts';
import { Echo, Storm, Tide } from './moods.ts';
import { type AnyPart, boxGap, stands } from './part.ts';

export type { AnyPart } from './part.ts';

import { Ride } from './ride.ts';
import { Siege } from './siege.ts';
import {
  Altar,
  Bell,
  Brazier,
  Clue,
  Labour,
  Latch,
  Lever,
  Order,
  Plate,
  Relic,
  Rune,
  SafePath,
} from './sources.ts';
import { Stone } from './stone.ts';
import { Trials } from './trials.ts';

/** What the hero does with it when they press the key. The words for it are in the texts. */
export type WorkUse = `work-${string}`;
type Offer = (use: WorkUse, id: string, x: number, z: number, reach: number) => void;

function make(s: PartSpot): AnyPart {
  switch (s.kind) {
    case 'lever':
      return new Lever(s);
    case 'plate':
      return new Plate(s);
    case 'bell':
      return new Bell(s);
    case 'valve':
      return new Labour<'valve'>(s as never);
    case 'box':
      return new Labour<'box'>(s as never);
    case 'captive':
      return new Labour<'captive'>(s);
    case 'brazier':
      return new Brazier(s);
    case 'rune':
      return new Rune(s);
    case 'altar':
      return new Altar(s);
    case 'relic':
      return new Relic(s);
    case 'stone':
      return new Stone(s);
    case 'clue':
      return new Clue(s);
    case 'latch':
      return new Latch(s);
    case 'order':
      return new Order(s);
    case 'path':
      return new SafePath(s);
    case 'gate':
      return new Gate(s);
    case 'bridge':
      return new Bridge(s);
    case 'mover':
      return new Mover(s);
    case 'crumble':
      return new Crumble(s);
    case 'hatch':
      return new Hatch(s);
    case 'pad':
      return new Pad(s);
    case 'flow':
      return new Flow(s);
    case 'storm':
      return new Storm(s);
    case 'tide':
      return new Tide(s);
    case 'echo':
      return new Echo(s);
    case 'ladder':
      return new Ladder(s);
    case 'brood':
      return new Brood(s);
    case 'dart':
      return new Dart(s);
    case 'crusher':
      return new Crusher(s);
    case 'blade':
      return new Blade(s);
    case 'spikes':
      return new Thorns(s);
    case 'boulder':
      return new Boulder(s);
    case 'ride':
      return new Ride(s);
  }
}

export interface Task {
  spot: TaskSpot;
  done: number;
  /** The most that was ever done. */
  best: number;
  of: number;
}

/** Everything in a level that moves, asks or hurts. Parts know each other only by their names. */
export class Works {
  readonly plan: WorksPlan | null;
  readonly parts: readonly AnyPart[];
  readonly stones: readonly Stone[];
  readonly bells: readonly Bell[];
  readonly runes: readonly Rune[];
  readonly rides: readonly Ride[];
  readonly echoes: readonly Echo[];
  readonly storms: readonly Storm[];
  readonly tides: readonly Tide[];
  private readonly orders: readonly Order[];
  readonly tasks: readonly Task[];
  readonly siege: Siege | null;
  readonly trials: Trials;
  /** The common clock of all traps. */
  clock = 0;
  private readonly byId = new Map<string, AnyPart>();
  private readonly read = new Map<When, readonly (readonly { id: string; not: boolean }[])[]>();
  private readonly field: RoomField;
  private started = false;
  /** Share of the reward for the task of the level that still has to be paid. */
  private owed = 0;
  /** What other parts of the world know: is this true, or has nobody heard of it? */
  outside: (id: string) => boolean | null = () => null;

  constructor(map: GameMap, field: RoomField, seed: number) {
    const plan = map.realm?.works ?? null;
    this.plan = plan;
    this.field = field;
    this.parts = (plan?.parts ?? []).map(make);
    for (const p of this.parts) this.byId.set(p.id, p);
    this.stones = this.parts.filter((p) => p instanceof Stone);
    this.bells = this.parts.filter((p) => p instanceof Bell);
    this.runes = this.parts.filter((p) => p instanceof Rune);
    this.rides = this.parts.filter((p) => p instanceof Ride);
    this.echoes = this.parts.filter((p) => p instanceof Echo);
    this.storms = this.parts.filter((p) => p instanceof Storm);
    this.tides = this.parts.filter((p) => p instanceof Tide);
    this.orders = this.parts.filter((p) => p instanceof Order);
    this.tasks = (plan?.tasks ?? []).map((spot) => ({ spot, done: 0, best: 0, of: spot.of?.length ?? 1 }));
    this.siege = plan?.siege ? new Siege(plan.siege, seed, false) : null;
    this.trials = new Trials(plan?.trials ?? []);
    field.supports.length = 0;
    for (const p of this.parts)
      if (p instanceof Bridge || p instanceof Mover || p instanceof Crumble || p instanceof Hatch)
        field.supports.push(p.support);
    for (const b of field.basins) b.level = 1;
  }

  /** The ice of a riddle is full of scratches: blocks slide on it, feet do not. */
  grips(x: number, z: number): boolean {
    for (const { spot } of this.stones) {
      if (!spot.slides || !spot.within) continue;
      const [x0, z0, x1, z1] = spot.within;
      if (x > x0 - 1.5 && z > z0 - 1.5 && x < x1 + 1.5 && z < z1 + 1.5) return true;
    }
    return false;
  }

  /** The one that carries the hero right now. */
  get ride(): Ride | undefined {
    return this.rides.find((r) => r.phase === 'rides' || r.phase === 'falls');
  }

  /** A ride, waves of enemies, or lava that climbs behind the hero: nobody hums a quiet song now. */
  get tense(): boolean {
    if (this.ride || this.siege?.active) return true;
    return this.tides.some((t) => t.phase === 'comes');
  }

  part(id: string): AnyPart | undefined {
    return this.byId.get(id);
  }

  /** Is this true right now? Nothing at all is never true. */
  is(when: When | undefined): boolean {
    if (!when) return false;
    let any = this.read.get(when);
    if (!any) {
      any = when.split('|').map((all) =>
        all.split('&').map((w) => {
          const id = w.trim();
          return id.startsWith('!') ? { id: id.slice(1), not: true } : { id, not: false };
        }),
      );
      this.read.set(when, any);
    }
    return any.some((all) => all.every(({ id, not }) => this.on(id) !== not));
  }

  private on(id: string): boolean {
    if (id === 'siege') return this.siege?.phase === 'won';
    if (id === 'always') return true;
    // While the waves come.
    if (id === 'alarm') return this.siege?.active ?? false;
    const part = this.byId.get(id);
    if (part) return part.on;
    const other = this.outside(id);
    if (other === null) throw new Error(`Nothing in this level is called "${id}"`);
    return other;
  }

  /** Does the riddle of this part have its answer already? */
  solved(id: string): boolean {
    return this.is(this.byId.get(id)?.spot.done);
  }

  /** A bell or a tile was touched. */
  heard(world: World, id: string): void {
    for (const o of this.orders) o.hears(world, id);
  }

  worked(world: World, id: string, share: number): void {
    const part = this.byId.get(id);
    if (part instanceof Labour) part.worked(world, share);
  }

  /** Whoever stands on something that moves goes along. */
  carry(world: World, s: Support, dx: number, dz: number): void {
    if (dx === 0 && dz === 0) return;
    const box = { ...s, x: s.x - dx, z: s.z - dz };
    const { player: p } = world;
    if (stands(world) && boxGap(box, p.x, p.z) < 0.12) {
      p.x += dx;
      p.z += dz;
    }
    for (const e of world.enemies)
      if (e.state !== 'dead' && !e.def.flying && boxGap(box, e.x, e.z) < 0.12) {
        e.x += dx;
        e.z += dz;
      }
  }

  /** Keeps bodies out of heavy stones. */
  block(body: { x: number; z: number }, radius: number): void {
    for (const s of this.stones) s.block(body, radius);
  }

  step(world: World, dt: number): void {
    if (!this.plan) return;
    if (!this.started) this.settle(world);
    this.clock += dt;
    this.trials.step(world);
    const { player: p } = world;
    for (const part of this.parts) {
      if (part.rests && Math.hypot(part.x - p.x, part.z - p.z) > WORK.active) continue;
      part.step(world, this, dt);
    }
    this.siege?.step(world, dt);
    this.drain(world, dt);
    this.count(world);
    this.pay(world);
  }

  /** After loading everything is where it belongs, without any movement. */
  private settle(world: World): void {
    this.started = true;
    for (const p of this.parts)
      if (p instanceof Gate || p instanceof Bridge || p instanceof Hatch) p.settle(world, this);
    for (const b of this.plan?.basins ?? []) {
      const basin = this.field.basins.find((f) => f.id === b.id);
      if (basin && this.is(b.drained)) basin.level = b.left ?? 0;
    }
    for (const t of this.tasks) t.done = t.best = this.countOf(t.spot);
  }

  private drain(world: World, dt: number): void {
    for (const b of this.plan?.basins ?? []) {
      const basin = this.field.basins.find((f) => f.id === b.id);
      if (!basin || !b.drained) continue;
      const to = this.is(b.drained) ? (b.left ?? 0) : 1;
      if (basin.level === to) continue;
      const before = basin.level;
      const by = dt / WATER.drains;
      basin.level = to < before ? Math.max(to, before - by) : Math.min(to, before + by);
      if (before === 1 || before === (b.left ?? 0)) {
        const c = b.shape[0];
        const at = 'x' in c ? { x: c.x, z: c.z } : { x: world.player.x, z: world.player.z };
        world.emit({ type: 'drained', basin: b.id, ...at });
      }
    }
  }

  private countOf(spot: TaskSpot): number {
    return spot.of ? spot.of.filter((w) => this.is(w)).length : this.is(spot.when) ? 1 : 0;
  }

  /** Nobody throws gold after a cart: it falls when the hero stands on firm ground again. */
  private pay(world: World): void {
    const { x, z } = world.player;
    if (this.owed <= 0 || this.ride || !stands(world) || world.field.dry(x, z) < 0.4) return;
    world.realm?.reward(world, this.owed, this.ready);
    this.owed = 0;
  }

  private count(world: World): void {
    for (const t of this.tasks) {
      const done = this.countOf(t.spot);
      if (done === t.done) continue;
      t.done = done;
      // A machine that somebody turns on and off again pays only once.
      const more = done - t.best;
      const all = this.tasks.reduce((sum, o) => sum + (o.spot.of?.length ?? 1), 0);
      if (more <= 0) continue;
      t.best = done;
      const share = more / all;
      this.owed += share;
      gainXp(world, XP.trial * share * XP.layer[world.layer - 1] * (1 + XP.perDepth * (world.floor - 1)));
      world.emit({
        type: 'task',
        task: t.spot.id,
        text: t.spot.text,
        done,
        of: t.of,
        x: t.spot.x,
        z: t.spot.z,
      });
    }
  }

  /** Is everything done that the door asks for? */
  get ready(): boolean {
    return this.tasks.every((t) => t.done >= t.of);
  }

  offer(offer: Offer): void {
    for (const p of this.parts)
      if (p.usable > 0 && (p.spot.kind !== 'captive' || !p.spot.when || this.is(p.spot.when)))
        for (const [x, z] of p instanceof Ride ? p.stops : [[p.x, p.z]])
          offer(`work-${p.spot.kind}`, p.id, x, z, p.usable);
    const { siege } = this;
    if (siege?.phase === 'wait') offer('work-horn', siege.spot.id, siege.spot.x, siege.spot.z, WORK.reach);
  }

  use(world: World, id: string): void {
    if (this.siege?.spot.id === id) {
      this.siege.begin(world);
      return;
    }
    this.byId.get(id)?.use(world, this);
  }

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
    this.parts.forEach((p, i) => {
      const key = -90_000 - i;
      const size = p.target;
      if (size <= 0 || done.has(key)) return;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > reach + size) return;
      const rel = angleDelta(facing, angleOf(p.x - x, p.z - z));
      if (d > size + 0.3 && (rel < lo - 0.3 || rel > hi + 0.3)) return;
      done.add(key);
      any = true;
      p.struck(world, this, weight);
    });
    return any;
  }

  /** Explosions free whoever lies under stones, and ring what can be rung. */
  blast(world: World, x: number, z: number, radius: number): void {
    for (const p of this.parts) {
      if (Math.hypot(p.x - x, p.z - z) > radius + 0.8) continue;
      if (p.spot.kind === 'captive' && p instanceof Labour && !p.on) p.worked(world, 1);
      else if (p.target > 0) p.struck(world, this, 'heavy');
    }
  }

  /** The hero has fallen or rests: what was not finished begins anew, everywhere or only in one room. */
  reset(world: World, within?: (x: number, z: number) => boolean): void {
    for (const p of this.parts) if (!this.is(p.spot.done) && (!within || within(p.x, p.z))) p.reset(world);
    if (!within) this.siege?.reset(world);
  }

  /** Does this word of a saved game belong to this level? */
  owns(word: string): boolean {
    const id = word.split('@')[0];
    return this.byId.has(id) || this.siege?.spot.id === id;
  }

  save(): string[] {
    const list = this.parts
      .filter((p) => p.lasts && (p.on || p.note))
      .map((p) => (p.note ? `${p.id}@${p.note}` : p.id));
    if (this.siege?.phase === 'won') list.push(this.siege.spot.id);
    return list;
  }

  restore(world: World, list: readonly string[]): void {
    for (const word of list) {
      const [id, note = ''] = word.split('@');
      if (this.siege?.spot.id === id) this.siege.phase = 'won';
      this.byId.get(id)?.restore(world, note);
    }
  }
}
