import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/content/enemies.ts';
import { CART, KEG } from '../../src/content/hazards.ts';
import type { GameMap } from '../../src/content/map.ts';
import { ROOM_LIST, ROOM_TEMPLATES } from '../../src/content/rooms.ts';
import { RailPath } from '../../src/shared/rail.ts';
import { RoomField } from '../../src/sim/room/field.ts';

/** Largest body that has to get everywhere. */
const WIDE = ENEMIES.guard.radius * 1.25;

/** Every point a wide body can walk to from the start. */
function reachable(room: GameMap, field: RoomField): (x: number, z: number) => boolean {
  const cell = 0.25;
  const key = (i: number, j: number): string => `${i},${j}`;
  const todo: [number, number][] = [[Math.round(room.start[0] / cell), Math.round(room.start[1] / cell)]];
  const seen = new Set([key(...todo[0])]);
  for (let at = todo.pop(); at; at = todo.pop())
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const i = at[0] + di;
      const j = at[1] + dj;
      if (seen.has(key(i, j)) || Math.abs(i * cell) > 13 || field.distance(i * cell, j * cell) < WIDE)
        continue;
      seen.add(key(i, j));
      todo.push([i, j]);
    }
  return (x, z) => seen.has(key(Math.round(x / cell), Math.round(z / cell)));
}

describe.each(ROOM_LIST.map((r) => [r.id, r] as const))('room %s', (_, room) => {
  const field = new RoomField(room);
  const { spikes = [], kegs = [], rockfall = [], carts } = room.traps ?? {};

  it('has an even map with closed edges', () => {
    const map = ROOM_TEMPLATES.find((r) => r.id === room.id)?.map ?? [];
    expect(map).toHaveLength(16);
    for (const row of map) expect(row).toHaveLength(26);
    expect(map[0]).not.toContain('.');
    expect(map[15]).not.toContain('.');
  });

  it('keeps the start and all spawn points free and connected', () => {
    const inside = reachable(room, field);
    expect(field.distance(...room.start)).toBeGreaterThan(WIDE);
    expect(room.spawns.length).toBeGreaterThanOrEqual(8);
    const bad = room.spawns.filter(([x, z]) => field.distance(x, z) < WIDE || !inside(x, z));
    expect(bad).toEqual([]);
  });

  it('starts away from every trap', () => {
    const [x, z] = room.start;
    const near = [...spikes, ...kegs].filter(([a, b]) => Math.hypot(a - x, b - z) < 1.6);
    expect(near).toEqual([]);
  });

  it('puts traps where they can be used', () => {
    expect(spikes.filter(([x, z]) => field.distance(x, z) < 0.75)).toEqual([]);
    expect(kegs.filter(([x, z]) => field.distance(x, z) < KEG.radius + 0.1)).toEqual([]);
    expect(rockfall.filter(([x, z]) => field.wallDistance(x, z) < 1)).toEqual([]);
  });

  it('gives carts a clear track, away from kegs and spawn points', () => {
    if (!carts) return;
    expect(room.tracks).toHaveLength(1);
    const rail = new RailPath(room.tracks[0].points);
    const inner = rail.points.filter((p) => Math.abs(p.x) < 10.8);
    const off = (x: number, z: number): number => Math.min(...inner.map((p) => Math.hypot(p.x - x, p.z - z)));
    expect(inner.filter((p) => field.distance(p.x, p.z) < CART.radius)).toEqual([]);
    expect([...kegs, ...room.spawns].filter(([x, z]) => off(x, z) < CART.radius + 0.5)).toEqual([]);
    expect(off(...room.start)).toBeGreaterThan(CART.radius + 0.5);
  });

  it('stays inside the fixed number of lights', () => {
    expect(room.lights.length).toBeLessThanOrEqual(9);
    expect(room.lights.filter((l) => l.shadow).length).toBeLessThanOrEqual(3);
    expect(room.props.filter((p) => p.kind === 'gate')).toHaveLength(1);
  });
});
