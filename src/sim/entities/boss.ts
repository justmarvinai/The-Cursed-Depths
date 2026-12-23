import { PLAYER } from '../../content/balance.ts';
import { BOSS_PLANS, type BossPlan } from '../../content/bosses.ts';
import type { BossKind, EnemyAttack } from '../../content/enemies.ts';
import type { Element } from '../../content/hazards.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import { steer } from '../ai/movement.ts';
import type { HitSource } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { World } from '../world.ts';
import { Enemy, type SpawnOptions } from './enemy.ts';

const BODY_TIME = 6.5;

export type Choice = [EnemyAttack, number];

/**
 * What all bosses have in common: three phases, blows in strings, moves that need a rest, and a mind that
 * reacts to what the player does. `Special` names the moves that cannot be used again straight away.
 */
export abstract class Boss<Special extends string = string> extends Enemy {
  readonly fight: BossFight;
  readonly plan: BossPlan;
  /** 0, 1 or 2. */
  phase = 0;
  /** Dazed by something in the hall, not only by blows. */
  crashed = false;
  /** Hits that follow each other without a pause. */
  protected readonly series: EnemyAttack[] = [];
  /** Seconds until each special move is ready. */
  protected abstract readonly until: Record<Special, number>;
  protected abstract readonly again: Readonly<Record<Special, readonly (readonly [number, number])[]>>;
  /** The cry between two phases. Nothing can stop it. */
  protected abstract readonly cry: EnemyAttack;
  protected last: EnemyAttack | null = null;
  /** Share of the health lost lately. */
  protected sore = 0;
  /** Seconds until it can be thrown off balance again. */
  protected steady = 0;
  protected near = 0;
  private sawDrink = false;
  /** Seconds it has been walking after somebody without reaching them. */
  private bored = 0;
  private sprinting = false;

  constructor(
    world: World,
    id: number,
    kind: BossKind,
    x: number,
    z: number,
    fight: BossFight,
    options: SpawnOptions,
  ) {
    super(world, id, kind, x, z, options);
    this.fight = fight;
    this.plan = BOSS_PLANS[kind];
    this.facing = this.pfacing = (fight.spot.turn * Math.PI) / 180;
  }

  /** Limbs that are found somewhere else than the body. */
  get parts(): readonly Enemy[] {
    return [];
  }

  /** It has just been put into the world. */
  arrive(_world: World): void {}

  /** What to do next, seen from this far away. */
  protected abstract choose(world: World, dist: number): EnemyAttack;
  /** Something that reaches a player who keeps away. */
  protected abstract reachOut(world: World, dist: number): EnemyAttack;
  /** Begins a move and decides what follows it. */
  protected abstract launch(world: World, a: EnemyAttack): void;
  /** Called once when the player starts to drink within sight. */
  protected abstract seesDrink(world: World, dist: number): void;
  /** What the player does can change its mind at once. */
  protected abstract interrupt(world: World, dist: number): void;
  /** The new phase has just begun. */
  protected abstract changed(world: World): void;
  /** Moves that begin whatever the player's direction is. */
  protected anywhere(a: EnemyAttack): boolean {
    return a.arc > 6 || a.kind === 'hop';
  }
  /** For whoever stands behind it for too long. */
  protected abstract readonly crowdedMove: EnemyAttack;

  override get corpseTime(): number {
    return BODY_TIME;
  }

  protected override get pace(): number {
    return this.plan.pace[this.phase];
  }

  override get speed(): number {
    const { speed, sprint } = this.plan;
    return this.def.speed * speed[this.phase] * (this.sprinting ? sprint.speed : 1) * this.status.pace;
  }

  /** Nobody can hurt it while it does not know that somebody is there. */
  override get targetable(): boolean {
    return this.state !== 'dead' && this.state !== 'idle';
  }

  /** Another blow follows straight away. Whoever knows the string waits for its end. */
  get goesOn(): boolean {
    return this.series.length > 0 && this.state !== 'approach';
  }

  /** Nothing protects it right now: strike. */
  get open(): boolean {
    return this.state === 'stagger';
  }

  /** Wants to begin the next phase as soon as its hands are free. */
  protected get roused(): boolean {
    const { phases } = this.plan;
    return this.phase < phases.length && this.health / this.maxHealth <= phases[this.phase];
  }

  /** The player has come in. */
  notice(): void {
    this.enter('alert');
  }

  begin(): void {
    this.cooldown = 0.4;
    this.enter('approach');
  }

  override step(world: World, dt: number): void {
    if (this.state === 'idle' || this.state === 'alert') {
      this.px = this.x;
      this.pz = this.z;
      this.pfacing = this.facing;
      this.pt = this.t;
      this.t += dt;
      const p = world.player;
      if (this.state === 'alert' && this.t > 0.5)
        this.facing = turnTowards(this.facing, angleOf(p.x - this.x, p.z - this.z), 2.4 * dt);
      return;
    }
    if (this.freeze <= 0 && this.state !== 'dead') {
      for (const k of Object.keys(this.until) as Special[]) this.until[k] -= dt;
      this.sore = Math.max(0, this.sore - this.plan.sore.forgets * dt);
      this.steady -= dt;
      // The balance comes back slowly instead of all at once.
      this.poiseTimer = 1;
      this.poise = Math.min(this.maxPoise, this.poise + this.plan.poise.back * dt);
      this.stepHall(world, dt);
    }
    super.step(world, dt);
  }

  /** Whatever goes on around it, also while it is busy. */
  protected stepHall(_world: World, _dt: number): void {}

  protected override stepApproach(world: World, dt: number): void {
    const p = world.player;
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const toPlayer = angleOf(dx, dz);
    this.crashed = false;
    if (p.state === 'dead') {
      this.brake(dt);
      return;
    }
    if (this.roused) {
      this.series.length = 0;
      this.startWindup(world, this.cry);
      return;
    }
    this.facing = turnTowards(this.facing, toPlayer, this.def.turnRate * this.status.pace * dt);
    const off = Math.abs(angleDelta(this.facing, toPlayer));
    this.sprinting = dist > this.plan.sprint.from;
    const { time, reach } = this.plan.crowded;
    this.near = dist < reach && off > 0.9 ? this.near + dt : Math.max(0, this.near - dt);
    this.attack ??= this.choose(world, dist);
    // The player keeps away: something that reaches further.
    this.bored = dist > this.attack.range ? this.bored + dt : 0;
    if (this.bored > this.plan.patience) {
      this.bored = 0;
      this.attack = this.reachOut(world, dist);
    }
    const drinks = p.state === 'drink';
    if (drinks && !this.sawDrink) this.seesDrink(world, dist);
    this.sawDrink = drinks;
    this.interrupt(world, dist);
    if (this.near > time && this.attack.kind !== 'call') this.attack = this.crowdedMove;
    const a = this.attack;
    if (this.cooldown <= 0 && dist < a.range + PLAYER.radius && (off < 0.45 || this.anywhere(a))) {
      this.last = a;
      this.near = 0;
      this.sprinting = false;
      this.series.length = 0;
      this.launch(world, a);
      return;
    }
    this.hasToken = true;
    steer(world, this, dx, dz, dist, dt);
    // Comes closer while the arms rest, but does not press against the player.
    if (dist < 2.1) {
      this.vx *= 0.3;
      this.vz *= 0.3;
    }
  }

  /** Draws one of these. The same thing twice in a row is dull, except for the basic blow. */
  protected draw(world: World, list: Choice[], basic: EnemyAttack): EnemyAttack {
    let sum = 0;
    for (const e of list) {
      if (e[0] === this.last && e[0] !== basic) e[1] *= 0.2;
      sum += e[1];
    }
    let n = world.aiRng.range(0, sum);
    for (const [a, w] of list) {
      n -= w;
      if (n <= 0) return a;
    }
    return basic;
  }

  protected rest(move: Special, world: World): void {
    const [from, to] = this.again[move][this.phase];
    this.until[move] = world.aiRng.range(from, to);
  }

  /** The best spot to jump to: this far, away from the player, with room around it. */
  protected pickRoom(world: World, far: number, offs: readonly number[]): void {
    const p = world.player;
    const away = angleOf(this.x - p.x, this.z - p.z);
    const [x0, z0, x1, z1] = this.fight.spot.hall;
    let best = -1;
    for (const off of offs) {
      const at = {
        x: clamp(this.x + dirX(away + off) * far, x0 + 1.4, x1 - 1.4),
        z: clamp(this.z + dirZ(away + off) * far, z0 + 1.4, z1 - 1.4),
      };
      world.field.resolve(at, this.radius);
      const d = Math.hypot(at.x - p.x, at.z - p.z) - Math.abs(off) * 0.5;
      if (d <= best) continue;
      best = d;
      Object.assign(this.goal, at);
    }
  }

  protected override finishAttack(world: World): void {
    const next = this.series.shift();
    if (next && !this.roused && world.player.state !== 'dead') {
      this.startWindup(world, next);
      return;
    }
    this.releaseToken(world);
    this.enter('approach');
  }

  /** The end of a move that does everything by itself. */
  protected finishMove(a: EnemyAttack): void {
    if (this.state !== 'attack' || this.t < a.active) return;
    this.vx = this.vz = 0;
    this.followUp = this.series[0] ?? null;
    this.enter('recover');
  }

  /** Round and round. Each turn can hit again. */
  protected stepSpin(world: World, a: EnemyAttack, dt: number): void {
    const p = world.player;
    const { speed, turn, steer: grip } = this.plan.spin;
    const angle = angleOf(p.x - this.x, p.z - this.z);
    const pull = Math.min(1, grip * dt);
    const fast = speed * this.plan.speed[this.phase] * this.status.pace;
    this.vx += (dirX(angle) * fast - this.vx) * pull;
    this.vz += (dirZ(angle) * fast - this.vz) * pull;
    if (Math.floor(this.t / turn) !== Math.floor(this.pt / turn)) this.struck = false;
    if (this.struck || Math.hypot(p.x - this.x, p.z - this.z) > a.reach + PLAYER.radius * 0.7) return;
    this.struck = p.takeHit(world, this.damage * a.damage, angle, false, { by: this });
  }

  protected stepHop(a: EnemyAttack, dt: number): void {
    const left = Math.max(dt, a.active - this.t + dt);
    this.x += ((this.goal.x - this.x) / left) * dt;
    this.z += ((this.goal.z - this.z) / left) * dt;
  }

  /** The next phase. Everybody nearby is pushed away. */
  protected shout(world: World): void {
    this.phase++;
    this.steady = 3;
    this.poise = this.maxPoise;
    this.sore = 0;
    this.changed(world);
    const p = world.player;
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    const { reach, speed } = this.plan.push;
    if (d < reach) p.shove(angleOf(p.x - this.x, p.z - this.z), speed * (1 - (0.55 * d) / reach));
    this.tell(world, 'phase');
  }

  protected tell(world: World, event: 'phase' | 'cart'): void {
    world.emit({ type: 'boss', boss: this.fight.spot.id, x: this.x, z: this.z, event, phase: this.phase });
  }

  /** A standing pillar right in front of it. */
  protected meetsPillar(): number {
    return this.fight.pillars.findIndex(
      (q) =>
        q.standing &&
        Math.hypot(q.x - this.x, q.z - this.z) < this.radius + this.fight.spot.girth + 0.3 &&
        Math.abs(angleDelta(this.facing, angleOf(q.x - this.x, q.z - this.z))) < 1,
    );
  }

  override daze(world: World, seconds: number): void {
    // A blow never shortens a longer daze, and the cry cannot be stopped.
    if (this.attack === this.cry) return;
    this.series.length = 0;
    super.daze(world, seconds);
    this.cooldown = Math.max(this.cooldown, 0.5);
  }

  override takeHit(
    world: World,
    amount: number,
    crit: boolean,
    source: HitSource,
    angle: number,
    by: HitBy = 'player',
    element: Element | null = null,
  ): boolean {
    if (this.state === 'idle') return false;
    const dealt = by !== 'hazard' && this.state === 'stagger' ? amount * this.plan.open : amount;
    // Shaking it takes a while, and then it takes a while again.
    const shaken = this.steady <= 0 && by === 'player' && this.state !== 'alert' && !this.crashed;
    const before = this.state;
    const health = this.health;
    const landed = super.takeHit(
      world,
      dealt,
      crit,
      { ...source, poise: shaken ? source.poise : 0, knockback: source.knockback * 0.6 },
      angle,
      by,
      element,
    );
    if (by === 'player') this.sore += (health - this.health) / this.maxHealth;
    if (before !== 'stagger' && (this.state as string) === 'stagger') this.steady = this.plan.poise.rest;
    return landed;
  }
}
