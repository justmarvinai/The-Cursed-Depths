import { describe, expect, it } from 'vitest';
import { ENTRANCE } from '../../src/content/realm.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { digging, openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';

const enter = (layer: number, level: number): World => {
  const it = openLevel(3, layer, level);
  return new World(3, it.map, it.field, newRun(3, false, it));
};
/** The same steps that the game takes for the player. */
const walk = (world: World, seconds: number): void => {
  for (let t = 0; t < seconds; t += STEP) {
    const { x, z } = world.player;
    const input = { ...idleInput(), aimX: x, aimZ: z + 3 };
    if (world.realm?.entrance.walks) input.moveZ = 0.85;
    world.step(input);
  }
};

describe('the way through a door', () => {
  it.each([
    [1, 2],
    [1, 5],
    [2, 8],
    [3, 9],
    [5, 10],
  ])('leads out of the dark into level %i.%i, and the door falls shut', (layer, level) => {
    const world = enter(layer, level);
    const { realm } = world;
    const back = realm?.data.back;
    if (!realm || !back) throw new Error('There is no door behind the hero');
    const begins = realm.snapshot(world);
    realm.comeIn(world, false);
    expect(world.player.z).toBeLessThan(back.z);
    walk(world, 0.2);
    // Whoever closes the page now does not wake up behind the door.
    expect(realm.snapshot(world)).toMatchObject({ x: begins.x, z: begins.z });
    expect(realm.near).toBeNull();
    walk(world, ENTRANCE.most);
    expect(world.player.z).toBeGreaterThan(back.z + ENTRANCE.ahead - 0.1);
    expect(realm.entrance.walks).toBe(false);
    expect(world.drainEvents().filter((e) => e.type === 'shutBehind')).toHaveLength(1);
    walk(world, ENTRANCE.shuts);
    expect(realm.entrance.open).toBe(0);
    expect(world.field.distance(back.x, back.z)).toBeLessThan(0.1);
  });

  it('does not lead down again at once when somebody comes back up', () => {
    const world = enter(1, 2);
    const { realm } = world;
    if (!realm?.door) throw new Error('There is no door');
    const { spot } = realm.door;
    realm.door.done = true;
    realm.door.since = 10;
    world.field.setClosed(spot.id, false);
    realm.comeIn(world, true);
    walk(world, 2);
    expect(world.player.z).toBeGreaterThan(spot.z + 2);
    expect(world.drainEvents().some((e) => e.type === 'descend')).toBe(false);
    // But of course the door still works.
    world.player.place(spot.x, spot.z - 0.2);
    walk(world, 0.1);
    expect(world.drainEvents().some((e) => e.type === 'descend')).toBe(true);
  });

  it('gives the same level whether it is dug at once or in small steps', () => {
    const work = digging(9, 2, 4);
    let steps = 0;
    let step = work.next();
    while (!step.done) {
      steps++;
      step = work.next();
    }
    expect(steps).toBeGreaterThan(5);
    const { map, realm } = openLevel(9, 2, 4);
    expect(step.value.map.props).toEqual(map.props);
    expect(step.value.realm).toEqual(realm);
  });
});
