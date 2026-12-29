export { Bot } from '../../src/app/bot.ts';

import { PLAYER } from '../../src/content/balance.ts';
import { CLASS, CLASSES, type HeroClass } from '../../src/content/classes.ts';
import type { PowerId } from '../../src/content/powers.ts';
import { RAIL_HUB } from '../../src/content/rooms.ts';
import type { SaveStorage } from '../../src/platform/storage.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput, type PlayerInput } from '../../src/sim/core/input.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import { Player } from '../../src/sim/entities/player.ts';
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
  return plain(w);
}

/**
 * A hero without armour, without what their class can do and without any gift of their own, so the numbers in the
 * tests are easy to follow. `powers`: only these.
 */
export function plain(w: World, hero: HeroClass = 'knight', ...powers: PowerId[]): World {
  const p = w.player;
  p.kit.hero = hero;
  p.refresh = () => {
    Player.prototype.refresh.call(p);
    const none = { armour: 0, guard: 0, moveSpeed: 1, steal: 0, maxHealth: PLAYER.maxHealth };
    p.stats = { ...p.stats, ...none, powers: new Set(powers) };
    if (p.state !== 'dead') p.health = Math.min(p.health, p.maxHealth);
  };
  p.refresh();
  p.health = p.maxHealth;
  return w;
}

/** The end of the hero, whatever they can do against it. */
export function slay(w: World): void {
  w.player.stats = { ...w.player.stats, powers: new Set() };
  w.player.takeHit(w, 9999, 0, true);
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

/** The first class that can learn this. */
export const whoHas = (power: PowerId): HeroClass =>
  CLASSES.find((c) => CLASS[c].trait === power || CLASS[c].weaponPowers.includes(power)) ??
  CLASSES.find((c) => CLASS[c].setPowers.includes(power)) ??
  'knight';

/** A hero who can do this one thing. Without a power they can only fight. */
export const wearing = (power: PowerId | null, hero = power ? whoHas(power) : 'knight'): World => {
  const w = plain(emptyWorld(), hero, ...(power ? [power] : []));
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
