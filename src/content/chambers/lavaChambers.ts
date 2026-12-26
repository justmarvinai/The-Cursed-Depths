import { LAVA_COURSES } from '../courses/lava.ts';
import { FIRE } from '../levels/kits.ts';
import { STAGE } from '../realm.ts';
import type { LayerPlan } from '../world/compose.ts';
import { burningLake, COLOSSUS_EXIT } from './burningLake.ts';
import { dress } from './dress.ts';
import { INNER } from './inner.ts';
import { OUTER } from './outer.ts';

/** The fourth stage: black basalt, rivers of melted rock, and those who have poured gold here for longer than anybody knows. */
export const LAVA_CHAMBERS: LayerPlan = {
  id: 'lava-chambers',
  layer: STAGE.lava,
  look: 3,
  plans: [...OUTER, ...INNER, burningLake],
  start: [-12, -7],
  exit: COLOSSUS_EXIT,
  dress,
  kit: FIRE,
  courses: LAVA_COURSES,
};
