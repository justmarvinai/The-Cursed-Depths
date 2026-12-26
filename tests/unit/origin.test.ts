import { describe, expect, it } from 'vitest';
import type { Spot } from '../../src/content/map.ts';
import { SEAL_COUNT, STAGE } from '../../src/content/realm.ts';
import { CANDLE, WELL } from '../../src/content/tomb.ts';
import { UNQUIET } from '../../src/content/unquietOne.ts';
import { at, cavesOf, checkLevels, level } from './levelChecks.ts';

checkLevels(STAGE.tombs);
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Caves only: the other levels have machines instead. */
const CAVES = cavesOf(STAGE.tombs).filter((n) => n < 10);

describe('the tomb', () => {
  it('keeps the chamber empty but for the grave and its candles', () => {
    const { map, field, realm } = level(6, 1);
    const [tomb] = realm.bosses;
    // Below this place there is nothing.
    expect(realm.exit).toBeNull();
    const [x0, z0, x1, z1] = tomb.hall;
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const p of map.props) {
      const far = Math.hypot(p.x - cx, p.z - cz);
      if (far > 11.4 || p.kind === 'tombGrand' || (p.y ?? 0) > 0.6) continue;
      expect(['tombSlab', 'tombTablet'], `${p.kind} ${at(p.x, p.z)}`).toContain(p.kind);
    }
    expect(tomb.seats).toHaveLength(SEAL_COUNT);
    for (const [x, z] of tomb.seats ?? []) {
      expect(field.distance(x, z)).toBeGreaterThan(UNQUIET.ritual.radius);
      expect(Math.hypot(x - cx, z - cz)).toBeLessThan(UNQUIET.arena - 1);
    }
    const near = (map.traps?.candles ?? []).filter(
      ([x, z]) => Math.hypot(x - cx, z - cz) < UNQUIET.arena + 1,
    );
    expect(near).toHaveLength(8);
  });

  it.each(CAVES)('puts its dangers on firm, open ground in level %i, far enough apart to be fair', (n) => {
    const { map, field, realm } = level(STAGE.tombs, n);
    const { rifts = [], wells = [], candles = [], glooms = [] } = map.traps ?? {};
    const all: Spot[] = [...rifts, ...wells, ...candles].map(([x, z]) => [x, z]);
    expect(all.length).toBeGreaterThan(4);
    for (const [i, [x, z]] of all.entries()) {
      expect(field.distance(x, z), at(x, z)).toBeGreaterThan(0.3);
      expect(field.chasmDistance(x, z), at(x, z)).toBeLessThan(-0.4);
      for (const [ox, oz] of all.slice(i + 1))
        expect(Math.hypot(ox - x, oz - z), at(x, z)).toBeGreaterThan(1.8);
    }
    for (const c of realm.camps) {
      for (const [x, z] of rifts)
        expect(Math.hypot(c.x - x, c.z - z), `${c.id} ${at(x, z)}`).toBeGreaterThan(3.4);
      for (const [x, z] of wells)
        expect(Math.hypot(c.x - x, c.z - z), `${c.id} ${at(x, z)}`).toBeGreaterThan(WELL.radius + 1);
    }
    // Every way that the darkness takes leads past a candle.
    for (const g of glooms)
      expect(
        g.points.some(([x, z]) =>
          candles.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < g.radius + CANDLE.radius),
        ),
        at(...g.points[0]),
      ).toBe(true);
  });

  it.each(NUMBERS)('keeps solid things away from the void in level %i', (n) => {
    const { map, field } = level(STAGE.tombs, n);
    for (const p of map.props) {
      // Broken floors float above it, cloths and lamps hang from the ceiling.
      if (/tombFloat|workLamp/.test(p.kind) || (p.y ?? 0) > 0.6) continue;
      expect(field.chasmDistance(p.x, p.z), `${p.kind} ${at(p.x, p.z)}`).toBeLessThan(0.1);
    }
  });
});
