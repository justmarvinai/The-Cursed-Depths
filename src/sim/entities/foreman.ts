import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import { BOSS, MOVES, PILLAR } from '../../content/foreman.ts';
import type { Element } from '../../content/hazards.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import { steer } from '../ai/movement.ts';
import { type HitSource, hazardHit } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { World } from '../world.ts';
import { Enemy, type SpawnOptions } from './enemy.ts';

const BODY_TIME = 6.5;

/**
 * The Cursed Foreman. Three phases: the hammer, the carts that he rings for, and at last his own body.
 * Everything that hurts him most is something that he does himself.
 */
export class Foreman extends Enemy {
  readonly fight: BossFight;
  /** 0, 1 or 2. */
  phase = 0;
  /** Hits that follow each other without a pause. */
  private readonly series: EnemyAttack[] = [];
  private untilShock = 5;
  private untilBell = 0;
  private untilCharge = 0;
  private near = 0;
  /** Seconds until he can be thrown off balance again. */
  private steady = 0;
  /** Dazed by his own cart or by the ceiling, not only by blows. */
  crashed = false;
  private rocks = 0;
  private nextRock = 0;
  private rung = 0;
  private lane = 0;

  constructor(world: World, id: number, x: number, z: number, fight: BossFight, options: SpawnOptions) {
    super(world, id, 'foreman', x, z, options);
    this.fight = fight;
    this.facing = this.pfacing = (fight.spot.turn * Math.PI) / 180;
  }

  override get corpseTime(): number {
    return BODY_TIME;
  }

  protected override get pace(): number {
    return BOSS.pace[this.phase];
  }

  override get speed(): number {
    return this.def.speed * BOSS.speed[this.phase] * this.status.pace;
  }

  /** Nobody can hurt him while he does not know that somebody is there. */
  override get targetable(): boolean {
    return this.state !== 'dead' && this.state !== 'idle';
  }

  /** Wants to begin the next phase as soon as his hands are free. */
  private get roused(): boolean {
    return this.phase < BOSS.phases.length && this.health / this.maxHealth <= BOSS.phases[this.phase];
  }

  /** The player has come in. He stops working and turns around. */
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
      this.untilShock -= dt;
      this.untilBell -= dt;
      this.untilCharge -= dt;
      this.steady -= dt;
      // His balance comes back slowly instead of all at once.
      this.poiseTimer = 1;
      this.poise = Math.min(this.maxPoise, this.poise + BOSS.poise.back * dt);
      this.stepCeiling(world, dt);
    }
    super.step(world, dt);
  }

  // ---- What comes next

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
      this.startWindup(world, MOVES.roar);
      return;
    }
    this.facing = turnTowards(this.facing, toPlayer, this.def.turnRate * this.status.pace * dt);
    const off = Math.abs(angleDelta(this.facing, toPlayer));
    const { time, reach } = BOSS.crowded;
    this.near = dist < reach && off > 0.9 ? this.near + dt : Math.max(0, this.near - dt);
    this.attack ??= this.choose(world, dist);
    const a = this.attack;
    if (this.near > time && a !== MOVES.bell) this.attack = MOVES.stomp;
    if (
      this.cooldown <= 0 &&
      dist < a.range + PLAYER.radius &&
      (off < 0.45 || a.arc > 6 || a === MOVES.bell)
    ) {
      this.launch(world, this.attack);
      return;
    }
    this.hasToken = true;
    steer(world, this, dx, dz, dist, dt);
    // Comes closer while his arms rest, but does not press against the player.
    if (dist < 2.1) {
      this.vx *= 0.3;
      this.vz *= 0.3;
    }
  }

  private choose(world: World, dist: number): EnemyAttack {
    const rng = world.aiRng;
    if (this.phase > 0 && this.untilBell <= 0) return MOVES.bell;
    if (this.phase > 1 && this.untilCharge <= 0 && dist > 3) return MOVES.charge;
    if (this.untilShock <= 0 && (dist > 4.5 || rng.chance(0.4))) return MOVES.shock;
    return MOVES.swingRight;
  }

  private launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    this.series.length = 0;
    if (a === MOVES.swingRight) {
      this.series.push(MOVES.swingLeft, MOVES.slam);
      // Later he mixes the rhythm: the slam can come right after the first swing.
      if (this.phase === 2 && rng.chance(0.4)) this.series.shift();
    } else if (a === MOVES.shock) this.untilShock = rng.range(BOSS.shock[0], BOSS.shock[1]);
    else if (a === MOVES.bell) this.untilBell = rng.range(BOSS.bell[0], BOSS.bell[1]);
    else if (a === MOVES.charge) this.untilCharge = rng.range(BOSS.charge[0], BOSS.charge[1]);
    else if (a === MOVES.stomp) this.near = 0;
    this.startWindup(world, a);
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

  // ---- The moves

  protected override stepAttack(world: World, dt: number): void {
    const a = this.attack;
    if (!a) {
      this.enter('approach');
      return;
    }
    const first = this.pt === 0;
    if (a.kind === 'charge') this.stepCharge(world, a, dt);
    else if (a.kind === 'line') {
      if (first) this.breakGround(world, a);
    } else if (a.kind === 'call') this.ring(world);
    else if (a.kind === 'roar') this.shout(world, first);
    else {
      super.stepAttack(world, dt);
      // The next swing of a series comes sooner. `followUp` shortens the pause.
      if ((this.state as string) === 'recover') this.followUp = this.series[0] ?? null;
      return;
    }
    if (this.state === 'attack' && this.t >= a.active) this.enter('recover');
  }

  private breakGround(world: World, a: EnemyAttack): void {
    const { spread } = BOSS.line;
    const lines = this.phase === 0 ? [0] : [-spread, 0, spread];
    const x = this.x + dirX(this.facing) * 1.3;
    const z = this.z + dirZ(this.facing) * 1.3;
    for (const off of lines) world.shocks.send(world, x, z, this.facing + off, this.damage * a.damage);
  }

  /** One cart in the second phase, later two. The first always takes the track closest to the player. */
  private ring(world: World): void {
    const count = this.phase === 1 ? (this.rung > 1 ? 2 : 1) : 2;
    const at = [0.1, 0.34];
    for (let i = 0; i < count; i++) {
      if (this.t < at[i] || this.pt >= at[i]) continue;
      const lanes = this.fight.lanes(world);
      if (i === 0) {
        this.lane = lanes[0] ?? -1;
        this.rung++;
      }
      const lane = i === 0 ? this.lane : lanes.find((l) => l !== this.lane);
      if (lane !== undefined && lane >= 0) world.hazards.callCart(world, lane, world.aiRng.sign(), i * 0.5);
    }
  }

  private shout(world: World, first: boolean): void {
    if (!first) return;
    this.phase++;
    this.steady = 3;
    this.poise = this.maxPoise;
    this.untilBell = this.phase === 1 ? 1.2 : 7;
    this.untilCharge = this.phase === 2 ? 0.4 : 99;
    const p = world.player;
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    const { reach, speed } = BOSS.push;
    if (d < reach) p.shove(angleOf(p.x - this.x, p.z - this.z), speed * (1 - (0.55 * d) / reach));
    world.emit({
      type: 'boss',
      boss: this.fight.spot.id,
      x: this.x,
      z: this.z,
      event: 'phase',
      phase: this.phase,
    });
  }

  private stepCharge(world: World, a: EnemyAttack, dt: number): void {
    const step = BOSS.run.speed * dt;
    const fromX = this.x;
    const fromZ = this.z;
    world.field.move(this, dirX(this.facing) * step, dirZ(this.facing) * step, this.radius);
    const p = world.player;
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    if (!this.struck && Math.hypot(dx, dz) < BOSS.run.reach + PLAYER.radius * 0.7) {
      this.struck = true;
      const angle = angleOf(dx, dz);
      const side = Math.sign(angleDelta(this.facing, angle)) || 1;
      p.takeHit(world, this.damage * a.damage, this.facing + side * 0.8, true);
    }
    const pillar = this.fight.pillars.findIndex(
      (q) =>
        q.standing &&
        Math.hypot(q.x - this.x, q.z - this.z) < this.radius + PILLAR + 0.3 &&
        Math.abs(angleDelta(this.facing, angleOf(q.x - this.x, q.z - this.z))) < 1,
    );
    if (pillar >= 0) {
      this.fight.breakPillar(world, pillar, this.facing);
      super.takeHit(world, this.maxHealth * BOSS.crushed.pillar, false, hazardHit(0), this.facing, 'hazard');
      if (this.health > 0) this.crash(world, BOSS.dazed.pillar, BOSS.rocks.pillar);
      return;
    }
    const moved = Math.hypot(this.x - fromX, this.z - fromZ);
    if (this.t < 0.15 || moved > step * 0.55) return;
    const angle = this.facing;
    world.emit({ type: 'wallSlam', enemy: this.id, kind: this.def.kind, x: this.x, z: this.z, angle });
    this.crash(world, BOSS.dazed.wall, BOSS.rocks.wall);
  }

  private crash(world: World, seconds: number, rocks: number): void {
    this.rocks = rocks;
    this.nextRock = 0.35;
    this.crashed = seconds > 2;
    this.daze(world, seconds);
  }

  /** What was above the pillar comes down, piece by piece. */
  private stepCeiling(world: World, dt: number): void {
    if (this.rocks <= 0) return;
    this.nextRock -= dt;
    if (this.nextRock > 0) return;
    this.nextRock = BOSS.rocks.every;
    this.rocks--;
    const rng = world.trapRng;
    const p = world.player;
    // Every third stone looks for the player, the others fall anywhere around him.
    const at = this.rocks % 3 === 2 ? p : this;
    const a = rng.range(0, Math.PI * 2);
    const r = at === p ? rng.range(0, 1.4) : rng.range(2, BOSS.rocks.reach);
    const [x0, z0, x1, z1] = this.fight.spot.hall;
    world.hazards.dropAt(
      world,
      clamp(at.x + dirX(a) * r, x0 + 1, x1 - 1),
      clamp(at.z + dirZ(a) * r, z0 + 1, z1 - 1),
    );
  }

  // ---- What happens to him

  override crushedFor(by: 'cart' | 'rock'): number {
    return this.maxHealth * BOSS.crushed[by];
  }

  override crushed(world: World, by: 'cart' | 'rock'): void {
    if (this.state === 'dead' || by === 'rock') return;
    this.series.length = 0;
    this.crashed = true;
    this.attack = null;
    this.daze(world, BOSS.dazed.cart);
    world.emit({
      type: 'boss',
      boss: this.fight.spot.id,
      x: this.x,
      z: this.z,
      event: 'cart',
      phase: this.phase,
    });
  }

  override daze(world: World, seconds: number): void {
    // A blow never shortens a longer daze, and a roar cannot be stopped.
    if (this.attack === MOVES.roar) return;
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
    const dealt = by !== 'hazard' && this.state === 'stagger' ? amount * BOSS.open : amount;
    // Shaking him takes a while, and then it takes a while again.
    const shaken = this.steady <= 0 && by === 'player' && this.state !== 'alert' && !this.crashed;
    const before = this.state;
    const landed = super.takeHit(
      world,
      dealt,
      crit,
      { ...source, poise: shaken ? source.poise : 0, knockback: source.knockback * 0.6 },
      angle,
      by,
      element,
    );
    if (before !== 'stagger' && (this.state as string) === 'stagger') this.steady = BOSS.poise.rest;
    return landed;
  }
}
