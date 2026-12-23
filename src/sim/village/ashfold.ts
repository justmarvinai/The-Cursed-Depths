import type { GameMap } from '../../content/map.ts';
import { buildAshfold } from '../../content/village/ashfold.ts';
import { RoomField } from '../room/field.ts';
import { addBoards } from './prologue.ts';

/** The village, ready to play: map, collision and the boards in front of the mine. */
export function openAshfold(): { map: GameMap; field: RoomField } {
  const made = buildAshfold((m) => new RoomField(m));
  if (made.map.village) addBoards(made.field, made.map.village);
  return made;
}
