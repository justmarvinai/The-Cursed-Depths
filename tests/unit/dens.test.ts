import { describe, expect, it } from 'vitest';
import { reachable } from '../../src/content/levels/site.ts';
import { ROOMS } from '../../src/content/rooms.ts';
import { RailPath } from '../../src/shared/rail.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { World } from '../../src/sim/world.ts';
import { cavesOf } from './levelChecks.ts';

/** In level 5 the hero rides on the rails, so they have no dark chambers. */
const LEVELS = cavesOf(1);
/** A level through which a cart runs. */
const line = () => openLevel(5, 1, 9);

describe('the dark chambers of the mine carts', () => {
  it.each(LEVELS)('lie at both ends of every track of level %i, with rock all around', (level) => {
    let tracks = 0;
    for (const seed of [3, 5, 12]) {
      const { map, field } = openLevel(seed, 1, level);
      const can = reachable(field, map.bounds, map.start, [], [], 0.3, true);
      for (const track of map.tracks) {
        tracks++;
        const [first, last] = track.dens ?? [null, null];
        // A line without moving carts may begin where they were loaded.
        if (track.carts) expect(first && last).toBeTruthy();
        else expect(first ?? last).toBeTruthy();
        const rail = new RailPath(track.points, 300);
        for (const p of rail.points) expect(field.wallDistance(p.x, p.z)).toBeGreaterThan(0.5);
        for (const den of [first, last]) {
          if (!den) continue;
          const [x, z] = den.end;
          expect(Math.hypot(x - den.x, z - den.z)).toBeGreaterThan(2.8);
          // The last point of the rails is in it, and nobody can walk or fly there.
          const ends = [rail.points[0], rail.points[rail.points.length - 1]];
          expect(Math.min(...ends.map((p) => Math.hypot(p.x - x, p.z - z)))).toBeLessThan(0.1);
          expect(can(x, z)).toBe(false);
          expect(field.distance(den.x, den.z)).toBeLessThan(0);
        }
      }
    }
    expect(tracks).toBeGreaterThan(0);
  });

  it('are closed for whoever pushes against the bars', () => {
    const { map, field, realm } = line();
    const den = map.tracks.find((t) => t.carts)?.dens?.[0];
    if (!den) throw new Error('No chamber');
    const a = (den.turn * Math.PI) / 180;
    const body = { x: den.x - Math.sin(a) * 1.5, z: den.z - Math.cos(a) * 1.5 };
    for (let i = 0; i < 120; i++) field.move(body, Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.42);
    expect((body.x - den.x) * Math.sin(a) + (body.z - den.z) * Math.cos(a)).toBeLessThan(0);
    expect(realm.places).toHaveLength(1);
  });

  it('belong to the practice rooms as well', () => {
    const moving = [...ROOMS.values()].flatMap((m) => m.tracks.filter((t) => t.carts));
    expect(moving.length).toBeGreaterThan(1);
    for (const t of moving) expect(t.dens?.every((d) => d !== null)).toBe(true);
  });

  it('let the carts out and swallow them again', () => {
    const l = line();
    const w = new World(7, l.map, l.field);
    const [track] = w.hazards.tracks;
    const [from, to] = track.dens;
    expect(w.hazards.callCart(w, 0, 1)).toBe(true);
    const seen: { x: number; z: number }[] = [];
    for (let i = 0; i < 60 * 9; i++) {
      w.hazards.step(w, 1 / 60);
      if (track.cart?.state === 'moving') seen.push({ x: track.cart.x, z: track.cart.z });
    }
    const near = (p: { x: number; z: number }, e: readonly [number, number] | undefined): number =>
      e ? Math.hypot(p.x - e[0], p.z - e[1]) : 99;
    expect(near(seen[0], from?.end)).toBeLessThan(0.5);
    expect(near(seen[seen.length - 1], to?.end)).toBeLessThan(0.5);
    expect(track.cart?.state).toBe('away');
  });
});
