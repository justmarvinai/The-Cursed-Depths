const DEG = Math.PI / 180;

export type EnemyKind = 'rat' | 'miner';

export interface EnemyAttack {
  id: string;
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
}

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  role: 'swarm' | 'melee';
  health: number;
  damage: number;
  /** Share of a wave's budget. */
  cost: number;
  packSize: number;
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
  attacks: readonly EnemyAttack[];
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  rat: {
    kind: 'rat',
    name: 'Cave Rat',
    role: 'swarm',
    health: 12,
    damage: 6,
    cost: 1,
    packSize: 3,
    radius: 0.32,
    mass: 0.4,
    speed: 4.3,
    turnRate: 9,
    poise: 1,
    commitAt: 1,
    staggerTime: 0.32,
    spawnTime: 0.75,
    waitDistance: 3.3,
    cooldown: [0.7, 1.7],
    attacks: [
      {
        id: 'leap',
        windup: 0.45,
        active: 0.3,
        recovery: 0.6,
        damage: 1,
        reach: 0.75,
        arc: 360 * DEG,
        lunge: 3,
        trackUntil: 0.75,
        heavy: false,
        range: 2.9,
      },
    ],
  },
  miner: {
    kind: 'miner',
    name: 'Cursed Miner',
    role: 'melee',
    health: 36,
    damage: 12,
    cost: 2,
    packSize: 1,
    radius: 0.45,
    mass: 1,
    speed: 2.15,
    turnRate: 5,
    poise: 18,
    commitAt: 0.4,
    staggerTime: 0.42,
    spawnTime: 1.15,
    waitDistance: 3.6,
    cooldown: [0.5, 1.3],
    attacks: [
      {
        id: 'overhead',
        windup: 0.78,
        active: 0.1,
        recovery: 0.72,
        damage: 1.2,
        reach: 2.15,
        arc: 62 * DEG,
        lunge: 0.5,
        trackUntil: 0.7,
        heavy: true,
        range: 1.9,
      },
      {
        id: 'sideswing',
        windup: 0.42,
        active: 0.12,
        recovery: 0.6,
        damage: 0.85,
        reach: 1.95,
        arc: 165 * DEG,
        lunge: 0.45,
        trackUntil: 0.6,
        heavy: false,
        range: 1.7,
      },
    ],
  },
};
