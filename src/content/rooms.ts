import { cartCrossing } from './rooms/cartCrossing.ts';
import { deepShaft } from './rooms/deepShaft.ts';
import { fallenHall } from './rooms/fallenHall.ts';
import { powderStore } from './rooms/powderStore.ts';
import { RAIL_HUB } from './rooms/railHub.ts';
import { spikeGallery } from './rooms/spikeGallery.ts';
import type { RoomTemplate } from './rooms/types.ts';

export * from './rooms/types.ts';
export { RAIL_HUB };

/** In the order in which the practice waves visit them. */
export const ROOM_LIST: readonly RoomTemplate[] = [
  RAIL_HUB,
  powderStore,
  spikeGallery,
  cartCrossing,
  fallenHall,
  deepShaft,
];

export const ROOMS: ReadonlyMap<string, RoomTemplate> = new Map(ROOM_LIST.map((r) => [r.id, r]));
