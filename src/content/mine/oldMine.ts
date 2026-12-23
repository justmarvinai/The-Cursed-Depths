import type { LayerPlan } from '../world/compose.ts';
import { dress } from './dress.ts';
import { EXIT } from './foremanHall.ts';
import { LOWER } from './lower.ts';
import { MIDDLE } from './middle.ts';
import { UPPER } from './upper.ts';

/** The first layer: warm lamps, wet rock, broken timber. */
export const OLD_MINE: LayerPlan = {
  id: 'old-mine',
  layer: 1,
  bounds: [0, 0, 240, 132],
  plans: [...UPPER, ...MIDDLE, ...LOWER],
  start: [30 - 17.6, 22 - 5.6],
  exit: [EXIT.x, EXIT.z],
  dress,
};
