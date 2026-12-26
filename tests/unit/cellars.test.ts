import { describe, expect, it } from 'vitest';
import { openLevel } from '../../src/sim/realm/layers.ts';
import type { World } from '../../src/sim/world.ts';
import { enter } from './courseHelpers.ts';
import { press, run } from './helpers.ts';

/** The first game in which a ladder stands in this level. */
function dig(layer: number, level: number): { world: World; seed: number } {
  for (let seed = 1; seed < 12; seed++) {
    const made = openLevel(seed, layer, level);
    if (!made.realm.works?.parts.some((p) => p.kind === 'ladder')) continue;
    return {
      world: enter(
        {
          ...made,
          realm: { ...made.realm, packs: [] },
          map: { ...made.map, realm: { ...made.realm, packs: [] } },
        },
        seed,
      ),
      seed,
    };
  }
  throw new Error('no ladder in eleven games');
}

describe('The cellar below a ladder', () => {
  it.each([
    [1, 4],
    [2, 3],
    [3, 2],
    [4, 4],
    [5, 7],
  ])('layer %i, level %i: down, to the chest, and up again', (layer, level) => {
    const { world: w } = dig(layer, level);
    const [down, up] = w.works.parts.filter((p) => p.spot.kind === 'ladder');
    const chest = w.realm?.chests.find((c) => c.spot.id.endsWith('cellar'));
    expect(chest).toBeDefined();
    if (!chest) return;
    const p = w.player;
    const { x: cx, z: cz } = chest.spot;
    const use = (x: number, z: number): void => {
      run(w, 0.3);
      expect(w.realm?.near).not.toBeNull();
      press(w, { interact: true });
      run(w, 1.6);
      expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(2.6);
      expect(p.state).toBe('free');
      expect(w.field.dry(p.x, p.z)).toBeGreaterThan(0.4);
    };
    p.place(down.x - 1, down.z);
    use(up.x, up.z);
    // Straight to the chest, on foot.
    for (let t = 0; t < 8 && Math.hypot(cx - p.x, cz - p.z) > 1.3; t++) {
      const l = Math.hypot(cx - p.x, cz - p.z);
      run(w, 0.25, { moveX: (cx - p.x) / l, moveZ: (cz - p.z) / l });
    }
    run(w, 0.2);
    press(w, { interact: true });
    run(w, 0.5);
    expect(chest.done).toBe(true);
    p.place(up.x + 1, up.z);
    use(down.x, down.z);
  });
});
