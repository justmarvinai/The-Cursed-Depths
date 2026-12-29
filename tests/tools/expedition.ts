import type { Bot } from '../../src/app/bot.ts';
import { Guide, goalOf } from '../../src/app/guide.ts';
import { PLAYER } from '../../src/content/balance.ts';
import type { Spot } from '../../src/content/map.ts';
import type { PartSpot, Step } from '../../src/content/works/types.ts';
import { dirX, dirZ } from '../../src/shared/math.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { boxGap } from '../../src/sim/works/part.ts';
import { STEP, type World } from '../../src/sim/world.ts';
import type { Goal, Leg } from './journey.ts';

/** What an expedition needs from whoever goes on it. */
export interface Walker {
  world: World;
  bot: Bot;
  /** The closest thing that is worth a detour, without crossing anything dangerous. */
  next(but: ReadonlySet<string>): Goal | null;
  visit(goal: Goal, seconds?: number): Leg;
  /** Which places can be reached from here on safe ground? */
  reach(): (to: Spot) => boolean;
  /** Back to this place, on safe ground. False if nobody gets there. */
  back(to: Spot): boolean;
  /** Does somebody stand here on something that falls, cuts, shoots or answers to feet? */
  mined(x: number, z: number): boolean;
  fighting(): boolean;
  /** After every step. True if the hero has left the level. */
  look(): boolean;
}

const RAD = Math.PI / 180;

/** Squares on which nobody walks without a reason: everything that falls, cuts, shoots or answers to feet. */
export function minefield(world: World, cell: number, cols: number, rows: number): Uint8Array {
  const out = new Uint8Array(cols * rows);
  const block = (x: number, z: number, w: number, d: number, angle: number, room: number): void => {
    const box = { x, z, w, d, angle };
    const wide = Math.hypot(w, d) + room;
    for (let r = Math.max(0, Math.floor((z - wide) / cell)); r <= Math.min(rows - 1, (z + wide) / cell); r++)
      for (
        let c = Math.max(0, Math.floor((x - wide) / cell));
        c <= Math.min(cols - 1, (x + wide) / cell);
        c++
      )
        if (boxGap(box, c * cell, r * cell) < room) out[r * cols + c] = 1;
  };
  const line = (x: number, z: number, angle: number, from: number, to: number, half: number): void => {
    const mid = (from + to) / 2;
    block(x + dirX(angle) * mid, z + dirZ(angle) * mid, half, (to - from) / 2, angle, PLAYER.radius);
  };
  const deep = (x: number, z: number, w: number, d: number): boolean => {
    for (let i = -w; i <= w; i += 0.5)
      for (let k = -d; k <= d; k += 0.5)
        if (world.field.distance(x + i, z + k) > 0 && world.field.peril(x + i, z + k) > -0.3) return true;
    return false;
  };
  for (const { spot } of world.works.parts) {
    const s: PartSpot = spot;
    // Whatever somebody has switched off is only ground again.
    if ('off' in s && s.off !== undefined && world.works.is(s.off)) continue;
    const angle = (s.turn ?? 0) * RAD;
    switch (s.kind) {
      case 'spikes':
      case 'crusher':
      case 'hatch':
      case 'crumble':
      case 'path':
      case 'echo':
        block(s.x, s.z, s.w, s.d, angle, PLAYER.radius + 0.1);
        break;
      case 'flow':
        // A gust over firm ground only costs time.
        if (deep(s.x, s.z, s.w, s.d)) block(s.x, s.z, s.w, s.d, angle, PLAYER.radius + 0.1);
        break;
      case 'dart':
        line(s.x, s.z, angle, 0, s.reach, 0.3);
        break;
      case 'blade':
        line(s.x, s.z, angle, -s.reach, s.reach, 0.6);
        break;
      case 'boulder':
        line(
          s.x,
          s.z,
          Math.atan2(s.to[0] - s.x, s.to[1] - s.z),
          0,
          Math.hypot(s.to[0] - s.x, s.to[1] - s.z),
          1.3,
        );
        break;
      case 'pad':
        block(s.x, s.z, 0.6, 0.6, 0, PLAYER.radius);
        break;
      case 'plate':
      case 'rune':
        block(s.x, s.z, 0.8, 0.8, 0, PLAYER.radius);
        break;
      default:
    }
  }
  for (const o of world.works.stones) block(o.x, o.z, 0.8, 0.8, 0, PLAYER.radius);
  return out;
}

/** Steps on which somebody stands on firm ground and may look around. */
const calm = (s: Step | undefined): boolean =>
  !s || !('ashore' in s || 'fly' in s || 'ride' in s || 'stay' in s);

/**
 * A traveller in a level with a way of its own. The plan of the level leads the way. In between they fight, open
 * every chest that somebody can walk to, and go back to a fire when they are hurt.
 */
export class Expedition {
  private guide!: Guide;
  private readonly walker: Walker;
  private readonly hasty: () => boolean;
  /** Things that cannot be had now. The next step may change that. */
  private readonly vain = new Set<string>();
  /** What went wrong at which step, so nobody tries for ever. */
  private readonly trouble = new Map<string, number>();

  constructor(walker: Walker, hasty: () => boolean) {
    this.walker = walker;
    this.hasty = hasty;
    this.guide = this.plan();
  }

  private plan(): Guide {
    const guide = new Guide(this.walker.world);
    guide.hasty = this.hasty;
    guide.reached = this.guide?.reached ?? 0;
    guide.join(this.walker.world, this.walker.reach());
    return guide;
  }

  /** After a fight or a detour: on with the same step, if somebody can walk to it. */
  private goOn(): void {
    const at = this.guide.next && goalOf(this.guide.next);
    if (at && this.walker.reach()(at)) this.guide.resume();
    else this.guide = this.plan();
  }

  private fail(why: string): never {
    const { world } = this.walker;
    const { x, z, state } = world.player;
    const foes = world.enemies
      .filter((e) => e.engaged && e.state !== 'dead')
      .map((e) => `${e.def.kind} ${e.x.toFixed(1)} ${e.z.toFixed(1)}`);
    throw new Error(
      `${world.map.id} seed ${world.realm?.seed}: ${why} at ${JSON.stringify(this.guide.next)}, ${state} at ${x.toFixed(1)}, ${z.toFixed(1)}, near ${foes.join(', ')}`,
    );
  }

  /** From door to door. `after` is called behind every detour. True if the way has come to its end. */
  go(until: (goal: Goal) => boolean, after: (leg: Leg) => void, seconds: number): boolean {
    const { walker } = this;
    const { world } = walker;
    const start = world.time;
    let [down, bored, last] = [0, 0, ''];
    let looked: Step | null | undefined = null;
    let left: Spot | null = null;
    let tried: Step | null | undefined = null;
    // The gates of a level only close with its first moment.
    world.step(idleInput());
    let returned = 0;
    while (true) {
      const { player: p, realm } = world;
      if (this.guide.done) {
        // Thrown past a machine, and these players only know the way forward. A person walks back.
        const back = returned < 3 && !realm?.goals.ready ? this.guide.missed(world) : null;
        if (!back) break;
        returned++;
        p.place(...back);
        looked = null;
      }
      if (world.time - start > seconds) this.fail('no end in sight');
      if (p.state === 'dead') {
        world.step(idleInput());
        down += STEP;
        if (down > 1) {
          realm?.wakeUp(world);
          this.guide = this.plan();
          [down, looked, left] = [0, null, null];
        }
        if (walker.look()) return true;
        continue;
      }
      const step = this.guide.next;
      const stands = p.state === 'free' && calm(step) && world.field.peril(p.x, p.z) < -0.3;
      if (bored < 5 && p.state !== 'ride' && p.state !== 'labour' && walker.fighting()) {
        left ??= stands ? [p.x, p.z] : null;
        world.step(walker.bot.play(world));
        const now = world.enemies.map((e) => Math.round(e.health)).join() + Math.round(p.health);
        // Nobody leaves a siege before its end, so nobody walks on either.
        bored = now === last && !world.works.siege?.active ? bored + STEP : 0;
        last = now;
        if (walker.look()) return true;
        continue;
      }
      if (bored > 0) bored = bored < 4 ? 0 : bored - STEP * 0.4;
      if (left && stands) {
        // Where they were before the fight. Whoever was thrown over a gap goes on from there.
        if (walker.back(left)) this.guide.resume();
        else this.goOn();
        left = null;
        looked = null;
        continue;
      }
      if (stands && step !== looked && !walker.mined(p.x, p.z)) {
        looked = step;
        if (step !== tried) this.vain.clear();
        tried = step;
        const goal = walker.next(this.vain);
        if (goal && goal.kind !== 'door' && goal.kind !== 'exit') {
          if (until(goal)) return false;
          const at: Spot = [p.x, p.z];
          const deaths = realm?.deaths;
          const since = world.time;
          after(walker.visit(goal));
          // Not even one step was possible.
          if (world.time - since < 0.1) this.vain.add(goal.id);
          looked = null;
          if (realm?.deaths !== deaths) this.guide = this.plan();
          else if (walker.back(at)) this.guide.resume();
          else this.goOn();
          continue;
        }
      }
      const input = this.guide.think(world, STEP);
      if (p.health < p.maxHealth * 0.5 && p.potions > 0) input.potion = true;
      const { attempts } = p;
      world.step(input);
      // The room begins anew at its entrance.
      if (p.attempts !== attempts) {
        this.guide = this.plan();
        [looked, left] = [null, null];
      }
      if (walker.look()) return true;
      if (this.guide.stuck) {
        const key = JSON.stringify(step);
        const times = (this.trouble.get(key) ?? 0) + 1;
        this.trouble.set(key, times);
        if (times > 3) this.fail('stuck');
        this.guide = this.plan();
        // Out of a pocket in the rock leads the wide way, not the shortest.
        const at = this.guide.next && goalOf(this.guide.next);
        if (at && walker.reach()(at) && walker.back(at)) this.guide.resume();
        looked = null;
      }
    }
    return true;
  }
}
