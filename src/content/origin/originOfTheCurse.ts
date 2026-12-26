import { TOMB } from '../levels/kits.ts';
import { STAGE } from '../realm.ts';
import type { LayerPlan } from '../world/compose.ts';
import { burialChamber } from './burialChamber.ts';
import { dress } from './dress.ts';

/**
 * The last layer: one chamber, and whoever has been humming in it for a hundred years. There is no way further
 * down. Four more layers will be dug between this one and the tombs (ROADMAP.md).
 */
export const ORIGIN_OF_THE_CURSE: LayerPlan = {
  id: 'curse-origin',
  layer: STAGE.origin,
  look: 5,
  plans: [burialChamber],
  start: [18, 12.6],
  exit: null,
  dress,
  kit: TOMB,
};
