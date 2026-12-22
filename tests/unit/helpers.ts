import { RAIL_HUB } from '../../src/content/rooms.ts';
import { angleDelta, angleOf } from '../../src/shared/math.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput, type PlayerInput } from '../../src/sim/core/input.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';

/** Building the field is the slow part, so tests share one. */
export const field = new RoomField(RAIL_HUB);

export function emptyWorld(seed = 1): World {
  const w = new World(seed, RAIL_HUB, field);
  w.waves.enabled = false;
  w.player.x = w.player.px = 0;
  w.player.z = w.player.pz = 1;
  return w;
}

/** Runs the world for some seconds and returns everything that happened. */
export function run(w: World, seconds: number, input: Partial<PlayerInput> = {}): SimEvent[] {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++)
    w.step({ ...idleInput(), aimX: w.player.x, aimZ: w.player.z + 5, ...input });
  return w.drainEvents();
}

export function press(w: World, input: Partial<PlayerInput>): void {
  w.step({ ...idleInput(), aimX: w.player.x, aimZ: w.player.z + 5, ...input });
}

/**
 * Plays like a careful beginner: walks to the nearest enemy, attacks in range, leaves marked areas
 * and dashes away from attacks it notices in time. `skill` is the chance to notice.
 */
export class Bot {
  private readonly noticed = new Map<string, boolean>();
  private clickGap = 0;
  private readonly skill: number;
  private seed: number;
  constructor(skill: number, seed = 7) {
    this.skill = skill;
    this.seed = seed;
  }
  private roll(): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  private sees(key: string): boolean {
    const known = this.noticed.get(key);
    if (known !== undefined) return known;
    const seen = this.roll() < this.skill;
    this.noticed.set(key, seen);
    return seen;
  }
  /** Areas about to hurt: [x, z, radius, seconds left]. */
  private dangers(w: World): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const b of w.bombs.list)
      if (!b.returned && this.sees(`b${b.id}`))
        out.push([
          b.toX,
          b.toZ,
          b.kind === 'charge' ? 1.6 : 1.75,
          b.flight - Math.min(b.t, b.flight) + b.fuse,
        ]);
    for (const k of w.hazards.kegs)
      if (k.state === 'lit' && this.sees(`k${k.id}${w.waves.wave}`)) out.push([k.x, k.z, 2.7, k.fuse]);
    for (const r of w.hazards.rocks) if (this.sees(`r${r.id}`)) out.push([r.x, r.z, 1.45, 1.25 - r.t]);
    for (const s of w.hazards.spikes)
      if (s.state === 'warn' && this.sees(`s${s.id}${Math.round(w.time - s.t)}`))
        out.push([s.x, s.z, 1.25, 0.6 - s.t]);
    return out;
  }
  play(w: World): PlayerInput {
    const input = idleInput();
    const p = w.player;
    this.clickGap -= 1 / 60;
    let near = null;
    let best = 1e9;
    for (const e of w.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < best) {
        best = d;
        near = e;
      }
      if (e.state !== 'windup' || !e.attack || e.attack.kind === 'throw') continue;
      const swoop = e.attack.kind === 'swoop';
      if (swoop && Math.abs(angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z))) > 0.25) continue;
      if (d < e.attack.reach + e.attack.lunge + 0.6 && this.sees(`e${e.id}${Math.round(w.time - e.t)}`)) {
        const left = e.windup - e.t + (swoop ? Math.max(0, d - 2) / 13 : 0);
        if (left < 0.08 && p.dashCooldown <= 0) {
          const a = angleOf(p.x - e.x, p.z - e.z) + (e.x > p.x ? 1 : -1) * (swoop ? 1.5 : 0.9);
          input.moveX = Math.sin(a);
          input.moveZ = Math.cos(a);
          input.dash = true;
        }
      }
    }
    const cart = w.hazards.cart;
    if (cart && cart.state !== 'away' && w.hazards.rail && this.sees(`c${Math.round(w.time / 4)}`)) {
      // Step off the rails.
      for (const q of w.hazards.rail.points) {
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d > 1.7) continue;
        input.moveX = (p.x - q.x) / (d || 1);
        input.moveZ = (p.z - q.z) / (d || 1);
        return input;
      }
    }
    for (const [x, z, r, left] of this.dangers(w)) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > r + 0.5) continue;
      const a = d > 0.1 ? angleOf(p.x - x, p.z - z) : 1;
      input.moveX = Math.sin(a);
      input.moveZ = Math.cos(a);
      if (left < 0.3 && p.dashCooldown <= 0) input.dash = true;
      return input;
    }
    if (p.health < p.maxHealth * 0.45 && p.potions > 0 && best > 2.6) input.potion = true;
    if (!near) return input;
    input.aimX = near.x;
    input.aimZ = near.z;
    if (input.dash) return input;
    const range = 2.1 + near.radius;
    if (best > range) {
      input.moveX = (near.x - p.x) / best;
      input.moveZ = (near.z - p.z) / best;
      // Walk around the cart when it is in the way.
      if (w.field.distance(p.x + input.moveX * 0.8, p.z + input.moveZ * 0.8) < 0.4) {
        const x = input.moveX;
        input.moveX = -input.moveZ;
        input.moveZ = x;
      }
    } else if (this.clickGap <= 0) {
      if (near.guarding) input.heavy = true;
      else input.attack = true;
      this.clickGap = 0.16;
    }
    return input;
  }
}
