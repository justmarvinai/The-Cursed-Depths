import type { Carve, GameMap, Realm } from '../../src/content/map.ts';
import type { Basin, PartSpot, SiegeSpot, TaskSpot } from '../../src/content/works/types.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { addBarriers } from '../../src/sim/realm/realm.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';
import { plain, run } from './helpers.ts';

export const box = (x: number, z: number, w: number, d: number): Carve => ({ kind: 'box', x, z, w, d });

export interface Hall {
  parts?: readonly PartSpot[];
  chasm?: readonly Carve[];
  lava?: readonly Carve[];
  basins?: readonly Basin[];
  tasks?: readonly TaskSpot[];
  siege?: SiegeSpot;
  run?: readonly string[];
}

/** A plain hall, 40 m wide and 24 m deep, with nothing in it but what is tested. */
export function hall({ parts = [], tasks, siege, basins, ...more }: Hall): World {
  const realm: Realm = {
    places: [
      { id: 'old-adit', depth: 1, mood: 'lamps', water: 0, stone: 0, veins: 0, area: [-24, -15, 24, 15] },
    ],
    ...{
      camps: [],
      packs: [],
      chests: [],
      keepsakes: [],
      traders: [],
      cracks: [],
      sleepers: [],
      hollows: [],
    },
    ...{
      quests: [],
      ores: [],
      forges: [],
      wonders: [],
      marvels: [],
      critters: [],
      gates: [],
      ambushes: [],
      bosses: [],
    },
    ...{ exit: null, door: null, back: null },
    works: { skin: 'mine', parts, basins, tasks, siege },
  } as never;
  const { run: list, ...ground } = more;
  const map: GameMap = {
    ...{ id: 'hall', layer: 1, look: 1, level: 1, bounds: [-24, -15, 24, 15] },
    carve: [box(0, 0, 20, 12)],
    ...ground,
    ...(basins && { basins }),
    ...{ props: [], lights: [], tracks: [], traps: {}, start: [0, 0], spawns: [], realm },
  } as never;
  const field = new RoomField(map);
  addBarriers(field, realm);
  const w = new World(5, map, field, {
    ...newRun(5, false, { layer: 1, level: 1, map, realm }),
    works: [...(list ?? [])],
  });
  w.waves.enabled = false;
  plain(w);
  tough(w, 1000);
  return w;
}

export const tough = (w: World, health: number): void => {
  w.player.stats = { ...w.player.stats, maxHealth: health };
  w.player.health = health;
};
/** Puts the hero somewhere, and tells what that has started. */
export const put = (w: World, x: number, z: number): SimEvent[] => {
  w.player.place(x, z);
  return run(w, 0.02);
};
