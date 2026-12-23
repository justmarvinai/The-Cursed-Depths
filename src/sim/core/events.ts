import type { EliteModifier } from '../../content/elites.ts';
import type { EnemyKind } from '../../content/enemies.ts';
import type { Element } from '../../content/hazards.ts';
import type { AttackWeight } from '../../content/weapons.ts';

/** Who caused damage: the player's weapon, a trap or explosion, or a lasting effect. */
export type HitBy = 'player' | 'hazard' | 'status';
export type BlastKind = 'dynamite' | 'charge' | 'keg';

/** Everything the simulation tells the outside world. Effects, sound and interface react to these. */
export type SimEvent =
  // The player
  | { type: 'swing'; attack: string; weight: AttackWeight; x: number; z: number; facing: number }
  | { type: 'heavyWindup'; x: number; z: number; duration: number }
  | { type: 'dash'; x: number; z: number; angle: number }
  | { type: 'dodge'; x: number; z: number }
  | {
      type: 'playerHurt';
      amount: number;
      x: number;
      z: number;
      angle: number;
      heavy: boolean;
      killed: boolean;
    }
  | { type: 'heal'; amount: number; x: number; z: number }
  | { type: 'drink'; x: number; z: number; duration: number }
  | { type: 'noPotion' }
  // Enemies
  | {
      type: 'hit';
      enemy: number;
      kind: EnemyKind;
      x: number;
      z: number;
      angle: number;
      amount: number;
      crit: boolean;
      weight: AttackWeight;
      killed: boolean;
      elite: boolean;
      by: HitBy;
      element: Element | null;
      /** The elite's shield took it. */
      shielded: boolean;
    }
  | {
      type: 'spawn';
      enemy: number;
      kind: EnemyKind;
      x: number;
      z: number;
      duration: number;
      elite: EliteModifier | null;
    }
  | {
      type: 'windup';
      enemy: number;
      kind: EnemyKind;
      attack: string;
      x: number;
      z: number;
      duration: number;
      heavy: boolean;
    }
  | {
      type: 'strike';
      enemy: number;
      kind: EnemyKind;
      attack: string;
      x: number;
      z: number;
      facing: number;
      heavy: boolean;
    }
  | { type: 'stagger'; enemy: number; kind: EnemyKind; x: number; z: number }
  | { type: 'block'; enemy: number; x: number; z: number; angle: number }
  | { type: 'guardBreak'; enemy: number; x: number; z: number; angle: number; duration: number }
  | { type: 'wallSlam'; enemy: number; kind: EnemyKind; x: number; z: number; angle: number }
  | { type: 'shield'; enemy: number; x: number; z: number; up: boolean }
  | { type: 'enrage'; enemy: number; x: number; z: number }
  | { type: 'enemyHeal'; enemy: number; x: number; z: number; amount: number }
  | { type: 'split'; x: number; z: number }
  | { type: 'status'; enemy: number; element: Element; x: number; z: number; frozen: boolean }
  | { type: 'shadowBurst'; enemy: number; x: number; z: number }
  // Explosives and traps
  | {
      type: 'bombThrown';
      bomb: number;
      x: number;
      z: number;
      toX: number;
      toZ: number;
      radius: number;
      duration: number;
    }
  | { type: 'bombReturned'; bomb: number; x: number; z: number; angle: number }
  | { type: 'chargeDropped'; bomb: number; x: number; z: number; radius: number; duration: number }
  | { type: 'bombGone'; bomb: number }
  | { type: 'kegLit'; keg: number; x: number; z: number; radius: number; duration: number }
  | { type: 'blast'; kind: BlastKind; x: number; z: number; radius: number }
  | { type: 'spikes'; trap: number; x: number; z: number; phase: 'click' | 'strike' | 'down' }
  | { type: 'cartWarn'; duration: number }
  | { type: 'cartHit'; x: number; z: number; angle: number }
  | { type: 'rockWarn'; rock: number; x: number; z: number; radius: number; duration: number }
  | { type: 'rockFall'; rock: number; x: number; z: number; radius: number }
  | { type: 'mire'; x: number; z: number; radius: number; duration: number }
  // The run
  | { type: 'drop'; pickup: number; x: number; z: number }
  | { type: 'pickup'; pickup: number; x: number; z: number }
  | { type: 'waveStart'; wave: number }
  | { type: 'waveCleared'; wave: number }
  | { type: 'roomDone'; next: string }
  | { type: 'gameOver'; wave: number; kills: number; time: number };
