import { MINE_COURSES } from '../courses/mine.ts';
import { MINE } from '../levels/kits.ts';
import { STAGE } from '../realm.ts';
import type { LayerPlan } from '../world/compose.ts';
import { dress } from './dress.ts';
import { FOREMAN_EXIT } from './foremanHall.ts';
import { LOWER } from './lower.ts';
import { MIDDLE } from './middle.ts';
import { UPPER } from './upper.ts';

/** The first layer: warm lamps, wet rock, broken timber. */
export const OLD_MINE: LayerPlan = {
  id: 'old-mine',
  layer: STAGE.mine,
  look: 1,
  plans: [...UPPER, ...MIDDLE, ...LOWER],
  start: [-17.6, -5.6],
  exit: FOREMAN_EXIT,
  dress,
  kit: MINE,
  courses: MINE_COURSES,
};
