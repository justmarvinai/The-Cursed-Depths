import { type GameMap, roomMap } from './map.ts';
import { cartCrossing } from './rooms/cartCrossing.ts';
import { deepShaft } from './rooms/deepShaft.ts';
import { fallenHall } from './rooms/fallenHall.ts';
import { powderStore } from './rooms/powderStore.ts';
import { railHub } from './rooms/railHub.ts';
import { spikeGallery } from './rooms/spikeGallery.ts';
import type { RoomTemplate } from './rooms/types.ts';

export * from './rooms/types.ts';

/** In the order in which the practice waves visit them. */
export const ROOM_TEMPLATES: readonly RoomTemplate[] = [
  railHub,
  powderStore,
  spikeGallery,
  cartCrossing,
  fallenHall,
  deepShaft,
];

export const ROOM_LIST: readonly GameMap[] = ROOM_TEMPLATES.map(roomMap);
export const [RAIL_HUB] = ROOM_LIST;
export const ROOMS: ReadonlyMap<string, GameMap> = new Map(ROOM_LIST.map((r) => [r.id, r]));
