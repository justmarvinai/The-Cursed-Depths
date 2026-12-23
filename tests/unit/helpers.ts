export { Bot } from '../../src/app/bot.ts';

import { RAIL_HUB } from '../../src/content/rooms.ts';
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
