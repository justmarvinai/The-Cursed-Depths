import type { PackSpot, Spot } from '../map.ts';
import type { Extras } from '../world/compose.ts';
import type { Ring } from '../world/furnish.ts';
import { LEVEL } from './numbers.ts';
import type { Task } from './settle.ts';
import { reachable, Site } from './site.ts';

/** Metres between two points of the map of distances. */
const STEP = 1;

/**
 * No room stays empty. From every group, every special fight and every fire the distance is measured along the
 * ground, around all corners. As long as some corner is too far away from all of them, one more small group
 * moves in there. So it does not matter how a cave was dug or who has built a place by hand.
 */
export function crowd(
  { map, realm, cells, field, rng, level, prefix }: Task,
  groups: readonly PackSpot['kinds'][],
  taken: Ring[],
  out: Extras,
): void {
  // The way to a boss stays free. Whoever has fallen there wants to go back soon.
  if (groups.length === 0 || realm.bosses.length > 0) return;
  // Whole caves lie behind a river that only a dash crosses. They would be the emptiest of all.
  const shut = realm.gates.filter((g) => !g.boss);
  const can = reachable(field, map.bounds, map.start, realm.cracks, shut, 0.45, true);
  const [x0, z0, x1, z1] = map.bounds;
  const cols = Math.ceil((x1 - x0) / STEP) + 1;
  const rows = Math.ceil((z1 - z0) / STEP) + 1;
  const far = new Float32Array(cols * rows).fill(-1);
  const site = new Site(rng, field, cells[0], can, taken);
  const at = (i: number): Spot => [x0 + (i % cols) * STEP, z0 + Math.floor(i / cols) * STEP];
  const index = (x: number, z: number): number =>
    Math.round((z - z0) / STEP) * cols + Math.round((x - x0) / STEP);

  const fits: number[] = [];
  for (let i = 0; i < far.length; i++) {
    const [x, z] = at(i);
    if (!can(x, z)) continue;
    far[i] = Number.POSITIVE_INFINITY;
    if (field.wallDistance(x, z) > 1.6) fits.push(i);
  }
  /** Everything around this point is now at most so many steps away. */
  const spread = (x: number, z: number, start: number): void => {
    const first = index(x, z);
    // The point itself may be solid, like a fire. Then its neighbours count.
    const queue: number[] = [];
    for (const i of [first, first - 1, first + 1, first - cols, first + cols])
      if ((far[i] ?? -1) > start) {
        far[i] = start;
        queue.push(i);
      }
    for (const i of queue)
      for (const j of [i - 1, i + 1, i - cols, i + cols])
        if ((far[j] ?? -1) > far[i] + STEP) {
          far[j] = far[i] + STEP;
          queue.push(j);
        }
  };

  const reach = LEVEL.reach(level);
  const calm = reach - LEVEL.calm;
  spread(...map.start, calm);
  for (const c of [...realm.camps, ...out.camps, ...realm.traders, ...out.traders])
    spread(c.x, c.z + 1, calm);
  for (const p of [...realm.packs, ...out.packs]) spread(p.x, p.z, 0);
  for (const a of realm.ambushes) spread(a.x, a.z + 1, -3);

  let last: PackSpot['kinds'] | null = null;
  for (let n = 0; n < LEVEL.most; n++) {
    let best = -1;
    let most = reach;
    for (const i of fits) {
      if (far[i] <= most || far[i] === Number.POSITIVE_INFINITY) continue;
      const [x, z] = at(i);
      if (!site.open(x, z, 1.6) || !site.free(x, z, 1.4)) continue;
      most = far[i];
      best = i;
    }
    if (best < 0) return;
    const [x, z] = at(best);
    const others = groups.filter((g) => g !== last);
    last = rng.pick(others.length > 0 ? others : groups);
    out.packs.push({
      ...{ id: `${prefix}-more${n}`, x, z },
      radius: Math.min(3.2, 1.2 + field.wallDistance(x, z) * 0.6),
      budget: LEVEL.budget(level) * rng.range(...LEVEL.few),
      kinds: last,
      small: true,
    });
    site.take(x, z, 2);
    spread(x, z, 0);
  }
}
