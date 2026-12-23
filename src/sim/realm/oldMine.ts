import type { GameMap } from '../../content/map.ts';
import { buildOldMine } from '../../content/mine/oldMine.ts';
import { RoomField } from '../room/field.ts';
import { addBarriers } from './realm.ts';

/** The Old Mine, ready to play: map, collision and doors. */
export function openOldMine(): { map: GameMap; field: RoomField } {
  const { map, field } = buildOldMine((m) => new RoomField(m));
  if (map.realm) addBarriers(field, map.realm);
  return { map, field };
}
