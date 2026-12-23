import { describe, expect, it } from 'vitest';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { ROUTE, Traveller } from '../tools/journey.ts';

describe('the whole way', () => {
  it('leads from the first fire through three seals down to the shaft', { timeout: 90_000 }, () => {
    const { map, field } = openOldMine();
    const world = new World(1, map, field, newRun(1, false, 'camp-adit', map.start[0], map.start[1]));
    const traveller = new Traveller(world, 0.85, 1);
    for (const goal of ROUTE) traveller.visit(goal);
    const { realm } = world;
    expect(realm?.finished).toBe(true);
    expect(realm?.sealsLeft).toBe(0);
    expect(realm?.visited.size).toBe(9);
    expect(realm?.deaths).toBeLessThan(8);
    expect(world.player.gold).toBeGreaterThan(400);
  });
});
