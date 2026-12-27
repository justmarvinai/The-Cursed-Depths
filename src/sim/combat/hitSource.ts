import type { AttackWeight } from '../../content/weapons.ts';

/** What the rules need to know about a hit. Player attacks and explosions both fit. */
export interface HitSource {
  weight: AttackWeight;
  knockback: number;
  poise: number;
  guardBreak: boolean;
}

/** Only a heavy attack or the last blow of a combo gets through a shield, whatever it is made of. */
export const breaks = (s: HitSource): boolean => s.guardBreak || s.weight === 'finisher';

/** A small hurt without a push: burning, poison. */
export const TICK: HitSource = { weight: 'light', knockback: 0, poise: 0, guardBreak: false };

/** Traps and explosions always throw their victims off balance. */
export const hazardHit = (knockback: number): HitSource => ({
  weight: 'finisher',
  knockback,
  poise: 60,
  guardBreak: true,
});
