import { JUNGLE_COURSES } from '../courses/jungle.ts';
import { WILD } from '../levels/kits.ts';
import { STAGE } from '../realm.ts';
import type { LayerPlan } from '../world/compose.ts';
import { dress } from './dress.ts';
import { heartwood, ROOT_EXIT } from './heartwood.ts';
import { INNER } from './inner.ts';
import { OUTER } from './outer.ts';

/** The second stage: a jungle without a sun. Nobody planted it. It is what the sleeper below dreams of. */
export const ENCHANTED_JUNGLE: LayerPlan = {
  id: 'enchanted-jungle',
  layer: STAGE.jungle,
  look: 4,
  plans: [...OUTER, ...INNER, heartwood],
  start: [-12.4, 7],
  exit: ROOT_EXIT,
  dress,
  kit: WILD,
  courses: JUNGLE_COURSES,
};
