import { enemyDamageScale, enemyHealthScale, HIT_STOP, PLAYER } from '../../content/balance.ts';
import { ENEMIES, type EnemyAttack, type EnemyDef, type EnemyKind } from '../../content/enemies.ts';
import type { AttackDef } from '../../content/weapons.ts';
import { angleDelta, angleOf, damp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import type { World } from '../world.ts';

export type EnemyState = 'spawn' | 'approach' | 'windup' | 'attack' | 'recover' | 'stagger' | 'dead';

/** Seconds a dead body stays in the world, so it can crumble. */
export const CORPSE_TIME = 1.5;

const want = { x: 0, z: 0 };

export class Enemy {
  readonly id: number;
  readonly def: EnemyDef;
  x: number;
  z: number;
  px: number;
  pz: number;
  facing: number;
  pfacing: number;
  vx = 0;
  vz = 0;
  health: number;
  readonly maxHealth: number;
  state: EnemyState = 'spawn';
  /** Seconds spent in the current state, now and one step ago. */
  t = 0;
  pt = 0;
  attack: EnemyAttack | null = null;
  freeze = 0;
  /** Direction of the last hit, for reactions and falling. */
  hitAngle = 0;
  /** Permission to attack, handed out by the director. */
  hasToken = false;
  cooldown: number;
  waited = 0;

  private readonly damage: number;
  private poise: number;
  private poiseTimer = 0;
  private knockX = 0;
  private knockZ = 0;
  private orbit: 1 | -1;
  private orbitTimer = 0;
  private struck = false;
  private followUp: EnemyAttack | null = null;

  constructor(world: World, id: number, kind: EnemyKind, x: number, z: number) {
    this.id = id;
    this.def = ENEMIES[kind];
    this.x = this.px = x;
    this.z = this.pz = z;
    this.facing = this.pfacing = angleOf(world.player.x - x, world.player.z - z);
    this.maxHealth = this.health = Math.round(this.def.health * enemyHealthScale(world.layer, world.floor));
    this.damage = this.def.damage * enemyDamageScale(world.layer, world.floor);
    this.poise = this.def.poise;
    this.cooldown = world.aiRng.range(0.2, this.def.cooldown[1] * 0.7);
    this.orbit = world.aiRng.sign();
    world.emit({ type: 'spawn', enemy: id, kind, x, z, duration: this.def.spawnTime });
  }

  get targetable(): boolean {
    return this.state !== 'dead' && !(this.state === 'spawn' && this.t < this.def.spawnTime * 0.55);
  }

  /** Same scale as the player's: 0-1 wind-up, 1-2 active, 2-3 recovery. */
  attackPhase(time: number): number {
    const a = this.attack;
    if (!a) return 0;
    if (this.state === 'windup') return Math.min(1, time / a.windup);
    if (this.state === 'attack') return 1 + Math.min(1, time / a.active);
    if (this.state === 'recover') return 2 + Math.min(1, time / a.recovery);
    return 0;
  }

  /** Too far into the swing to be stopped by a light hit. Shown to the player by a glow. */
  get committed(): boolean {
    if (this.state === 'attack') return this.def.commitAt < 1;
    return this.state === 'windup' && this.attackPhase(this.t) >= this.def.commitAt && this.def.commitAt < 1;
  }

  private enter(state: EnemyState): void {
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
    this.t += dt;
    this.cooldown -= dt;
    this.poiseTimer -= dt;
    if (this.poiseTimer <= 0) this.poise = this.def.poise;

    switch (this.state) {
      case 'spawn':
        if (this.t >= this.def.spawnTime) this.enter('approach');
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
        this.brake(dt);
        if (this.attack && this.t >= this.attack.recovery * (this.followUp ? 0.35 : 1))
          this.finishAttack(world);
        break;
      case 'stagger':
        this.brake(dt);
        if (this.t >= this.def.staggerTime) this.enter('approach');
        break;
      case 'dead':
        this.brake(dt);
        break;
    }

    const kick = Math.hypot(this.knockX, this.knockZ);
    if (kick > 0.05) {
      world.field.move(this, this.knockX * dt, this.knockZ * dt, this.def.radius);
      const f = Math.exp(-9 * dt);
      this.knockX *= f;
      this.knockZ *= f;
    }
    if (this.vx !== 0 || this.vz !== 0) {
      const wall = world.field.move(this, this.vx * dt, this.vz * dt, this.def.radius);
      if (wall && this.state === 'approach' && this.orbitTimer < 0.6) this.orbit = this.orbit === 1 ? -1 : 1;
    }
  }

  private brake(dt: number): void {
    const f = Math.exp(-14 * dt);
    this.vx *= f;
    this.vz *= f;
  }

  private stepApproach(world: World, dt: number): void {
    const p = world.player;
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const toPlayer = angleOf(dx, dz);
    this.facing = turnTowards(this.facing, toPlayer, this.def.turnRate * dt);
    this.waited += dt;

    if (p.state === 'dead') {
      // Nothing left to fight: slow down and stare.
      this.brake(dt);
      return;
    }

    const attack = this.attack ?? this.chooseAttack(world);
    this.attack = attack;
    if (
      this.hasToken &&
      dist < attack.range + PLAYER.radius &&
      Math.abs(angleDelta(this.facing, toPlayer)) < 0.5
    ) {
      if (world.director.mayStart()) {
        this.startWindup(world, attack);
        return;
      }
    }

    let speed = this.def.speed;
    if (this.hasToken || dist > this.def.waitDistance + 0.8) {
      // Close in. Walk straight if the way is free, otherwise follow the shared path.
      if (world.field.lineClear(this.x, this.z, p.x, p.z, this.def.radius)) {
        want.x = dx / dist;
        want.z = dz / dist;
      } else world.flow.direction(this.x, this.z, want);
      if (dist < attack.range * 0.7) speed *= 0.2;
    } else {
      // Circle at a distance until it is this enemy's turn.
      this.orbitTimer -= dt;
      if (this.orbitTimer <= 0) {
        this.orbitTimer = world.aiRng.range(1.2, 2.8);
        if (world.aiRng.chance(0.45)) this.orbit = this.orbit === 1 ? -1 : 1;
      }
      const inward = (dist - this.def.waitDistance) * 0.9;
      want.x = (dx / dist) * inward + (dz / dist) * this.orbit;
      want.z = (dz / dist) * inward - (dx / dist) * this.orbit;
      const l = Math.hypot(want.x, want.z) || 1;
      want.x /= Math.max(1, l);
      want.z /= Math.max(1, l);
      speed *= this.def.role === 'swarm' ? 0.62 : 0.5;
    }

    // Keep some room between bodies.
    for (const o of world.enemies) {
      if (o === this || o.state === 'dead') continue;
      const ox = this.x - o.x;
      const oz = this.z - o.z;
      const od = Math.hypot(ox, oz);
      const space = this.def.radius + o.def.radius + 0.45;
      if (od < space && od > 0.001) {
        const push = (1 - od / space) * 1.4;
        want.x += (ox / od) * push;
        want.z += (oz / od) * push;
      }
    }
    const l = Math.hypot(want.x, want.z);
    if (l > 1) {
      want.x /= l;
      want.z /= l;
    }
    const k = damp(9, dt);
    this.vx += (want.x * speed - this.vx) * k;
    this.vz += (want.z * speed - this.vz) * k;
  }

  private chooseAttack(world: World): EnemyAttack {
    const list = this.def.attacks;
    // The first attack in the list is the signature move and comes up most often.
    return list.length > 1 && world.aiRng.chance(0.35) ? list[1] : list[0];
  }

  private startWindup(world: World, attack: EnemyAttack): void {
    this.enter('windup');
    this.attack = attack;
    this.struck = false;
    this.vx = 0;
    this.vz = 0;
    world.director.started();
    world.emit({
      type: 'windup',
      enemy: this.id,
      kind: this.def.kind,
      attack: attack.id,
      x: this.x,
      z: this.z,
      duration: attack.windup,
      heavy: attack.heavy,
    });
  }

  private stepWindup(world: World, dt: number): void {
    const a = this.attack;
    if (!a) {
      this.enter('approach');
      return;
    }
    if (this.t < a.windup * a.trackUntil) {
      const aim = angleOf(world.player.x - this.x, world.player.z - this.z);
      this.facing = turnTowards(this.facing, aim, this.def.turnRate * 0.8 * dt);
    }
    if (this.t >= a.windup) {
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
    }
  }

  private stepAttack(world: World, dt: number): void {
    const a = this.attack;
    if (!a) {
      this.enter('approach');
      return;
    }
    const step = (a.lunge / a.active) * dt;
    world.field.move(this, dirX(this.facing) * step, dirZ(this.facing) * step, this.def.radius);
    const p = world.player;
    if (!this.struck) {
      const dx = p.x - this.x;
      const dz = p.z - this.z;
      const dist = Math.hypot(dx, dz);
      const angle = angleOf(dx, dz);
      const inArc = a.arc >= Math.PI * 1.9 || Math.abs(angleDelta(this.facing, angle)) <= a.arc / 2 + 0.12;
      if (dist < a.reach + PLAYER.radius * 0.7 && inArc) {
        this.struck = true;
        p.takeHit(world, this.damage * a.damage, dist > 0.05 ? angle : this.facing, a.heavy);
      }
    }
    if (this.t >= a.active) {
      // After a big swing the miner sometimes follows up if the player stays close.
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      const next = this.def.attacks[1];
      this.followUp = a.id === 'overhead' && next && d < 2.5 && world.aiRng.chance(0.45) ? next : null;
      this.enter('recover');
    }
  }

  private finishAttack(world: World): void {
    if (this.followUp && world.player.state !== 'dead') {
      const next = this.followUp;
      this.followUp = null;
      this.startWindup(world, next);
      return;
    }
    this.releaseToken(world);
    this.enter('approach');
  }

  private releaseToken(world: World): void {
    this.hasToken = false;
    this.waited = 0;
    this.attack = null;
    this.followUp = null;
    this.cooldown = world.aiRng.range(this.def.cooldown[0], this.def.cooldown[1]);
  }

  takeHit(world: World, amount: number, crit: boolean, source: AttackDef, angle: number): void {
    this.health -= amount;
    this.hitAngle = angle;
    this.freeze = Math.max(this.freeze, HIT_STOP[source.weight]);
    const push = source.knockback / this.def.mass ** 0.6;
    const held = this.committed && source.weight === 'light' ? 0.25 : 1;
    this.knockX = dirX(angle) * push * held;
    this.knockZ = dirZ(angle) * push * held;
    const killed = this.health <= 0;
    world.emit({
      type: 'hit',
      enemy: this.id,
      kind: this.def.kind,
      x: this.x,
      z: this.z,
      angle,
      amount,
      crit,
      weight: source.weight,
      killed,
    });
    if (killed) {
      this.releaseToken(world);
      this.enter('dead');
      this.knockX *= 1.5;
      this.knockZ *= 1.5;
      world.onEnemyKilled();
      return;
    }
    if (this.state === 'spawn') return;
    this.poise -= source.poise;
    this.poiseTimer = 1.6;
    if (this.poise <= 0 && !(this.committed && source.weight === 'light')) {
      this.poise = this.def.poise;
      this.vx = 0;
      this.vz = 0;
      if (this.hasToken) this.releaseToken(world);
      this.cooldown = Math.max(this.cooldown, 0.35);
      this.enter('stagger');
      world.emit({ type: 'stagger', enemy: this.id, kind: this.def.kind, x: this.x, z: this.z });
    }
  }
}
