import { describe, expect, it } from 'vitest';
import { TEXT } from '../../src/content/text/en.ts';
import { at, checkLevels, level } from './levelChecks.ts';

checkLevels(3);

describe('the lava chambers', () => {
  it('has a name for what waits behind the boss', () => {
    const [boss] = level(3, 10).realm.bosses;
    expect(TEXT.graveSeals[boss.id]).toBeTruthy();
    expect(TEXT.layers[3]).toBeTruthy();
    expect(TEXT.descent[3]).toBeTruthy();
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9])(
    'hangs jets on real walls in level %i, and nothing else into the lava',
    (n) => {
      const { map, field } = level(3, n);
      const { jets = [], geysers = [], slabs = [] } = map.traps ?? {};
      for (const [x, z] of jets) expect(Math.abs(field.wallDistance(x, z)), at(x, z)).toBeLessThan(0.35);
      for (const [x, z] of geysers) expect(field.dry(x, z), at(x, z)).toBeGreaterThan(0.3);
      for (const [x, z] of slabs) expect(field.lavaDistance(x, z), at(x, z)).toBeGreaterThan(0.2);
      for (const p of map.props)
        if (!/lavaAltar|lavaStatue/.test(p.kind) && (p.y ?? 0) < 0.6)
          expect(field.lavaDistance(p.x, p.z), `${p.kind} ${at(p.x, p.z)}`).toBeLessThan(0.1);
    },
  );

  it('has lava or fire in every level', () => {
    for (let n = 1; n < 10; n++) {
      const { lava = [], traps } = level(3, n).map;
      expect(
        lava.length + (traps?.jets?.length ?? 0) + (traps?.geysers?.length ?? 0),
        `${n}`,
      ).toBeGreaterThan(2);
    }
  });
});
