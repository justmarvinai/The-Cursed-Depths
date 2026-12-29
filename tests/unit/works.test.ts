import { describe, expect, it } from 'vitest';
import { SPILL } from '../../src/content/parts.ts';
import { WORK_USE } from '../../src/content/text/works.ts';
import { CRUMBLE, LEAP, SIEGE, STONE, WATER, WORK } from '../../src/content/works/numbers.ts';
import type { Basin, PartSpot, SiegeSpot, TaskSpot } from '../../src/content/works/types.ts';
import { hazardHit } from '../../src/sim/combat/hitSource.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { siegeBar } from '../../src/sim/works/siege.ts';
import type { Works } from '../../src/sim/works/works.ts';
import { STEP, type World } from '../../src/sim/world.ts';
import { hasHeight } from '../../src/ui/promptHeight.ts';
import { box, hall, put, tough } from './hall.ts';
import { plain, press, run, whoHas } from './helpers.ts';

const at = (w: World): [number, number] => [w.player.x, w.player.z];
const said = (events: readonly SimEvent[], part: string): string[] =>
  events.flatMap((e) => (e.type === 'work' && e.part === part ? [e.what] : []));
const on = (works: Works, id: string): boolean => works.part(id)?.on ?? false;

describe('What a machine waits for', () => {
  const w = hall({
    parts: [
      { kind: 'lever', id: 'a', x: 0, z: 0 },
      { kind: 'lever', id: 'b', x: 4, z: 0, on: true },
    ],
  });
  it('reads names, "not", "and" and "or"', () => {
    const { works } = w;
    expect(works.is('a')).toBe(false);
    expect(works.is('!a & b')).toBe(true);
    expect(works.is('a & b')).toBe(false);
    expect(works.is('a & b | !a')).toBe(true);
    expect(works.is(undefined)).toBe(false);
  });
  it('does not accept a name that nothing in the level has', () => {
    expect(() => w.works.is('c')).toThrow(/"c"/);
  });
});

describe('The task of a level', () => {
  const parts: PartSpot[] = [
    { kind: 'lever', id: 'a', x: -3, z: 0 },
    { kind: 'lever', id: 'b', x: 3, z: 0 },
  ];
  const tasks: TaskSpot[] = [{ id: 't', text: 'forge', x: 0, z: 0, when: 'a & b', of: ['a', 'b'] }];
  it('pays for each step once, and the last one brings scraps and cores', () => {
    const w = hall({ parts, tasks });
    const pull = (x: number): void => {
      put(w, x, 1.2);
      press(w, { interact: true });
      run(w, 0.5);
    };
    const { player: p } = w;
    const lying = (kind: string): number =>
      (w.realm?.coins ?? []).reduce((sum, c) => sum + (c.kind === kind ? c.amount : 0), 0);
    const rich = (): number => p.gold + lying('gold');
    const learnt = (): number => p.growth.charLevel * 1e4 + p.growth.xp;
    const cores = (): number => p.kit.cores + lying('core');
    const [gold, xp] = [rich(), learnt()];
    pull(-3);
    const [half, more] = [rich(), learnt()];
    expect(half).toBeGreaterThan(gold);
    expect(more).toBeGreaterThan(xp);
    // Off and on again brings nothing.
    pull(-3);
    pull(-3);
    expect(rich()).toBe(half);
    expect(learnt()).toBe(more);
    expect(cores()).toBe(0);
    pull(3);
    expect(rich()).toBeGreaterThan(half);
    expect(cores()).toBeGreaterThanOrEqual(SPILL.trial.cores);
    expect(p.kit.scraps + lying('scrap')).toBeGreaterThanOrEqual(SPILL.trial.scraps[0]);
  });
});

describe('Levers, plates and gates', () => {
  it('opens the way for a hero who pulls the lever', () => {
    const w = hall({
      parts: [
        { kind: 'lever', id: 'a', x: -3, z: 0 },
        { kind: 'gate', id: 'g', x: 2, z: 0, turn: 90, w: 12, when: 'a' },
      ],
    });
    put(w, -3, 1.2);
    run(w, 2, { moveX: 1 });
    expect(w.player.x).toBeLessThan(2);
    put(w, -3, 1.2);
    press(w, { interact: true });
    expect(on(w.works, 'a')).toBe(true);
    const events = run(w, WORK.gate + 0.2);
    expect(said(events, 'g')).toContain('opens');
    run(w, 2, { moveX: 1 });
    expect(w.player.x).toBeGreaterThan(4);
  });
  it('lets a lever spring back in time', () => {
    const w = hall({ parts: [{ kind: 'lever', id: 'a', x: 0, z: 0, back: 2 }] });
    put(w, 0, 1.2);
    press(w, { interact: true });
    run(w, 1.8);
    expect(on(w.works, 'a')).toBe(true);
    run(w, 0.5);
    expect(on(w.works, 'a')).toBe(false);
    expect(w.works.save()).toEqual([]);
  });
  it('presses a plate only under a foot, or under a stone', () => {
    const w = hall({
      parts: [
        { kind: 'plate', id: 'foot', x: -4, z: 0 },
        { kind: 'plate', id: 'heavy', x: 4, z: 0, stones: true },
        { kind: 'stone', id: 's', x: 4, z: 3 },
      ],
    });
    put(w, -4, 0);
    expect(on(w.works, 'foot')).toBe(true);
    put(w, 4, 0);
    expect(on(w.works, 'foot')).toBe(false);
    expect(on(w.works, 'heavy')).toBe(false);
    put(w, 4, 4.6);
    run(w, 1.8, { moveZ: -1 });
    expect(on(w.works, 'heavy')).toBe(true);
  });
});

describe('Heavy stones', () => {
  it('moves one step at a time and stops at a wall', () => {
    const w = hall({ parts: [{ kind: 'stone', id: 's', x: 16, z: 0 }] });
    const stone = w.works.stones[0];
    put(w, 14.6, 0);
    run(w, STONE.lean + STONE.time + 0.1, { moveX: 1 });
    expect(stone.x).toBeCloseTo(16 + STONE.step);
    run(w, 4, { moveX: 1 });
    expect(stone.x).toBeLessThan(20 - STONE.half * 0.9);
    expect(stone.x).toBeGreaterThan(17.4);
  });
  it('slides on ice until something is in its way', () => {
    const w = hall({
      parts: [
        { kind: 'stone', id: 's', x: -6, z: 0, slides: true },
        { kind: 'stone', id: 'stop', x: 6, z: 0, slides: true },
      ],
    });
    put(w, -7.4, 0);
    run(w, 3, { moveX: 1 });
    expect(w.works.stones[0].x).toBeCloseTo(4.5);
  });
  it('is back in its place when the hero falls before the riddle is solved', () => {
    const w = hall({ parts: [{ kind: 'stone', id: 's', x: 0, z: 0 }] });
    put(w, -1.4, 0);
    run(w, 1, { moveX: 1 });
    expect(w.works.stones[0].x).toBeGreaterThan(1);
    w.works.reset(w);
    expect(w.works.stones[0].x).toBe(0);
  });
});

describe('Jumps', () => {
  const pit = [box(0, 0, 1.5, 12)];
  it('turns a dash into a jump when a gap begins in front of the feet', () => {
    const w = hall({ chasm: pit });
    put(w, -2.3, 0);
    press(w, { moveX: 1, dash: true });
    expect(w.player.state).toBe('leap');
    let high = 0;
    for (let i = 0; i < 40; i++) {
      press(w, { moveX: 0 });
      high = Math.max(high, w.player.lift);
    }
    expect(high).toBeGreaterThan(LEAP.height * 0.8);
    expect(w.player.x).toBeGreaterThan(1.5);
    expect(w.player.health).toBe(1000);
  });
  it('stays a dash everywhere else', () => {
    const w = hall({ chasm: pit });
    put(w, -8, 0);
    press(w, { moveX: 1, dash: true });
    expect(w.player.state).toBe('dash');
    put(w, 0 - 2.3, 0);
    run(w, 2);
    press(w, { moveX: -1, dash: true });
    expect(w.player.state).toBe('dash');
  });
  it('carries over a row of slabs before they fall', () => {
    const w = hall({
      chasm: [box(0, 0, 4.6, 12)],
      parts: [-2, -1, 0, 1, 2].map(
        (k): PartSpot => ({
          ...{ kind: 'crumble', id: `s${k}`, x: k * 2.35, z: 0, w: 1, d: 1.6 },
        }),
      ),
    });
    put(w, -8, 0);
    const { player: p } = w;
    const events = Array.from({ length: 180 }, () =>
      run(w, STEP, { moveX: 1, dash: p.x > -5 && p.dashCooldown <= 0 && w.field.peril(p.x + 0.6, 0) > -0.3 }),
    ).flat();
    expect(events.some((e) => e.type === 'heroFalls')).toBe(false);
    expect(p.x).toBeGreaterThan(5);
  });
  it('lets whoever steps through the shadow go on before the slab falls', () => {
    const slab = (id: string, x: number): PartSpot => ({ kind: 'crumble', id, x, z: 0, w: 1.1, d: 1.1 });
    const w = hall({
      chasm: [box(0, 0, 6, 12)],
      parts: [slab('a', -4.2), slab('b', -1.4), slab('c', 1.4), slab('d', 4.2)],
    });
    plain(w, whoHas('hollow'), 'hollow');
    put(w, -7, 0);
    const events = Array.from({ length: 180 }, () =>
      run(w, STEP, { moveX: 1, dash: w.player.dashCooldown <= 0 && w.player.state === 'free' }),
    ).flat();
    expect(events.some((e) => e.type === 'heroFalls')).toBe(false);
    expect(w.player.x).toBeGreaterThan(6);
  });
  it('is not enough for a gap that is too wide', () => {
    const w = hall({ chasm: [box(0, 0, 4, 12)] });
    put(w, -4.6, 0);
    press(w, { moveX: 1, dash: true });
    const events = run(w, 3);
    expect(events.some((e) => e.type === 'heroFalls')).toBe(true);
    expect(w.player.x).toBeLessThan(-3.5);
  });
});

describe('Bridges and platforms', () => {
  it('carries only while the lever is on', () => {
    const w = hall({
      chasm: [box(0, 0, 4, 12)],
      parts: [
        { kind: 'lever', id: 'a', x: -8, z: 3 },
        { kind: 'bridge', id: 'b', x: 0, z: 0, w: 4.6, d: 1.4, when: 'a' },
      ],
    });
    put(w, -8, 1.8);
    expect(w.field.peril(0, 0)).toBeGreaterThan(0);
    press(w, { interact: true });
    run(w, WORK.bridge + 0.2);
    expect(w.field.peril(0, 0)).toBeLessThan(0);
    put(w, -6, 0);
    run(w, 2.4, { moveX: 1 });
    expect(w.player.x).toBeGreaterThan(5);
    expect(w.player.health).toBe(1000);
  });
  it('takes the hero along', () => {
    const w = hall({
      chasm: [box(0, 0, 8, 12)],
      parts: [
        {
          ...{ kind: 'mover', id: 'm', x: -7, z: 0, w: 1.5, d: 1.5, speed: 3, wait: 1 },
          path: [
            [-7, 0],
            [7, 0],
          ],
        },
      ],
    });
    put(w, -7, 0);
    run(w, 6.4);
    expect(at(w)[0]).toBeGreaterThan(5.5);
    expect(w.player.health).toBe(1000);
  });
  it('drops a loose slab after a moment and brings it back', () => {
    const w = hall({
      chasm: [box(0, 0, 3, 12)],
      parts: [{ kind: 'crumble', id: 'c', x: 0, z: 0, w: 1.2, d: 1.2 }],
    });
    put(w, 0, 0);
    expect(w.field.peril(0, 0)).toBeLessThan(0);
    const events = run(w, CRUMBLE.holds + 0.2);
    expect(said(events, 'c')).toEqual(expect.arrayContaining(['falls']));
    expect([...events, ...run(w, 0.4)].some((e) => e.type === 'heroFalls')).toBe(true);
    // Somebody who stands there again would only let it fall once more.
    put(w, -8, 0);
    run(w, CRUMBLE.gone + CRUMBLE.back + 0.6);
    expect(w.field.peril(0, 0)).toBeLessThan(0);
  });
  it('opens a trapdoor on its beat, with a warning', () => {
    const w = hall({
      chasm: [box(0, 0, 3, 12)],
      parts: [{ kind: 'hatch', id: 'h', x: 0, z: 0, w: 1.2, d: 1.2, beat: { every: 3 } }],
    });
    put(w, -8, 0);
    const events = said(run(w, 3), 'h');
    expect(events).toEqual(['shakes', 'opens', 'shuts']);
  });
  it('throws the hero over a wide gap', () => {
    const w = hall({
      chasm: [box(0, 0, 5, 12)],
      parts: [{ kind: 'pad', id: 'p', x: -7, z: 0, to: [7, 0] }],
    });
    put(w, -8, 0);
    run(w, 1.6, { moveX: 0.6 });
    expect(w.player.x).toBeGreaterThan(6);
    expect(w.player.health).toBe(1000);
  });
  it('pushes whoever stands in the wind', () => {
    const w = hall({
      parts: [{ kind: 'flow', id: 'f', x: 0, z: 0, w: 6, d: 6, turn: 90, style: 'wind', speed: 3 }],
    });
    put(w, 0, 0);
    run(w, 1.5);
    expect(w.player.x).toBeGreaterThan(2.5);
  });
});

describe('Traps', () => {
  it('warns before every blow', () => {
    const w = hall({
      parts: [
        { kind: 'dart', id: 'd', x: -10, z: 0, turn: 90, reach: 20, beat: { every: 3 } },
        { kind: 'crusher', id: 'c', x: 0, z: 6, w: 1.5, d: 1.5, beat: { every: 3 } },
        { kind: 'spikes', id: 's', x: 6, z: 6, w: 1.5, d: 1.5, beat: { every: 3 } },
      ],
    });
    put(w, 0, 0);
    const events = run(w, 5);
    for (const [id, blow] of [
      ['d', 'shoots'],
      ['c', 'lands'],
      ['s', 'lands'],
    ]) {
      const list = said(events, id);
      expect(list.indexOf('warns')).toBeGreaterThanOrEqual(0);
      expect(list.indexOf('warns')).toBeLessThan(list.indexOf(blow));
    }
  });
  it('hurts, but never kills a hero with half of their health', () => {
    for (const part of [
      { kind: 'crusher', id: 't', x: 0, z: 0, w: 1.5, d: 1.5, beat: { every: 4 } },
      { kind: 'spikes', id: 't', x: 0, z: 0, w: 1.5, d: 1.5, beat: { every: 4 } },
      { kind: 'blade', id: 't', x: 0, z: 0, turn: 90, reach: 3, beat: { every: 4 } },
      { kind: 'boulder', id: 't', x: -9, z: 0, to: [9, 0], beat: { every: 9, from: 8.5 } },
    ] as const) {
      const w = hall({ parts: [part] });
      tough(w, 100);
      put(w, 0, 0);
      let least = 100;
      for (let i = 0; i < 60 * 5.5; i++) {
        press(w, {});
        if (w.player.health < least) {
          expect(least - w.player.health, part.kind).toBeLessThan(35);
          least = w.player.health;
          w.player.x = 0;
          w.player.z = 0;
        }
      }
      expect(least, part.kind).toBeLessThan(100);
    }
  });
  it('is dead as soon as somebody has pulled its teeth', () => {
    const w = hall({
      parts: [
        { kind: 'lever', id: 'a', x: -9, z: 9, on: true },
        { kind: 'spikes', id: 's', x: 0, z: 0, w: 1.5, d: 1.5, beat: { every: 2 }, off: 'a' },
        { kind: 'blade', id: 'b', x: 0, z: 0, turn: 90, reach: 3, beat: { every: 3 }, off: 'a' },
      ],
    });
    put(w, 0, 0);
    run(w, 6);
    expect(w.player.health).toBe(1000);
  });
  it('strikes enemies as well', () => {
    const w = hall({
      parts: [{ kind: 'crusher', id: 'c', x: 5, z: 0, w: 2, d: 2, beat: { every: 2 } }],
    });
    put(w, -12, 0);
    const e = w.spawn('rat', 5, 0);
    e.enter('stagger');
    e.staggerFor = 99;
    run(w, 3);
    expect(e.health).toBeLessThan(e.maxHealth);
  });
});

describe('Riddles', () => {
  const bells: PartSpot[] = [0, 1, 2].map((i) => ({ kind: 'bell', id: `b${i}`, x: i * 4, z: 0, tone: i }));
  it('hears the right order and forgets after a wrong bell', () => {
    const w = hall({ parts: [...bells, { kind: 'order', id: 'o', x: 0, z: 5, of: ['b2', 'b0', 'b1'] }] });
    const ring = (i: number): void => {
      put(w, i * 4, 1.2);
      press(w, { interact: true });
      run(w, 0.7);
    };
    ring(2);
    ring(1);
    ring(0);
    ring(1);
    expect(on(w.works, 'o')).toBe(false);
    ring(2);
    ring(0);
    ring(1);
    expect(on(w.works, 'o')).toBe(true);
    expect(w.works.save()).toEqual(['o']);
  });
  it('turns a tile and its neighbours', () => {
    const w = hall({
      parts: [0, 1, 2].map((i) => ({
        ...{ kind: 'rune', id: `r${i}`, x: i * 2.4, z: 0, glyph: i },
        turns: [`r${i - 1}`, `r${i + 1}`].filter((id) => id !== 'r-1' && id !== 'r3'),
      })) as PartSpot[],
    });
    put(w, 2.4, 6);
    put(w, 2.4, 0);
    expect(w.works.is('r0 & r1 & r2')).toBe(true);
    put(w, 2.4, 6);
    put(w, 0, 0);
    expect(w.works.is('!r0 & !r1 & r2')).toBe(true);
  });
  it('knows the wrong tiles of a floor', () => {
    const w = hall({
      parts: [
        { kind: 'path', id: 'p', x: 0, z: 0, w: 3, d: 1, cols: 3, rows: 1, safe: [0, 2] },
        { kind: 'brood', id: 'q', x: 0, z: 8, when: 'p', kinds: ['rat'], budget: 3, radius: 2 },
      ],
    });
    put(w, -2, 0);
    expect(on(w.works, 'p')).toBe(false);
    put(w, 0, 0);
    expect(on(w.works, 'p')).toBe(true);
    run(w, 0.1);
    expect(w.enemies.length).toBeGreaterThan(0);
  });
  it('takes what an altar asks for', () => {
    const w = hall({
      parts: [
        { kind: 'relic', id: 'r1', x: -6, z: 0, look: 'heart' },
        { kind: 'relic', id: 'r2', x: 6, z: 0, look: 'heart' },
        { kind: 'altar', id: 'a', x: 0, z: 0, needs: ['r1', 'r2'] },
      ],
      tasks: [{ id: 't', x: 0, z: 0, text: 'way', when: 'a' }],
    });
    const use = (x: number): void => {
      put(w, x, 1.2);
      press(w, { interact: true });
      run(w, 0.1);
    };
    use(0);
    expect(w.works.save()).toEqual([]);
    use(-6);
    use(0);
    expect(w.works.save()).toEqual(['r1', 'a@1']);
    expect(w.realm?.goals.ready).toBe(false);
    use(6);
    use(0);
    expect(on(w.works, 'a')).toBe(true);
    expect(w.realm?.goals.ready).toBe(true);
  });
});

describe('Work that takes a while', () => {
  it('is only done by somebody who stays', () => {
    const w = hall({ parts: [{ kind: 'valve', id: 'v', x: 0, z: 0 }] });
    put(w, 0, 1.2);
    press(w, { interact: true });
    expect(w.player.state).toBe('labour');
    run(w, 0.6);
    run(w, 0.3, { moveX: -1 });
    expect(w.player.state).toBe('free');
    run(w, 1);
    expect(on(w.works, 'v')).toBe(false);
    put(w, 0, 1.2);
    press(w, { interact: true });
    run(w, WORK.valve + 0.1);
    expect(on(w.works, 'v')).toBe(true);
  });
  it('frees somebody with a blast', () => {
    const w = hall({ parts: [{ kind: 'captive', id: 'c', x: 0, z: 0, who: 0 }] });
    put(w, 6, 0);
    w.realm?.blast(w, 1, 0, 2);
    expect(on(w.works, 'c')).toBe(true);
  });
});

describe('Deep water', () => {
  const lake = (more: Partial<Basin> = {}): Basin => ({
    ...{ id: 'lake', shape: [box(0, 0, 8, 12)], depth: 3, slope: 1.2 },
    ...more,
  });
  it('is swum through, slower and without a weapon', () => {
    const w = hall({ basins: [lake()] });
    put(w, 0, 0);
    expect(w.player.swims).toBe(true);
    const events = run(w, 1, { attack: true, moveX: 1 });
    expect(events.some((e) => e.type === 'swing')).toBe(false);
    const wet = w.player.x;
    const dry = hall({});
    put(dry, 0, 0);
    run(dry, 1, { moveX: 1 });
    expect(wet).toBeGreaterThan(1.5);
    expect(wet).toBeLessThan(dry.player.x * (WATER.swim + 0.1));
  });
  it('runs off when the valve is open, and stays away', () => {
    const w = hall({
      parts: [{ kind: 'lever', id: 'v', x: -12, z: 0, keeps: true }],
      basins: [lake({ drained: 'v' })],
    });
    put(w, -12, 1.2);
    press(w, { interact: true });
    const events = run(w, WATER.drains + 0.5);
    expect(events.some((e) => e.type === 'drained')).toBe(true);
    expect(w.field.waterDepth(0, 0)).toBe(0);
    const later = hall({
      parts: [{ kind: 'lever', id: 'v', x: -12, z: 0, keeps: true }],
      basins: [lake({ drained: 'v' })],
      run: w.works.save(),
    });
    put(later, 0, 0);
    expect(later.player.swims).toBe(false);
  });
  it('takes the air of whoever dives, and gives it back', () => {
    const w = hall({ basins: [lake({ dives: [box(0, 0, 4, 12)] })] });
    put(w, 0, 0);
    expect(w.player.dives).toBe(true);
    run(w, WATER.air * 0.5);
    expect(w.player.air).toBeCloseTo(0.5, 1);
    expect(w.player.health).toBe(1000);
    run(w, WATER.air * 0.5 + 2);
    expect(w.player.health).toBeLessThan(1000);
    put(w, 6, 0);
    run(w, WATER.breath + 0.1);
    expect(w.player.air).toBe(1);
  });
  it('keeps enemies on firm ground', () => {
    const w = hall({ basins: [lake()] });
    put(w, 12, 0);
    const e = w.spawn('miner', -12, 0);
    run(w, 6);
    expect(e.x).toBeLessThan(-6);
  });
});

describe('Waves in a great hall', () => {
  const siege: SiegeSpot = {
    ...{ id: 'war', x: 0, z: 0, hall: [-20, -12, 20, 12], bars: [[-10, 0, 90]] },
    spawns: [
      [8, -8],
      [8, 8],
      [14, 0],
    ],
    waves: [
      { kinds: ['rat'], budget: 4, style: 'ring' },
      { kinds: ['rat'], budget: 5, style: 'rush' },
    ],
  };
  it('begins with the horn, locks the hall, and is over for good', () => {
    const w = hall({ siege, tasks: [{ id: 't', x: 0, z: 0, text: 'waves', when: 'siege' }] });
    put(w, 0, 1.2);
    expect(w.realm?.near?.use).toBe('work-horn');
    press(w, { interact: true });
    expect(w.realm?.threatened(w)).toBe(true);
    expect(w.field.isClosed(siegeBar('war', 0))).toBe(true);
    let waves = 0;
    for (let i = 0; i < 200 && w.works.siege?.phase !== 'won'; i++) {
      waves += run(w, 0.25).filter((e) => e.type === 'siege' && e.what === 'wave').length;
      w.player.health = 1000;
      for (const e of w.enemies) if (e.state !== 'dead') e.takeHit(w, 1e6, false, hazardHit(0), 0, 'hazard');
    }
    expect(waves).toBe(2);
    expect(w.works.siege?.phase).toBe('won');
    expect(w.field.isClosed(siegeBar('war', 0))).toBe(false);
    expect(w.works.save()).toEqual(['war']);
    expect(w.realm?.goals.ready).toBe(true);
  });
  it('goes on with the same wave after a fall', () => {
    const { waves } = siege;
    const w = hall({ siege: { ...siege, waves: [...waves, ...waves] } });
    put(w, 0, 1.2);
    press(w, { interact: true });
    for (let i = 0; i < 200 && (w.works.siege?.wave ?? 0) < 3; i++) {
      run(w, 0.25);
      w.player.health = 1000;
      for (const e of w.enemies) if (e.state !== 'dead') e.takeHit(w, 1e6, false, hazardHit(0), 0, 'hazard');
    }
    w.works.reset(w);
    expect(w.works.siege?.phase).toBe('wait');
    put(w, 0, 1.2);
    press(w, { interact: true });
    expect(w.works.siege?.wave).toBe(3);
  });
  it('only sends whoever was left of a wave', () => {
    const elite: SiegeSpot = {
      ...siege,
      waves: [{ kinds: ['miner', 'rat', 'guard'], budget: 9, style: 'ring', elite: true }],
    };
    const w = hall({ siege: elite });
    const alive = (): string[] =>
      w.enemies
        .filter((e) => e.state !== 'dead')
        .map((e) => `${e.def.kind} ${e.elite?.modifiers[0] ?? ''}`)
        .sort();
    const blow = (): void => {
      put(w, 0, 1.2);
      press(w, { interact: true });
      for (let i = 0; i < 24; i++) {
        run(w, 0.25);
        w.player.health = 1000;
      }
    };
    blow();
    const all = alive();
    expect(all.length).toBeGreaterThan(5);
    for (const e of w.enemies.slice(0, 3)) e.takeHit(w, 1e6, false, hazardHit(0), 0, 'hazard');
    const left = alive();
    w.works.reset(w);
    w.dismiss(() => true);
    run(w, 0.5);
    blow();
    expect(alive()).toEqual(left);
    expect(w.works.siege?.total).toBe(left.length);
  });
  it('opens the hall again after a fall', () => {
    const w = hall({ siege });
    put(w, 0, 1.2);
    press(w, { interact: true });
    run(w, SIEGE.intro + 1);
    expect(w.works.siege?.phase).toBe('fight');
    w.works.reset(w);
    expect(w.works.siege?.phase).toBe('wait');
    expect(w.field.isClosed(siegeBar('war', 0))).toBe(false);
  });
});

describe('The key above a machine', () => {
  it('has a height for everything that can be used, or it would stay in a corner of the screen', () => {
    for (const use of Object.keys(WORK_USE)) expect(hasHeight(use), use).toBe(true);
  });
});
