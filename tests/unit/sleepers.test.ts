import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/content/enemies.ts';
import { HIDINGS, SLEEPER } from '../../src/content/sleepers.ts';
import { doorFireOf } from '../../src/content/world/doorFire.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { press, run } from './helpers.ts';
import { cavesOf } from './levelChecks.ts';

function enter(layer = 1, level = 3, seed = 1): World {
  const to = openLevel(seed, layer, level);
  const w = new World(seed, to.map, to.field, newRun(seed, false, to));
  w.cheats.godMode = true;
  return w;
}
const sleepers = (w: World) => w.realm?.sleepers ?? [];
/** One that stands alone enough for a test, and free ground next to it. */
function visit(w: World, away: number): { i: number; x: number; z: number } {
  for (const [i, s] of sleepers(w).entries())
    for (let a = 0; a < 6.28; a += 0.2) {
      const [x, z] = [s.spot.x + Math.sin(a) * away, s.spot.z + Math.cos(a) * away];
      if (
        w.field.dry(x, z) < 0.6 ||
        !w.field.lineClear(x, z, s.spot.x + Math.sin(a) * 1.4, s.spot.z + Math.cos(a) * 1.4, 0.3)
      )
        continue;
      return { i, x, z };
    }
  throw new Error('nobody can be reached');
}
const empty = (w: World): void => {
  for (const p of w.realm?.packs ?? []) p.members = [];
  w.enemies.length = 0;
};

describe('those who sleep in graves and statues', () => {
  it.each([1, 2, 3, 4, 5])(
    'wait in every level of layer %i, away from fires and traders',
    { timeout: 40_000 },
    (layer) => {
      for (let level = 1; level < 10; level += 2) {
        const { realm, map, field } = openLevel(2, layer, level);
        // Those who guard a hidden room come on top.
        const guards = realm.sleepers.filter((s) =>
          realm.hollows.some(({ room }) => Math.hypot(room.x - s.x, room.z - s.z) < room.r),
        );
        expect([0, 2]).toContain(guards.length);
        const usual = realm.sleepers.length - guards.length;
        // The special levels have enough other things that nobody expects.
        const least = cavesOf(layer).includes(level) ? SLEEPER.count(level) - 1 : SLEEPER.count(level) / 2;
        expect(usual).toBeGreaterThanOrEqual(Math.floor(least));
        expect(usual).toBeLessThanOrEqual(SLEEPER.count(level));
        for (const s of realm.sleepers) {
          expect(HIDINGS[s.model]?.kinds).toContain(s.kind);
          expect(ENEMIES[s.kind]).toBeDefined();
          // Somebody may lie in wait on the way to the door. Once its fire burns, nobody gets up there any more.
          const camps = realm.camps.filter((c) => c.id !== doorFireOf(layer, level));
          // Guards of a hidden room have a wall between them and the fire.
          for (const c of [...camps, ...realm.traders, { x: map.start[0], z: map.start[1] }])
            expect(Math.hypot(c.x - s.x, c.z - s.z)).toBeGreaterThan(guards.includes(s) ? 9 : SLEEPER.calm);
          if (!guards.includes(s)) expect(field.wallDistance(s.x, s.z)).toBeGreaterThan(-0.2);
        }
        expect(new Set(realm.sleepers.map((s) => s.id)).size).toBe(realm.sleepers.length);
      }
    },
  );

  it('are not in the halls of the bosses', () => {
    expect(openLevel(1, 1, 10).realm.sleepers).toEqual([]);
  });

  it('sleep until the hero comes close, warn, and then climb out', () => {
    const w = enter();
    const far = visit(w, 8);
    empty(w);
    w.player.place(far.x, far.z);
    const early = run(w, 3).filter((e) => e.type === 'sleeper' && e.phase !== 'murmurs');
    expect(early).toEqual([]);
    const near = visit(w, 2.4);
    const s = sleepers(w)[near.i];
    expect(w.field.isClosed(s.spot.id)).toBe(true);
    empty(w);
    w.player.place(near.x, near.z);
    const first = run(w, 0.1);
    expect(first.some((e) => e.type === 'sleeper' && e.phase === 'stirs' && e.sleeper === s.spot.id)).toBe(
      true,
    );
    expect(w.enemies).toHaveLength(0);
    run(w, SLEEPER.warns + 0.1);
    expect(s.phase).toBe('open');
    expect(s.body?.def.kind).toBe(s.spot.kind);
    expect(w.field.isClosed(s.spot.id)).toBe(false);
    run(w, 3);
    expect(s.body?.engaged).toBe(true);
  });

  it('wake their neighbours, one after the other', () => {
    const w = enter(1, 5);
    const near = visit(w, 2.2);
    const s = sleepers(w)[near.i];
    const o = sleepers(w).find((k) => k !== s);
    if (!o) throw new Error('only one');
    // Put the other one right next to it.
    Object.assign(o.spot, { x: s.spot.x + 3, z: s.spot.z + 3 });
    empty(w);
    w.player.place(near.x, near.z);
    run(w, 0.1);
    expect([s.phase, o.phase]).toEqual(['stirs', 'sleeps']);
    run(w, SLEEPER.gap * 3);
    expect(o.phase).not.toBe('sleeps');
  });

  it('a heavy blow breaks the shell, and whoever is in it reels', () => {
    const w = enter(5, 3);
    const near = visit(w, 1.7);
    const s = sleepers(w)[near.i];
    empty(w);
    w.player.place(near.x, near.z);
    const aim = { aimX: s.spot.x, aimZ: s.spot.z };
    press(w, { heavy: true, ...aim });
    const events = [...w.drainEvents(), ...run(w, 0.8, aim)];
    expect(events.some((e) => e.type === 'sleeper' && e.phase === 'opens')).toBe(true);
    expect(s.body?.state).toBe('stagger');
  });

  it('stay beaten, and their shell stays broken', () => {
    const w = enter();
    const near = visit(w, 2);
    const s = sleepers(w)[near.i];
    empty(w);
    w.player.place(near.x, near.z);
    run(w, SLEEPER.warns + 1.5);
    if (s.body) s.body.health = 0.5;
    s.body?.takeHit(w, 50, false, { weight: 'heavy', poise: 99, knockback: 0, guardBreak: true }, 0);
    run(w, 0.2);
    expect(s.alive).toBe(false);
    const saved = w.realm?.snapshot(w);
    expect(saved?.risen).toEqual([s.spot.id]);
    const to = openLevel(1, 1, 3);
    const again = new World(1, to.map, to.field, saved);
    const same = sleepers(again)[near.i];
    expect([same.phase, same.alive]).toEqual(['open', false]);
    expect(again.field.isClosed(s.spot.id)).toBe(false);
    run(again, 2);
    expect(same.body).toBeNull();
  });

  it('come back to their broken shell when the hero only ran away', () => {
    const w = enter();
    const near = visit(w, 2);
    const s = sleepers(w)[near.i];
    empty(w);
    w.player.place(near.x, near.z);
    run(w, SLEEPER.warns + 1);
    s.rest();
    w.enemies.length = 0;
    run(w, 0.02);
    expect(s.body?.state).toBe('idle');
    expect(s.phase).toBe('open');
  });
});
