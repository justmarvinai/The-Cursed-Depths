import type { Use } from '../sim/realm/realm.ts';

/** How high above the ground the key is shown that uses something, in metres. */
const HEIGHT: Readonly<Record<string, number>> = {
  camp: 1.7,
  chest: 1.45,
  lever: 1.75,
  gate: 2.6,
  keepsake: 1.15,
  trader: 2.3,
  seal: 1.5,
  exit: 1.2,
  door: 3,
  back: 3,
  talk: 2.05,
  soul: 2.15,
  thing: 1.3,
  ore: 1.5,
  forge: 3.1,
  shrine: 2.25,
  well: 1.75,
  bud: 1.35,
  basin: 1.75,
  mirror: 2.75,
  cart: 1.7,
  load: 1.5,
  'work-lever': 1.75,
  'work-bell': 2.3,
  'work-valve': 1.9,
  'work-box': 1.4,
  'work-brazier': 1.95,
  'work-relic': 1.35,
  'work-altar': 2.1,
  'work-captive': 1.9,
  'work-ladder': 1.5,
  'work-order': 2.2,
  'work-horn': 2.6,
  'work-ride': 1.7,
};

/** Nothing may be left out: a height that is not a number would leave the hint in a corner of the screen. */
export const promptHeight = (use: Use): number => HEIGHT[use] ?? 1.7;
export const hasHeight = (use: string): boolean => use in HEIGHT;
