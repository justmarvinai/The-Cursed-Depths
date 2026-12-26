import { describe, expect, it } from 'vitest';
import type { Level } from '../../src/sim/realm/layers.ts';
import { openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { enter, follow } from './courseHelpers.ts';

/** The same level without anybody who fights. */
function calm(level: Level): Level {
  const { works } = level.realm;
  if (!works) throw new Error('This level has no machines');
  const realm = {
    ...level.realm,
    packs: [],
    sleepers: [],
    works: {
      ...works,
      siege: undefined,
      parts: works.parts.filter((p) => p.kind !== 'brood'),
      tasks: [],
      guide: works.guide?.filter((g) => !('unless' in g) || g.unless !== 'siege'),
    },
  };
  return { ...level, realm, map: { ...level.map, realm } };
}

const SEEDS = [1, 2, 3];
const all = PLANS.flatMap(({ layer, courses = {} }) =>
  Object.keys(courses).flatMap((level) => SEEDS.map((seed) => [layer, Number(level), seed] as const)),
);

describe('Levels with a way of their own', () => {
  it.each(all)('layer %i, level %i, seed %i can be done from door to door', (layer, level, seed) => {
    const made = openLevel(seed, layer, level);
    const { realm } = made;
    expect(realm.keepsakes).toHaveLength(1);
    expect(realm.door).not.toBeNull();
    expect(realm.packs.filter((p) => p.guard || p.champion)).not.toHaveLength(0);
    const walk = follow(enter(calm(made), seed), 900);
    expect(walk.why === '' || walk.time !== null ? '' : walk.why).toBe('');
    // Somebody who looks is never hurt by a machine that nobody could have seen.
    expect(walk.hurts.length).toBeLessThanOrEqual(2);
  });
});
