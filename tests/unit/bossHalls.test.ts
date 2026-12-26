import { describe, expect, it } from 'vitest';
import { reachable } from '../../src/content/levels/site.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';

/** Seconds that nobody can stand anywhere without being hurt, and what is still in the air from the last place. */
const PATIENCE = 25;
const OLD = 1.5;

/** Everywhere in a closed hall where somebody can stand: the hall itself, and the way in up to the bars. */
function places(w: World, { spot }: BossFight): [number, number][] {
  const [x0, z0, x1, z1] = spot.hall;
  const [bx, bz] = spot.bars[0];
  const can = reachable(w.field, w.map?.bounds ?? [0, 0, 0, 0], [w.player.x, w.player.z], [], [], 0.45, true);
  const out: [number, number][] = [];
  const add = (x: number, z: number): void => {
    if (can(x, z) && w.field.dry(x, z) > 0.35) out.push([x, z]);
  };
  for (let z = z0; z < z1 - 1; z += 3.3) for (let x = x0; x < x1; x += 3.3) add(x, z);
  for (let z = z1 - 1; z < bz - 0.4; z += 0.8) for (const side of [-1.6, 0, 1.6]) add(bx + side, z);
  return out;
}

// Feedback after 0.11.2: at the entrance of the Flame Colossus nothing could ever hit the hero.
describe('the halls of the bosses', () => {
  it.each([
    [1, 10],
    [2, 10],
    [3, 10],
    [4, 10],
    [5, 10],
    [6, 1],
  ])('layer %i has no place where nothing ever hits', (layer, level) => {
    const to = openLevel(1, layer, level);
    const w = new World(1, to.map, to.field, newRun(1, false, to));
    const fight = w.realm?.bosses[0];
    if (!fight) throw new Error('no boss');
    const p = w.player;
    const [x0, , x1, z1] = fight.spot.hall;
    /** One moment, for a hero and a boss who never fall. */
    const stand = (x: number, z: number): boolean => {
      p.health = 1e9;
      if (fight.body) fight.body.health = fight.body.maxHealth * 0.99;
      p.place(x, z);
      w.step(idleInput());
      return w.drainEvents().some((e) => ['playerHurt', 'scorch', 'gnaw'].includes(e.type));
    };
    for (let i = 0; i < 10 / STEP && fight.phase !== 'fight'; i++) stand((x0 + x1) / 2, z1 - 1.2);
    expect(fight.phase).toBe('fight');
    const all = places(w, fight);
    expect(all.length).toBeGreaterThan(20);
    for (const [x, z] of all) {
      let hurt = false;
      for (let t = 0; t < PATIENCE && !hurt; t += STEP) hurt = stand(x, z) && t > OLD;
      expect(hurt, `${x.toFixed(1)}/${z.toFixed(1)}`).toBe(true);
    }
  });
});
