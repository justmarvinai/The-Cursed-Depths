import { POWERS } from '../../content/items/uniques.ts';
import { PACK } from '../../content/realm.ts';
import { BUSH } from '../../content/wild.ts';
import { angleDelta, angleOf, damp, turnTowards } from '../../shared/math.ts';
import type { World } from '../world.ts';
import type { Enemy } from './enemy.ts';

/** Walks that end before a crumb is reached would leave it standing. Close enough counts. */
const NEAR = 0.6;
/** How fast wings lose their speed. */
const GLIDE = 1.6;
/** Metres at which walls and crates no longer hide anybody. */
const BESIDE = 1.7;

/**
 * What an enemy of the open world does while it is not fighting: stroll around its home, notice the player,
 * give up the chase and find the way back. It remembers its own steps, so it never gets lost.
 */
export class Mind {
  /** Path back home, newest last. */
  private readonly crumbs: { x: number; z: number }[] = [];
  private goalX = 0;
  private goalZ = 0;
  private walking = false;
  private pause = 1;
  private lost = 0;
  /** Seconds until it looks for the player again. */
  private look = 0;
  /** Already noticed the player since it woke up. The second time is quieter. */
  private knows = false;
  private stuck = 0;

  step(world: World, e: Enemy, dt: number): void {
    if (e.state === 'idle') this.stroll(world, e, dt);
    else if (e.state === 'return') this.goHome(world, e, dt);
    else {
      const p = world.player;
      e.brake(dt);
      e.facing = turnTowards(e.facing, angleOf(p.x - e.x, p.z - e.z), e.def.turnRate * 1.6 * dt);
      if (e.t >= PACK.startle) e.enter('approach');
    }
  }

  private stroll(world: World, e: Enemy, dt: number): void {
    if (this.sees(world, e, dt)) return;
    const { home } = e;
    // A bush does not go for a walk.
    if (!home || e.def.hides || e.def.rooted) {
      e.brake(dt);
      return;
    }
    if (!this.walking) {
      // Wings glide on for a while. Without any brake a bat would leave its cave and never come back.
      if (e.def.flying) {
        const k = damp(GLIDE, dt);
        e.vx -= e.vx * k;
        e.vz -= e.vz * k;
      } else e.brake(dt);
      this.pause -= dt;
      if (this.pause > 0) return;
      const { aiRng } = world;
      const a = aiRng.range(0, 6.283);
      const r = Math.sqrt(aiRng.range(0, 1)) * home.radius;
      this.goalX = home.x + Math.sin(a) * r;
      this.goalZ = home.z + Math.cos(a) * r;
      this.pause = aiRng.range(1.2, 5);
      if (!e.def.flying && !world.field.lineClear(e.x, e.z, this.goalX, this.goalZ, e.radius)) return;
      this.walking = true;
      this.stuck = 0;
    }
    if (this.walk(e, this.goalX, this.goalZ, e.def.flying ? 0.5 : 0.36, dt)) this.walking = false;
  }

  /** One step towards a point. True when it is there, or cannot get closer. */
  private walk(e: Enemy, x: number, z: number, pace: number, dt: number): boolean {
    const dx = x - e.x;
    const dz = z - e.z;
    const d = Math.hypot(dx, dz);
    const moved = Math.hypot(e.x - e.px, e.z - e.pz);
    this.stuck = moved < e.speed * pace * dt * 0.3 ? this.stuck + dt : 0;
    if (d < NEAR || this.stuck > 0.8) {
      this.stuck = 0;
      return true;
    }
    e.facing = turnTowards(e.facing, angleOf(dx, dz), e.def.turnRate * 0.6 * dt);
    const k = damp(6, dt);
    e.vx += ((dx / d) * e.speed * pace - e.vx) * k;
    e.vz += ((dz / d) * e.speed * pace - e.vz) * k;
    return false;
  }

  /** Looks for the player a few times each second. */
  private sees(world: World, e: Enemy, dt: number): boolean {
    this.look -= dt;
    if (this.look > 0) return false;
    this.look = 0.15;
    const p = world.player;
    if (p.state === 'dead' || p.beyond > 0 || world.realm?.peaceful(p.x, p.z)) return false;
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const d = Math.hypot(dx, dz);
    const ahead = Math.abs(angleDelta(e.facing, angleOf(dx, dz))) < PACK.view / 2;
    // Bushes wait until somebody is right between them.
    // Somebody who has faded is only seen from close by.
    const dim = 1 - (1 - POWERS.whisper.sight) * p.hidden;
    if (d > dim * (e.def.hides ? BUSH.sight : ahead ? PACK.sight : PACK.behind)) return false;
    // A bat may rest on a chest, and from there no line is clear. But nobody overlooks a hero this close.
    if (d > BESIDE && !world.field.lineClear(e.x, e.z, p.x, p.z, 0.08)) return false;
    this.wake(world, e);
    return true;
  }

  /** Now it knows. It also calls the others around it. */
  wake(world: World, e: Enemy): void {
    if (e.state !== 'idle' && e.state !== 'return') return;
    this.start(world, e, !this.knows);
    for (const o of world.enemies) {
      if (o === e || !o.mind || (o.state !== 'idle' && o.state !== 'return')) continue;
      const same = o.home?.pack === e.home?.pack;
      // Otherwise the whole level would come running, one group after the other.
      if (!same && (o.home?.small || e.home?.small)) continue;
      if (Math.hypot(o.x - e.x, o.z - e.z) < PACK.call * (same ? 1.6 : 1)) o.mind.start(world, o, false);
    }
  }

  private start(world: World, e: Enemy, first: boolean): void {
    this.knows = true;
    this.lost = 0;
    this.walking = false;
    e.cooldown = Math.max(e.cooldown, PACK.startle * 0.5);
    if (e.disguised) world.emit({ type: 'bush', enemy: e.id, x: e.x, z: e.z });
    e.enter('alert');
    world.emit({ type: 'notice', enemy: e.id, kind: e.def.kind, x: e.x, z: e.z, first });
  }

  /** Is the chase over? Also remembers the way. */
  givesUp(world: World, e: Enemy, dt: number): boolean {
    const { home } = e;
    if (!home) return false;
    const last = this.crumbs[this.crumbs.length - 1];
    if (!last || Math.hypot(e.x - last.x, e.z - last.z) > 1.4) this.crumbs.push({ x: e.x, z: e.z });
    const p = world.player;
    const far = Math.hypot(p.x - home.x, p.z - home.z) > PACK.leash + home.radius;
    const away = world.flow.steps(e.x, e.z) > 34 && !e.def.flying;
    this.lost = away || p.state === 'dead' ? this.lost + dt : 0;
    if (!far && this.lost < PACK.lost && !world.realm?.peaceful(p.x, p.z)) return false;
    this.loses(world, e);
    return true;
  }

  /** Nobody is there any more. It goes back to where it lives. */
  loses(world: World, e: Enemy): void {
    this.lost = 0;
    e.releaseToken(world);
    e.enter('return');
    world.emit({ type: 'giveUp', enemy: e.id, x: e.x, z: e.z });
  }

  private goHome(world: World, e: Enemy, dt: number): void {
    if (e.t > 1.2 && this.sees(world, e, dt)) return;
    // Rested enemies are whole again, so running in circles wins nothing.
    e.health = Math.min(e.maxHealth, e.health + e.maxHealth * 0.12 * dt);
    const next = this.crumbs[this.crumbs.length - 1];
    if (!next) {
      const { home } = e;
      if (home && Math.hypot(e.x - home.x, e.z - home.z) > home.radius + PACK.astray)
        e.digHome(world, home.x, home.z);
      else e.enter('idle');
      return;
    }
    if (this.walk(e, next.x, next.z, 0.72, dt)) this.crumbs.pop();
  }
}
