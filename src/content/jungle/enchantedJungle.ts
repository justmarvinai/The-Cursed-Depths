import type { LayerPlan } from '../world/compose.ts';
import { dress } from './dress.ts';
import { heartwood, ROOT_EXIT } from './heartwood.ts';
import { INNER } from './inner.ts';
import { OUTER } from './outer.ts';

/** The fourth layer: a jungle without a sun. Nobody planted it. It is what the sleeper below dreams of. */
export const ENCHANTED_JUNGLE: LayerPlan = {
  id: 'enchanted-jungle',
  layer: 4,
  bounds: [0, 0, 240, 132],
  plans: [...OUTER, ...INNER, heartwood],
  start: [30 - 12.4, 110 + 7],
  exit: [ROOT_EXIT.x, ROOT_EXIT.z],
  dress,
};
