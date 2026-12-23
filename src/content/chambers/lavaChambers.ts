import type { LayerPlan } from '../world/compose.ts';
import { burningLake, COLOSSUS_EXIT } from './burningLake.ts';
import { dress } from './dress.ts';
import { INNER } from './inner.ts';
import { OUTER } from './outer.ts';

/** The third layer: black basalt, rivers of melted rock, and those who have poured gold here for longer than anybody knows. */
export const LAVA_CHAMBERS: LayerPlan = {
  id: 'lava-chambers',
  layer: 3,
  bounds: [0, 0, 240, 132],
  plans: [...OUTER, ...INNER, burningLake],
  start: [30 - 12, 22 - 7],
  exit: [COLOSSUS_EXIT.x, COLOSSUS_EXIT.z],
  dress,
};
