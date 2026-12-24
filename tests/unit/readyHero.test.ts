import { describe, expect, it } from 'vitest';
import { readyFor } from '../../src/app/readyHero.ts';
import { WORN_SLOTS } from '../../src/content/items/types.ts';
import { reductionOf } from '../../src/sim/items/stats.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';

const landing = openLevel(3, 2, 1);
const arrive = (depth: number): World => {
  const { map, field } = landing;
  const world = new World(3, map, field, newRun(3, false, landing));
  readyFor(world, depth);
  return world;
};

describe('equipment for testing', () => {
  it('makes a hero like one who walked through the mine', () => {
    const { player } = arrive(11);
    // Measured with eight travellers: level 10 to 11, 205 to 289 health, armour that holds off 36 to 51 %.
    expect(player.growth.charLevel).toBe(11);
    expect(player.maxHealth).toBeGreaterThan(170);
    expect(player.maxHealth).toBeLessThan(300);
    expect(reductionOf(player.stats, 11)).toBeGreaterThan(0.3);
    expect(player.health).toBe(player.maxHealth);
    for (const slot of WORN_SLOTS) expect(player.gear.worn[slot]).not.toBeNull();
  });

  it('is stronger in front of the Warden, and never takes a better piece away', () => {
    const early = arrive(11);
    const late = arrive(20);
    expect(late.player.growth.charLevel).toBe(16);
    expect(late.player.maxHealth).toBeGreaterThan(early.player.maxHealth);
    const { chest } = late.player.gear.worn;
    readyFor(late, 12);
    expect(late.player.gear.worn.chest).toBe(chest);
    expect(late.player.growth.charLevel).toBe(16);
  });
});
