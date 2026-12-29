import type { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import { ENEMIES } from '../enemies.ts';
import type { GameMap, PackSpot, Realm, Spot } from '../map.ts';
import { HORDE } from '../realm.ts';
import type { Extras } from '../world/compose.ts';
import { clearings, type Ring } from '../world/furnish.ts';
import { LEVEL } from './numbers.ts';
import type { Task } from './settle.ts';
import { firmGround, reachable } from './site.ts';

/** Metres between two points of the map of distances. */
const STEP = 1;

/** Where nobody is yet, and how far everybody has to walk from there until they meet somebody. */
interface Search {
  map: GameMap;
  realm: Realm;
  field: RoomField;
  /** Points on the ground, and how much of the way from there somebody has already gone without meeting anybody. */
  from: readonly (readonly [x: number, z: number, walked: number])[];
  /** Everything that needs room around it. New groups are added. */
  taken: Ring[];
  /** Nobody should walk farther than this. */
  reach: number;
  most: number;
}

/**
 * No room stays empty. From every group, every special fight and every fire the distance is measured along the
 * ground, around all corners. As long as some corner is too far away from all of them, it is given to whoever
 * asks. So it does not matter how a cave was dug or who has built a place by hand.
 */
function* corners({ map, realm, field, from, taken, reach, most: limit }: Search): Generator<Spot> {
  // Whole caves lie behind a river that only a dash crosses. They would be the emptiest of all.
  const shut = realm.gates.filter((g) => !g.boss);
  const can = reachable(field, map.bounds, map.start, realm.cracks, shut, 0.45, true);
  const [x0, z0, x1, z1] = map.bounds;
  const cols = Math.ceil((x1 - x0) / STEP) + 1;
  const rows = Math.ceil((z1 - z0) / STEP) + 1;
  const far = new Float32Array(cols * rows).fill(-1);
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
  for (const spot of from) spread(...spot);

  for (let n = 0; n < limit; n++) {
    let best = -1;
    let most = reach;
    for (const i of fits) {
      if (far[i] <= most || far[i] === Number.POSITIVE_INFINITY) continue;
      const [x, z] = at(i);
      if (firmGround(field, x, z) < 1.6 * 0.8) continue;
      if (taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r + 1.4)) continue;
      most = far[i];
      best = i;
    }
    if (best < 0) return;
    const [x, z] = at(best);
    yield [x, z];
    taken.push([x, z, 2]);
    spread(x, z, 0);
  }
}

/** Everybody who is here, and the places around which it stays calm for so many metres. */
const from = (
  { start }: GameMap,
  { camps, traders, packs, ambushes }: Pick<Realm, 'camps' | 'traders' | 'packs' | 'ambushes'>,
  calm: number,
): Search['from'] => [
  [...start, calm],
  ...[...camps, ...traders].map((c) => [c.x, c.z + 1, calm] as const),
  ...packs.map((p) => [p.x, p.z, 0] as const),
  ...ambushes.map((a) => [a.x, a.z + 1, -3] as const),
];

/** Another kind of group than the last one, if there is any. */
const another = (
  rng: Rng,
  groups: readonly PackSpot['kinds'][],
  last: PackSpot['kinds'] | null,
): PackSpot['kinds'] => {
  const others = groups.filter((g) => g !== last);
  return rng.pick(others.length > 0 ? others : groups);
};

/** One more small group moves into every corner that is too far away from everybody else. */
export function crowd(
  { map, realm, field, rng, level, prefix }: Task,
  groups: readonly PackSpot['kinds'][],
  taken: Ring[],
  out: Extras,
): void {
  // The way to a boss stays free. Whoever has fallen there wants to go back soon.
  if (groups.length === 0 || realm.bosses.length > 0) return;
  const reach = LEVEL.reach(level);
  const all = {
    camps: [...realm.camps, ...out.camps],
    traders: [...realm.traders, ...out.traders],
    packs: [...realm.packs, ...out.packs],
    ambushes: realm.ambushes,
  };
  const search = { map, realm, field, taken, reach, most: LEVEL.most };
  let last: PackSpot['kinds'] | null = null;
  let n = 0;
  for (const [x, z] of corners({ ...search, from: from(map, all, reach - LEVEL.calm) })) {
    last = another(rng, groups, last);
    out.packs.push({
      ...{ id: `${prefix}-more${n++}`, x, z },
      radius: Math.min(3.2, 1.2 + field.wallDistance(x, z) * 0.6),
      budget: LEVEL.budget(level) * rng.range(...LEVEL.few),
      kinds: last,
      small: true,
    });
  }
}

/**
 * Those who came later, in small groups between all others. They get their places when the level is finished and
 * everybody can get everywhere, so a saved game finds everything else where it was.
 */
export function prowlers(
  { map, realm, field }: Pick<Task, 'map' | 'realm' | 'field'>,
  groups: readonly PackSpot['kinds'][],
  rng: Rng,
  level: number,
  prefix: string,
): PackSpot[] {
  if (realm.bosses.length > 0) return [];
  const { reach, calm, aside, few, most } = LEVEL.prowlers;
  const taken: Ring[] = [
    ...clearings(map, realm),
    ...realm.packs.map((p) => [p.x, p.z, 2] as const),
    // The way there may be long and the wall between them thin.
    ...[...realm.camps, ...realm.traders, ...realm.forges].map((c) => [c.x, c.z, aside] as const),
    [...map.start, aside],
  ];
  const search = { map, realm, field, taken, reach, most };
  // Nobody heavy, and nobody who sings: these stand next to groups that have such members already.
  const light = groups.map((g) => g.filter((k) => ENEMIES[k].cost < HORDE.heavy)).filter((g) => g.length > 0);
  const out: PackSpot[] = [];
  if (light.length === 0) return out;
  let last: PackSpot['kinds'] | null = null;
  for (const [x, z] of corners({ ...search, from: from(map, realm, reach - calm) })) {
    last = another(rng, light, last);
    out.push({
      ...{ id: `${prefix}-prowl${out.length}`, x, z },
      radius: Math.min(3.6, 1.2 + field.wallDistance(x, z) * 0.7),
      budget: LEVEL.budget(level) * rng.range(...few),
      kinds: last,
      small: true,
    });
  }
  return out;
}
