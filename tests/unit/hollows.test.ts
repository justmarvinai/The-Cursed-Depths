import { describe, expect, it } from 'vitest';
import { HOLLOW } from '../../src/content/hollows.ts';
import type { HollowSpot } from '../../src/content/map.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { type Level, openLevel } from '../../src/sim/realm/layers.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';
import { enter, level, reach } from './levelChecks.ts';

/** Levels that hide a room. */
const found: { to: Level; spot: HollowSpot }[] = [];
let looked = 0;
for (const layer of [1, 2, 3, 4, 5])
  for (const n of [2, 5, 8]) {
    looked++;
    const to = level(layer, n, 3);
    for (const spot of to.realm.hollows) found.push({ to, spot });
  }
const phases = (events: SimEvent[]): string[] =>
  events.filter((e): e is Extract<SimEvent, { type: 'hollow' }> => e.type === 'hollow').map((e) => e.phase);
/** In front of the false wall, looking at it. */
const face = (w: World, { x, z, turn }: HollowSpot, far = 1.4): void => {
  const a = (turn * Math.PI) / 180;
  w.player.place(x + Math.sin(a) * far, z + Math.cos(a) * far);
  w.player.facing = a + Math.PI;
};

describe('rooms that nobody has marked', () => {
  it('are in some levels, not in all', () => {
    expect(found.length).toBeGreaterThan(looked * 0.15);
    expect(found.length).toBeLessThan(looked * 0.75);
    // Behind the hall of a boss there is only the forge, and nobody has to look for it.
    expect(openLevel(3, 1, 10).realm.hollows.map((h) => h.kind)).toEqual(['forge']);
  });

  it('are nothing but rock before somebody finds them', () => {
    for (const { to, spot } of found) {
      const { room, x, z, turn, id } = spot;
      enter(to);
      expect(to.field.isBuried(id)).toBe(true);
      for (let a = 0; a < 6.28; a += 0.5)
        expect(to.field.wallDistance(room.x + Math.sin(a) * 3, room.z + Math.cos(a) * 3)).toBeLessThan(0);
      expect(reach(to, to.map.start, true)(room, 2)).toBe(false);
      // The way to the wall is free, and the room is large enough once it is open.
      const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      expect(reach(to, to.map.start, true)({ x: x + sin * 1.2, z: z + cos * 1.2 }, 1)).toBe(true);
      to.field.setBuried(id, false);
      expect(to.field.wallDistance(room.x, room.z)).toBeGreaterThan(2.2);
      const chest = to.realm.chests.find((c) => c.hollow === id);
      expect(chest).toBeTruthy();
      if (chest) expect(reach(to, to.map.start, true)(chest, 1.4)).toBe(true);
      to.field.setBuried(id, true);
    }
  });

  it('sound hollow first, then the wall falls, and only then there is a way in', () => {
    const { to, spot } = found[0];
    const w = enter(to);
    for (const p of w.realm?.packs ?? []) p.restore([]);
    face(w, spot);
    w.realm?.strike(w, w.player.x, w.player.z, w.player.facing, 1.8, -0.5, 0.5, 'light', new Set());
    expect(phases(w.drainEvents())).toEqual(['cracks']);
    w.realm?.strike(w, w.player.x, w.player.z, w.player.facing, 1.8, -0.5, 0.5, 'finisher', new Set());
    expect(phases(w.drainEvents())).toEqual(['falls']);
    expect(to.field.isBuried(spot.id)).toBe(true);
    run(w, HOLLOW.falls + 0.1);
    expect(to.field.isBuried(spot.id)).toBe(false);
    face(w, spot);
    const [dx, dz] = [Math.sin(w.player.facing), Math.cos(w.player.facing)];
    run(w, 1.2, { moveX: dx, moveZ: dz });
    expect((w.player.x - spot.x) * dx + (w.player.z - spot.z) * dz).toBeGreaterThan(1.5);
  });

  it('stay open in a saved game, and are rock again in a new one', () => {
    const { to, spot } = found[0];
    const w = enter(to);
    face(w, spot);
    w.realm?.blast(w, w.player.x, w.player.z, 2);
    run(w, HOLLOW.falls + 0.1);
    const saved = w.realm?.snapshot(w);
    expect(saved?.hollows).toContain(spot.id);
    enter(to);
    expect(to.field.isBuried(spot.id)).toBe(true);
    if (saved) new World(1, to.map, to.field, saved);
    expect(to.field.isBuried(spot.id)).toBe(false);
    enter(to);
  });

  it('keep what stands in them safe from blows that land in front of the wall', () => {
    for (const { to, spot } of found) {
      const w = enter(to);
      face(w, spot);
      const broken = (): number =>
        (w.realm?.brittle.list ?? []).filter(
          (b) => b.broken && Math.hypot(b.place.x - spot.room.x, b.place.z - spot.room.z) < spot.room.r,
        ).length;
      w.realm?.brittle.blast(w, spot.room.x, spot.room.z, 6);
      expect(broken()).toBe(0);
    }
  });
});
