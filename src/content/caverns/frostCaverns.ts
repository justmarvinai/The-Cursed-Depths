import { FROST } from '../levels/kits.ts';
import type { LayerPlan } from '../world/compose.ts';
import { dress } from './dress.ts';
import { INNER } from './inner.ts';
import { OUTER } from './outer.ts';
import { WARDEN_EXIT, wardenLake } from './wardenLake.ts';

/** The second layer: blue ice, light from below, and everybody who froze on the way. */
export const FROST_CAVERNS: LayerPlan = {
  id: 'frost-caverns',
  layer: 2,
  look: 2,
  plans: [...OUTER, ...INNER, wardenLake],
  start: [7, 4.6],
  exit: WARDEN_EXIT,
  dress,
  kit: FROST,
};
