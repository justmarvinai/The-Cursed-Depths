import { reachable } from '../../content/levels/site.ts';
import type { GameMap, Realm } from '../../content/map.ts';
import { DOOR, KEEPSAKE, LEVER } from '../../content/realm.ts';
import type { RoomField } from '../room/field.ts';

interface Place {
  x: number;
  z: number;
}

const GRID = 0.5;
/** Half the width of every way. The hero needs 0.42, but nobody wants to look for a gap. */
const WAY = 0.55;

/**
 * The last look at a new level, when every chest stands and every sleeper lies in its place: can the hero get
 * to everything? A way that is blocked would end a whole game. All doors are open again afterwards.
 */
export function passable(field: RoomField, realm: Realm, { bounds, start }: GameMap): boolean {
  const { door, back, gates, cracks, sleepers } = realm;
  // Scenes have no doors, and nobody has to walk anywhere.
  if (!door && !back) return true;
  const things = [...gates, ...cracks, ...sleepers].map((t) => t.id);
  const shut = (closed: boolean): void => {
    for (const id of things) field.setClosed(id, closed);
  };
  const near = (can: ReturnType<typeof reachable>, { x, z }: Place, reach: number): boolean => {
    for (let dz = -reach; dz <= reach; dz += GRID)
      for (let dx = -reach; dx <= reach; dx += GRID)
        if (dx * dx + dz * dz <= reach * reach && can(x + dx, z + dz)) return true;
    return false;
  };

  // As a new hero finds it, without a jump: everything that the door asks for, and every fire.
  shut(true);
  // Where bridges have to be let down first, only the bots of the tests know whether there is a way.
  const walk = reachable(field, bounds, start, [], [], WAY, realm.works !== undefined);
  const needed: [readonly Place[], number][] = [
    [realm.camps, 2],
    [realm.keepsakes, KEEPSAKE.reach - 0.2],
    [realm.packs.filter((p) => p.guard || p.champion), 1.5],
    [realm.traders, 2],
    [realm.ambushes, 1.5],
    [gates.flatMap(({ lever }) => (lever ? [{ x: lever[0], z: lever[1] }] : [])), LEVER.reach - 0.2],
    [door ? [door] : [], DOOR.reach - 0.3],
  ];
  const ready = needed.every(([list, reach]) => list.every((p) => near(walk, p, reach)));
  shut(false);
  if (!ready) return false;

  // Behind walls that break, gates with a lever and gaps for a dash nothing is lost for good either.
  for (const h of realm.hollows) field.setBuried(h.id, false);
  const leap = reachable(field, bounds, start, [], [], WAY, true);
  for (const h of realm.hollows) field.setBuried(h.id, true);
  // A ladder leads into a room that has no other way in.
  const cellars = (realm.works?.parts ?? []).flatMap((p) =>
    p.kind === 'ladder' && near(leap, p, 1.5) ? [reachable(field, bounds, p.to, [], [], WAY, true)] : [],
  );
  return [...realm.chests, ...realm.packs].every((p) => [leap, ...cellars].some((can) => near(can, p, 1.5)));
}
