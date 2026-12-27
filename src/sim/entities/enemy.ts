import { enemyDamageScale, enemyHealthScale, GUARD, HIT_STOP, PLAYER } from '../../content/balance.ts';
import { CHAMPION, CHAMPIONS, type ChampionId } from '../../content/champions.ts';
import { ELITE, type EliteModifier } from '../../content/elites.ts';
import {
  ENEMIES,
  type EnemyAttack,
  type EnemyDef,
  type EnemyKind,
  MIN_WARNING,
} from '../../content/enemies.ts';
import { BLINK, KINDLE, TICK_BOMB } from '../../content/fire.ts';
import { ICE, NOVA, PLATES } from '../../content/frost.ts';
import { type Element, WALL_SLAM } from '../../content/hazards.ts';
import { BOND, CORRUPT, SHARDS, VOID } from '../../content/tomb.ts';
import { BELLY, BUSH, VEIL } from '../../content/wild.ts';
import { angleDelta, angleOf, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import { steer } from '../ai/movement.ts';
import { Marks } from '../combat/edge.ts';
import { breaks, type HitSource, TICK } from '../combat/hitSource.ts';
import { StatusSet } from '../combat/status.ts';
import type { HitBy } from '../core/events.ts';
import type { World } from '../world.ts';
import { EliteState } from './elite.ts';
import { blink, burstLater, cornered, joinHunt, leaveTrail, onShell, scald } from './embers.ts';
import { Mind } from './mind.ts';
import { aimJump, crash, pickAttack, skipAside, stepJump, strikeNow, wayIsFree } from './moves.ts';
import { evade, hush, isCorrupt, loosen, parry, plunge, rethinks, stepShards, stepStalk } from './shades.ts';
import { aimGrasp, burrow, stepVeil, stepVolley } from './thorns.ts';

export type EnemyState =
  'spawn' | 'idle' | 'alert' | 'return' | 'approach' | 'windup' | 'attack' | 'recover' | 'stagger' | 'dead';

/** Seconds a dead body stays in the world, so it can crumble. */
export const CORPSE_TIME = 1.5;

/** Attacks whose work is done by something that leaves the body. */
const AFAR: ReadonlySet<EnemyAttack['kind']> = new Set([
  'throw',
  'crack',
  'detonate',
  'shoot',
  'web',
  'ward',
  'fan',
  'lump',
  'kindle',
  'raise',
  'glob',
  'grasp',
  'mend',
  'sow',
  'stalk',
  'shards',
  'bond',
]);

/** Metres in which the next blow of a string still makes sense. */
const STRING_REACH = 3.4;

/** Metres and seconds after which an enemy without a way digs itself out. */
const LOST = { step: 0.5, near: 4, time: 4 } as const;

export interface SpawnOptions {
  elite?: EliteModifier;
  /** A named one. It brings everything else with it. */
  champion?: ChampionId;
  /** A strong one that keeps the door to the next level shut. */
  guard?: boolean;
  /** Size and health compared to a normal one of its kind. */
  size?: number;
  health?: number;
  /** Depth of its home. Decides how strong it is. */
  floor?: number;
  /** Lives here and does not know about the player yet. */
  home?: Home;
  /** Climbs out of the ground and knows everything already. */
  rises?: boolean;
  /** Was dead before. Nobody is called back twice, and there is nothing more to gain. */
  again?: boolean;
}

/** Where an enemy of the open world belongs. */
export interface Home {
  pack: string;
  x: number;
  z: number;
  radius: number;
  /** A small group. It fights for itself: it calls nobody else, and nobody else calls it. */
  small?: boolean;
}

export class Enemy {
  readonly id: number;
  readonly def: EnemyDef;
  readonly elite: EliteState | null;
  /** The door to the next level stays shut while it lives. */
  readonly strong: boolean;
  readonly status = new StatusSet();
  /** What the hero's weapon has left behind. */
  readonly marks = new Marks();
  readonly size: number;
  readonly radius: number;
  readonly mass: number;
  readonly floor: number;
  readonly home: Home | null;
  readonly mind: Mind | null;
  x: number;
  z: number;
  px: number;
  pz: number;
  facing: number;
  pfacing: number;
  private lost = 0;
  private lostX = 0;
  private lostZ = 0;
  vx = 0;
  vz = 0;
  health: number;
  readonly maxHealth: number;
  state: EnemyState = 'spawn';
  /** Seconds spent in the current state, now and one step ago. */
  t = 0;
  pt = 0;
  attack: EnemyAttack | null = null;
  /** Length of the current warning. Fast enemies warn shorter, but never too short. */
  windup = 1;
  /** Length of the current stagger, and why it happened. */
  staggerFor = 1;
  guardBroken = false;
  freeze = 0;
  /** Direction of the last hit, for reactions and falling. */
  hitAngle = 0;
  /** Permission to attack, handed out by the director. */
  hasToken = false;
  cooldown: number;
  waited = 0;
  /** Where a jump will end. */
  readonly goal = { x: 0, z: 0 };
  /** It has used up what it would leave behind. */
  spent = false;
  orbit: 1 | -1;
  orbitTimer = 0;
  /** Plates of ice that are left. The last crack counts as half. */
  plates: number;
  /** Who holds ice around this one, and for how much longer. Nothing hurts it until then. */
  ward: Enemy | null = null;
  wardLeft = 0;
  /** Embers that the Ember Twins have left in it, and seconds until they go out. */
  embers = 0;
  embersLeft = 0;
  /** Seconds in which its weapon burns. */
  kindled = 0;
  /** Seconds until it can vanish again, and until the lava can hurt it again. */
  blinkIn = 0;
  scalded = 0;
  /** How well it is hidden: 1 is as good as gone. And seconds in which everybody can see it. */
  veil = 0;
  pveil = 0;
  seen = 0;
  /** Metres since the last leaf that moved. */
  rustled = 0;
  /** Seconds until a spore mother can help again, and until she can throw seeds again. */
  mendIn = 0;
  sowIn = 0;
  /** Things thrown in this attack so far. */
  spat = 0;
  /** Who has thrown the seed that it came from. */
  parent = 0;
  /** Seconds somebody with roots has not been able to reach the hero. */
  outOfReach = 0;
  /** Seconds that roots of the hero hold it. It can still strike. */
  snared = 0;
  /** Who shares every wound with it, who has seen to that, and for how much longer. */
  bond: Enemy | null = null;
  bondBy: Enemy | null = null;
  bondLeft = 0;
  private sharing = false;
  /** Seconds until it can step aside or strike back again. */
  evadeIn = 0;
  parryIn = 0;
  /** It has fallen into the void. Nothing of it is left. */
  fell = false;
  /** Comes from another layer, and the curse moves it. */
  readonly corrupt: boolean;
  /** Parts of a point of health that were not enough for a whole one yet. */
  private mended = 0;
  readonly raised: boolean;
  /** How long it takes to come out of the ground, or out of the smoke. */
  arrival: number;
  /** Metres since the last flame it has left behind. */
  private trail = 0;
  /** Longer way of an attack that began on ice. */
  private glide = 1;
  /** Seconds it still flies aside. */
  skipping = 0;
  /** Effect of lantern bearers and commanders nearby. The world sets both before each step. */
  auraSpeed = 1;
  auraDamage = 1;

  private readonly baseDamage: number;
  protected readonly maxPoise: number;
  protected poise: number;
  protected poiseTimer = 0;
  private knockX = 0;
  private knockZ = 0;
  private slammed = false;
  protected struck = false;
  protected followUp: EnemyAttack | null = null;

  constructor(world: World, id: number, kind: EnemyKind, x: number, z: number, options: SpawnOptions = {}) {
    this.id = id;
    this.def = ENEMIES[kind];
    const champion = options.champion ? CHAMPIONS[options.champion] : null;
    const elite = champion?.modifiers ?? (options.elite ? [options.elite] : null);
    this.size = (options.size ?? 1) * (champion?.size ?? (elite ? ELITE.size : 1));
    this.radius = this.def.radius * this.size;
    this.mass = this.def.mass * (champion ? CHAMPION.mass : elite ? ELITE.mass : 1);
    this.floor = options.floor ?? world.floor;
    this.home = options.home ?? null;
    this.corrupt = this.def.role !== 'boss' && isCorrupt(world.look, kind);
    this.mind = this.home ? new Mind() : null;
    this.x = this.px = x;
    this.z = this.pz = z;
    this.facing = this.pfacing = this.home
      ? world.aiRng.range(-3, 3)
      : angleOf(world.player.x - x, world.player.z - z);
    const share = (options.health ?? 1) * (champion?.health ?? (elite ? ELITE.health : 1));
    this.maxHealth = Math.round(this.def.health * share * enemyHealthScale(world.layer, this.floor));
    this.health = this.maxHealth;
    this.strong = options.guard === true || champion !== null;
    this.elite = elite ? new EliteState(elite, this.maxHealth, options.champion) : null;
    this.baseDamage =
      this.def.damage *
      (champion?.damage ?? (elite ? ELITE.damage : 1)) *
      enemyDamageScale(world.layer, this.floor);
    this.maxPoise = this.poise = this.def.poise * (champion ? CHAMPION.poise : elite ? ELITE.poise : 1);
    this.plates = this.def.plated ? PLATES.count : 0;
    this.raised = options.again ?? false;
    this.arrival = this.def.spawnTime;
    this.cooldown = world.aiRng.range(0.2, this.def.cooldown[1] * 0.7);
    if (this.def.veiled && this.home && !options.rises) this.veil = this.pveil = 1;
    this.orbit = world.aiRng.sign();
    if ((this.home && !options.rises) || this.def.role === 'boss') {
      this.state = 'idle';
      return;
    }
    this.appear(world);
  }

  private appear(world: World): void {
    world.emit({
      type: 'spawn',
      enemy: this.id,
      kind: this.def.kind,
      x: this.x,
      z: this.z,
      duration: this.def.spawnTime,
      elite: this.elite?.modifiers[0] ?? null,
    });
  }

  /** Knows about the player and wants to fight. */
  get engaged(): boolean {
    return this.state !== 'dead' && this.state !== 'idle' && this.state !== 'return';
  }

  get targetable(): boolean {
    return this.state !== 'dead' && !this.sunken && !(this.state === 'spawn' && this.t < this.arrival * 0.55);
  }

  /** Nothing but a shadow on the ground. */
  get sunken(): boolean {
    return this.state === 'attack' && this.attack?.kind === 'stalk';
  }

  /** Nobody can bump into it. */
  get bodiless(): boolean {
    return this.sunken;
  }

  /** Crystals that still circle around it. They grow back while it rests. */
  get shards(): number {
    if (this.attack?.kind !== 'shards') return SHARDS.count;
    return this.state === 'attack' || this.state === 'recover' ? SHARDS.count - this.spat : SHARDS.count;
  }

  /** Pretends to be a bush, or a broken hand. */
  get disguised(): boolean {
    return (this.def.hides ?? false) && this.state === 'idle';
  }

  /** Lies on its back. */
  get tipped(): boolean {
    return (this.def.tips ?? false) && this.state === 'stagger' && this.guardBroken;
  }

  /** Is it being thrown through the room right now? */
  get thrown(): boolean {
    return Math.hypot(this.knockX, this.knockZ) > 3;
  }

  get speed(): number {
    const swift = this.elite?.has('swift') ? ELITE.swift.speed : 1;
    const cursed = this.corrupt ? CORRUPT.speed : 1;
    const bare = this.def.plated && this.plates <= 0 ? PLATES.light : 1;
    return (
      this.def.speed *
      (swift * bare * cursed) *
      this.auraSpeed *
      this.status.pace *
      this.marks.pace(this) *
      (this.elite?.enraged ? 1.2 : 1)
    );
  }

  get damage(): number {
    return (
      this.baseDamage * this.auraDamage * (this.kindled > 0 ? KINDLE.damage : 1) * this.marks.damage(this)
    );
  }

  /** How much faster than normal it attacks. */
  protected get pace(): number {
    return (this.elite?.enraged ? ELITE.enraged.pace : 1) * this.marks.attack(this);
  }

  /** Same scale as the player's: 0-1 wind-up, 1-2 active, 2-3 recovery. */
  attackPhase(time: number): number {
    const a = this.attack;
    if (!a) return 0;
    if (this.state === 'windup') return Math.min(1, time / this.windup);
    if (this.state === 'attack') return 1 + Math.min(1, time / a.active);
    if (this.state === 'recover') return 2 + Math.min(1, time / a.recovery);
    return 0;
  }

  /** Its body is full of ice and bursts after death. Whoever burns has none left. */
  get bursts(): boolean {
    return this.def.kind === 'frozenMiner' && this.status.burn <= 0 && !this.fell;
  }

  /** Seconds the dead body stays, so it can crumble. */
  get corpseTime(): number {
    if (this.fell) return VOID.climb;
    if (this.def.kind === 'magmaTick') return this.spent ? 0 : TICK_BOMB.wait + 0.2;
    return this.bursts ? NOVA.wait : CORPSE_TIME;
  }

  /** How well its feet hold here. 1 is normal. */
  grip(world: World): number {
    if (this.def.flying || !world.onIce(this.x, this.z)) return 1;
    return this.def.cold ? ICE.native : ICE.grip;
  }

  /** The ice around it breaks. */
  dropWard(world: World): void {
    const by = this.ward?.id ?? 0;
    this.ward = null;
    this.wardLeft = 0;
    world.emit({ type: 'ward', enemy: this.id, by, x: this.x, z: this.z, up: false });
  }

  /** Loses armour. Returns true if that was the last of it. */
  crack(world: World, share: number, angle: number): boolean {
    if (this.plates <= 0) return false;
    const before = Math.ceil(this.plates);
    this.plates = Math.max(0, this.plates - share);
    const left = Math.ceil(this.plates);
    if (left < before) world.emit({ type: 'plate', enemy: this.id, x: this.x, z: this.z, angle, left });
    if (this.plates > 0) return false;
    this.daze(world, PLATES.open * (this.elite ? ELITE.stagger : 1));
    return true;
  }

  /** Fire works on everything made of ice. */
  melt(world: World, seconds: number): void {
    if (this.plates > 0) this.crack(world, PLATES.melts * seconds, this.hitAngle);
    if (this.ward) this.wardLeft -= seconds * 4;
  }

  /** Too far into the swing to be stopped by a light hit. Shown to the player by a glow. */
  get committed(): boolean {
    if (this.state === 'attack') return this.def.commitAt < 1;
    return this.state === 'windup' && this.attackPhase(this.t) >= this.def.commitAt && this.def.commitAt < 1;
  }

  /** The shield side is up while walking and during the warning. After an attack it is open. */
  get guarding(): boolean {
    return this.def.guard !== undefined && (this.state === 'approach' || this.state === 'windup');
  }

  enter(state: EnemyState): void {
    this.state = state;
    this.t = this.pt = 0;
  }

  step(world: World, dt: number): void {
    this.px = this.x;
    this.pz = this.z;
    this.pfacing = this.facing;
    this.pt = this.t;
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    if (this.state !== 'dead') {
      this.status.step(world, this, dt);
      this.marks.step(world, this, dt);
      this.elite?.step(world, this, dt);
    }
    this.t += dt;
    this.cooldown -= dt;
    this.poiseTimer -= dt;
    this.blinkIn -= dt;
    this.embersLeft -= dt;
    if (this.embersLeft <= 0) this.embers = 0;
    this.scalded -= dt;
    this.mendIn -= dt;
    this.sowIn -= dt;
    this.snared -= dt;
    this.evadeIn -= dt;
    this.parryIn -= dt;
    if (this.bond) {
      this.bondLeft -= dt;
      if (this.bondLeft <= 0) loosen(world, this);
    }
    if (this.def.veiled) stepVeil(world, this, dt);
    if (this.poiseTimer <= 0) this.poise = this.maxPoise;
    if (this.kindled > 0) {
      this.kindled -= dt;
      if (this.kindled <= 0)
        world.emit({ type: 'kindle', enemy: this.id, by: 0, x: this.x, z: this.z, up: false });
    }
    if (this.ward) {
      this.wardLeft -= dt;
      if (this.wardLeft <= 0) this.dropWard(world);
    }

    switch (this.state) {
      case 'spawn':
        if (this.t >= this.arrival) {
          this.arrival = this.def.spawnTime;
          this.enter(this.homed ? 'idle' : 'approach');
          this.homed = false;
        }
        break;
      case 'idle':
      case 'alert':
      case 'return':
        this.mind?.step(world, this, dt);
        break;
      case 'approach':
        this.stepApproach(world, dt);
        break;
      case 'windup':
        this.stepWindup(world, dt);
        break;
      case 'attack':
        this.stepAttack(world, dt);
        break;
      case 'recover':
        this.brake(dt, this.grip(world));
        if (this.attack && this.t >= (this.attack.recovery * (this.followUp ? 0.35 : 1)) / this.pace)
          this.finishAttack(world);
        break;
      case 'stagger':
        this.brake(dt, this.grip(world));
        if (this.t >= this.staggerFor) {
          this.guardBroken = false;
          this.enter('approach');
        }
        break;
      case 'dead':
        this.brake(dt, this.grip(world));
        burstLater(world, this);
        break;
    }
    this.stepKnockback(world, dt);
    if (world.field.hollow && this.state !== 'dead' && this.state !== 'spawn') plunge(world, this);
    // Roots around the legs. The arms are free.
    if (this.snared > 0) this.vx = this.vz = 0;
    if (this.vx !== 0 || this.vz !== 0) {
      // Nobody walks into lava of their own free will, except for those who live in it.
      const wall = world.field.move(
        this,
        this.vx * dt,
        this.vz * dt,
        this.radius,
        this.def.flying,
        !this.def.wades && this.scalded <= 0,
      );
      if (wall && this.state === 'approach' && this.orbitTimer < 0.6) this.orbit = this.orbit === 1 ? -1 : 1;
    }
    if (world.field.lava && this.state !== 'dead' && this.state !== 'spawn') scald(world, this);
  }

  brake(dt: number, grip = 1): void {
    const f = Math.exp(-14 * grip * dt);
    this.vx *= f;
    this.vz *= f;
  }

  push(angle: number, speed: number): void {
    this.knock(angle, speed);
    // Whoever jumps for the shore does not break any bones.
    this.slammed = true;
  }

  private knock(angle: number, speed: number): void {
    // No blow in the world moves something with roots.
    if (this.def.rooted) return;
    this.knockX = dirX(angle) * speed;
    this.knockZ = dirZ(angle) * speed;
    this.slammed = false;
  }

  private stepKnockback(world: World, dt: number): void {
    const kick = Math.hypot(this.knockX, this.knockZ);
    if (kick <= 0.05) return;
    const fromX = this.x;
    const fromZ = this.z;
    const wall = world.field.move(this, this.knockX * dt, this.knockZ * dt, this.radius, this.def.flying);
    const moved = Math.hypot(this.x - fromX, this.z - fromZ);
    const f = Math.exp(-9 * (this.grip(world) < 1 ? ICE.thrown : 1) * dt);
    this.knockX *= f;
    this.knockZ *= f;
    // Thrown hard against rock: that hurts, and it takes a moment to get up.
    if (wall && !this.slammed && kick > WALL_SLAM.speed && moved < kick * dt * 0.6 && this.state !== 'dead') {
      this.slammed = true;
      const angle = angleOf(this.knockX, this.knockZ);
      this.knockX *= -0.2;
      this.knockZ *= -0.2;
      const amount = Math.round(WALL_SLAM.damage * enemyHealthScale(world.layer, this.floor));
      world.emit({ type: 'wallSlam', enemy: this.id, kind: this.def.kind, x: this.x, z: this.z, angle });
      this.takeHit(world, amount, false, TICK, angle, 'hazard');
      if (this.health > 0) this.daze(world, WALL_SLAM.dazed);
    }
  }

  protected stepApproach(world: World, dt: number): void {
    const p = world.player;
    if (p.beyond > 0 && this.def.role !== 'boss') {
      // Whoever has no home to go back to stands there and does not understand.
      if (this.mind) this.mind.loses(world, this);
      else this.brake(dt);
      return;
    }
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const toPlayer = angleOf(dx, dz);
    this.facing = turnTowards(
      this.facing,
      toPlayer,
      this.def.turnRate * this.status.pace * this.marks.pace(this) * dt,
    );
    this.waited += dt;
    if (this.mind?.givesUp(world, this, dt)) return;
    if (p.state === 'dead') {
      // Nothing left to fight: slow down and stare.
      this.brake(dt);
      return;
    }
    if (this.skipping > 0) {
      this.skipping -= dt;
      return;
    }
    if (cornered(this, dist) && blink(world, this)) return;
    if (this.def.evades) {
      this.skipping = evade(world, this, dist);
      if (this.skipping > 0) return;
    }
    if (this.def.rooted && burrow(world, this, dist, dt)) return;
    if (this.attack && (dist < (this.attack.from ?? 0) || rethinks(this, dist))) this.attack = null;
    const attack = this.attack ?? pickAttack(world, this, dist);
    this.attack = attack;
    const far = this.def.glides && world.onIce(this.x, this.z) ? this.def.glides : 1;
    // A support only defends itself, so it needs nobody's permission.
    const allowed = this.hasToken || (this.def.role === 'support' && this.cooldown <= 0);
    if (
      allowed &&
      attack &&
      dist < attack.range * far + PLAYER.radius &&
      Math.abs(angleDelta(this.facing, toPlayer)) < 0.5 &&
      world.director.mayStart() &&
      wayIsFree(world, this, attack)
    ) {
      this.startWindup(world, attack);
      return;
    }
    steer(world, this, dx, dz, dist, dt);
    if (this.isLost(world, dist, dt)) this.digOut(world);
  }

  /** Wants to get to the player but has been standing in the same corner for a while. */
  private isLost(world: World, dist: number, dt: number): boolean {
    const p = world.player;
    if (
      this.def.flying ||
      Math.hypot(this.x - this.lostX, this.z - this.lostZ) > LOST.step ||
      dist < LOST.near ||
      world.field.lineClear(this.x, this.z, p.x, p.z, this.radius)
    ) {
      this.lostX = this.x;
      this.lostZ = this.z;
      this.lost = 0;
      return false;
    }
    this.lost += dt;
    return this.lost > LOST.time;
  }

  /** Digs in and comes up again where the player can be reached, so that no fight stays open forever. */
  private digOut(world: World): void {
    const p = world.player;
    this.lost = 0;
    for (let i = 0; i < 24; i++) {
      const a = world.aiRng.range(0, Math.PI * 2);
      const r = world.aiRng.range(LOST.near, LOST.near + 3);
      const at = { x: p.x + dirX(a) * r, z: p.z + dirZ(a) * r };
      if (world.field.dry(at.x, at.z) < this.radius + 0.15 || world.flow.steps(at.x, at.z) > r * 1.8)
        continue;
      this.comeUp(world, at.x, at.z);
      return;
    }
  }

  /** Has lost the way back. Under the ground every way is straight. */
  digHome(world: World, x: number, z: number): void {
    world.emit({ type: 'burrow', enemy: this.id, kind: this.def.kind, x: this.x, z: this.z });
    this.homed = true;
    this.comeUp(world, x, z);
  }

  /** Comes up at home and has forgotten the player. */
  private homed = false;

  private comeUp(world: World, x: number, z: number): void {
    this.releaseToken(world);
    this.x = this.px = x;
    this.z = this.pz = z;
    this.vx = this.vz = this.knockX = this.knockZ = 0;
    this.enter('spawn');
    this.appear(world);
  }

  /** Stops dead, whatever has pushed it. */
  protected halt(): void {
    this.vx = this.vz = this.knockX = this.knockZ = 0;
  }

  /** Leaves this place and comes out of the smoke or out of the ground somewhere else. */
  appearAt(x: number, z: number, seconds: number): void {
    this.attack = null;
    this.hasToken = false;
    this.x = this.px = x;
    this.z = this.pz = z;
    this.vx = this.vz = this.knockX = this.knockZ = 0;
    this.blinkIn = BLINK.again;
    this.cooldown = Math.min(this.cooldown, 0.35);
    this.arrival = seconds;
    this.enter('spawn');
  }

  /** Strikes back at once, whoever else is busy. */
  answer(world: World, attack: EnemyAttack): void {
    this.startWindup(world, attack);
  }

  protected startWindup(world: World, attack: EnemyAttack): void {
    this.enter('windup');
    this.attack = attack;
    this.windup = Math.max(
      Math.min(attack.windup, attack.heavy ? MIN_WARNING.heavy : MIN_WARNING.light),
      attack.windup / this.pace,
    );
    this.struck = false;
    this.vx = 0;
    this.vz = 0;
    this.glide = this.def.glides && world.onIce(this.x, this.z) ? this.def.glides : 1;
    this.trail = 0;
    this.spat = 0;
    if (attack.kind === 'pounce') aimJump(world, this, attack, this.goal);
    if (attack.kind === 'grasp') aimGrasp(world, this);
    if (this.def.hunts) joinHunt(world, this);
    world.director.started();
    world.emit({
      type: 'windup',
      enemy: this.id,
      kind: this.def.kind,
      attack: attack.id,
      x: this.x,
      z: this.z,
      duration: this.windup,
      heavy: attack.heavy,
    });
  }

  protected stepWindup(world: World, dt: number): void {
    const a = this.attack;
    if (!a) {
      this.enter('approach');
      return;
    }
    if (this.t < this.windup * a.trackUntil) {
      const aim = angleOf(world.player.x - this.x, world.player.z - this.z);
      this.facing = turnTowards(this.facing, aim, this.def.turnRate * 0.8 * dt);
      if (a.kind === 'pounce') aimJump(world, this, a, this.goal);
      if (a.kind === 'grasp') aimGrasp(world, this);
    }
    if (this.t < this.windup) return;
    this.enter('attack');
    world.emit({
      type: 'strike',
      enemy: this.id,
      kind: this.def.kind,
      attack: a.id,
      x: this.x,
      z: this.z,
      facing: this.facing,
      heavy: a.heavy,
    });
    strikeNow(world, this, a);
  }

  protected stepAttack(world: World, dt: number): void {
    const a = this.attack;
    if (!a) {
      this.enter('approach');
      return;
    }
    if (a.kind === 'pounce') {
      stepJump(world, this, a, dt);
      if (this.t >= a.active) this.enter('recover');
      return;
    }
    if (a.kind === 'stalk') {
      if (!stepStalk(world, this, a, dt)) return;
      this.followUp = this.def.attacks.find((o) => o.id === a.next) ?? null;
      this.enter('recover');
      return;
    }
    if (a.kind === 'shards') stepShards(world, this, a, dt);
    const step = ((a.lunge * this.glide) / a.active) * dt;
    const wall =
      step > 0 &&
      world.field.move(
        this,
        dirX(this.facing) * step,
        dirZ(this.facing) * step,
        this.radius,
        this.def.flying,
        !this.def.wades,
      );
    if (a.trail) this.trail = leaveTrail(world, this, this.trail + step);
    if (a.kind === 'glob') stepVolley(world, this, a);
    const p = world.player;
    if (!this.struck && a.damage > 0 && !AFAR.has(a.kind)) {
      const dx = p.x - this.x;
      const dz = p.z - this.z;
      const dist = Math.hypot(dx, dz);
      const angle = angleOf(dx, dz);
      const inArc = a.arc >= Math.PI * 1.9 || Math.abs(angleDelta(this.facing, angle)) <= a.arc / 2 + 0.12;
      // Too close for arms that are so long.
      const inside = a.hollow !== undefined && dist < a.hollow * this.size;
      if (dist < a.reach * this.size + PLAYER.radius * 0.7 && inArc && !inside) {
        this.struck = true;
        const amount = this.damage * a.damage;
        const hit = p.takeHit(world, amount, dist > 0.05 ? angle : this.facing, a.heavy, {
          by: this,
          ...(a.element && { element: a.element }),
          ...(a.chill !== undefined && { chill: a.chill }),
          burn: a.burn || this.kindled > 0,
          ...(a.venom !== undefined && { venom: a.venom }),
        });
        if (hit && this.elite?.has('vampiric')) this.heal(world, amount * ELITE.vampiric.heal);
        if (hit && a.holds) p.hold.grab(world, a.holds);
      }
    }
    // A bat that misses and meets the rock is an easy target for a moment.
    if (wall && a.kind === 'swoop' && this.t > a.active * 0.3) {
      this.vx = this.vz = 0;
      this.daze(world, this.def.staggerTime * 2);
      return;
    }
    if (wall && a.crash && this.t > a.active * 0.15) {
      this.vx = this.vz = 0;
      const seconds = a.crash * (this.elite ? ELITE.stagger : 1);
      crash(world, this, seconds);
      this.tip(world, seconds);
      return;
    }
    if (this.t >= a.active) {
      // After a big swing the miner sometimes follows up if the player stays close.
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      const next = this.def.attacks[1];
      this.followUp = a.id === 'overhead' && next && d < 2.5 && world.aiRng.chance(0.45) ? next : null;
      if (a.next && d < STRING_REACH) this.followUp = this.def.attacks.find((o) => o.id === a.next) ?? null;
      this.enter('recover');
    }
  }

  protected finishAttack(world: World): void {
    if (this.followUp && world.player.state !== 'dead') {
      const next = this.followUp;
      this.followUp = null;
      this.startWindup(world, next);
      return;
    }
    this.releaseToken(world);
    this.enter('approach');
    if (this.def.skips) this.skipping = skipAside(world, this, this.def.skips);
  }

  releaseToken(world: World): void {
    this.hasToken = false;
    this.waited = 0;
    this.attack = null;
    this.followUp = null;
    this.cooldown = world.aiRng.range(this.def.cooldown[0], this.def.cooldown[1]) / this.pace;
  }

  /** Falls on its back, if it is somebody who does. */
  private tip(world: World, duration: number): void {
    if (!this.def.tips || this.state === 'dead') return;
    this.guardBroken = true;
    world.emit({ type: 'tipped', enemy: this.id, x: this.x, z: this.z, angle: this.hitAngle, duration });
  }

  /** Good spores close its wounds bit by bit. */
  mendBy(world: World, amount: number): void {
    this.mended += amount;
    const whole = Math.max(1, Math.round(this.maxHealth * 0.02));
    if (this.mended < whole) return;
    this.mended -= whole;
    this.heal(world, whole);
  }

  private heal(world: World, amount: number): void {
    const before = this.health;
    this.health = Math.min(this.maxHealth, this.health + amount);
    const gained = Math.round(this.health - before);
    if (gained > 0) world.emit({ type: 'enemyHeal', enemy: this.id, x: this.x, z: this.z, amount: gained });
  }

  /** Damage from a cart or a falling rock, for bodies that are not like the others. */
  crushedFor(_by: 'cart' | 'rock'): number | null {
    return null;
  }

  /** A cart or a falling rock has hit it. */
  crushed(_world: World, _by: 'cart' | 'rock'): void {}

  /** Stops whatever it is doing for a while. */
  daze(world: World, seconds: number): void {
    if (this.state === 'dead' || this.state === 'spawn') return;
    this.releaseToken(world);
    this.cooldown = Math.max(this.cooldown, 0.35);
    if (this.state === 'stagger') this.staggerFor = Math.max(this.staggerFor, this.t + seconds);
    else {
      this.enter('stagger');
      this.staggerFor = seconds;
    }
    world.emit({ type: 'stagger', enemy: this.id, kind: this.def.kind, x: this.x, z: this.z });
  }

  /** A blow slides off. */
  private bounce(world: World, angle: number): void {
    this.freeze = Math.max(this.freeze, HIT_STOP.light);
    world.emit({ type: 'block', enemy: this.id, x: this.x, z: this.z, angle });
  }

  /** So small that every blow stops it. */
  get flinches(): boolean {
    return this.def.flinches === true && !this.elite;
  }

  /** Does a hit travelling in this direction meet the guard? */
  protected blocks(angle: number): boolean {
    const guard = this.def.guard;
    return (
      guard !== undefined &&
      this.guarding &&
      Math.abs(angleDelta(this.facing, angle + Math.PI)) <= guard.arc / 2
    );
  }

  /** Whoever is bound to somebody only takes a part of it. The other one feels the same. */
  private halve(
    world: World,
    amount: number,
    crit: boolean,
    angle: number,
    by: HitBy,
    element: Element | null,
  ): number {
    const other = this.bond;
    if (!other || by === 'status' || this.sharing || this.fell) return amount;
    const part = Math.max(1, Math.round(amount * BOND.share));
    other.sharing = true;
    other.takeHit(world, part, crit, TICK, angle, 'status', element);
    other.sharing = false;
    return part;
  }

  /** `angle` is the direction the hit travels. Returns false if it was blocked. */
  takeHit(
    world: World,
    amount: number,
    crit: boolean,
    source: HitSource,
    angle: number,
    by: HitBy = 'player',
    element: Element | null = null,
  ): boolean {
    if (this.state === 'dead') return false;
    this.hitAngle = angle;
    this.seen = VEIL.struck;
    // Whoever still pretends to be a bush is not ready for this, and nobody protects their belly.
    if (by === 'player' && this.disguised) amount *= BUSH.sleeping;
    if (by !== 'status' && this.tipped) amount = Math.round(amount * BELLY.damage);
    // Ice held by a friend: only a strong blow gets through, everything else slides off.
    if (this.ward && by !== 'hazard') {
      if (by === 'status') return false;
      if (!breaks(source)) {
        this.bounce(world, angle);
        return false;
      }
    }
    if (this.ward) this.dropWard(world);
    // Armour of ice takes most of it, until heavy blows have broken it off.
    let opened = false;
    if (this.plates > 0) {
      if (source.guardBreak) opened = this.crack(world, PLATES.heavy, angle);
      else if (source.weight === 'finisher') opened = this.crack(world, PLATES.finisher, angle);
      if (!opened) amount = Math.max(1, Math.round(amount * PLATES.through));
    }
    // Traps and explosions do not care about front and back.
    if (this.def.core && by === 'player')
      amount = Math.max(1, Math.round(onShell(world, this, amount, angle)));
    const guard = by !== 'status' && this.blocks(angle) ? this.def.guard : undefined;
    if (guard && !breaks(source)) {
      this.knock(angle, (source.knockback / this.mass ** 0.6) * 0.5);
      this.bounce(world, angle);
      if (by === 'player') parry(world, this);
      return false;
    }

    amount = this.halve(world, amount, crit, angle, by, element);
    if (this.marks.sundered > 0) amount = Math.max(1, Math.round(amount * this.marks.taken(this)));
    // What comes out of the ground, or from a wall, does not ask for a shield.
    const strong = breaks(source);
    const shielded = by === 'hazard' && !strong ? false : (this.elite?.absorb(world, this, strong) ?? false);
    if (shielded && !strong) {
      if (by === 'player') this.bounce(world, angle);
      return false;
    }
    if (!shielded) this.health -= amount;
    const killed = this.health <= 0;
    if (by !== 'status') {
      const stop = killed && this.elite ? HIT_STOP.eliteKill : HIT_STOP[source.weight];
      this.freeze = Math.max(this.freeze, by === 'player' ? stop : HIT_STOP.light);
    }
    // Basic blows push, but only the smallest are thrown about by them.
    const basic = by === 'player' && source.weight !== 'heavy' && !this.flinches;
    const held = shielded || (this.committed && source.weight === 'light') ? 0.25 : basic ? 0.6 : 1;
    if (source.knockback > 0) this.knock(angle, (source.knockback / this.mass ** 0.6) * held);
    world.emit({
      type: 'hit',
      enemy: this.id,
      kind: this.def.kind,
      x: this.x,
      z: this.z,
      angle,
      amount: Math.round(amount),
      crit,
      weight: source.weight,
      killed,
      elite: this.elite !== null,
      by,
      element,
      shielded,
    });
    this.mind?.wake(world, this);
    if (killed) {
      this.releaseToken(world);
      this.enter('dead');
      this.knockX *= 1.5;
      this.knockZ *= 1.5;
      world.onEnemyKilled(this);
      return true;
    }
    if (guard) {
      this.poise = this.maxPoise;
      this.guardBroken = true;
      // The last blow of a combo only pushes the shield aside. A heavy one tears it down.
      const whole = source.guardBreak ? 1 : GUARD.finisher;
      const seconds = guard.broken * whole * (this.elite ? ELITE.stagger : 1);
      this.daze(world, seconds);
      world.emit({ type: 'guardBreak', enemy: this.id, x: this.x, z: this.z, angle, duration: seconds });
      this.tip(world, seconds);
      return true;
    }
    if (this.def.role === 'support') world.unward(this);
    if (this.def.kind === 'graveSinger' && by === 'player') hush(world, this);
    if (this.state === 'spawn' || source.poise === 0 || shielded || opened) return true;
    this.poiseTimer = 1.6;
    if (basic) {
      // They wear somebody down, but the last push has to be a heavy one.
      this.poise = Math.max(1, this.poise - source.poise);
      return true;
    }
    this.poise -= source.poise;
    if (this.poise <= 0 && !(this.committed && source.weight === 'light') && !this.guardBroken) {
      this.poise = this.maxPoise;
      this.vx = 0;
      this.vz = 0;
      this.daze(world, this.def.staggerTime * (this.elite ? ELITE.stagger : 1));
    }
    return true;
  }
}
