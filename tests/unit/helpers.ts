import { ENEMIES } from '../../src/content/enemies.ts';
import { RAIL_HUB } from '../../src/content/rooms.ts';
import { angleOf } from '../../src/shared/math.ts';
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
 * Plays like a careful beginner: walks to the nearest enemy, attacks in range,
 * dashes away from attacks it notices in time. `skill` is the chance to notice.
 */
export class Bot {
  private readonly noticed = new Map<number, boolean>();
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
      if (e.state === 'windup' && e.attack && d < e.attack.reach + e.attack.lunge + 0.6) {
        if (!this.noticed.has(e.id)) this.noticed.set(e.id, this.roll() < this.skill);
        const left = e.attack.windup - e.t;
        if (this.noticed.get(e.id) && left < 0.08 && p.dashCooldown <= 0) {
          const a = angleOf(p.x - e.x, p.z - e.z) + (e.x > p.x ? 0.9 : -0.9);
          input.moveX = Math.sin(a);
          input.moveZ = Math.cos(a);
          input.dash = true;
        }
      } else this.noticed.delete(e.id);
    }
    if (!near) return input;
    input.aimX = near.x;
    input.aimZ = near.z;
    if (input.dash) return input;
    const range = 2.1 + ENEMIES[near.def.kind].radius;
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
      input.attack = true;
      this.clickGap = 0.16;
    }
    return input;
  }
}
