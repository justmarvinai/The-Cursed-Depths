import { describe, expect, it } from 'vitest';
import { escorts } from '../../src/content/courses/course.ts';
import type { PackSpot } from '../../src/content/map.ts';
import { Pack } from '../../src/sim/realm/packs.ts';

const spot = (more: Partial<PackSpot>): PackSpot => ({
  ...{ id: 'p', x: 0, z: 0, radius: 4, budget: 12, kinds: ['miner', 'rat', 'guard', 'crawler'] },
  ...more,
});
const left = (p: Pack): number => p.survivors.length;
/** Somebody has beaten the last ones of a group. */
const beat = (p: Pack, n: number): void => p.restore(p.survivors.slice(0, -n));

describe('A group after a rest', () => {
  it('comes back when only a part of it was beaten', () => {
    const p = new Pack(spot({}), 1, 3, 7, 0);
    beat(p, 2);
    p.gather(7, 1);
    expect(left(p)).toBe(p.members.length);
  });

  it('comes back when somebody chose to rest, but not after a fall', () => {
    const p = new Pack(spot({}), 1, 3, 7, 0);
    beat(p, 99);
    expect(p.beaten).toBe(true);
    p.gather(7, 1, true);
    expect(left(p)).toBe(0);
    p.gather(7, 2);
    expect(left(p)).toBe(p.members.length);
    // Whoever left somebody standing meets all of them again.
    beat(p, 1);
    p.gather(7, 3, true);
    expect(left(p)).toBe(p.members.length);
  });

  it('is gone for good when it was small and all of it was beaten', () => {
    const p = new Pack(spot({ small: true }), 1, 3, 7, 0);
    beat(p, 99);
    p.gather(7, 1);
    expect(left(p)).toBeLessThan(p.members.length);
  });

  it.each([{ guard: true }, { champion: 'grettle' }, { beside: true }] as Partial<PackSpot>[])(
    'loses everybody who was beaten around a strong one: %o',
    (more) => {
      const p = new Pack(spot(more), 1, 3, 7, 0);
      const all = left(p);
      expect(all).toBeGreaterThan(3);
      beat(p, 2);
      p.gather(7, 1);
      expect(left(p)).toBe(all - 2);
      expect(p.strong).toBe(!more.beside);
      // A saved game finds the same ones, however often somebody has rested.
      const again = new Pack(spot(more), 1, 3, 7, 5);
      again.restore(p.survivors);
      const kinds = (q: Pack): string[] => q.survivors.map((i) => q.members[i].kind);
      expect(kinds(again)).toEqual(kinds(p));
    },
  );
});

describe('Around a strong one in a level with a task', () => {
  const room = (more: Partial<PackSpot>): PackSpot[] =>
    escorts([spot({ id: 'a', ...more }), spot({ id: 'b', small: true })]);

  it('everybody in the same room belongs to its fight', () => {
    const [strong, other] = room({ guard: true });
    expect(strong.beside).toBeUndefined();
    expect(other).toMatchObject({ id: 'b', small: true, beside: true });
    expect(room({}).some((p) => p.beside)).toBe(false);
  });

  it('whoever is beaten there stays beaten, one by one', () => {
    const gone = (where: PackSpot): number => {
      const p = new Pack(where, 1, 3, 7, 0);
      beat(p, 1);
      p.gather(7, 1, true);
      return p.members.length - left(p);
    };
    expect(gone(room({ champion: 'weaver' })[1])).toBe(1);
    expect(gone(room({})[1])).toBe(0);
  });
});
