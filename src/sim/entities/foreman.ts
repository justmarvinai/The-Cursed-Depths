import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import { BOSS, MOVES, PILLAR, STRINGS } from '../../content/foreman.ts';
import type { Element } from '../../content/hazards.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import { steer } from '../ai/movement.ts';
import { Bombs } from '../combat/bombs.ts';
import { type HitSource, hazardHit } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { World } from '../world.ts';
import { Enemy, type SpawnOptions } from './enemy.ts';

const BODY_TIME = 6.5;

/** Moves that need a rest before he can use them again. */
type Special = keyof typeof BOSS.again;

/**
 * The Cursed Foreman. Three phases: the hammer, the carts that he rings for, and at last his own body.
 * He never lets anybody rest: he leaps after whoever runs away, shoves whoever stands too close, and makes room
 * for himself when he is hurt. Everything that hurts him most is something that he does himself.
 */
export class Foreman extends Enemy {
  readonly fight: BossFight;
  /** 0, 1 or 2. */
  phase = 0;
  /** Hits that follow each other without a pause. */
  private readonly series: EnemyAttack[] = [];
  /** Seconds until each special move is ready. */
  private readonly until: Record<Special, number> = {
    leap: 2.5,
    shock: 5,
    hurl: 8,
    whirl: 99,
    charge: 99,
    bell: 99,
    hop: 6,
  };
  private last: EnemyAttack | null = null;
  /** Share of his health lost lately. */
  private sore = 0;
  private sawDrink = false;
  /** Charges left before he is out of breath. */
  private runs = 0;
  /** Bundles thrown in this move. */
  private bundles = 0;
  private near = 0;
  /** Seconds he has been walking after somebody without reaching them. */
  private bored = 0;
  private sprinting = false;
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
    return (
      this.def.speed * BOSS.speed[this.phase] * (this.sprinting ? BOSS.sprint.speed : 1) * this.status.pace
    );
  }

  /** Nobody can hurt him while he does not know that somebody is there. */
  override get targetable(): boolean {
    return this.state !== 'dead' && this.state !== 'idle';
  }

  /** Another blow follows straight away. Whoever knows the string waits for its end. */
  get goesOn(): boolean {
    return this.series.length > 0 && this.state !== 'approach';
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
      for (const k of Object.keys(this.until) as Special[]) this.until[k] -= dt;
      this.sore = Math.max(0, this.sore - BOSS.sore.forgets * dt);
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
    this.sprinting = dist > BOSS.sprint.from;
    const { time, reach } = BOSS.crowded;
    this.near = dist < reach && off > 0.9 ? this.near + dt : Math.max(0, this.near - dt);
    this.attack ??= this.choose(world, dist);
    // The player keeps away: something that reaches further.
    this.bored = dist > this.attack.range ? this.bored + dt : 0;
    if (this.bored > BOSS.patience) {
      this.bored = 0;
      this.attack = this.reachOut(world, dist);
    }
    this.interrupt(world, dist);
    if (this.near > time && this.attack !== MOVES.bell) this.attack = MOVES.stomp;
    const a = this.attack;
    if (
      this.cooldown <= 0 &&
      dist < a.range + PLAYER.radius &&
      (off < 0.45 || a.arc > 6 || a === MOVES.bell || a === MOVES.hop)
    ) {
      this.launch(world, a);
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

  /** What the player does can change his mind at once. */
  private interrupt(world: World, dist: number): void {
    const drinks = world.player.state === 'drink';
    if (drinks && !this.sawDrink && dist > 3 && this.until.leap < 2 && world.aiRng.chance(BOSS.greedy)) {
      this.attack = MOVES.leap;
      this.cooldown = 0;
    }
    this.sawDrink = drinks;
    if (this.sore > BOSS.sore.limit && this.until.hop <= 0 && dist < MOVES.hop.range) {
      this.attack = MOVES.hop;
      this.cooldown = 0;
    }
  }

  private choose(world: World, dist: number): EnemyAttack {
    const { until, phase } = this;
    if (until.bell <= 0) return MOVES.bell;
    const far = dist > BOSS.sprint.from;
    const list: [EnemyAttack, number][] = [[MOVES.swingRight, far ? 1.5 : 5]];
    if (dist < 3) list.push([MOVES.shove, 1.2]);
    if (until.leap <= 0) list.push([MOVES.leap, far ? 6 : 1]);
    if (until.shock <= 0) list.push([MOVES.shock, far ? 3 : 1.6]);
    if (until.hurl <= 0 && dist > 3.4) list.push([MOVES.hurl, 3]);
    if (until.whirl <= 0) list.push([MOVES.whirl, far ? 1 : 4]);
    if (until.charge <= 0 && dist > 3) list.push([MOVES.charge, phase > 1 ? 9 : 5]);
    let sum = 0;
    // The same thing twice in a row is dull, except for the hammer.
    for (const e of list) {
      if (e[0] === this.last && e[0] !== MOVES.swingRight) e[1] *= 0.2;
      sum += e[1];
    }
    let n = world.aiRng.range(0, sum);
    for (const [a, w] of list) {
      n -= w;
      if (n <= 0) return a;
    }
    return MOVES.swingRight;
  }

  private reachOut(world: World, dist: number): EnemyAttack {
    const { until } = this;
    if (until.leap <= 1.5) return MOVES.leap;
    if (until.shock <= 1) return MOVES.shock;
    if (until.hurl <= 2) return MOVES.hurl;
    return this.choose(world, dist);
  }

  private rest(move: Special, world: World): void {
    const [from, to] = BOSS.again[move][this.phase];
    this.until[move] = world.aiRng.range(from, to);
  }

  private launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    const { series } = this;
    series.length = 0;
    this.last = a;
    this.near = 0;
    this.sprinting = false;
    if (a === MOVES.swingRight || a === MOVES.shove) {
      const some = STRINGS[this.phase].filter((s) => s[0] === a || a === MOVES.swingRight);
      const [first, ...others] = some.length > 0 ? rng.pick(some) : [a];
      series.push(...others);
      a = first;
    } else if (a === MOVES.leap) {
      this.rest('leap', world);
      if (rng.chance(0.3 + this.phase * 0.2))
        series.push(MOVES.swingRight, rng.chance(0.5) ? MOVES.slam : MOVES.swingLeft);
    } else if (a === MOVES.shock) {
      this.rest('shock', world);
      if (rng.chance(0.4 + this.phase * 0.3)) series.push(MOVES.shockAgain);
    } else if (a === MOVES.hop) {
      this.rest('hop', world);
      this.sore = 0;
      series.push(
        this.phase > 1 && this.until.charge < 3
          ? MOVES.charge
          : rng.pick([MOVES.shock, MOVES.hurl, MOVES.leap]),
      );
    } else if (a === MOVES.hurl) this.rest('hurl', world);
    else if (a === MOVES.whirl) this.rest('whirl', world);
    else if (a === MOVES.bell) this.rest('bell', world);
    this.startWindup(world, a);
  }

  protected override startWindup(world: World, a: EnemyAttack): void {
    if (a === MOVES.charge) {
      this.rest('charge', world);
      this.runs = BOSS.runs[this.phase];
    } else if (a === MOVES.hop) this.pickRoom(world);
    this.bundles = 0;
    super.startWindup(world, a);
  }

  /** The best spot to jump back to: away from the player, with room around it. */
  private pickRoom(world: World): void {
    const p = world.player;
    const away = angleOf(this.x - p.x, this.z - p.z);
    const [x0, z0, x1, z1] = this.fight.spot.hall;
    let best = -1;
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const at = {
        x: clamp(this.x + dirX(away + off) * MOVES.hop.lunge, x0 + 1.4, x1 - 1.4),
        z: clamp(this.z + dirZ(away + off) * MOVES.hop.lunge, z0 + 1.4, z1 - 1.4),
      };
      world.field.resolve(at, this.radius);
      const far = Math.hypot(at.x - p.x, at.z - p.z) - Math.abs(off) * 0.5;
      if (far <= best) continue;
      best = far;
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
    else if (a.kind === 'spin') this.stepSpin(world, a, dt);
    else if (a.kind === 'hurl') this.stepHurl(world);
    else if (a.kind === 'hop') this.stepHop(a, dt);
    else {
      const { health } = world.player;
      super.stepAttack(world, dt);
      if (a === MOVES.shove && world.player.health < health)
        world.player.shove(angleOf(world.player.x - this.x, world.player.z - this.z), BOSS.shove);
      if (a === MOVES.leap && (this.state as string) === 'recover') this.landed(world);
      if (a === MOVES.slam && first && this.phase > 1) this.wave(world, 2.6);
      // The next swing of a series comes sooner. `followUp` shortens the pause.
      if ((this.state as string) === 'recover') this.followUp = this.series[0] ?? null;
      return;
    }
    if (this.state !== 'attack' || this.t < a.active) return;
    this.vx = this.vz = 0;
    this.followUp = this.series[0] ?? null;
    this.enter('recover');
  }

  /** The ring starts where the hammer hits the floor. */
  private wave(world: World, ahead: number): void {
    const x = this.x + dirX(this.facing) * ahead;
    const z = this.z + dirZ(this.facing) * ahead;
    world.shocks.ring(world, x, z, this.damage * BOSS.ring.damage);
  }

  private landed(world: World): void {
    if (this.phase > 0) this.wave(world, 0);
    if (this.phase < 2) return;
    this.rocks = BOSS.rocks.leap;
    this.nextRock = 0.2;
  }

  /** The hammer goes round and round. Each turn can hit again. */
  private stepSpin(world: World, a: EnemyAttack, dt: number): void {
    const p = world.player;
    const { speed, turn, steer: grip } = BOSS.spin;
    const angle = angleOf(p.x - this.x, p.z - this.z);
    const pull = Math.min(1, grip * dt);
    const fast = speed * BOSS.speed[this.phase] * this.status.pace;
    this.vx += (dirX(angle) * fast - this.vx) * pull;
    this.vz += (dirZ(angle) * fast - this.vz) * pull;
    if (Math.floor(this.t / turn) !== Math.floor(this.pt / turn)) this.struck = false;
    if (this.struck || Math.hypot(p.x - this.x, p.z - this.z) > a.reach + PLAYER.radius * 0.7) return;
    this.struck = p.takeHit(world, this.damage * a.damage, angle, false);
  }

  /** One bundle straight at the player, the others to the left and right. */
  private stepHurl(world: World): void {
    const { count, gap, apart } = BOSS.bundles;
    if (this.bundles >= count[this.phase] || this.t < 0.08 + this.bundles * gap) return;
    const at = Bombs.aim(world, this.x, this.z, MOVES.hurl.range);
    const side = angleOf(at.x - this.x, at.z - this.z) + Math.PI / 2;
    const n = this.bundles++;
    const off = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * apart;
    const spot = { x: at.x + dirX(side) * off, z: at.z + dirZ(side) * off };
    world.field.resolve(spot, PLAYER.radius);
    world.bombs.throwAt(world, this.x, this.z, spot.x, spot.z);
  }

  private stepHop(a: EnemyAttack, dt: number): void {
    const left = Math.max(dt, a.active - this.t + dt);
    this.x += ((this.goal.x - this.x) / left) * dt;
    this.z += ((this.goal.z - this.z) / left) * dt;
  }

  private breakGround(world: World, a: EnemyAttack): void {
    const lines = (a === MOVES.shockAgain ? BOSS.gaps : BOSS.fan)[this.phase];
    const x = this.x + dirX(this.facing) * 1.3;
    const z = this.z + dirZ(this.facing) * 1.3;
    for (const off of lines) world.shocks.send(world, x, z, this.facing + off, this.damage * a.damage);
  }

  /** One cart in the second phase, later two. The first always takes the track closest to the player. */
  private ring(world: World): void {
    const count = this.phase === 1 ? (this.rung > 1 ? 2 : 1) : 2;
    const at = [0.1, 0.34];
    if (this.pt === 0 && this.rung % 2 === 1) this.fight.callShift(world, this.phase);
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
    this.sore = 0;
    this.until.bell = this.phase === 1 ? 1.2 : 7;
    this.until.whirl = this.phase === 1 ? 4 : 5;
    this.until.charge = this.phase === 1 ? 9 : 0.3;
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
    this.runs--;
    if (this.runs > 0 && !this.roused && p.state !== 'dead') {
      this.startWindup(world, MOVES.chargeAgain);
      return;
    }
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
    if (by === 'player') this.sore += dealt / this.maxHealth;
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
