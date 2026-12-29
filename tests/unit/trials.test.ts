import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import type { Room } from '../../src/content/courses/chamber.ts';
import { islands } from '../../src/content/courses/rooms/jumps.ts';
import { bells } from '../../src/content/courses/rooms/riddles.ts';
import { spikeHall } from '../../src/content/courses/rooms/traps.ts';
import { TRIAL } from '../../src/content/works/numbers.ts';
import type { TrialSpot } from '../../src/content/works/types.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { STEP, type World } from '../../src/sim/world.ts';
import { alone } from './courseHelpers.ts';
import { plain } from './helpers.ts';

const [MINE] = PLANS;
const trialsOf = (w: World): readonly TrialSpot[] => w.map.realm?.works?.trials ?? [];
const run = (w: World, seconds: number): void => {
  for (let t = 0; t < seconds; t += STEP) w.step(idleInput());
};

/** A hero with 100 health who has just come into this room, by the first or by the last door. */
function inside(room: Room, end: 0 | 1 = 0): { w: World; trial: TrialSpot } {
  const w = alone(MINE, 'mine', room, 4, 3);
  plain(w);
  w.player.stats.maxHealth = w.player.health = 100;
  const [trial] = trialsOf(w);
  w.player.place(...trial.ends[end]);
  run(w, 0.1);
  // One step further, and the room begins.
  const [x0, , x1] = trial.area;
  w.player.place(end === 0 ? x0 + 0.1 : x1 - 0.1, trial.ends[end][1]);
  run(w, 0.05);
  return { w, trial };
}

describe('Rooms full of traps and riddles begin anew', () => {
  const courses = PLANS.flatMap(({ layer, courses: own = {} }) =>
    Object.keys(own).map((level) => [layer, Number(level)] as const),
  );
  it.each(courses)('layer %i, level %i: every one of them has firm ground at both ends', (layer, level) => {
    for (const seed of [1, 2, 3, 4]) {
      const { realm, field } = openLevel(seed, layer, level);
      const trials = realm.works?.trials ?? [];
      // Where waves of enemies come, nothing else is asked.
      expect(trials.length > 0 || realm.works?.siege !== undefined).toBe(true);
      for (const { ends, area } of trials) {
        expect(area[2] - area[0]).toBeGreaterThan(10);
        for (const end of ends) {
          const at = { x: end[0], z: end[1] };
          field.resolve(at, PLAYER.radius);
          const { x, z } = at;
          expect(Math.hypot(x - end[0], z - end[1])).toBeLessThan(0.3);
          expect(field.distance(x, z)).toBeGreaterThan(PLAYER.radius - 0.02);
          expect(field.chasmDistance(x, z)).toBeLessThan(-0.75);
          expect(field.waterDepth(x, z)).toBeLessThan(0.3);
          // Outside of the room itself, or nobody could tell where they came in.
          expect(x < area[0] || x > area[2]).toBe(true);
        }
      }
      // No machine stands in a room that forgets it.
      for (const p of realm.works?.parts ?? []) {
        if (p.kind === 'ladder') continue;
        const homes = trials.filter(
          ({ area: [x0, z0, x1, z1] }) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1,
        );
        expect(homes.length).toBeLessThanOrEqual(1);
      }
    }
  });

  it('a fall leads back to the entrance and costs a little', () => {
    const { w, trial } = inside(islands);
    const { player: p } = w;
    p.fall(w);
    run(w, TRIAL.time.void + 0.1);
    expect([p.x, p.z]).toEqual([...trial.ends[0]]);
    expect(p.state).toBe('free');
    expect(p.health).toBe(100 - 100 * TRIAL.cost);
    expect(p.attempts).toBe(1);
  });

  it('whoever came from the other side goes back there', () => {
    const { w, trial } = inside(islands, 1);
    w.player.fall(w);
    run(w, TRIAL.time.void + 0.1);
    expect([w.player.x, w.player.z]).toEqual([...trial.ends[1]]);
  });

  it('a trap never has the last word', () => {
    const { w, trial } = inside(spikeHall);
    const { player: p } = w;
    p.takeHit(w, 500, 0, true, { trap: true });
    expect(p.state).toBe('fall');
    // Nobody can be hurt while everything becomes dark.
    expect(p.takeHit(w, 500, 0, true)).toBe(false);
    run(w, TRIAL.time.trap + 0.1);
    expect([p.x, p.z]).toEqual([...trial.ends[0]]);
    expect(p.health).toBe(100 * TRIAL.wakes);
    expect(w.realm?.deaths).toBe(0);
  });

  it('an enemy does, and so does a trap for whoever has only one life', () => {
    const { w } = inside(spikeHall);
    const thug = w.spawn('miner', w.player.x + 1.5, w.player.z);
    expect(w.realm?.threatened(w)).toBe(true);
    w.player.takeHit(w, 500, 0, true, { by: thug });
    expect(w.player.state).toBe('dead');

    const once = inside(spikeHall).w;
    if (once.realm) Object.assign(once.realm, { hard: true });
    once.player.takeHit(once, 500, 0, true, { trap: true });
    expect(once.player.state).toBe('dead');
  });

  it('a wrong answer costs nothing but the way', () => {
    const { w, trial } = inside(bells);
    const { player: p } = w;
    const order = w.map.realm?.works?.parts.find((o) => o.kind === 'order');
    if (order?.kind !== 'order') throw new Error('There is no tune');
    const wrong = w.works.bells.find((b) => b.id !== order.of[0]);
    if (!wrong) throw new Error('There is only one bell');
    w.works.heard(w, order.of[0]);
    w.works.heard(w, order.of[0] === order.of[1] ? order.of[0] : wrong.id);
    expect(p.fails).toBe('riddle');
    run(w, TRIAL.time.riddle + 0.1);
    expect([p.x, p.z]).toEqual([...trial.ends[0]]);
    expect(p.health).toBe(100);
  });

  it('outside of them everything is as it was', () => {
    const { w } = inside(spikeHall);
    const { back } = w.map.realm ?? {};
    if (!back) throw new Error('There is no door');
    w.player.place(back.x, back.z + 3);
    run(w, 0.1);
    expect(w.works.trials.here).toBeNull();
    w.player.takeHit(w, 500, 0, true, { trap: true });
    expect(w.player.state).toBe('dead');
  });
});
