export { Bot } from '../../src/app/bot.ts';

import { type UniqueId, WORN_SLOTS } from '../../src/content/items/types.ts';
import { uniqueOf } from '../../src/content/items/uniques.ts';
import { RAIL_HUB } from '../../src/content/rooms.ts';
import type { SaveStorage } from '../../src/platform/storage.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput, type PlayerInput } from '../../src/sim/core/input.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { equip } from '../../src/sim/items/actions.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';

/** Browser storage that forgets everything. */
export function memory(start: Record<string, string> = {}): SaveStorage {
  const map = new Map(Object.entries(start));
  return {
    read: (k) => map.get(k) ?? null,
    write: (k, v) => void map.set(k, v),
    remove: (k) => void map.delete(k),
  };
}

/** Building the field is the slow part, so tests share one. */
export const field = new RoomField(RAIL_HUB);

export function emptyWorld(seed = 1): World {
  const w = new World(seed, RAIL_HUB, field);
  w.waves.enabled = false;
  w.player.x = w.player.px = 0;
  w.player.z = w.player.pz = 1;
  // Only the sword, so the numbers in the tests are easy to follow.
  for (const slot of WORN_SLOTS) if (slot !== 'weapon') w.player.gear.worn[slot] = null;
  w.player.refresh();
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

/** Puts a unique piece on, without its random bonuses. Without an id the hero wears only simple things. */
export const wearing = (id: UniqueId | null): World => {
  const w = emptyWorld();
  w.player.stats.critChance = 0;
  if (!id) return w;
  const { base } = uniqueOf(id);
  w.player.gear.add({ id: 901, base, rarity: 'legendary', level: 1, affixes: [], unique: id });
  equip(w, 901);
  w.player.stats.critChance = 0;
  w.drainEvents();
  return w;
};
/** Stands there and does nothing. */
export const dummy = (w: World, dx: number, dz: number, kind: Enemy['def']['kind'] = 'miner'): Enemy => {
  const e = w.spawn(kind, w.player.x + dx, w.player.z + dz);
  e.enter('stagger');
  e.staggerFor = 99;
  e.health = 9999;
  return e;
};
export const hits = (events: SimEvent[]): Extract<SimEvent, { type: 'hit' }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: 'hit' }> => e.type === 'hit');
