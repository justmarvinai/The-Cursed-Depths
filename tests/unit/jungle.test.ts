import { describe, expect, it } from 'vitest';
import { STAGE } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { at, cavesOf, checkLevels, doors, level, reach } from './levelChecks.ts';

checkLevels(STAGE.jungle);
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Caves only: the other levels have machines instead. */
const CAVES = cavesOf(STAGE.jungle).filter((n) => n < 10);

describe('the enchanted jungle', () => {
  it('has a name for what waits behind the boss', () => {
    const [boss] = level(STAGE.jungle, 10).realm.bosses;
    expect(TEXT.graveSeals[boss.id]).toBeTruthy();
    expect(TEXT.layers[4]).toBeTruthy();
    expect(TEXT.descent[4]).toBeTruthy();
  });

  it('keeps the clearing of the Root free, and what lies behind it closed', () => {
    const den = level(STAGE.jungle, 10);
    const { map, realm } = den;
    doors(den, true);
    const [root] = realm.bosses;
    const [ex, ez] = realm.exit ?? [0, 0];
    expect(reach(den, map.start)({ x: root.x, z: root.z + 6 }, 2)).toBe(true);
    expect(reach(den, [root.x, root.z + 6])({ x: ex, z: ez }, 2)).toBe(false);
    // Nothing stands in the clearing but the tree. Moss lies flat.
    for (const p of map.props) {
      const far = Math.hypot(p.x - root.x, p.z - root.z);
      if (far < 11.4) expect(p.kind, at(p.x, p.z)).toBe('jungleMoss');
    }
  });

  it.each(CAVES)('plants its dangers on dry, open ground in level %i, far enough apart to be fair', (n) => {
    const { map, field, realm } = level(STAGE.jungle, n);
    const { vines = [], snappers = [], puffs = [], dewcups = [] } = map.traps ?? {};
    const all = [...vines, ...snappers, ...puffs, ...dewcups];
    expect(all.length).toBeGreaterThan(5);
    for (const [i, [x, z]] of all.entries()) {
      expect(field.distance(x, z), at(x, z)).toBeGreaterThan(0.3);
      expect(field.bogDistance(x, z), at(x, z)).toBeLessThan(0);
      expect(field.pondDistance(x, z), at(x, z)).toBeLessThan(0);
      for (const [ox, oz] of all.slice(i + 1))
        expect(Math.hypot(ox - x, oz - z), at(x, z)).toBeGreaterThan(1.6);
    }
    for (const c of realm.camps)
      for (const [x, z] of [...vines, ...snappers, ...puffs])
        expect(Math.hypot(c.x - x, c.z - z), `${c.id} ${at(x, z)}`).toBeGreaterThan(3.4);
  });

  it.each(NUMBERS)('keeps solid things out of the water in level %i', (n) => {
    const { map, field } = level(STAGE.jungle, n);
    for (const p of map.props) {
      // Leaves swim, and curtains of vines hang above it.
      if (/junglePads|jungleVines/.test(p.kind) || (p.y ?? 0) > 0.6) continue;
      expect(field.bogDistance(p.x, p.z), `${p.kind} ${at(p.x, p.z)}`).toBeLessThan(0.1);
      expect(field.pondDistance(p.x, p.z), `${p.kind} ${at(p.x, p.z)}`).toBeLessThan(0.1);
    }
  });

  it.each(CAVES)('has clear water against the poison in level %i', (n) => {
    const { map } = level(STAGE.jungle, n);
    expect((map.traps?.dewcups?.length ?? 0) + (map.ponds?.length ?? 0)).toBeGreaterThan(1);
  });
});
