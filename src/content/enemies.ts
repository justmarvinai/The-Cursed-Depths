import { FOREMAN } from './foreman.ts';
import type { Element } from './hazards.ts';

const DEG = Math.PI / 180;

export type EnemyKind = 'rat' | 'miner' | 'bat' | 'powder' | 'guard' | 'lantern' | 'foreman';
export type EnemyRole = 'swarm' | 'melee' | 'assassin' | 'ranged' | 'defender' | 'support' | 'boss';

export interface EnemyAttack {
  id: string;
  /** How the attack reaches the player. */
  kind: 'swing' | 'swoop' | 'throw' | 'burst' | 'line' | 'charge' | 'call' | 'roar';
  windup: number;
  active: number;
  recovery: number;
  /** Share of the enemy's base damage. */
  damage: number;
  reach: number;
  /** Full width of the danger zone. */
  arc: number;
  /** Metres moved during the active phase. */
  lunge: number;
  /** Share of the wind-up during which the enemy still turns towards the player. */
  trackUntil: number;
  /** Heavy hits interrupt the player and show a ground marker. */
  heavy: boolean;
  /** Distance at which the enemy likes to start this attack. */
  range: number;
  element?: Element;
}

export interface EnemyDef {
  kind: EnemyKind;
  role: EnemyRole;
  health: number;
  damage: number;
  /** Share of a wave's budget. */
  cost: number;
  packSize: number;
  /** Most of this kind in one room at the same time. */
  most: number;
  /** First practice wave in which it can appear. */
  fromWave: number;
  radius: number;
  /** Pushes others aside in this proportion. */
  mass: number;
  speed: number;
  turnRate: number;
  /** Damage to poise needed before it flinches. */
  poise: number;
  /** From this share of the wind-up on, the enemy is committed: only finishers and heavies stop it. */
  commitAt: number;
  staggerTime: number;
  spawnTime: number;
  /** Distance kept while waiting for a turn to attack. */
  waitDistance: number;
  cooldown: readonly [number, number];
  /** Flies over props and ground traps. */
  flying?: boolean;
  /** Full width of the blocked front, and how long a broken guard stays open. */
  guard?: { arc: number; broken: number };
  /** Makes others nearby faster and stronger. */
  aura?: { radius: number; speed: number; damage: number };
  attacks: readonly EnemyAttack[];
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  rat: {
    kind: 'rat',
    role: 'swarm',
    health: 12,
    damage: 6,
    cost: 1,
    packSize: 3,
    most: 9,
    fromWave: 1,
    radius: 0.32,
    mass: 0.4,
    speed: 4.5,
    turnRate: 9,
    poise: 1,
    commitAt: 1,
    staggerTime: 0.32,
    spawnTime: 0.75,
    waitDistance: 3.3,
    cooldown: [0.6, 1.5],
    attacks: [
      {
        id: 'leap',
        kind: 'swing',
        windup: 0.42,
        active: 0.3,
        recovery: 0.6,
        damage: 1,
        reach: 0.75,
        arc: 360 * DEG,
        lunge: 3.2,
        trackUntil: 0.8,
        heavy: false,
        range: 2.9,
      },
    ],
  },
  miner: {
    kind: 'miner',
    role: 'melee',
    health: 36,
    damage: 12,
    cost: 2,
    packSize: 1,
    most: 8,
    fromWave: 1,
    radius: 0.45,
    mass: 1,
    speed: 2.7,
    turnRate: 5.5,
    poise: 18,
    commitAt: 0.4,
    staggerTime: 0.42,
    spawnTime: 1.15,
    waitDistance: 3.6,
    cooldown: [0.4, 1.1],
    attacks: [
      {
        id: 'overhead',
        kind: 'swing',
        windup: 0.76,
        active: 0.1,
        recovery: 0.7,
        damage: 1.2,
        reach: 2.15,
        arc: 62 * DEG,
        lunge: 0.7,
        trackUntil: 0.74,
        heavy: true,
        range: 2,
      },
      {
        id: 'sideswing',
        kind: 'swing',
        windup: 0.42,
        active: 0.12,
        recovery: 0.58,
        damage: 0.85,
        reach: 1.95,
        arc: 165 * DEG,
        lunge: 0.75,
        trackUntil: 0.7,
        heavy: false,
        range: 1.9,
      },
    ],
  },
  bat: {
    kind: 'bat',
    role: 'assassin',
    health: 14,
    damage: 7,
    cost: 1.5,
    packSize: 2,
    most: 4,
    fromWave: 3,
    radius: 0.36,
    mass: 0.35,
    speed: 4.7,
    turnRate: 7,
    poise: 1,
    commitAt: 1,
    staggerTime: 0.45,
    spawnTime: 0.8,
    waitDistance: 5,
    cooldown: [1.2, 2.5],
    flying: true,
    attacks: [
      {
        id: 'swoop',
        kind: 'swoop',
        windup: 0.65,
        active: 0.5,
        recovery: 0.25,
        damage: 1,
        reach: 0.7,
        arc: 360 * DEG,
        lunge: 6.6,
        trackUntil: 0.5,
        heavy: false,
        range: 5.4,
      },
    ],
  },
  powder: {
    kind: 'powder',
    role: 'ranged',
    health: 26,
    damage: 16,
    cost: 2.5,
    packSize: 1,
    most: 3,
    fromWave: 4,
    radius: 0.42,
    mass: 0.8,
    speed: 3.1,
    turnRate: 6,
    poise: 9,
    commitAt: 1,
    staggerTime: 0.5,
    spawnTime: 1.1,
    waitDistance: 6.6,
    cooldown: [1.6, 2.8],
    attacks: [
      {
        id: 'throw',
        kind: 'throw',
        windup: 0.74,
        active: 0.12,
        recovery: 0.7,
        damage: 1,
        reach: 1.75,
        arc: 360 * DEG,
        lunge: 0,
        trackUntil: 0.95,
        heavy: true,
        range: 9.5,
      },
    ],
  },
  guard: {
    kind: 'guard',
    role: 'defender',
    health: 70,
    damage: 14,
    cost: 4,
    packSize: 1,
    most: 2,
    fromWave: 6,
    radius: 0.58,
    mass: 2.4,
    speed: 2.1,
    turnRate: 2.7,
    poise: 34,
    commitAt: 0.35,
    staggerTime: 0.5,
    spawnTime: 1.3,
    waitDistance: 2.7,
    cooldown: [0.7, 1.5],
    guard: { arc: 150 * DEG, broken: 3.2 },
    attacks: [
      {
        id: 'bash',
        kind: 'swing',
        windup: 0.82,
        active: 0.24,
        recovery: 0.95,
        damage: 1.15,
        reach: 1.55,
        arc: 100 * DEG,
        lunge: 2.6,
        trackUntil: 0.7,
        heavy: true,
        range: 3.1,
      },
      {
        id: 'shove',
        kind: 'swing',
        windup: 0.5,
        active: 0.12,
        recovery: 0.65,
        damage: 0.7,
        reach: 1.6,
        arc: 120 * DEG,
        lunge: 0.5,
        trackUntil: 0.7,
        heavy: false,
        range: 1.7,
      },
    ],
  },
  lantern: {
    kind: 'lantern',
    role: 'support',
    health: 40,
    damage: 6,
    cost: 3.5,
    packSize: 1,
    most: 1,
    fromWave: 7,
    radius: 0.42,
    mass: 0.8,
    speed: 3,
    turnRate: 6,
    poise: 14,
    commitAt: 0.5,
    staggerTime: 0.55,
    spawnTime: 1.2,
    waitDistance: 7,
    cooldown: [1.4, 2.4],
    aura: { radius: 5, speed: 1.28, damage: 1.25 },
    attacks: [
      {
        id: 'burst',
        kind: 'burst',
        windup: 0.8,
        active: 0.12,
        recovery: 0.8,
        damage: 1.3,
        reach: 2.5,
        arc: 360 * DEG,
        lunge: 0,
        trackUntil: 1,
        heavy: true,
        range: 2.3,
        element: 'shadow',
      },
    ],
  },
  foreman: FOREMAN,
};
/** Everybody who lives in packs. Bosses stand alone. */
export const ENEMY_KINDS = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => ENEMIES[k].role !== 'boss');

/** No warning is ever shorter than this, whatever makes an enemy faster. */
export const MIN_WARNING = { light: 0.35, heavy: 0.7 } as const;
