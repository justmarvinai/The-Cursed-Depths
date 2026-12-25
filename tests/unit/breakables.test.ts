import { describe, expect, it } from 'vitest';
import { BREAKABLES, SPOILS } from '../../src/content/breakables.ts';
import { PROP_COLLIDERS } from '../../src/content/rooms/types.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { Breakables, type Brittle } from '../../src/sim/realm/breakables.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';
import { level } from './levelChecks.ts';

const first = level(1, 1, 5);
const open = (change: Partial<RunState> = {}, to = first): World => {
  const w = new World(5, to.map, to.field, { ...newRun(5, false, to), packs: {}, ...change });
  w.realm?.forsake();
  return w;
};
const brittle = (w: World): Breakables => {
  if (!w.realm) throw new Error('not in the mine');
  return w.realm.brittle;
};
const find = (w: World, kind: string, sure: (b: Brittle) => boolean = () => true): Brittle => {
  const b = brittle(w).list.find((x) => x.place.kind === kind && !x.broken && sure(x));
  if (!b) throw new Error(`there is no ${kind}`);
  return b;
};
/** Puts the hero next to a thing, on a side where there is room, and lets them look at it. */
function beside(w: World, { place, radius }: Brittle): { aimX: number; aimZ: number } {
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const [x, z] = [place.x + Math.sin(a) * (radius + 0.75), place.z + Math.cos(a) * (radius + 0.75)];
    if (w.field.distance(x, z) < 0.45) continue;
    w.player.place(x, z);
    return { aimX: place.x, aimZ: place.z };
  }
  throw new Error('nobody can stand here');
}
const smashes = (events: readonly SimEvent[]) =>
  events.filter((e): e is Extract<SimEvent, { type: 'smash' }> => e.type === 'smash');

describe('things that break', () => {
  it('a crate breaks with one blow and is no obstacle any more', () => {
    const w = open();
    const crate = find(w, 'crate', (b) => b.riders.length === 0);
    const aim = beside(w, crate);
    expect(w.field.distance(crate.place.x, crate.place.z)).toBeLessThan(0);
    press(w, { attack: true, ...aim });
    const seen = smashes(run(w, 0.5, aim));
    expect(seen.some((e) => e.prop === crate.prop && e.broken)).toBe(true);
    expect(w.field.distance(crate.place.x, crate.place.z)).toBeGreaterThan(0);
  });

  it('a stone needs a heavy blow, or three quick ones', () => {
    const w = open();
    const rock = find(w, 'rockA');
    const aim = beside(w, rock);
    press(w, { attack: true, ...aim });
    expect(smashes(run(w, 0.35, aim)).find((e) => e.prop === rock.prop)?.broken).toBe(false);
    expect(rock.broken).toBe(false);
    rock.tough = 3;
    run(w, 1.2, aim);
    beside(w, rock);
    press(w, { heavy: true, ...aim });
    run(w, 1.4, aim);
    expect(rock.broken).toBe(true);
  });

  it('explosions break everything around them', () => {
    const w = open();
    const rock = find(w, 'rockB');
    w.realm?.blast(w, rock.place.x, rock.place.z, 2);
    expect(rock.broken).toBe(true);
  });

  it('what is broken stays broken, also in a saved game, and is whole again in a new one', () => {
    const w = open();
    const barrel = find(w, 'barrel');
    const { x, z } = barrel.place;
    w.realm?.blast(w, x, z, 0.1);
    const saved = w.realm?.snapshot(w);
    const again = open(saved);
    expect(brittle(again).list.find((b) => b.prop === barrel.prop)?.broken).toBe(true);
    expect(again.field.distance(x, z)).toBeGreaterThan(0);
    const fresh = open();
    expect(find(fresh, 'barrel').prop).toBe(barrel.prop);
    expect(fresh.field.distance(x, z)).toBeLessThan(0);
  });

  it('after breaking and mending, the ground is exactly as before', () => {
    const w = open();
    const before = w.field.solid.slice();
    for (const b of brittle(w).list) w.field.setGone(b.place, true);
    for (const b of brittle(w).list) w.field.setGone(b.place, false);
    expect(w.field.solid).toEqual(before);
  });

  it('crates hold gold sometimes, equipment now and then, a potion rarely, and almost never a great weapon', () => {
    const count = { coins: 0, lootFell: 0, drop: 0, treasure: 0, all: 0 };
    for (let seed = 1; seed <= 6; seed++) {
      const to = level(1, 1 + (seed % 5), seed);
      const w = new World(seed, to.map, to.field, newRun(seed, false, to));
      for (const b of brittle(w).list) {
        if (b.kind.holds !== 'box') continue;
        w.drainEvents();
        w.realm?.blast(w, b.place.x, b.place.z, 0.01);
        const types = w.drainEvents().map((e) => e.type);
        count.all++;
        for (const t of ['coins', 'lootFell', 'drop', 'treasure'] as const) if (types.includes(t)) count[t]++;
      }
    }
    const { box } = SPOILS;
    expect(count.all).toBeGreaterThan(120);
    expect(count.coins / count.all).toBeGreaterThan(box.gold * 0.5);
    expect(count.coins).toBeGreaterThan(count.lootFell);
    expect(count.lootFell).toBeGreaterThan(0);
    expect(count.lootFell / count.all).toBeLessThan(0.14);
    expect(count.treasure).toBeLessThan(5);
  });

  it('nothing that carries a lamp breaks, and nothing in the hall of a boss', () => {
    for (const layer of [1, 2, 3, 4, 5]) {
      const to = level(layer, 10, 3);
      const list = new Breakables(new World(3, to.map, to.field, newRun(3, false, to)), to.map).list;
      const [boss] = to.realm.bosses;
      const [x0, z0, x1, z1] = boss.hall;
      for (const { place } of list) {
        const inside = place.x > x0 && place.x < x1 && place.z > z0 && place.z < z1;
        expect(inside, place.kind).toBe(false);
        expect(to.map.lights.some((l) => Math.hypot(l.x - place.x, l.z - place.z) < 0.7)).toBe(false);
      }
    }
  });

  it('every kind is solid or says how close a blade has to come', () => {
    for (const [kind, b] of Object.entries(BREAKABLES))
      expect(b.reach !== undefined || kind in PROP_COLLIDERS, kind).toBe(true);
  });
});
