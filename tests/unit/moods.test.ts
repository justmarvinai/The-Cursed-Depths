import { describe, expect, it } from 'vitest';
import { ECHO, LEAP, STORM, TIDE } from '../../src/content/works/numbers.ts';
import type { PartSpot } from '../../src/content/works/types.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Echo, Storm, Tide } from '../../src/sim/works/moods.ts';
import type { World } from '../../src/sim/world.ts';
import { box, hall, put } from './hall.ts';
import { press, run } from './helpers.ts';

const said = (events: readonly SimEvent[]): string[] =>
  events.flatMap((e) => (e.type === 'work' ? [e.what] : []));

describe('A storm', () => {
  const parts: PartSpot[] = [
    { kind: 'storm', id: 's', x: 6, z: 0, w: 12, d: 11 },
    { kind: 'brazier', id: 'fire', x: 10, z: 0, lit: true },
    { kind: 'brazier', id: 'cold', x: 2, z: 6 },
  ];
  const start = (): World => hall({ parts });

  it('makes whoever stands in it cold, and freezes them in the end', () => {
    const w = start();
    put(w, -14, 0);
    run(w, 3);
    expect(w.player.chill.value).toBe(0);
    expect(said(put(w, 1, -4))).toContain('howls');
    run(w, 0.6 / STORM.cold);
    expect(w.player.chill.value).toBeGreaterThan(0.4);
    expect(w.player.chill.frozen).toBe(0);
    expect(w.player.health).toBe(1000);
    run(w, 0.6 / STORM.cold);
    expect(w.player.health).toBeLessThan(1000);
    // Somebody who has just frozen has time to walk on.
    expect(w.player.health).toBeGreaterThanOrEqual(1000 * (1 - STORM.bites) - 1);
  });

  it('cannot reach anybody near a burning fire', () => {
    const w = start();
    put(w, 1, -4);
    run(w, 0.5 / STORM.cold);
    const { value } = w.player.chill;
    put(w, 10, 1.6);
    run(w, 1);
    expect(w.player.chill.value).toBeLessThan(value * 0.5);
    run(w, 12);
    expect(w.player.chill.value).toBe(0);
    // A fire that nobody has lit warms nobody.
    put(w, 2, 7.4);
    run(w, 2);
    expect((w.works.part('s') as Storm).out).toBe(true);
    expect(w.player.chill.value).toBeGreaterThan(0.1);
  });
});

describe('A storm that is over', () => {
  it('never comes back once all its fires burn', () => {
    const [storm, ...fires]: PartSpot[] = [
      { kind: 'storm', id: 's', x: 6, z: 0, w: 12, d: 11, off: 'cold' },
      { kind: 'brazier', id: 'cold', x: 2, z: 6 },
    ];
    const w = hall({ parts: [storm, ...fires] });
    put(w, 2, 4.6);
    run(w, 1);
    expect(w.player.chill.value).toBeGreaterThan(0);
    press(w, { interact: true });
    expect(said(run(w, 1))).toContain('fades');
    put(w, 12, -6);
    run(w, 6);
    expect(w.player.chill.value).toBe(0);
  });
});

describe('Rising lava', () => {
  const parts: PartSpot[] = [
    { kind: 'tide', id: 't', x: -14, z: 0, to: [16, 0], half: 11, speed: 3, from: [-17, 0] },
  ];
  const tideOf = (w: World): Tide => w.works.part('t') as Tide;

  it('waits until somebody is in front of it, and gives them a moment', () => {
    const w = hall({ parts });
    put(w, -17, 0);
    run(w, 3);
    expect(tideOf(w).phase).toBe('waits');
    expect(said(put(w, -14 + TIDE.wakes + 0.5, 0))).toContain('comes');
    run(w, TIDE.grace - 0.2);
    expect(tideOf(w).front).toBe(0);
    run(w, 1);
    expect(tideOf(w).front).toBeGreaterThan(1);
    expect(w.player.health).toBe(1000);
  });

  it('is slower than a hero who runs, and ends at the other side', () => {
    const w = hall({ parts });
    put(w, -9, 0);
    const events = run(w, 6, { moveX: 1 });
    expect(said(events)).toContain('ends');
    expect(w.player.health).toBe(1000);
    expect(tideOf(w).on).toBe(true);
    expect(w.works.save()).toContain('t');
    run(w, 6);
    expect(tideOf(w).front).toBe(0);
    // It never comes back.
    put(w, -9, 0);
    run(w, 4);
    expect(tideOf(w).phase).toBe('over');
  });

  it('takes whoever stands still back to the start, and costs a part of the health but not all of it', () => {
    const w = hall({ parts });
    put(w, -9, 0);
    const events = run(w, TIDE.grace + 3);
    expect(said(events)).toContain('takes');
    run(w, 1.5);
    expect(w.player.x).toBeLessThan(-14);
    expect(w.player.health).toBeLessThan(1000 * 0.86);
    expect(w.player.health).toBeGreaterThan(1000 * 0.7);
    expect(tideOf(w).phase).toBe('waits');
    run(w, 3);
    // Whoever has come back stands behind it, in peace.
    expect(w.player.health).toBeGreaterThan(1000 * 0.7);
  });

  it('spares nobody on its way', () => {
    const w = hall({ parts });
    put(w, -9, 0);
    const enemy = w.spawn('miner', -11, 3);
    run(w, 5, { moveX: 1 });
    expect(enemy.state).toBe('dead');
  });
});

describe('An echo', () => {
  const parts: PartSpot[] = [
    { kind: 'echo', id: 'e', x: 0, z: 0, w: 14, d: 10, delay: 2 },
    { kind: 'plate', id: 'p', x: -4, z: 0 },
    { kind: 'gate', id: 'g', x: 8, z: 0, turn: 90, w: 12, when: 'p' },
  ];
  const echoOf = (w: World): Echo => w.works.part('e') as Echo;

  it('walks where the hero has walked, a little later', () => {
    const w = hall({ parts });
    put(w, -4, 4);
    run(w, 1.9, { moveX: 1 });
    expect(echoOf(w).on).toBe(false);
    const { x } = w.player;
    run(w, 2);
    expect(echoOf(w).on).toBe(true);
    // The hero has stood still since then, and it has nearly caught up.
    expect(Math.hypot(echoOf(w).x - x, echoOf(w).z - 4)).toBeLessThan(0.6);
  });

  it('presses a plate on which nobody stands any more', () => {
    const w = hall({ parts });
    put(w, -4, 0);
    run(w, 1);
    run(w, 0.9, { moveX: 1 });
    expect(w.works.part('p')?.on).toBe(false);
    run(w, 0.4);
    expect(w.works.part('p')?.on).toBe(true);
    expect(w.works.part('g')?.on).toBe(true);
  });

  it('hurts whoever waits for it, once, and never kills with one touch', () => {
    const w = hall({ parts });
    put(w, 2, 2);
    const events = run(w, 2 + ECHO.rest * 0.8);
    expect(said(events).filter((s) => s === 'touches')).toHaveLength(1);
    expect(w.player.health).toBe(1000 * (1 - ECHO.costs));
  });

  it('fades as soon as the hero leaves its hall', () => {
    const w = hall({ parts });
    put(w, 2, 2);
    run(w, 2.2);
    put(w, 16, 2);
    const events = run(w, 0.5);
    expect([echoOf(w).on, said(events).length]).toEqual([false, 0]);
    expect(echoOf(w).amount).toBeLessThan(0.4);
  });
});

describe('A wild river', () => {
  const river = (half = 2.2): World =>
    hall({ basins: [{ id: 'r', shape: [box(4, 0, half, 14)], depth: 2.3, slope: 1.3, rapid: true }] });

  it('carries nobody who swims', () => {
    const w = river();
    put(w, 0, 0);
    // At the bank the feet stop for a moment.
    run(w, 0.6, { moveX: 1 });
    expect(w.player.swims).toBe(false);
    const events = run(w, 1.5, { moveX: 1 });
    expect(events.some((e) => e.type === 'heroFalls')).toBe(true);
    run(w, 1);
    expect(w.player.x).toBeLessThan(2.6);
    expect(w.player.state).toBe('free');
  });

  it('can be jumped over where it is narrow', () => {
    const w = river(1.6);
    put(w, 1.9, 0);
    press(w, { moveX: 1, dash: true });
    expect(w.player.state).toBe('leap');
    run(w, LEAP.time + 0.3);
    expect(w.player.x).toBeGreaterThan(4.4);
    expect(w.field.chasmDistance(w.player.x, w.player.z)).toBeLessThan(0);
    expect(w.player.health).toBe(1000);
  });
});
