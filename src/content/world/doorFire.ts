import type { RoomField } from '../../sim/room/field.ts';
import type { CampSpot, GameMap, Realm, Spot } from '../map.ts';
import { PROP_COLLIDERS, type PropPlacement } from '../rooms/types.ts';
import { clearings } from './furnish.ts';

const FIRE = {
  /** Metres from the door. Nearer, and the hero would not know which of the two they are about to use. */
  far: [4, 8.4],
  best: 4.6,
  aside: 2.6,
  step: 0.2,
  /** The fire itself, and the free ground that a sleeping place needs. */
  room: 1,
  /** It burns beside the way, not on it: so far from the wall. */
  wall: 1.25,
  /** Nobody rests on a trap. */
  safe: 2.4,
  /** Things on the ground should not stick out of the flames. */
  clean: 1.3,
} as const;

/** Every place of a trap that hurts whoever stands there. */
function dangers({ traps, tracks }: GameMap): Spot[] {
  const out: Spot[] = tracks.flatMap((t) => t.points.map(([x, z]): Spot => [x, z]));
  for (const [kind, list] of Object.entries(traps ?? {})) {
    if (!Array.isArray(list) || kind === 'candles' || kind === 'dewcups') continue;
    for (const it of list as readonly unknown[])
      if (Array.isArray(it) && typeof it[0] === 'number' && typeof it[1] === 'number')
        out.push([it[0], it[1]]);
  }
  return out;
}

export const doorFireOf = (layer: number, level: number): string => `fire-${layer}.${level}-door`;
/** The same for the fire halfway through a level whose handmade place never had one. */
export const middleFireOf = (layer: number, level: number): string => `fire-${layer}.${level}-mid`;

/**
 * The fire in front of the door to the next level: the last rest before the way down. It comes after everything
 * else, so nothing that a saved game counts changes its place. `open` tells whether the hero still gets
 * everywhere once it stands there.
 */
export function placeDoorFire(
  map: GameMap,
  realm: Realm,
  field: RoomField,
  id: string,
  open: (camp: CampSpot) => boolean,
): { camp: CampSpot; prop: PropPlacement } | null {
  const { door } = realm;
  if (!door) return null;
  const near = (x: number, z: number): boolean => Math.hypot(x - door.x, z - door.z) < 14;
  const traps = dangers(map).filter(([x, z]) => near(x, z));
  // The ground in front of the door is kept free of everything else. This is what it is there for.
  const taken = clearings(map, { ...realm, door: null }).filter(([x, z]) => near(x, z));
  const litter = map.props.filter((p) => near(p.x, p.z) && !PROP_COLLIDERS[p.kind] && (p.y ?? 0) < 0.6);
  const found: { x: number; z: number; worth: number }[] = [];
  for (let dz = FIRE.far[0]; dz <= FIRE.far[1]; dz += FIRE.step)
    for (let dx = -FIRE.aside; dx <= FIRE.aside + 1e-6; dx += FIRE.step) {
      const [x, z] = [door.x + dx, door.z + dz];
      const wall = field.wallDistance(x, z);
      const wet = Math.max(field.bogDistance(x, z), field.pondDistance(x, z));
      // Whoever wakes up here stands below the fire.
      if (field.dry(x, z) < FIRE.room || wet > -FIRE.room || field.dry(x, z + 1.7) < 0.5) continue;
      if (traps.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < FIRE.safe)) continue;
      if (taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r + 0.6)) continue;
      const messy = litter.filter((p) => Math.hypot(p.x - x, p.z - z) < FIRE.clean).length;
      found.push({ x, z, worth: -Math.abs(wall - FIRE.wall) * 3 - Math.abs(dz - FIRE.best) * 0.5 - messy });
    }
  found.sort((a, b) => b.worth - a.worth);
  for (const { x, z } of found) {
    const prop: PropPlacement = { kind: 'campfire', x, z };
    const camp: CampSpot = { id, x, z };
    field.addProps([prop]);
    if (open(camp)) return { camp, prop };
    field.setGone(prop, true);
  }
  return null;
}
