import { describe, expect, it } from 'vitest';
import { readyFor } from '../../src/app/readyHero.ts';
import { newWorld, walk } from '../tools/heroes.ts';
import { deeper, Traveller } from '../tools/journey.ts';
import { Style } from '../tools/styles.ts';

describe('the whole way', () => {
  it('leads through the first levels of the mine, door by door', { timeout: 90_000 }, () => {
    const seen: string[] = [];
    const world = walk({
      ...{ name: 'knight', seed: 1, skill: 0.85, layer: 1, to: 3 },
      leave: (w) => void seen.push(`${w.realm?.level} ${w.realm?.goals.ready}`),
    });
    expect(seen).toEqual(['1 true', '2 true', '3 true']);
    // They look at everything, so nothing stays behind.
    expect(world.realm?.found).toHaveLength(3);
    expect(world.realm?.deaths).toBeLessThan(6);
  });

  it('leads past the Foreman into the ice', { timeout: 90_000 }, () => {
    const world = newWorld(1, 1, 10);
    readyFor(world, 10);
    // He is meant to be learned, so he may take a few tries.
    new Traveller(world, 0.85, 1, new Style('knight')).explore();
    const { realm } = world;
    expect(realm?.bosses[0].record).toMatchObject({ won: true, taken: true });
    expect(realm?.deaths).toBeLessThan(8);
    // The mine is not the end: its shaft leads down.
    expect(realm?.finished).toBe(false);
    expect(deeper(world).layer).toBe(2);
  });
});
