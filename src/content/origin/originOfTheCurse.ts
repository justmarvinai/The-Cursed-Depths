import type { LayerPlan } from '../world/compose.ts';
import { burialChamber } from './burialChamber.ts';
import { dress } from './dress.ts';
import { INNER } from './inner.ts';
import { OUTER } from './outer.ts';

/** The last layer: a tomb that is older than the mountain on top of it. There is no way further down. */
export const ORIGIN_OF_THE_CURSE: LayerPlan = {
  id: 'curse-origin',
  layer: 5,
  bounds: [0, 0, 240, 132],
  plans: [...OUTER, ...INNER, burialChamber],
  start: [90 + 18, 110 + 12.6],
  exit: null,
  dress,
};
