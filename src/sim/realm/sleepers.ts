import { ELITE_MODIFIERS } from '../../content/elites.ts';
import { ENEMIES } from '../../content/enemies.ts';
import type { SleeperSpot } from '../../content/map.ts';
import { PACK } from '../../content/realm.ts';
import { PROP_COLLIDERS } from '../../content/rooms/types.ts';
import { HIDINGS, type Shell, SLEEPER } from '../../content/sleepers.ts';
import { angleDelta, angleOf } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { RoomField } from '../room/field.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

const RAD = Math.PI / 180;
/** Seconds that are left when somebody knocks on the shell. */
const KNOCKED = 0.45;

/** A sleeper is as solid as the stone around it. */
export function addShell(field: RoomField, s: SleeperSpot): void {
  const body = PROP_COLLIDERS[s.model];
  if (!body) return;
  // Barriers are boxes. A little smaller than the round foot of a statue feels the same.
  const [w, d] = 'r' in body ? [body.r * 0.88, body.r * 0.88] : [body.w, body.d];
  field.addBarrier(s.id, { x: s.x, z: s.z, turn: s.turn, w: w * s.scale, d: d * s.scale });
}

/**
 * Somebody in a grave, a statue or a block of ice. It wakes when the hero comes close, warns for a moment, and then
 * fights like everybody else. Its shell stays broken, and once beaten it never comes back.
 */
export class Sleeper {
  readonly spot: SleeperSpot;
  readonly shell: Shell;
  phase: 'sleeps' | 'stirs' | 'open';
  /** Seconds in this phase. Very large after loading a saved game. */
  t = 999;
  alive: boolean;
  body: Enemy | null = null;
  /** Seconds until it wakes because its neighbour did. */
  private wait = -1;
  private murmur: number;
  private readonly near: number;
  private readonly elite: boolean;
  private readonly depth: number;

  constructor(spot: SleeperSpot, depth: number, level: number, beaten: boolean) {
    this.spot = spot;
    this.depth = depth;
    this.shell = HIDINGS[spot.model]?.shell ?? 'stone';
    this.phase = beaten ? 'open' : 'sleeps';
    this.alive = !beaten;
    const rng = new Rng(hash(spot.id), 12);
    this.near = rng.range(SLEEPER.wake[0], SLEEPER.wake[1]);
    this.murmur = rng.range(0, SLEEPER.murmur[1]);
    this.elite = level > 2 && !ENEMIES[spot.kind].plain && rng.chance(SLEEPER.elite);
  }

  step(world: World, dt: number): void {
    this.t += dt;
    const { x, z } = this.spot;
    const p = world.player;
    const d = Math.hypot(p.x - x, p.z - z);
    if (this.phase === 'open') {
      if (this.alive) this.live(world, d);
      return;
    }
    if (this.phase === 'stirs') {
      if (this.t >= SLEEPER.warns) this.open(world, false);
      return;
    }
    if (p.state === 'dead' || world.realm?.peaceful(p.x, p.z)) return;
    if (this.wait >= 0) {
      this.wait -= dt;
      if (this.wait < 0) this.stir(world);
      return;
    }
    if (d > SLEEPER.hears) return;
    this.murmur -= dt;
    if (this.murmur <= 0) {
      this.murmur = world.aiRng.range(SLEEPER.murmur[0], SLEEPER.murmur[1]);
      this.tell(world, 'murmurs');
    }
    if (d > this.near || p.hidden > 0.5 || !this.seen(world, d)) return;
    this.stir(world);
    // One after the other, those around it hear it.
    const others = (world.realm?.sleepers ?? [])
      .filter((o) => o !== this && o.phase === 'sleeps' && o.wait < 0)
      .map((o) => ({ o, far: Math.hypot(o.spot.x - x, o.spot.z - z) }))
      .filter((o) => o.far < SLEEPER.chain)
      .sort((a, b) => a.far - b.far);
    others.forEach(({ o }, i) => {
      o.wait = (i + 1) * SLEEPER.gap;
    });
  }

  /** Its own stone is in the way, so only the ground in front of it counts. */
  private seen(world: World, d: number): boolean {
    const { x, z } = this.spot;
    const p = world.player;
    const k = Math.min(1, 1.5 / Math.max(d, 0.01));
    return world.field.lineClear(p.x, p.z, x + (p.x - x) * k, z + (p.z - z) * k, 0.1);
  }

  private stir(world: World): void {
    this.phase = 'stirs';
    this.t = 0;
    this.wait = -1;
    this.tell(world, 'stirs');
  }

  /** A blow against the shell. A light one wakes who is in it, a heavy one breaks it. */
  struck(world: World, heavy: boolean): void {
    if (this.phase === 'open') return;
    if (heavy) {
      this.open(world, true);
      return;
    }
    if (this.phase === 'sleeps') this.stir(world);
    this.t = Math.max(this.t, SLEEPER.warns - KNOCKED);
  }

  private open(world: World, stunned: boolean): void {
    this.phase = 'open';
    this.t = 0;
    const { x, z, id, turn } = this.spot;
    world.field.setClosed(id, false);
    this.tell(world, 'opens');
    const climbs = this.shell === 'earth' && !stunned;
    const e = this.appear(world, climbs);
    if (climbs) return;
    const p = world.player;
    e.facing = e.pfacing = stunned ? angleOf(p.x - x, p.z - z) : turn * RAD;
    e.cooldown = Math.max(e.cooldown, SLEEPER.dazed);
    e.enter(stunned ? 'stagger' : 'alert');
    if (stunned) e.staggerFor = SLEEPER.stunned;
  }

  private appear(world: World, rises: boolean): Enemy {
    const { x, z, id, kind } = this.spot;
    const able = ELITE_MODIFIERS.filter((m) => !(kind === 'cinderPriest' && m === 'splitting'));
    this.body = world.spawn(kind, x, z, {
      floor: this.depth,
      home: { pack: id, x, z, radius: 2.5 },
      ...(rises && { rises }),
      ...(this.elite && { elite: new Rng(hash(id), 13).pick(able) }),
    });
    return this.body;
  }

  /** Awake, but the hero may walk away and come back. */
  private live(world: World, d: number): void {
    const { body } = this;
    if (!body) {
      if (d < PACK.wake) this.appear(world, false);
      return;
    }
    if (body.state === 'dead') {
      this.alive = false;
      this.body = null;
    } else if (d > PACK.sleep && !body.engaged) {
      world.dismiss((e) => e.home?.pack === this.spot.id);
      this.body = null;
    }
  }

  /** Everybody goes home when the hero rests. */
  rest(): void {
    this.body = null;
    this.wait = -1;
    if (this.phase === 'stirs') this.phase = 'sleeps';
  }

  /** Does a blow reach it? */
  within(x: number, z: number, facing: number, reach: number, lo: number, hi: number): boolean {
    const { spot } = this;
    const d = Math.hypot(spot.x - x, spot.z - z);
    if (this.phase === 'open' || d > reach + 0.55) return false;
    const rel = angleDelta(facing, angleOf(spot.x - x, spot.z - z));
    return d < 0.8 || (rel > lo - 0.3 && rel < hi + 0.3);
  }

  private tell(world: World, phase: 'murmurs' | 'stirs' | 'opens'): void {
    const { id, x, z, kind, turn } = this.spot;
    world.emit({ type: 'sleeper', sleeper: id, kind, shell: this.shell, x, z, turn: turn * RAD, phase });
  }
}
