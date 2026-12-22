const DEG = Math.PI / 180;

export type AttackWeight = 'light' | 'finisher' | 'heavy';

export interface AttackDef {
  id: string;
  weight: AttackWeight;
  /** Seconds. */
  windup: number;
  active: number;
  recovery: number;
  /** Share of the recovery after which the next attack may start. */
  chainAt: number;
  /** Share of the recovery after which walking cancels the rest. */
  moveAt: number;
  /** Share of the weapon's base damage. */
  damage: number;
  /** The blade sweeps from one angle to the other, relative to facing. */
  sweepFrom: number;
  sweepTo: number;
  reach: number;
  /** Metres stepped forward. Shortened automatically when a target is close. */
  lunge: number;
  /** Share of the running speed kept while attacking, so a fight never stops the player. */
  walk: number;
  knockback: number;
  poise: number;
  guardBreak: boolean;
}

export interface WeaponDef {
  id: string;
  baseDamage: number;
  comboReset: number;
  combo: readonly AttackDef[];
  heavy: AttackDef;
}

export const LONGSWORD: WeaponDef = {
  id: 'longsword',
  baseDamage: 10,
  comboReset: 0.65,
  combo: [
    {
      id: 'slash',
      weight: 'light',
      windup: 0.09,
      active: 0.08,
      recovery: 0.17,
      chainAt: 0.35,
      moveAt: 0.7,
      damage: 1,
      sweepFrom: -68 * DEG,
      sweepTo: 62 * DEG,
      reach: 2.35,
      lunge: 0.55,
      walk: 0.8,
      knockback: 2.2,
      poise: 10,
      guardBreak: false,
    },
    {
      id: 'backslash',
      weight: 'light',
      windup: 0.1,
      active: 0.08,
      recovery: 0.19,
      chainAt: 0.35,
      moveAt: 0.7,
      damage: 1.1,
      sweepFrom: 62 * DEG,
      sweepTo: -58 * DEG,
      reach: 2.35,
      lunge: 0.55,
      walk: 0.8,
      knockback: 2.4,
      poise: 10,
      guardBreak: false,
    },
    {
      id: 'finisher',
      weight: 'finisher',
      windup: 0.17,
      active: 0.1,
      recovery: 0.3,
      chainAt: 0.7,
      moveAt: 0.75,
      damage: 1.7,
      sweepFrom: -85 * DEG,
      sweepTo: 70 * DEG,
      reach: 2.55,
      lunge: 0.95,
      walk: 0.68,
      knockback: 6,
      poise: 22,
      guardBreak: false,
    },
  ],
  heavy: {
    id: 'heavy',
    weight: 'heavy',
    windup: 0.38,
    active: 0.12,
    recovery: 0.36,
    chainAt: 0.75,
    moveAt: 0.8,
    damage: 2.2,
    sweepFrom: -115 * DEG,
    sweepTo: 105 * DEG,
    reach: 2.75,
    lunge: 0.9,
    walk: 0.55,
    knockback: 10,
    poise: 60,
    guardBreak: true,
  },
};
