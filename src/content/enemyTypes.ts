import type { Element } from './hazards.ts';

export type MineKind =
  'rat' | 'miner' | 'bat' | 'powder' | 'guard' | 'lantern' | 'fuseRat' | 'driller' | 'dowser' | 'crawler';
export type FrostKind =
  'frostling' | 'frozenMiner' | 'frostSpider' | 'iceHunter' | 'iceGolem' | 'frostWraith';
export type BossKind = 'foreman' | 'frostWarden';
export type EnemyKind = MineKind | FrostKind | BossKind;
export type EnemyRole = 'swarm' | 'melee' | 'assassin' | 'ranged' | 'defender' | 'support' | 'boss';

export interface EnemyAttack {
  id: string;
  /** How the attack reaches the player. */
  kind:
    | 'swing'
    | 'swoop'
    | 'throw'
    | 'burst'
    | 'line'
    | 'charge'
    | 'call'
    | 'roar'
    /** Runs straight ahead and through the player. */
    | 'rush'
    /** Jumps onto a marked spot. */
    | 'pounce'
    /** Sends a crack through the ground. */
    | 'crack'
    /** Blows itself up. */
    | 'detonate'
    /** Turns around itself with the weapon stretched out and follows the player. */
    | 'spin'
    /** Throws several bundles of dynamite. */
    | 'hurl'
    /** Jumps out of reach. */
    | 'hop'
    /** Shoots a piece of ice along a line that everybody can see. */
    | 'shoot'
    /** Throws a web onto the ground. */
    | 'web'
    /** Hits the ground: the blow itself, and lines of ice that run away from it. */
    | 'pound'
    /** Puts ice around a friend. */
    | 'ward'
    /** A line of cold that sweeps through the room. */
    | 'beam';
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
  /** Never used when the player is closer than this. */
  from?: number;
  /** Dazed for this long after running into a wall. */
  crash?: number;
  element?: Element;
  /** How cold it leaves the hero, for attacks made of frost. */
  chill?: number;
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
  /** How likely it is chosen for a group. */
  weight: number;
  /** Holds the player's attention. Throwers and supports never come without somebody in front. */
  front?: boolean;
  /** Never becomes an elite. */
  plain?: boolean;
  /** Gold it carries. */
  gold: number;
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
  /** Made of ice: the cold hardly touches it, but fire hurts it more. */
  cold?: boolean;
  /** On ice it attacks from this much further away and slides just as much further. */
  glides?: number;
  /** Metres it jumps aside after an attack. */
  skips?: number;
  /** Wears armour of ice. */
  plated?: boolean;
  attacks: readonly EnemyAttack[];
}
