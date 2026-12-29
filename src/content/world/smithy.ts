import type { RoomField } from '../../sim/room/field.ts';
import type { ForgeSpot, GameMap, Realm } from '../map.ts';
import type { PropPlacement, RoomLight } from '../rooms/types.ts';
import { clearings, type Ring } from './furnish.ts';

const PLACE = {
  /** Metres from the first steps in the level. */
  far: [5.5, 34],
  step: 0.5,
  /** The hearth stands with its back to the rock: metres from its middle to the wall. */
  wall: [0.75, 2.1],
  /** Free ground around the anvil. */
  room: 1.5,
  /** Metres to the nearest group. */
  quiet: 8.5,
  /** Things on the ground that nobody bumps into still look odd in the middle of a fire. */
  clean: 1.5,
} as const;

/** Where everything stands, counted from the hearth. She stands between the fire and the anvil. */
const SET = {
  anvil: [0.1, 2.25],
  smith: [0, 1.33],
  rack: [-2, 0.75],
  bucket: [1.15, 1.95],
  rope: [1.85, 0.7],
} as const;

export interface Smithy {
  forge: ForgeSpot;
  props: PropPlacement[];
  lights: RoomLight[];
}

/**
 * The smithy where a stage begins. It comes after everything else, like the fire at the door, so nothing that a
 * saved game counts changes its place. `open` tells whether the hero still gets everywhere.
 */
export function placeSmithy(
  map: GameMap,
  realm: Realm,
  field: RoomField,
  id: string,
  reaches: (x: number, z: number) => boolean,
  open: () => boolean,
): Smithy | null {
  const [sx, sz] = map.start;
  const near = (x: number, z: number, more = 4): boolean => Math.hypot(x - sx, z - sz) < PLACE.far[1] + more;
  const taken: Ring[] = clearings(map, realm).filter(([x, z]) => near(x, z));
  const solid = map.props.filter((p) => near(p.x, p.z) && (p.y ?? 0) < 1);
  const spots: { x: number; z: number; worth: number }[] = [];
  const { far, step, wall } = PLACE;
  for (let z = sz - far[1]; z <= sz + far[1]; z += step)
    for (let x = sx - far[1]; x <= sx + far[1]; x += step) {
      const d = Math.hypot(x - sx, z - sz);
      if (d < far[0] || d > far[1]) continue;
      const back = field.wallDistance(x, z);
      if (back < wall[0] || back > wall[1] || field.wallDistance(x, z - 0.6) > back - 0.25) continue;
      const [ax, az] = [x + SET.anvil[0], z + SET.anvil[1]];
      if (field.dry(ax, az) < PLACE.room || field.dry(ax, az + 1.5) < 0.9 || field.dry(x, z) < 0.7) continue;
      if (field.dry(x + SET.rack[0], z + SET.rack[1]) < 0.35) continue;
      if (taken.some(([tx, tz, r]) => Math.hypot(tx - ax, tz - az) < r + 1.5)) continue;
      if (realm.packs.some((p) => Math.hypot(p.x - ax, p.z - az) < PLACE.quiet)) continue;
      if (!reaches(ax, az + 1.6)) continue;
      const messy = solid.filter((p) => Math.hypot(p.x - ax, p.z - az + 0.8) < PLACE.clean).length;
      spots.push({ x, z, worth: -d * 0.16 - Math.abs(back - 1.1) * 2 - messy * 0.8 });
    }
  spots.sort((a, b) => b.worth - a.worth);
  for (const { x, z } of spots.slice(0, 60)) {
    const at = ([dx, dz]: readonly [number, number]) => ({ x: x + dx, z: z + dz });
    const anvil = at(SET.anvil);
    const props: PropPlacement[] = [
      { kind: 'forgeHearth', x, z },
      { kind: 'forgeAnvil', ...anvil, turn: 8 },
      { kind: 'forgeRack', ...at(SET.rack), turn: 28 },
      { kind: 'bucket', ...at(SET.bucket), turn: 30 },
      { kind: 'ropeCoil', ...at(SET.rope), turn: 45 },
    ];
    field.addProps(props);
    if (open()) {
      const { x: mx, z: mz } = at(SET.smith);
      return {
        forge: { id, ...anvil, smith: [mx, mz] },
        props,
        lights: [
          { kind: 'fire', x, y: 1.5, z: z + 0.65, strength: 1.25 },
          { kind: 'fire', x: x + 0.7, y: 1.3, z: z + 3.4, strength: 0.45 },
        ],
      };
    }
    for (const p of props) field.setGone(p, true);
  }
  return null;
}
