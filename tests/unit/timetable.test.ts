import { describe, expect, it } from 'vitest';
import { lifts } from '../../src/content/courses/rooms/jumps.ts';
import type { Spot } from '../../src/content/map.ts';
import { STAGE } from '../../src/content/realm.ts';
import { PLANS } from '../../src/sim/realm/layers.ts';
import { Mover } from '../../src/sim/works/machines.ts';
import { Timetable } from '../../src/sim/works/timetable.ts';
import { STEP } from '../../src/sim/world.ts';
import { alone } from './courseHelpers.ts';

describe('A platform that goes back and forth', () => {
  const table = new Timetable({
    path: [
      [0, 0],
      [10, 0],
    ],
    speed: 4,
    wait: 1,
  });
  const at = (t: number): number => {
    const out = { x: 0, z: 0 };
    table.at(t, out);
    return out.x;
  };

  it('starts softly, waits at both ends and never jumps', () => {
    expect(at(0)).toBe(0);
    let [last, most] = [0, 0];
    for (let t = STEP; t < table.round * 2; t += STEP) {
      most = Math.max(most, Math.abs(at(t) - last) / STEP);
      last = at(t);
    }
    expect(most).toBeGreaterThan(3.9);
    expect(most).toBeLessThan(4.01);
    expect(at(0.1)).toBeLessThan(0.4 * 0.5);
    const half = table.round / 2;
    expect(at(half - 0.9)).toBe(10);
    expect(at(half - 0.1)).toBe(10);
    expect(at(half + 0.1)).toBeLessThan(10);
    expect(at(table.round * 200 + 1.3)).toBeCloseTo(at(1.3), 6);
  });

  // Level 5.5 of a real game. Added up step by step, these two were seven metres apart after eleven minutes.
  it('still meets the next one after an hour in the level', () => {
    const speed = 4.3625;
    const lift = (path: readonly [Spot, Spot]): Mover => {
      const length = Math.hypot(path[1][0] - path[0][0], path[1][1] - path[0][1]);
      const [x, z] = path[0];
      return new Mover({
        ...{ kind: 'mover', id: 'lift', x, z, w: 1.36, d: 1.36, path, speed },
        wait: 0.75 + (10 - length) / speed,
      });
    };
    const w = alone(PLANS[STAGE.tombs - 1], 'tomb', lifts, 5, 1);
    const pair = [
      lift([
        [96, 70.4],
        [104.9, 70.4],
      ]),
      lift([
        [108, 78.7],
        [108, 68.7],
      ]),
    ];
    const [a, b] = pair;
    /** How near they come to each other within the next seconds. */
    const nearest = (seconds: number): number => {
      let near = 99;
      for (let t = 0; t < seconds; t += STEP) {
        for (const m of pair) m.step(w, w.works, STEP);
        near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z));
      }
      return near;
    };
    const first = nearest(10);
    expect(first).toBeLessThan(3.6);
    let worst = 0;
    for (let i = 0; i < 360; i++) worst = Math.max(worst, nearest(10));
    expect(worst).toBeCloseTo(first, 1);
  });
});
