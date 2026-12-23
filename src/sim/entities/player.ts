import { DASH, HIT_STOP, PLAYER } from '../../content/balance.ts';
import { type Element, POTION, STATUS } from '../../content/hazards.ts';
import { type AttackDef, LONGSWORD, type WeaponDef } from '../../content/weapons.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import type { PlayerInput } from '../core/input.ts';
import type { World } from '../world.ts';

export type PlayerState = 'free' | 'attack' | 'dash' | 'drink' | 'stagger' | 'dead';

export class Player {
  x = 0;
  z = 0;
  /** Position one step ago, for smooth drawing between steps. */
  px = 0;
  pz = 0;
  facing = Math.PI;
  pfacing = Math.PI;
  vx = 0;
  vz = 0;
  health: number = PLAYER.maxHealth;
  maxHealth: number = PLAYER.maxHealth;
  state: PlayerState = 'free';
  /** Seconds spent in the current state, now and one step ago. */
  t = 0;
  pt = 0;
  weapon: WeaponDef = LONGSWORD;
  attack: AttackDef | null = null;
  comboIndex = 0;
  dashCooldown = 0;
  /** Remaining time without taking damage, from a dash or after a hit. */
  invulnerable = 0;
  mercy = 0;
  freeze = 0;
  potions: number = POTION.start;
  /** Element of the weapon. Items will set this later, for now the developer menu does. */
  element: Element | null = null;

  gold = 0;
  /** Bought at camps: share of extra damage, and share of damage that is held off. */
  might = 0;
  guard = 0;

  private drunk = 0;
  private comboTimer = 0;
  private bufferedAttack = 0;
  private bufferedHeavy = 0;
  private bufferedDash = 0;
  private bufferedPotion = 0;
  private dashX = 0;
  private dashZ = 1;
  private lungeLeft = 0;
  private knockX = 0;
  private knockZ = 0;
  private readonly alreadyHit = new Set<number>();

  /** Puts the player somewhere, standing still. */
  place(x: number, z: number): void {
    this.x = this.px = x;
    this.z = this.pz = z;
    this.vx = this.vz = this.knockX = this.knockZ = 0;
    this.comboIndex = 0;
    if (this.state !== 'dead') this.enter('free');
  }

  /** Back from the dead, whole and rested. */
  revive(): void {
    this.enter('free');
    this.health = this.maxHealth;
    this.freeze = this.mercy = this.invulnerable = this.dashCooldown = 0;
    this.bufferedAttack = this.bufferedHeavy = this.bufferedDash = this.bufferedPotion = 0;
  }

  /** 0-1 wind-up, 1-2 active, 2-3 recovery. Animation uses it to stay in step with the rules. */
  attackPhase(time: number): number {
    const a = this.attack;
    if (!a) return 0;
    if (time < a.windup) return time / a.windup;
    if (time < a.windup + a.active) return 1 + (time - a.windup) / a.active;
    return Math.min(3, 2 + (time - a.windup - a.active) / a.recovery);
  }

  step(world: World, input: PlayerInput, dt: number): void {
    this.px = this.x;
    this.pz = this.z;
    this.pfacing = this.facing;
    this.pt = this.t;
    if (this.state === 'dead') {
      this.t += dt;
      this.applyKnockback(world, dt);
      return;
    }

    // Presses are remembered for a moment, even while a hit freezes the action.
    // An attack pressed during a dash waits for its end, however early it came.
    const age = this.state === 'dash' ? 0 : dt;
    this.bufferedAttack = input.attack ? PLAYER.bufferTime : this.bufferedAttack - age;
    this.bufferedHeavy = input.heavy ? PLAYER.bufferTime : this.bufferedHeavy - age;
    this.bufferedDash = input.dash ? PLAYER.bufferTime : this.bufferedDash - dt;
    this.bufferedPotion = input.potion ? PLAYER.bufferTime : this.bufferedPotion - age;

    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.mercy = Math.max(0, this.mercy - dt);
    this.t += dt;

    if (this.bufferedDash > 0 && this.dashCooldown <= 0 && this.state !== 'dash')
      this.startDash(world, input);

    switch (this.state) {
      case 'free':
        this.stepFree(world, input, dt);
        break;
      case 'attack':
        this.stepAttack(world, input, dt);
        break;
      case 'dash':
        this.stepDash(world, dt);
        break;
      case 'drink':
        this.stepDrink(world, input, dt);
        break;
      case 'stagger':
        this.vx = 0;
        this.vz = 0;
        if (this.t >= PLAYER.heavyStagger) this.enter('free');
        break;
    }
    this.applyKnockback(world, dt);
  }

  private enter(state: PlayerState): void {
    this.state = state;
    this.t = this.pt = 0;
    if (state !== 'attack') this.attack = null;
  }

  private stepFree(world: World, input: PlayerInput, dt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboIndex = 0;
    }
    this.facing = turnTowards(this.facing, this.aimAngle(input), PLAYER.turnRate * dt);
    if (this.bufferedPotion > 0) this.startDrink(world);
    else this.tryAttack(world, input);
    this.walk(world, input, dt, this.attack?.walk ?? 1);
  }

  private startDrink(world: World): void {
    this.bufferedPotion = 0;
    if (this.potions <= 0) {
      world.emit({ type: 'noPotion' });
      return;
    }
    if (this.health >= this.maxHealth) return;
    this.potions--;
    this.drunk = 0;
    this.comboIndex = 0;
    this.enter('drink');
    world.emit({ type: 'drink', x: this.x, z: this.z, duration: POTION.time });
  }

  /** Heals while drinking, so a dash that ends it keeps what was already drunk. */
  private stepDrink(world: World, input: PlayerInput, dt: number): void {
    const sip = (this.maxHealth * POTION.heal * Math.min(dt, POTION.time - this.drunk)) / POTION.time;
    this.drunk += dt;
    this.health = Math.min(this.maxHealth, this.health + Math.max(0, sip));
    this.facing = turnTowards(this.facing, this.aimAngle(input), PLAYER.turnRate * 0.5 * dt);
    this.walk(world, input, dt, POTION.walk);
    if (this.drunk < POTION.time - 1e-6) return;
    world.emit({ type: 'heal', amount: Math.round(this.maxHealth * POTION.heal), x: this.x, z: this.z });
    this.enter('free');
  }

  addPotion(): boolean {
    if (this.potions >= POTION.most) return false;
    this.potions++;
    return true;
  }

  private walk(world: World, input: PlayerInput, dt: number, speedScale: number): void {
    const len = Math.hypot(input.moveX, input.moveZ);
    const mire = world.hazards.inMire(this.x, this.z) ? STATUS.mire.slow : 1;
    const speed = (PLAYER.runSpeed * speedScale * mire) / Math.max(1, len);
    const tx = input.moveX * speed;
    const tz = input.moveZ * speed;
    const rate = PLAYER.runSpeed / (len > 0.05 ? PLAYER.accelTime : PLAYER.stopTime);
    const dx = tx - this.vx;
    const dz = tz - this.vz;
    const dl = Math.hypot(dx, dz);
    const f = dl > 0 ? Math.min(1, (rate * dt) / dl) : 0;
    this.vx += dx * f;
    this.vz += dz * f;
    world.field.move(this, this.vx * dt, this.vz * dt, PLAYER.radius);
  }

  private aimAngle(input: PlayerInput): number {
    const dx = input.aimX - this.x;
    const dz = input.aimZ - this.z;
    return Math.hypot(dx, dz) < 0.2 ? this.facing : angleOf(dx, dz);
  }

  private tryAttack(world: World, input: PlayerInput): boolean {
    if (this.bufferedHeavy > 0) {
      this.startAttack(world, input, this.weapon.heavy);
      this.comboIndex = 0;
      return true;
    }
    if (this.bufferedAttack > 0 || input.holdAttack) {
      this.startAttack(world, input, this.weapon.combo[this.comboIndex]);
      this.comboIndex = (this.comboIndex + 1) % this.weapon.combo.length;
      return true;
    }
    return false;
  }

  private startAttack(world: World, input: PlayerInput, attack: AttackDef): void {
    this.enter('attack');
    this.attack = attack;
    this.bufferedAttack = 0;
    this.bufferedHeavy = 0;
    this.comboTimer = 0;
    this.alreadyHit.clear();
    this.lungeLeft = attack.lunge;

    // Gentle help: if the player aims roughly at an enemy, the swing goes exactly there
    // and the step forward ends at a good distance.
    const aim = this.aimAngle(input);
    let best: { angle: number; gap: number } | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const e of world.enemies) {
      if (!e.targetable) continue;
      const dist = Math.hypot(e.x - this.x, e.z - this.z);
      const gap = dist - e.radius - PLAYER.radius;
      if (gap > attack.reach + attack.lunge) continue;
      const angle = angleOf(e.x - this.x, e.z - this.z);
      const off = Math.abs(angleDelta(aim, angle));
      if (off > 0.55) continue;
      const score = off + gap * 0.15;
      if (score < bestScore) {
        bestScore = score;
        best = { angle, gap };
      }
    }
    this.facing = best ? best.angle : aim;
    if (best) this.lungeLeft = clamp(best.gap - 0.45, 0, attack.lunge);
    if (attack.weight === 'heavy')
      world.emit({ type: 'heavyWindup', x: this.x, z: this.z, duration: attack.windup });
  }

  private stepAttack(world: World, input: PlayerInput, dt: number): void {
    const a = this.attack;
    if (!a) {
      this.enter('free');
      return;
    }
    const activeFrom = a.windup;
    const recoverFrom = a.windup + a.active;
    const end = recoverFrom + a.recovery;

    if (this.t < activeFrom * 0.6) this.facing = turnTowards(this.facing, this.aimAngle(input), 5 * dt);

    // The step forward starts late in the wind-up, so the body moves with the blade.
    const lungeFrom = activeFrom * 0.55;
    if (this.t > lungeFrom && this.t <= recoverFrom && this.lungeLeft > 0) {
      const d = Math.min(this.lungeLeft, (a.lunge / (recoverFrom - lungeFrom)) * dt);
      this.lungeLeft -= d;
      // Walking already covers part of the way. Walking backwards means no step forward at all.
      const ahead = this.vx * dirX(this.facing) + this.vz * dirZ(this.facing);
      const speed = Math.hypot(this.vx, this.vz);
      const wish = speed > 0.5 ? clamp(0.5 + ahead / speed, 0, 1) : 1;
      const step = Math.max(0, d * wish - Math.max(0, ahead) * dt);
      world.field.move(this, dirX(this.facing) * step, dirZ(this.facing) * step, PLAYER.radius);
    }
    this.walk(world, input, dt, a.walk);

    if (this.t >= activeFrom && this.t - dt < activeFrom)
      world.emit({
        type: 'swing',
        attack: a.id,
        weight: a.weight,
        x: this.x,
        z: this.z,
        facing: this.facing,
      });
    if (this.t >= activeFrom && this.t - dt < recoverFrom)
      this.hitEnemies(world, a, clamp((this.t - activeFrom) / a.active, 0, 1));

    if (this.t >= recoverFrom) {
      const p = (this.t - recoverFrom) / a.recovery;
      if (p >= a.chainAt && this.tryAttack(world, input)) return;
      const wantsToWalk = Math.hypot(input.moveX, input.moveZ) > 0.1;
      if (this.t >= end || (p >= a.moveAt && wantsToWalk)) {
        this.comboTimer = this.weapon.comboReset + Math.max(0, end - this.t);
        this.enter('free');
      }
    }
  }

  private hitEnemies(world: World, a: AttackDef, progress: number): void {
    const now = a.sweepFrom + (a.sweepTo - a.sweepFrom) * progress;
    const lo = Math.min(a.sweepFrom, now);
    const hi = Math.max(a.sweepFrom, now);
    let hits = 0;
    let stop: number = HIT_STOP[a.weight];
    // Copies of a splitting elite appear in the middle of this loop. They are not hit by the same swing.
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || this.alreadyHit.has(e.id)) continue;
      const dx = e.x - this.x;
      const dz = e.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist > a.reach + e.radius) continue;
      // An enemy's body takes up part of the arc. Very close enemies are always in it.
      const margin = dist < 0.9 ? 1 : Math.asin(clamp(e.radius / dist, 0, 1)) + 0.08;
      const rel = angleDelta(this.facing, angleOf(dx, dz));
      if (rel < lo - margin || rel > hi + margin) continue;
      this.alreadyHit.add(e.id);
      hits++;
      const crit = world.combatRng.chance(PLAYER.critChance);
      const spread = 1 + world.combatRng.range(-PLAYER.damageSpread, PLAYER.damageSpread);
      let base =
        this.weapon.baseDamage * (1 + this.might) * a.damage * spread * (crit ? PLAYER.critDamage : 1);
      if (a.weight === 'heavy' && e.status.mark > 0) {
        // A heavy hit uses up the shadow mark.
        e.status.mark = 0;
        base += this.weapon.baseDamage * STATUS.shadow.burst;
        world.emit({ type: 'shadowBurst', enemy: e.id, x: e.x, z: e.z });
      }
      const amount = world.cheats.oneHitKills ? 9999 : Math.max(1, Math.round(base));
      const landed = e.takeHit(world, amount, crit, a, angleOf(dx, dz), 'player', this.element);
      if (landed && this.element) e.status.add(world, e, this.element);
      if (e.state === 'dead' && e.elite) stop = HIT_STOP.eliteKill;
      // Steel on wood: the blow comes back.
      if (!landed) {
        this.knockX = -dirX(this.facing) * 2.6;
        this.knockZ = -dirZ(this.facing) * 2.6;
      }
    }
    const x = this.x;
    const z = this.z;
    if (world.bombs.strike(world, x, z, this.facing, a.reach, lo, hi)) hits++;
    if (world.hazards.strike(world, x, z, this.facing, a.reach, lo, hi, a.weight, this.alreadyHit)) hits++;
    if (world.realm?.strike(world, x, z, this.facing, a.reach, lo, hi, a.weight, this.alreadyHit)) hits++;
    if (hits > 0) this.freeze = Math.max(this.freeze, stop);
  }

  private startDash(world: World, input: PlayerInput): void {
    this.enter('dash');
    this.bufferedDash = 0;
    // The dash cancels attacks from before it. Pressed at the same moment, they follow it.
    if (!input.attack) this.bufferedAttack = 0;
    if (!input.heavy) this.bufferedHeavy = 0;
    this.comboIndex = 0;
    this.comboTimer = 0;
    this.dashCooldown = DASH.cooldown;
    this.invulnerable = DASH.invulnerable;
    const len = Math.hypot(input.moveX, input.moveZ);
    this.dashX = len > 0.1 ? input.moveX / len : dirX(this.facing);
    this.dashZ = len > 0.1 ? input.moveZ / len : dirZ(this.facing);
    world.emit({ type: 'dash', x: this.x, z: this.z, angle: angleOf(this.dashX, this.dashZ) });
  }

  private stepDash(world: World, dt: number): void {
    // Fast start, soft landing. The curve ends exactly at the dash distance.
    const curve = (t: number): number => {
      const p = clamp(t / DASH.duration, 0, 1);
      return DASH.distance * (1 - (1 - p) ** 1.5);
    };
    const d = curve(this.t) - curve(this.t - dt);
    world.field.move(this, this.dashX * d, this.dashZ * d, PLAYER.radius);
    if (this.t >= DASH.duration - 1e-6) {
      this.vx = this.dashX * PLAYER.runSpeed * 0.8;
      this.vz = this.dashZ * PLAYER.runSpeed * 0.8;
      this.enter('free');
    }
  }

  private applyKnockback(world: World, dt: number): void {
    if (Math.abs(this.knockX) + Math.abs(this.knockZ) < 0.05) return;
    world.field.move(this, this.knockX * dt, this.knockZ * dt, PLAYER.radius);
    const f = Math.exp(-11 * dt);
    this.knockX *= f;
    this.knockZ *= f;
  }

  /** Returns true if the attack connected. */
  takeHit(world: World, amount: number, angle: number, heavy: boolean): boolean {
    if (this.state === 'dead') return false;
    if (this.invulnerable > 0) {
      world.emit({ type: 'dodge', x: this.x, z: this.z });
      return false;
    }
    if (this.mercy > 0) return false;
    const dealt = Math.max(1, Math.round(amount * (1 - this.guard)));
    if (!world.cheats.godMode) this.health = Math.max(0, this.health - dealt);
    const killed = this.health <= 0;
    this.mercy = PLAYER.mercyTime;
    this.freeze = HIT_STOP.playerHurt;
    const push = heavy ? 7 : 4;
    this.knockX = dirX(angle) * push;
    this.knockZ = dirZ(angle) * push;
    if (killed) {
      this.enter('dead');
      this.freeze = 0.16;
    } else if (heavy && this.state !== 'dash' && this.state !== 'drink') this.enter('stagger');
    world.emit({ type: 'playerHurt', amount: dealt, x: this.x, z: this.z, angle, heavy, killed });
    return true;
  }

  heal(world: World, amount: number): void {
    const before = this.health;
    this.health = Math.min(this.maxHealth, this.health + amount);
    const gained = Math.round(this.health - before);
    if (gained > 0) world.emit({ type: 'heal', amount: gained, x: this.x, z: this.z });
  }
}
