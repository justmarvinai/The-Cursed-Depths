import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import { BOSS, MOVES, STRINGS } from '../../content/foreman.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import { Bombs } from '../combat/bombs.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { World } from '../world.ts';
import { Boss, type Choice } from './boss.ts';
import type { SpawnOptions } from './enemy.ts';

/** Moves that need a rest before he can use them again. */
type Special = keyof typeof BOSS.again;

/**
 * The Cursed Foreman. Three phases: the hammer, the carts that he rings for, and at last his own body.
 * He never lets anybody rest: he leaps after whoever runs away, shoves whoever stands too close, and makes room
 * for himself when he is hurt. Everything that hurts him most is something that he does himself.
 */
export class Foreman extends Boss<Special> {
  protected readonly until: Record<Special, number> = {
    leap: 2.5,
    shock: 5,
    hurl: 8,
    whirl: 99,
    charge: 99,
    bell: 99,
    hop: 6,
  };
  protected readonly again = BOSS.again;
  protected readonly cry = MOVES.roar;
  protected readonly crowdedMove = MOVES.stomp;
  /** Charges left before he is out of breath. */
  private runs = 0;
  /** Bundles thrown in this move. */
  private bundles = 0;
  private rocks = 0;
  private nextRock = 0;
  private rung = 0;
  private lane = 0;

  constructor(world: World, id: number, x: number, z: number, fight: BossFight, options: SpawnOptions) {
    super(world, id, 'foreman', x, z, fight, options);
  }

  protected override stepHall(world: World, dt: number): void {
    this.stepCeiling(world, dt);
  }

  // ---- What comes next

  protected override anywhere(a: EnemyAttack): boolean {
    return super.anywhere(a) || a === MOVES.bell;
  }

  protected override seesDrink(world: World, dist: number): void {
    if (dist < 3 || this.until.leap > 2 || !world.aiRng.chance(BOSS.greedy)) return;
    this.attack = MOVES.leap;
    this.cooldown = 0;
  }

  protected override interrupt(_world: World, dist: number): void {
    if (this.sore < BOSS.sore.limit || this.until.hop > 0 || dist > MOVES.hop.range) return;
    this.attack = MOVES.hop;
    this.cooldown = 0;
  }

  protected override choose(world: World, dist: number): EnemyAttack {
    const { until, phase } = this;
    if (until.bell <= 0) return MOVES.bell;
    const far = dist > BOSS.sprint.from;
    const list: Choice[] = [[MOVES.swingRight, far ? 1.5 : 5]];
    if (dist < 3) list.push([MOVES.shove, 1.2]);
    if (until.leap <= 0) list.push([MOVES.leap, far ? 6 : 1]);
    if (until.shock <= 0) list.push([MOVES.shock, far ? 3 : 1.6]);
    if (until.hurl <= 0 && dist > 3.4) list.push([MOVES.hurl, 3]);
    if (until.whirl <= 0) list.push([MOVES.whirl, far ? 1 : 4]);
    if (until.charge <= 0 && dist > 3) list.push([MOVES.charge, phase > 1 ? 9 : 5]);
    return this.draw(world, list, MOVES.swingRight);
  }

  protected override reachOut(world: World, dist: number): EnemyAttack {
    const { until } = this;
    if (until.leap <= 1.5) return MOVES.leap;
    if (until.shock <= 1) return MOVES.shock;
    if (until.hurl <= 2) return MOVES.hurl;
    return this.choose(world, dist);
  }

  protected override launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    const { series } = this;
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
    } else if (a === MOVES.hop) this.pickRoom(world, MOVES.hop.lunge, [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]);
    this.bundles = 0;
    super.startWindup(world, a);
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
    else if (a.kind === 'roar') {
      if (first) this.shout(world);
    } else if (a.kind === 'spin') this.stepSpin(world, a, dt);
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
    this.finishMove(a);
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

  protected override changed(_world: World): void {
    this.until.bell = this.phase === 1 ? 1.2 : 7;
    this.until.whirl = this.phase === 1 ? 4 : 5;
    this.until.charge = this.phase === 1 ? 9 : 0.3;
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
      p.takeHit(world, this.damage * a.damage, this.facing + side * 0.8, true, { by: this });
    }
    const pillar = this.meetsPillar();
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
    this.tell(world, 'cart');
  }
}
