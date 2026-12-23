import { describe, expect, it } from 'vitest';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { ROUTE, Traveller } from '../tools/journey.ts';
import { Style } from '../tools/styles.ts';

describe('the whole way', () => {
  it('leads from the first fire through three seals and past the Foreman', { timeout: 90_000 }, () => {
    const { map, field } = openOldMine();
    const world = new World(1, map, field, newRun(1, false, 'camp-adit', map.start[0], map.start[1]));
    const style = new Style('sword');
    const traveller = new Traveller(world, 0.85, 1, style);
    for (const goal of ROUTE) {
      traveller.visit(goal);
      if (world.player.gold > 150) style.shop(world);
    }
    const { realm } = world;
    expect(realm?.finished).toBe(true);
    expect(realm?.sealsLeft).toBe(0);
    expect(realm?.visited.size).toBe(10);
    expect(realm?.bosses[0].record).toMatchObject({ won: true, taken: true });
    expect(realm?.deaths).toBeLessThan(8);
  });
});
