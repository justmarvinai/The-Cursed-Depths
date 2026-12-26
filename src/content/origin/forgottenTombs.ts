import { TOMB_COURSES } from '../courses/tombs.ts';
import { TOMB } from '../levels/kits.ts';
import { STAGE } from '../realm.ts';
import type { LayerPlan } from '../world/compose.ts';
import { dress } from './dress.ts';
import { INNER } from './inner.ts';
import { ACRE_EXIT, lastAcre } from './lastAcre.ts';
import { OUTER } from './outer.ts';

/** The Forgotten Tombs: graves that are older than the mountain on top of them, and somebody who still digs. */
export const FORGOTTEN_TOMBS: LayerPlan = {
  id: 'forgotten-tombs',
  layer: STAGE.tombs,
  look: 5,
  plans: [...OUTER, ...INNER, lastAcre],
  start: [18, 12.6],
  exit: ACRE_EXIT,
  dress,
  kit: TOMB,
  courses: TOMB_COURSES,
};
