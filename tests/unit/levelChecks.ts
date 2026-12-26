import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { CHAMPIONS } from '../../src/content/champions.ts';
import { CORRUPTED, ENEMIES, type EnemyKind, kindsOf } from '../../src/content/enemies.ts';
import { LAVA } from '../../src/content/fire.ts';
import { LEVEL, LEVELS } from '../../src/content/levels/numbers.ts';
import type { Spot } from '../../src/content/map.ts';
import { ORE } from '../../src/content/ores.ts';
import { errandsOf } from '../../src/content/quests/deal.ts';
import { QUEST } from '../../src/content/quests/rules.ts';
import { CAMP, DOOR, EXIT_REACH, KEEPSAKE, LEVER } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { doorFireOf } from '../../src/content/world/doorFire.ts';
import { barId } from '../../src/sim/realm/ambush.ts';
import { bossBar } from '../../src/sim/realm/bossFight.ts';
import { type Level, openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';

const STEP = 0.4;

/** Every spot the hero can walk to from here. With `leaps` lava, poison and the void do not count. */
export function reach(
  { map, field }: Level,
  [sx, sz]: Spot,
  leaps = false,
): (spot: { x: number; z: number }, near?: number) => boolean {
  const cols = Math.round(map.bounds[2] / STEP) + 1;
  const rows = Math.round(map.bounds[3] / STEP) + 1;
  const seen = new Uint8Array(cols * rows);
  const start = Math.round(sz / STEP) * cols + Math.round(sx / STEP);
  const queue = [start];
  seen[start] = 1;
  for (let i = queue.pop(); i !== undefined; i = queue.pop())
    for (const j of [i - 1, i + 1, i - cols, i + cols]) {
      if (j < 0 || j >= seen.length || seen[j]) continue;
      const [x, z] = [(j % cols) * STEP, Math.floor(j / cols) * STEP];
      if (field.distance(x, z) < PLAYER.radius) continue;
      if (!leaps && (field.lavaDistance(x, z) > LAVA.rim || field.bogDistance(x, z) > -0.05)) continue;
      if (!leaps && field.chasmDistance(x, z) > -0.1) continue;
      seen[j] = 1;
      queue.push(j);
    }
  return ({ x, z }, near = 1) => {
    for (let r = Math.floor((z - near) / STEP); r <= (z + near) / STEP; r++)
      for (let c = Math.floor((x - near) / STEP); c <= (x + near) / STEP; c++)
        if (seen[r * cols + c] && Math.hypot(c * STEP - x, r * STEP - z) <= near) return true;
    return false;
  };
}

/** Closes or opens everything that can be opened. Bars of fights always open. */
export function doors({ field, realm }: Level, closed: boolean): void {
  for (const d of [...realm.gates, ...realm.cracks, ...(realm.door ? [realm.door] : [])])
    field.setClosed(d.id, closed);
  for (const h of realm.hollows) field.setBuried(h.id, closed);
  for (const a of realm.ambushes) for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
  for (const b of realm.bosses) for (const i of b.bars.keys()) field.setClosed(bossBar(b.id, i), false);
}

const kept = new Map<string, Level>();
/** Digging takes a moment, so the tests of one file share their levels. */
export function level(layer: number, n: number, seed = 1): Level {
  const key = `${layer}.${n}.${seed}`;
  const found = kept.get(key) ?? openLevel(seed, layer, n);
  kept.set(key, found);
  return found;
}

export const at = (x: number, z: number): string => `${x.toFixed(1)}/${z.toFixed(1)}`;

/** A new game that begins here. */
export const enter = (to: Level, seed = 1): World =>
  new World(seed, to.map, to.field, newRun(seed, false, to));

const everyId = ({ realm: r }: Level): string[] =>
  [
    ...r.places,
    ...r.camps,
    ...r.packs,
    ...r.chests,
    ...r.keepsakes,
    ...r.gates,
    ...r.cracks,
    ...r.hollows,
    ...r.ambushes,
    ...r.bosses,
    ...r.traders,
    ...r.quests,
    ...r.ores,
    ...(r.door ? [r.door] : []),
    ...(r.back ? [r.back] : []),
  ].map((t) => t.id);

/** Levels that are caves. The others have a way of their own, and `courses.test.ts` walks through each of them. */
export const cavesOf = (layer: number): number[] =>
  Array.from({ length: LEVELS }, (_, i) => i + 1).filter((n) => !PLANS[layer - 1].courses?.[n]);

/** What is true for every level of every layer, whatever the caves look like in this game. */
export function checkLevels(layer: number): void {
  const plan = PLANS[layer - 1];
  const numbers = Array.from({ length: LEVELS }, (_, i) => i + 1);
  const caves = cavesOf(layer);

  describe(`all levels of ${plan.id}`, () => {
    it.each(numbers)('level %i asks for one keepsake and some strong enemies, or it has a boss', (n) => {
      const { map, realm } = level(layer, n);
      expect(map.id).toBe(`${plan.id}-${n}`);
      expect(TEXT.places[realm.places[0].id], realm.places[0].id).toBeTruthy();
      expect(realm.camps.length).toBeGreaterThan(0);
      expect(realm.back !== null).toBe(n > 1);
      const strong = realm.packs.filter((p) => p.guard || p.champion);
      if (n === LEVELS) {
        expect(realm.bosses).toHaveLength(1);
        expect(TEXT.bosses[realm.bosses[0].id]).toBeTruthy();
        expect(realm.door).toBeNull();
        expect(realm.keepsakes).toHaveLength(0);
        return;
      }
      expect(realm.door).not.toBeNull();
      expect(realm.keepsakes).toHaveLength(1);
      expect(TEXT.keepsakes[realm.keepsakes[0].id]?.note).toBeTruthy();
      expect(strong.length).toBeGreaterThan(0);
      expect(strong.length).toBeLessThan(6);
      expect(realm.chests.length).toBeGreaterThan(2);
      // Every part of every tale has found its place, and some dead ends have gems.
      expect(realm.quests.map((q) => `${q.tale}${q.part}`).sort()).toEqual(
        errandsOf(1, layer, n)
          .map((e) => `${e.tale.id}${e.part}`)
          .sort(),
      );
      expect(realm.ores.length).toBeLessThan(8);
      expect(new Set(everyId(level(layer, n))).size).toBe(everyId(level(layer, n)).length);
    });

    // The second game once had a tunnel that was two centimetres too narrow.
    it.each([1, 4].flatMap((seed) => caves.map((n) => [n, seed] as const)))(
      'level %i of game %i can be walked to its end without a single jump',
      (n, seed) => {
        const to = level(layer, n, seed);
        const { map, realm } = to;
        doors(to, true);
        const can = reach(to, map.start);
        for (const k of realm.keepsakes) expect(can(k, KEEPSAKE.reach - 0.3), k.id).toBe(true);
        for (const p of realm.packs) if (p.guard || p.champion) expect(can(p, 1.7), p.id).toBe(true);
        for (const c of realm.camps) expect(can(c, CAMP.reach - 0.4), c.id).toBe(true);
        for (const a of realm.ambushes) expect(can(a, 1.6), a.id).toBe(true);
        for (const t of realm.traders) expect(can(t, 2), t.id).toBe(true);
        for (const { id, lever } of realm.gates)
          if (lever) expect(can({ x: lever[0], z: lever[1] }, LEVER.reach - 0.3), id).toBe(true);
        if (realm.door) expect(can(realm.door, DOOR.reach - 0.4)).toBe(true);
        const [boss] = realm.bosses;
        if (boss) expect(can({ x: boss.x, z: boss.z + 5 }, 2.5)).toBe(true);
        // The shaft behind a boss stays closed until their seal is taken.
        if (realm.exit) expect(can({ x: realm.exit[0], z: realm.exit[1] }, 2)).toBe(false);
      },
    );

    // Feedback after 0.11.2: a fire in front of every door to the next level
    it.each(numbers.filter((n) => n < LEVELS))('level %i has a fire in front of its door', (n) => {
      for (const seed of [1, 4]) {
        const { realm, field } = level(layer, n, seed);
        const fire = realm.camps.find((c) => c.id === doorFireOf(layer, n));
        const { door } = realm;
        if (!fire || !door) throw new Error(`no fire in ${layer}.${n} of ${seed}`);
        // It is the last one in the list, so everything else still counts as before.
        expect(realm.camps.indexOf(fire)).toBe(realm.camps.length - 1);
        const far = Math.hypot(fire.x - door.x, fire.z - door.z);
        expect(far).toBeGreaterThan(CAMP.reach + 1.4);
        expect(far).toBeLessThan(9);
        // Whoever wakes up beside it has a place to stand.
        expect(field.distance(fire.x, fire.z + 1.7)).toBeGreaterThan(PLAYER.radius);
        // Beside the way, not on it: two can pass next to each other.
        let wide = 0;
        let free = 0;
        for (let x = door.x - 5; x < door.x + 5; x += 0.1) {
          free = field.distance(x, fire.z) > 0 ? free + 0.1 : 0;
          wide = Math.max(wide, free);
        }
        expect(wide, `${layer}.${n} of ${seed}`).toBeGreaterThan(2);
      }
    });

    // Feedback after 0.10: "way too many empty rooms"
    it.each(caves.filter((n) => n < LEVELS))('level %i has no empty rooms', (n) => {
      const to = level(layer, n);
      const { realm, map, field } = to;
      doors(to, true);
      // The fire at the door is no excuse. The strongest ones wait in front of it.
      const camps = realm.camps.filter((c) => c.id !== doorFireOf(layer, n));
      const calm = [{ x: map.start[0], z: map.start[1] }, ...camps, ...realm.traders];
      const busy = [...realm.packs, ...realm.ambushes];
      const can = reach(to, map.start);
      let [all, empty] = [0, 0];
      for (let x = map.bounds[0]; x < map.bounds[2]; x += 3)
        for (let z = map.bounds[1]; z < map.bounds[3]; z += 3) {
          if (field.wallDistance(x, z) < 1.8 || !can({ x, z }, 0.6)) continue;
          if (calm.some((c) => Math.hypot(c.x - x, c.z - z) < LEVEL.calm + 1)) continue;
          all++;
          if (!busy.some((p) => Math.hypot(p.x - x, p.z - z) < LEVEL.reach(n))) empty++;
        }
      expect(all).toBeGreaterThan(20);
      expect(empty / all).toBeLessThan(0.04);
    });

    it.each(numbers)('level %i keeps nothing out of reach for good', (n) => {
      const to = level(layer, n);
      doors(to, false);
      const ground = reach(to, to.map.start, true);
      // A ladder leads into a cellar that has no other way in.
      const below = (to.realm.works?.parts ?? []).flatMap((p) =>
        p.kind === 'ladder' && ground(p, 1.5) ? [reach(to, p.to, true)] : [],
      );
      const all: typeof ground = (spot, near) => [ground, ...below].some((can) => can(spot, near));
      for (const c of to.realm.chests) expect(all(c, 1.5), c.id).toBe(true);
      for (const p of to.realm.packs) expect(all(p, 1.7), p.id).toBe(true);
      for (const o of to.realm.ores) expect(all(o, ORE.reach - 0.3), o.id).toBe(true);
      for (const q of to.realm.quests) {
        expect(all(q, QUEST.talk - 0.6), q.id).toBe(true);
        for (const [x, z] of q.points) expect(all({ x, z }, 1.7), q.id).toBe(true);
      }
      const { exit, bosses } = to.realm;
      if (!exit) return;
      to.field.cooled = bosses[0].lake ?? null;
      expect(reach(to, to.map.start)({ x: exit[0], z: exit[1] }, EXIT_REACH)).toBe(true);
      to.field.cooled = null;
    });

    it.each(numbers)('level %i locks its fights completely, and nobody waits near a fire', (n) => {
      const to = level(layer, n);
      const { realm, field, map } = to;
      doors(to, true);
      for (const a of realm.ambushes) {
        for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), true);
        const start = { x: map.start[0], z: map.start[1] };
        expect(reach(to, [a.x, a.z + 1.4], true)(start, 2), a.id).toBe(false);
        for (const [x, z] of a.spawns) expect(field.dry(x, z), `${a.id} ${at(x, z)}`).toBeGreaterThan(0.4);
        for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
      }
      for (const p of realm.packs) {
        for (const c of realm.camps)
          expect(Math.hypot(c.x - p.x, c.z - p.z), `${c.id} ${p.id}`).toBeGreaterThan(8);
        expect(Math.hypot(map.start[0] - p.x, map.start[1] - p.z), p.id).toBeGreaterThan(8);
      }
    });

    it.each([2, 5, 8])('level %i is only home to those who belong here', (n) => {
      const to = level(layer, n);
      const HERE: readonly EnemyKind[] = [...kindsOf(plan.look), ...(plan.look === 5 ? CORRUPTED : [])];
      for (const p of to.realm.packs) {
        if (p.champion) expect(HERE).toContain(ENEMIES[CHAMPIONS[p.champion].kind].kind);
        for (const k of p.kinds) expect(HERE, p.id).toContain(k);
      }
      const world = enter(to);
      world.cheats.godMode = true;
      for (const p of to.realm.packs) {
        world.player.place(p.x, p.z);
        run(world, 0.2);
      }
      expect(world.enemies.length).toBeGreaterThan(6);
      for (const e of world.enemies) {
        expect(HERE).toContain(e.def.kind);
        if (!e.def.wades && !e.def.flying)
          expect(to.field.lavaDistance(e.x, e.z), e.def.kind).toBeLessThan(LAVA.rim);
      }
    });

    it('is the same again in the same game, and different in the next one', () => {
      const bones = (l: Level): string => JSON.stringify([l.map.carve, l.map.props, l.realm]);
      const first = bones(level(layer, 3));
      expect(bones(openLevel(1, layer, 3))).toBe(first);
      expect(bones(openLevel(2, layer, 3))).not.toBe(first);
    });
  });
}
