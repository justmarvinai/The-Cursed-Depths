import { describe, expect, it } from 'vitest';
import { tell } from '../../src/app/story.ts';
import { STANDING_CART } from '../../src/content/hazards.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { parkCarts } from '../../src/content/world/carts.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { passable } from '../../src/sim/realm/passable.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import type { StandingCart } from '../../src/sim/room/carts.ts';
import { openAshfold } from '../../src/sim/village/ashfold.ts';
import { World } from '../../src/sim/world.ts';
import { useUi } from '../../src/ui/store.ts';
import { dummy, press, run } from './helpers.ts';
import { enter, level, reach } from './levelChecks.ts';

type CartEvent = Extract<SimEvent, { type: 'cart' }>;
const phases = (events: SimEvent[]): CartEvent['phase'][] =>
  events.filter((e): e is CartEvent => e.type === 'cart').map((e) => e.phase);

/** An empty level, and the hero behind one of its carts. */
function stand(at: number, seed: number, which = 0, layer = 1): { w: World; cart: StandingCart } {
  const w = enter(level(layer, at, seed));
  for (const p of w.realm?.packs ?? []) p.restore([]);
  w.enemies.length = 0;
  const cart = w.carts.list[which];
  behind(w, cart);
  run(w, 0.1);
  return { w, cart };
}
function behind(w: World, cart: StandingCart, side = 1): void {
  w.player.place(cart.x - Math.sin(cart.angle) * 1.4 * side, cart.z - Math.cos(cart.angle) * 1.4 * side);
}

describe('mine carts that stand around', () => {
  it.each([1, 3, 9])('wait in the caves of level %i, where the hero can reach them', (at) => {
    for (const seed of [3, 7]) {
      const to = level(1, at, seed);
      const { carts } = enter(to);
      expect(carts.list.length).toBeGreaterThanOrEqual(2);
      const can = reach(to, to.map.start);
      for (const c of carts.list) {
        expect(can(c, 1.7), c.id).toBe(true);
        // Solid, even beside a door that remembers the ground around it.
        expect(to.field.distance(c.x, c.z), c.id).toBeLessThan(0);
      }
      expect(new Set(carts.list.map((c) => c.id)).size).toBe(carts.list.length);
    }
  });

  it('never throw away a level that old saved games know, even if they close every way', () => {
    // A new object, because the carts stay in its ground.
    const { map, realm, field } = openLevel(3, 2, 4);
    expect(map.start[0]).toBeCloseTo(33.49, 1);
    const before = field.solid.slice();
    let asked = 0;
    const none = parkCarts(map, realm, field, () => ++asked < 0);
    expect(asked).toBeGreaterThan(0);
    expect(none).toEqual([]);
    expect(field.solid).toEqual(before);
    expect(passable(field, realm, map)).toBe(true);
  });

  it('roll away from whoever pushes them, and run over the first in the way', () => {
    const { w, cart } = stand(3, 7);
    expect(w.realm?.near).toMatchObject({ use: 'cart', id: cart.id });
    const { angle } = w.carts.aim(cart, w.field, w.player.x, w.player.z);
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
    const e = dummy(w, 0, 0);
    e.x = e.px = cart.x + dx * 3.5;
    e.z = e.pz = cart.z + dz * 3.5;
    const before = e.health;
    const { health } = w.player;
    press(w, { interact: true });
    expect(w.player.state).toBe('push');
    const events = run(w, 6);
    expect(phases(events)).toEqual(['rolls', 'crashes']);
    expect(e.health).toBeLessThan(before - 40);
    // Never the one who pushed it.
    expect(w.player.health).toBe(health);
    expect((cart.x - (cart.place.x + dx)) * dx + (cart.z - (cart.place.z + dz)) * dz).toBeGreaterThan(3);
    expect(w.realm?.coins.length ?? 0).toBeGreaterThan(0);
    // Once is enough, and the way is free now.
    expect(w.field.distance(cart.place.x, cart.place.z)).toBeGreaterThan(0.5);
    w.player.place(cart.place.x, cart.place.z);
    run(w, 0.1);
    expect(w.realm?.near?.use).not.toBe('cart');
  });

  it('are sent off by a heavy blow and by explosions, but not by light blows', () => {
    const { w, cart } = stand(3, 7);
    const strike = (weight: 'light' | 'heavy'): boolean =>
      w.carts.strike(w, w.player.x, w.player.z, cart.angle, 2, -1, 1, weight, new Set());
    expect(strike('light')).toBe(true);
    expect(cart.state).toBe('stands');
    expect(strike('heavy')).toBe(true);
    expect(cart.state).toBe('rolls');
    const other = w.carts.list[1];
    w.realm?.blast(w, other.x + 1, other.z, 1.5);
    expect(other.state).toBe('rolls');
  });

  it('follow their rails into the dark chamber and break at its bars', () => {
    const { w, cart } = stand(9, 6);
    expect(cart.rails).not.toBeNull();
    const dens = w.map.tracks.flatMap((t) => t.dens ?? []).filter((d) => d !== null);
    const near = (): number => Math.min(...dens.map((d) => Math.hypot(d.x - cart.x, d.z - cart.z)));
    const ends: number[] = [];
    for (const side of [1, -1]) {
      const again = stand(9, 6);
      behind(again.w, again.cart, side);
      again.w.carts.shove(again.w, again.cart.id);
      expect(phases(run(again.w, 6))).toContain('crashes');
      cart.x = again.cart.x;
      cart.z = again.cart.z;
      ends.push(near());
    }
    expect(Math.min(...ends)).toBeLessThan(1.6);
  });

  it('always come to an end, whichever way they are pushed', () => {
    for (const layer of [1, 2])
      for (const side of [1, -1]) {
        const w = enter(level(layer, layer === 1 ? 9 : 4, 3));
        for (const c of w.carts.list) {
          behind(w, c, side);
          w.carts.shove(w, c.id);
        }
        run(w, 5);
        for (const c of w.carts.list) {
          expect(c.state).toBe('gone');
          expect(c.far).toBeLessThan(45);
          expect(w.field.wallDistance(c.x, c.z)).toBeGreaterThan(-0.3);
        }
      }
  });

  it('stay broken in a saved game, and the thing that was in them stays the same', () => {
    const to = level(1, 3, 7);
    const { w, cart } = stand(3, 7);
    w.carts.shove(w, cart.id);
    run(w, 4);
    const run1 = w.realm?.snapshot(w);
    expect(run1?.carts).toEqual([cart.id]);
    const again = new World(7, to.map, to.field, { ...newRun(7, false, to), ...run1 });
    expect(again.carts.list[0].state).toBe('gone');
    expect(again.carts.list[1].state).toBe('stands');
    expect(again.realm?.snapshot(again).carts).toEqual([cart.id]);
  });

  it('can only be searched in the village', () => {
    const { map, field } = openAshfold();
    const w = new World(1, map, field);
    const [cart] = w.carts.list;
    expect(cart.stuck).toBe(true);
    w.player.place(cart.x - 1.2, cart.z + 0.8);
    run(w, 0.1);
    expect(w.prologue?.near?.use).toBe('load');
    w.drainEvents();
    w.carts.use(w, cart.id);
    const events = w.drainEvents();
    expect(phases(events)).toEqual(['searched']);
    expect(cart.state).toBe('stands');
    // Whoever looks into it reads something.
    for (const e of events) tell(e, w);
    expect(useUi.getState().toast?.text).toBe(TEXT.lastLoad);
  });

  it('are strong, but no stronger than the ones that run on their own', () => {
    expect(STANDING_CART.top).toBeLessThan(13);
  });
});
