import type { EnemyKind } from '../../content/enemies.ts';
import type { AttackWeight } from '../../content/weapons.ts';

/** Everything the simulation tells the outside world. Effects, sound and interface react to these. */
export type SimEvent =
  | { type: 'swing'; attack: string; weight: AttackWeight; x: number; z: number; facing: number }
  | { type: 'heavyWindup'; x: number; z: number; duration: number }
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
    }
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
  | { type: 'spawn'; enemy: number; kind: EnemyKind; x: number; z: number; duration: number }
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
  | { type: 'waveStart'; wave: number }
  | { type: 'waveCleared'; wave: number }
  | { type: 'gameOver'; wave: number; kills: number; time: number };
