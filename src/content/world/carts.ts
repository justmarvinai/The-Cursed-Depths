import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import { STANDING_CART } from '../hazards.ts';
import { reachable } from '../levels/site.ts';
import type { GameMap, Realm } from '../map.ts';
import type { PropPlacement } from '../rooms/types.ts';
import { clearings, DEG, narrows } from './furnish.ts';

/** So many carts that somebody left behind stand in each level of a layer. */
const LEFT: Readonly<Record<number, number>> = { 1: 2, 2: 1 };
const PARK = {
  /** Free ground around one, and between two of them. */
  room: 1.55,
  apart: 16,
  /** It has to roll at least this far, and people should stand in its way. */
  run: 7,
  /** In the other direction there is room as well, so nobody has to push it against a wall. */
  back: 2.8,
  hits: [3.5, 13],
  wide: 2.4,
  tries: 700,
} as const;

/** The same stream for the same level, whatever else changes in the generator. */
export const seedOf = (realm: Realm): number =>
  realm.packs.reduce((h, p) => Math.imul(h ^ Math.round(p.x * 100 + p.z * 7), 16777619), 2166136261) >>> 0;

/** Metres that a cart can roll from here before something solid stops it. */
function run(field: RoomField, x: number, z: number, dx: number, dz: number): number {
  let far = 0;
  while (far < 16 && field.dry(x + dx * far, z + dz * far) > STANDING_CART.half) far += 0.4;
  return far;
}

/**
 * Mine carts that stand around, with a free way in front of them and somebody at the end of it. They come
 * after everything else, so nothing that a saved game counts changes its place. `open` tells whether the
 * hero still gets everywhere: a cart that closes a way looks for another place.
 */
export function parkCarts(
  map: GameMap,
  realm: Realm,
  field: RoomField,
  open: () => boolean,
): PropPlacement[] {
  const wanted = realm.bosses.length > 0 ? 0 : (LEFT[map.layer ?? 1] ?? 0);
  if (wanted === 0) return [];
  const rng = new Rng(seedOf(realm), 31);
  const can = reachable(field, map.bounds, map.start, realm.cracks);
  const keep = [...clearings(map, realm), ...realm.packs.map((p) => [p.x, p.z, 1.6] as const)];
  const [x0, z0, x1, z1] = map.bounds;
  const found: { x: number; z: number; turn: number; worth: number }[] = [];
  for (let i = 0; i < PARK.tries; i++) {
    const [x, z] = [rng.range(x0, x1), rng.range(z0, z1)];
    const turn = rng.range(-90, 90);
    if (field.dry(x, z) < PARK.room || !can(x, z) || narrows(field, x, z, STANDING_CART.nose)) continue;
    if (keep.some(([kx, kz, r]) => Math.hypot(kx - x, kz - z) < r + STANDING_CART.nose)) continue;
    const [dx, dz] = [Math.cos(turn / DEG), -Math.sin(turn / DEG)];
    let worth = 0;
    const free = [1, -1].map((side) => ({ side, far: run(field, x, z, dx * side, dz * side) }));
    if (free.some(({ far }) => far < PARK.back)) continue;
    for (const { side, far } of free) {
      if (far < PARK.run) continue;
      const hits = realm.packs.filter((p) => {
        const along = ((p.x - x) * dx + (p.z - z) * dz) * side;
        const off = Math.abs((p.x - x) * dz - (p.z - z) * dx);
        return off < PARK.wide && along > PARK.hits[0] && along < Math.min(far, PARK.hits[1]);
      });
      worth = Math.max(worth, 1 + far / 16 + hits.length * 3);
    }
    if (worth > 0) found.push({ x, z, turn, worth });
  }
  found.sort((a, b) => b.worth - a.worth);
  const out: PropPlacement[] = [];
  const others = map.props.filter((p) => p.kind === 'mineCart');
  for (const { x, z, turn } of found) {
    if (out.length >= wanted) break;
    if ([...others, ...out].some((p) => Math.hypot(p.x - x, p.z - z) < PARK.apart)) continue;
    const place: PropPlacement = { kind: 'mineCart', x, z, turn };
    field.addProps([place]);
    if (open()) out.push(place);
    else field.setGone(place, true);
  }
  return out;
}
