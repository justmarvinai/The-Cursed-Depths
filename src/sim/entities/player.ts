import { DASH, enemyDamageScale, HIT_STOP, PLAYER, WEDGED } from '../../content/balance.ts';
import { LAVA } from '../../content/fire.ts';
import { CHILL, ICE } from '../../content/frost.ts';
import { type Element, POTION, PUSH } from '../../content/hazards.ts';
import { MIRROR } from '../../content/marvels.ts';
import { ORE } from '../../content/ores.ts';
import { POWERS } from '../../content/powers.ts';
import { VOID } from '../../content/tomb.ts';
import type { AttackDef, WeaponDef } from '../../content/weapons.ts';
import { BOG, HOLD } from '../../content/wild.ts';
import { LEAP, TRIAL, WATER } from '../../content/works/numbers.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import { chargeUp, force, growSlag, leaveAsh, openGround } from '../combat/firePowers.ts';
import { Orbit } from '../combat/orbit.ts';
import { hitEnemy } from '../combat/playerHit.ts';
import { brush, footing, sendIce, stepPowers, warm } from '../combat/powers.ts';
import { blink, countStroke, graceHolds, type Shadow, stepShadow } from '../combat/tombPowers.ts';
import { burstSpores, fade, prick, thunder } from '../combat/wildPowers.ts';
import type { Scorch } from '../core/events.ts';
import type { PlayerInput } from '../core/input.ts';
import { Kit } from '../items/kit.ts';
import { type Build, deriveStats, reductionOf, type Stats } from '../items/stats.ts';
import type { Failing } from '../works/trials.ts';
import type { World } from '../world.ts';
import { Blaze } from './blaze.ts';
import { Blessing } from './blessing.ts';
import { Chill } from './chill.ts';
import { Dread } from './dread.ts';
import type { Enemy } from './enemy.ts';
import { Growth } from './growth.ts';
import { Hold } from './hold.ts';
import { Venom } from './venom.ts';

export type PlayerState =
  | 'free'
  | 'attack'
  | 'dash'
  | 'leap'
  | 'drink'
  | 'dig'
  | 'push'
  | 'labour'
  | 'climb'
  | 'ride'
  | 'stagger'
  | 'fall'
  | 'dead';

/** What a blow is made of. Some equipment protects against only one kind. */
export interface Cause {
  element?: Element;
  blast?: boolean;
  /** How much of the cold stays in the bones. Only for frost. */
  chill?: number;
  /** The clothes catch fire. */
  burn?: boolean;
  /** Poison that stays in the blood, before layer scaling. */
  venom?: number;
  /** Who struck. Nobody for traps. */
  by?: Enemy;
  /** Part of a room that wants to be crossed. */
  trap?: true;
}
const PLAIN: Cause = {};
/** Seconds between two notes about health that blows have given back. */
const STEAL_TELLS = 0.9;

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
  /** Class, body, weapon and armour, and what makes them better. */
  readonly kit = new Kit();
  readonly growth = new Growth();
  /** Keepsakes found. */
  keepsakes = 0;
  /** Everything above summed up. `refresh` keeps it right. */
  stats: Stats = this.derive();
  health: number = this.stats.maxHealth;
  state: PlayerState = 'free';
  /** Seconds spent in the current state, now and one step ago. */
  t = 0;
  pt = 0;
  attack: AttackDef | null = null;
  comboIndex = 0;
  /** Blows since the last blade of wind. */
  breath = 0;
  dashCooldown = 0;
  /** What an altar has given, for a while. */
  readonly blessing = new Blessing();
  /** Seconds until the next heavy attack. */
  heavyCooldown = 0;
  /** Remaining time without taking damage, from a dash or after a hit. */
  invulnerable = 0;
  mercy = 0;
  /** Blows that have got through so far. */
  wounds = 0;
  freeze = 0;
  readonly chill = new Chill();
  readonly blaze = new Blaze();
  readonly venom = new Venom();
  readonly hold = new Hold();
  readonly dread = new Dread();
  /** Where the hero wants to go right now. Heavy stones feel it. */
  wishX = 0;
  wishZ = 0;
  /** Metres above the ground, in a jump. */
  lift = 0;
  plift = 0;
  /** Deep in the water, and under it. `air`: what is left of the last breath, 0 to 1. */
  swims = false;
  dives = false;
  air = 1;
  private gasp = 0;
  /** The machine at which the hero works. */
  labours = '';
  private takes = 1;
  /** A jump: from where, to where, how long and how high. */
  private readonly hop = { x0: 0, z0: 0, x1: 0, z1: 0, time: 0, height: 0 };
  /** The other end of a ladder. */
  private readonly hole = { x: 0, z: 0 };
  /** How often the hero has begun a room anew. */
  attempts = 0;
  /** Why the hero has to begin a room anew, while that is happening. */
  fails: Failing | null = null;
  /** The last firm ground, for whoever falls into the void. */
  private readonly firm = { x: 0, z: 0 };
  /** Seconds of walking against the edge of the void. */
  private brink = 0;
  /** Metres that the hero hangs over an edge after a blow. They find their feet again, but not at once. */
  lean = 0;
  potions: number = POTION.start;
  gold = 0;
  /** Gems in the pouch, and whether a pickaxe hangs on the belt. */
  shards = 0;
  pick = false;
  /** The vein that the hero digs at. */
  private vein = '';
  /** The cart that the hero leans against. */
  private cart = '';
  private dug = false;
  /** Extra attack speed from an unbroken combo, and how long it still holds. */
  rage = 0;
  private rageTime = 0;
  /** Seconds in which the next hit still carries the speed of the dash. */
  gust = 0;
  private gustNow = false;
  /** Seconds until the helm can hold off another blow. */
  guardianIn = 0;
  /** Seconds until the Winterheart beats again, and until the ice on the plate is back. */
  heartIn = 0;
  plateIn = 0;
  /** Seconds in which the blade glows white, in which the hero walks behind the black mirror, and the blow from there. */
  whiteHot = 0;
  beyond = 0;
  fromBeyond = false;
  /** How well the hero is hidden (0 to 1), seconds since their last blow, and is this blow the first out of hiding? */
  hidden = 0;
  quiet = 0;
  unseen = false;
  /** Seconds until spores can burst out again, and enemies since the last flower. */
  sporesIn = 0;
  harvest = 0;
  /** Blows since the shadow has repeated one, and the one that it is about to repeat. */
  strokes = 0;
  shadow: Shadow | null = null;
  /** The small flame still burns that takes one deadly blow. */
  grace = true;
  /** Share of the crust of slag, and heat in the blade. */
  slag = 0;
  charge = 0;
  /** Enemies that the present blow has met, health that blows have given back, and seconds until somebody hears of it. */
  met = 0;
  private drained = 0;
  private drainIn = 0;
  private readonly brushed = new Set<number>();
  /** Metres since the last flame behind a dash. */
  private ash = 0;

  private drunk = 0;
  private comboTimer = 0;
  private bufferedAttack = 0;
  private bufferedHeavy = 0;
  private bufferedDash = 0;
  private bufferedPotion = 0;
  dashX = 0;
  dashZ = 1;
  private lungeLeft = 0;
  private knockX = 0;
  private knockZ = 0;
  private openX = 0;
  private openZ = 0;
  private wedgeX = 0;
  private wedgeZ = 0;
  private wedged = 0;
  private readonly alreadyHit = new Set<number>();
  /** What circles around the hero after the heavy attack of the twin hammers. */
  readonly orbit = new Orbit();

  get weapon(): WeaponDef {
    return this.stats.weapon;
  }

  get maxHealth(): number {
    return this.stats.maxHealth;
  }

  /** How much faster than normal attacks are right now. */
  get pace(): number {
    return this.stats.attackSpeed + this.rage;
  }

  get build(): Build {
    const { hero, gear, graves } = this.kit;
    return { hero, gear, graves, attributes: this.growth.attributes, keepsakes: this.keepsakes };
  }

  private derive(): Stats {
    return deriveStats(this.build);
  }

  /** Call after every change of equipment, attributes or upgrades. The share of health stays the same. */
  refresh(): void {
    const share = this.health / this.maxHealth;
    const before = this.weapon;
    this.stats = this.derive();
    this.health = this.state === 'dead' ? 0 : Math.max(1, Math.round(this.maxHealth * share));
    if (this.weapon === before) return;
    this.comboIndex = 0;
    this.comboTimer = this.rage = 0;
    this.orbit.clear();
    if (this.state === 'attack') this.enter('free');
  }

  /** Puts the player somewhere, standing still. */
  place(x: number, z: number): void {
    this.openX = x;
    this.openZ = z;
    this.remember(x, z);
    this.x = this.px = x;
    this.z = this.pz = z;
    this.vx = this.vz = this.knockX = this.knockZ = 0;
    this.comboIndex = 0;
    this.lift = this.plift = 0;
    this.air = 1;
    this.orbit.clear();
    this.bufferedAttack = this.bufferedHeavy = this.bufferedDash = this.bufferedPotion = 0;
    if (this.state !== 'dead') this.enter('free');
  }

  /** Back from the dead, whole and rested. */
  revive(): void {
    this.enter('free');
    this.orbit.clear();
    this.health = this.maxHealth;
    this.freeze = this.mercy = this.invulnerable = this.dashCooldown = this.heavyCooldown = 0;
    this.rage = this.gust = this.guardianIn = this.heartIn = this.plateIn = 0;
    this.slag = this.charge = 0;
    this.whiteHot = this.beyond = 0;
    this.fromBeyond = false;
    this.hidden = this.quiet = this.sporesIn = this.strokes = 0;
    this.unseen = false;
    this.shadow = null;
    this.grace = true;
    this.chill.clear();
    this.blaze.clear();
    this.venom.clear();
    this.hold.clear();
    this.dread.clear();
    this.blessing.clear();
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
    this.plift = this.lift;
    this.wishX = input.moveX;
    this.wishZ = input.moveZ;
    if (this.state === 'dead') {
      this.lift = 0;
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

    // A press shortly before it is ready still counts. While copies circle it calls them back.
    if (input.heavy && this.orbit.active) {
      this.orbit.recall(world, this);
      this.bufferedHeavy = 0;
    } else if (input.heavy && this.heavyCooldown > PLAYER.bufferTime) world.emit({ type: 'heavyNotReady' });

    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.blessing.step(world, dt);
    // The copies are gone before the pause begins.
    this.orbit.step(world, this, dt);
    if (this.heavyCooldown > 0 && !this.orbit.active && !this.attack?.orbit) {
      this.heavyCooldown = Math.max(0, this.heavyCooldown - dt);
      if (this.heavyCooldown === 0) world.emit({ type: 'heavyReady', x: this.x, z: this.z });
    }
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.mercy = Math.max(0, this.mercy - dt);
    this.gust = Math.max(0, this.gust - dt);
    this.guardianIn = Math.max(0, this.guardianIn - dt);
    this.rageTime -= dt;
    if (this.rageTime <= 0) this.rage = 0;
    this.sporesIn = Math.max(0, this.sporesIn - dt);
    this.tellDrain(world, dt);
    stepShadow(world, this, dt);
    fade(world, this, dt);
    growSlag(world, this, dt);
    stepPowers(world, this, dt);
    this.chill.step(world, dt);
    this.blaze.step(world, dt);
    this.venom.step(world, dt);
    this.hold.step(world, dt);
    this.dread.step(world, dt);
    // The flames may have been too much. A second call keeps the compiler from thinking that nobody can die here.
    this.breathe(world, dt);
    if (this.fallen) return;
    if (this.falling) {
      this.t += dt;
      if (this.t >= TRIAL.time[this.fails ?? 'void']) this.comeBack(world);
      return;
    }
    // The fire in the flask reaches even through the ice.
    if (this.chill.frozen > 0 && input.potion && this.warms && this.potions > 0) this.startDrink(world);
    if (this.chill.frozen > 0) {
      if (input.attack || input.heavy || input.dash) this.chill.struggle(world);
      this.bufferedAttack = this.bufferedHeavy = this.bufferedDash = 0;
      this.glide(world, dt);
      this.applyKnockback(world, dt);
      return;
    }
    if (this.state !== 'attack') this.t += dt;
    else if (!chargeUp(world, this, input.holdHeavy, dt)) this.t += dt * this.pace;

    // Nobody dashes with roots around the legs. A tug at them helps all the same.
    if (this.hold.active) {
      this.bufferedDash = 0;
      if (input.dash) this.hold.cut(world, HOLD.tears);
    }
    if (
      this.bufferedDash > 0 &&
      this.dashCooldown <= 0 &&
      !this.flies &&
      this.state !== 'climb' &&
      this.state !== 'ride'
    )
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
      case 'dig':
        this.stepDig(world, input, dt);
        break;
      case 'push':
        this.stepPush(world, input, dt);
        break;
      case 'leap':
        this.stepLeap(world, dt);
        break;
      case 'labour':
        this.stepLabour(world, input, dt);
        break;
      case 'climb':
        this.stepClimb(world);
        break;
      case 'ride':
        this.stepRide(world, input, dt);
        return;
      case 'stagger':
        this.glide(world, dt);
        if (this.t >= PLAYER.heavyStagger) this.enter('free');
        break;
    }
    this.applyKnockback(world, dt);
  }

  private get fallen(): boolean {
    return this.state === 'dead';
  }

  private get falling(): boolean {
    return this.state === 'fall';
  }

  /** Down into nothing. Whoever fails in a room of traps stays on the ground. */
  get sinks(): boolean {
    return this.state === 'fall' && this.fails !== 'trap' && this.fails !== 'riddle';
  }

  /** Seconds until the room begins anew, or null. */
  get restarts(): number | null {
    return this.state === 'fall' && this.fails ? TRIAL.time[this.fails] - this.t : null;
  }

  /** In the air, by a dash or by a jump. */
  get flies(): boolean {
    return this.state === 'dash' || this.state === 'leap';
  }

  /** Hesitates at every edge. Whoever walks on, dashes or is thrown goes over it. */
  careful(world: World): boolean {
    if (!world.field.hollow || this.flies || this.state === 'fall' || this.state === 'ride') return false;
    // The ground itself has gone.
    if (world.field.chasmDistance(this.x, this.z) > VOID.rim * 2) return false;
    return this.brink < VOID.brink && Math.hypot(this.knockX, this.knockZ) < VOID.thrown;
  }

  /** Does the next step go into nothing? The feet notice it for a moment before the head does. */
  private feel(world: World, x: number, z: number, dt: number): void {
    const { field } = world;
    const len = Math.hypot(x, z);
    const step = 0.55 / (len || 1);
    const ahead =
      field.hollow &&
      len > 0.3 &&
      field.chasmDistance(this.x, this.z) > -PLAYER.radius - 0.15 &&
      field.chasmDistance(this.x + x * step, this.z + z * step) > 0;
    if (!ahead) {
      this.brink = Math.max(0, this.brink - dt * 2);
      return;
    }
    if (this.brink === 0) world.emit({ type: 'brink', x: this.x, z: this.z, angle: angleOf(x, z) });
    this.brink += dt;
  }

  // ---- Jumping, climbing, working

  /** Is there a gap in front of the feet? */
  private gapAhead({ field }: World, dx: number, dz: number): boolean {
    if (!field.hollow && !field.lava) return false;
    for (let s = 0; s <= LEAP.before; s += 0.15) {
      const [x, z] = [this.x + dx * s, this.z + dz * s];
      if (field.distance(x, z) < 0) return false;
      if (field.peril(x, z) > -LEAP.edge) return true;
    }
    return false;
  }

  /** At a gap a dash becomes a jump that ends on the other side. */
  private jump(world: World, dx: number, dz: number): void {
    const { field } = world;
    let far = 0;
    let gap = false;
    // Whoever jumps comes down on the first firm ground, a little behind its edge. Platforms move on meanwhile.
    for (let s = 0.3; s <= LEAP.distance; s += 0.1) {
      const [x, z] = [this.x + dx * s, this.z + dz * s];
      if (field.distance(x, z) < PLAYER.radius * 0.6) break;
      const open = field.peril(x, z, LEAP.time) > -LEAP.edge;
      if (open) gap = true;
      if (open || !gap) continue;
      far = s;
      if (field.peril(x, z, LEAP.time) < -LEAP.beyond) break;
    }
    const s = far || LEAP.distance;
    this.leapTo(
      world,
      this.x + dx * s,
      this.z + dz * s,
      LEAP.time * (0.62 + (0.38 * s) / LEAP.distance),
      LEAP.height,
    );
    this.invulnerable = Math.max(this.invulnerable, LEAP.invulnerable);
    this.dashCooldown = LEAP.again + LEAP.time;
  }

  /** Through the air to a point. */
  leapTo(world: World, x: number, z: number, time: number, height: number): void {
    if (this.state === 'dead' || this.state === 'fall') return;
    this.enter('leap');
    this.knockX = this.knockZ = 0;
    Object.assign(this.hop, { x0: this.x, z0: this.z, x1: x, z1: z, time, height });
    this.facing = angleOf(x - this.x, z - this.z);
    world.emit({ type: 'heroLeaps', x: this.x, z: this.z, angle: this.facing, high: height > 2 });
  }

  /** How much of a jump is over, 0 to 1. */
  get leaps(): number {
    return this.state === 'leap' ? this.t / this.hop.time : 1;
  }

  private stepLeap(world: World, dt: number): void {
    const { x0, z0, x1, z1, time, height } = this.hop;
    const k = clamp(this.t / time, 0, 1);
    const before = clamp((this.t - dt) / time, 0, 1);
    const flat = height > 2;
    const step = { x: (x1 - x0) * (k - before), z: (z1 - z0) * (k - before) };
    // High above everything nobody runs into a wall.
    if (flat) {
      this.x = x0 + (x1 - x0) * k;
      this.z = z0 + (z1 - z0) * k;
    } else world.field.move(this, step.x, step.z, PLAYER.radius * 0.8);
    this.lift = height * 4 * k * (1 - k);
    if (k < 1) return;
    this.lift = 0;
    const l = Math.hypot(x1 - x0, z1 - z0) || 1;
    const speed = PLAYER.runSpeed * (flat ? 0.2 : 0.7);
    this.vx = ((x1 - x0) / l) * speed;
    this.vz = ((z1 - z0) / l) * speed;
    this.enter('free');
    world.emit({ type: 'heroLands', x: this.x, z: this.z, hard: flat });
  }

  /** Starts to work at a machine. Whoever is hit or walks away has to begin again. */
  labour(id: string, time: number, x: number, z: number): void {
    this.labours = id;
    this.takes = time;
    this.comboIndex = 0;
    this.facing = angleOf(x - this.x, z - this.z);
    this.enter('labour');
  }

  private stepLabour(world: World, input: PlayerInput, dt: number): void {
    this.glide(world, dt);
    world.works.worked(world, this.labours, Math.min(1, this.t / this.takes));
    const moves = Math.hypot(input.moveX, input.moveZ) > 0.3 && this.t > 0.15;
    if (this.t >= this.takes || moves || this.bufferedAttack > 0 || this.bufferedHeavy > 0)
      this.enter('free');
  }

  /** Down or up a ladder, and out at its other end. */
  climb(x: number, z: number): void {
    this.hole.x = x;
    this.hole.z = z;
    this.comboIndex = 0;
    this.enter('climb');
    this.invulnerable = 1.2;
  }

  /** Holds on to a cart, a raft or a sled. From now on that decides where the hero is. */
  ride(): void {
    this.comboIndex = 0;
    this.drunk = POTION.time;
    this.enter('ride');
  }

  private stepRide(world: World, input: PlayerInput, dt: number): void {
    this.bufferedDash = this.bufferedAttack = this.bufferedHeavy = 0;
    // One hand is always free for a potion.
    if (this.bufferedPotion > 0) this.startDrink(world);
    if (this.state !== 'ride') this.enter('ride');
    if (this.drunk < POTION.time - 1e-6) this.sip(world, dt);
    this.vx = this.vz = this.knockX = this.knockZ = 0;
    world.works.ride?.drive(world, input, dt);
  }

  /** Drinks while something carries the hero, and how much of the bottle is empty. */
  get sips(): boolean {
    return this.state === 'ride' && this.drunk < POTION.time - 1e-6;
  }

  get sipped(): number {
    return clamp(this.drunk / POTION.time, 0, 1);
  }

  /** The end of the line. */
  alight(world: World, x: number, z: number): void {
    this.enter('free');
    this.leapTo(world, x, z, LEAP.time, 0.7);
  }

  private stepClimb(world: World): void {
    if (this.t < 0.45) return;
    const { x, z } = this.hole;
    this.place(x, z);
    this.mercy = 0.8;
    world.emit({ type: 'climbed', x, z });
  }

  /** Water: how deep it is here, and how long the air lasts below it. */
  private breathe(world: World, dt: number): void {
    const { field } = world;
    if (field.basins.length === 0) return;
    const deep = this.lift > 0.2 || this.state === 'ride' ? 0 : field.waterDepth(this.x, this.z);
    const swam = this.swims;
    this.swims = deep > WATER.swims;
    if (this.swims !== swam)
      world.emit({ type: 'water', x: this.x, z: this.z, what: this.swims ? 'in' : 'out' });
    const under = this.swims && field.submerged(this.x, this.z);
    if (under !== this.dives)
      world.emit({ type: 'water', x: this.x, z: this.z, what: under ? 'under' : 'up' });
    this.dives = under;
    if (!under) {
      this.air = Math.min(1, this.air + dt / WATER.breath);
      this.gasp = 0;
      return;
    }
    this.air = Math.max(0, this.air - dt / WATER.air);
    if (this.air > 0) return;
    this.gasp += dt;
    if (this.gasp < 0.5) return;
    this.gasp -= 0.5;
    this.gnaw(world, WATER.chokes * 0.5);
  }

  /** Firm ground to come back to. */
  remember(x: number, z: number): void {
    this.firm.x = x;
    this.firm.z = z;
  }

  /** There is nothing below the feet. */
  fall(world: World): void {
    if (this.state === 'dead' || this.state === 'fall') return;
    this.stop();
    if (world.works.trials.here) this.fails = 'void';
    world.emit({ type: 'heroFalls', x: this.x, z: this.z });
  }

  /** This attempt is over: back to where the room begins. */
  fail(world: World, why: Failing): void {
    if (this.state === 'dead' || this.state === 'fall' || !world.works.trials.here) return;
    this.stop();
    this.fails = why;
    world.emit({ type: 'trialFails', why, x: this.x, z: this.z });
  }

  private stop(): void {
    this.enter('fall');
    this.freeze = 0;
    this.knockX = this.knockZ = this.vx = this.vz = 0;
    this.hold.clear();
    this.orbit.clear();
  }

  /** On firm ground again. In a room full of traps and riddles that is its entrance. */
  private comeBack(world: World): void {
    this.brink = 0;
    const why = this.fails;
    const start = why && world.works.trials.again(world);
    const [x, z] = start ?? [this.firm.x, this.firm.z];
    this.fails = null;
    if (start) this.attempts++;
    this.place(x, z);
    this.mercy = VOID.mercy;
    if (why === 'trap') {
      this.blaze.clear();
      this.venom.clear();
      this.chill.clear();
      this.health = Math.max(this.health, Math.round(this.maxHealth * TRIAL.wakes));
    } else if (why !== 'riddle')
      this.wither(world, Math.round(this.maxHealth * (start ? TRIAL.cost : VOID.cost)));
    world.emit({ type: 'heroReturns', x, z, again: start !== null });
  }

  private enter(state: PlayerState): void {
    this.state = state;
    if (state !== 'leap') this.lift = 0;
    if (state !== 'labour') this.labours = '';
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
    // Nobody swings a sword while they swim.
    else if (!this.swims) this.tryAttack(world, input);
    this.walk(world, input, dt, this.attack?.walk ?? 1);
  }

  /** Starts to work at a vein. It goes on until the vein is empty, or until something else is more important. */
  dig(vein: string): void {
    this.vein = vein;
    this.dug = false;
    this.comboIndex = 0;
    this.enter('dig');
  }

  private stepDig(world: World, input: PlayerInput, dt: number): void {
    this.glide(world, dt);
    if (!this.dug && this.t >= ORE.hit) {
      this.dug = true;
      if (!world.realm?.veins.hit(world, this.vein)) this.vein = '';
    }
    const moves = Math.hypot(input.moveX, input.moveZ) > 0.3 && this.t > ORE.hit + 0.08;
    if (this.bufferedAttack > 0 || this.bufferedHeavy > 0 || moves) {
      this.enter('free');
      return;
    }
    if (this.t < ORE.swing) return;
    this.t -= ORE.swing;
    this.pt -= ORE.swing;
    this.dug = false;
    if (this.vein === '') this.enter('free');
  }

  /** Leans against a cart until it gives way. */
  leanOn(cart: string): void {
    this.cart = cart;
    this.comboIndex = 0;
    this.enter('push');
  }

  private stepPush(world: World, input: PlayerInput, dt: number): void {
    this.glide(world, dt);
    const before = this.t - dt;
    if (before < PUSH.gives && this.t >= PUSH.gives) {
      world.carts.shove(world, this.cart);
      this.push(this.facing, 2.2);
    }
    const moves = Math.hypot(input.moveX, input.moveZ) > 0.3 && this.t > PUSH.gives + 0.12;
    const strikes = this.t > PUSH.gives && (this.bufferedAttack > 0 || this.bufferedHeavy > 0);
    if (this.t >= PUSH.time || moves || strikes) this.enter('free');
  }

  private startDrink(world: World): void {
    this.bufferedPotion = 0;
    if (this.potions <= 0) {
      world.emit({ type: 'noPotion' });
      return;
    }
    const ill = this.venom.pending > this.maxHealth * 0.08;
    if (this.health >= this.maxHealth && !ill && !(this.warms && this.chill.value > 0.3)) return;
    this.venom.cure(world);
    this.potions--;
    this.drunk = 0;
    this.comboIndex = 0;
    this.enter('drink');
    world.emit({ type: 'drink', x: this.x, z: this.z, duration: POTION.time });
    if (this.warms) warm(world, this);
  }

  private get warms(): boolean {
    return this.stats.powers.has('ember');
  }

  /** Stands like a tree. */
  private get steadfast(): boolean {
    return this.stats.powers.has('firm');
  }

  /** Does the ground slide away under these boots? */
  slides(world: World): boolean {
    return world.onIce(this.x, this.z) && !world.works.grips(this.x, this.z);
  }

  /** Heals while drinking, so a dash that ends it keeps what was already drunk. */
  private stepDrink(world: World, input: PlayerInput, dt: number): void {
    const done = this.sip(world, dt);
    this.facing = turnTowards(this.facing, this.aimAngle(input), PLAYER.turnRate * 0.5 * dt);
    this.walk(world, input, dt, POTION.walk);
    if (done) this.enter('free');
  }

  private sip(world: World, dt: number): boolean {
    const all = this.maxHealth * POTION.heal;
    const sip = (all * Math.min(dt, POTION.time - this.drunk)) / POTION.time;
    this.drunk += dt;
    this.health = Math.min(this.maxHealth, this.health + Math.max(0, sip));
    if (this.drunk < POTION.time - 1e-6) return false;
    world.emit({ type: 'heal', amount: Math.round(all), x: this.x, z: this.z });
    return true;
  }

  addPotion(): boolean {
    if (this.potions >= POTION.most) return false;
    this.potions++;
    return true;
  }

  /** Remembers the last open ground, and goes back there if there is no other way out of a gap. */
  private unwedge(world: World, tries: boolean, dt: number): void {
    const { field } = world;
    if (field.distance(this.x, this.z) >= WEDGED.open) {
      this.openX = this.x;
      this.openZ = this.z;
      this.wedged = 0;
      return;
    }
    if (!tries || Math.hypot(this.x - this.wedgeX, this.z - this.wedgeZ) > WEDGED.moves) {
      this.wedged = 0;
      this.wedgeX = this.x;
      this.wedgeZ = this.z;
      return;
    }
    this.wedged += dt;
    if (this.wedged < WEDGED.after) return;
    this.wedged = 0;
    // Somebody who only walks against a wall has room on the other side.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (field.distance(this.x + dirX(a) * 0.5, this.z + dirZ(a) * 0.5) >= PLAYER.radius) return;
    }
    this.place(this.openX, this.openZ);
  }

  /** Stands still in the ice and slides on, if the ground lets them. */
  private glide(world: World, dt: number): void {
    const f = Math.exp((this.slides(world) ? -1.2 : -12) * dt);
    this.vx *= f;
    this.vz *= f;
    world.field.move(this, this.vx * dt, this.vz * dt, PLAYER.radius, false, this.careful(world), this.lean);
  }

  private walk(world: World, input: PlayerInput, dt: number, step: number): void {
    const len = Math.hypot(input.moveX, input.moveZ);
    // Roots hold the legs, lava and bog hold the feet.
    const ground = world.heat.molten(world, this.x, this.z)
      ? LAVA.slow
      : world.wild.foul(world, this.x, this.z) && !this.steadfast
        ? BOG.slow
        : 1;
    const speedScale = this.hold.active ? 0 : step * ground;
    const wet = world.field.basins.length > 0 ? world.field.waterDepth(this.x, this.z) : 0;
    const drag = wet > WATER.swims ? WATER.swim : wet > WATER.wades ? WATER.wade : 1;
    this.feel(world, input.moveX * speedScale, input.moveZ * speedScale, dt);
    const ice = this.slides(world);
    const cold = this.chill.pace;
    const light = this.beyond > 0 ? 1 + MIRROR.pace : 1;
    const full = PLAYER.runSpeed * this.stats.moveSpeed * this.blessing.pace * light * cold;
    const speed = (full * speedScale * drag * footing(world, this)) / Math.max(1, len);
    const tx = input.moveX * speed;
    const tz = input.moveZ * speed;
    const rate =
      full / (len > 0.05 ? PLAYER.accelTime * (ice ? ICE.accel : 1) : PLAYER.stopTime * (ice ? ICE.stop : 1));
    const dx = tx - this.vx;
    const dz = tz - this.vz;
    const dl = Math.hypot(dx, dz);
    const f = dl > 0 ? Math.min(1, (rate * dt) / dl) : 0;
    this.vx += dx * f;
    this.vz += dz * f;
    world.field.move(this, this.vx * dt, this.vz * dt, PLAYER.radius, false, this.careful(world), this.lean);
    this.unwedge(world, len > 0.5, dt);
  }

  private aimAngle(input: PlayerInput): number {
    const dx = input.aimX - this.x;
    const dz = input.aimZ - this.z;
    return Math.hypot(dx, dz) < 0.2 ? this.facing : angleOf(dx, dz);
  }

  private tryAttack(world: World, input: PlayerInput): boolean {
    if (this.bufferedHeavy > 0 && this.heavyCooldown <= 0) {
      this.heavyCooldown = this.weapon.heavyCooldown;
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
    this.met = 0;
    this.lungeLeft = attack.lunge;
    this.gustNow = this.gust > 0;
    this.charge = 0;
    this.unseen = this.hidden >= 1;
    this.fromBeyond = this.beyond > 0;

    // Gentle help: if the player aims roughly at an enemy, the swing goes exactly there
    // and the step forward ends at a good distance.
    const aim = this.aimAngle(input);
    let best: { angle: number; gap: number } | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    const reach = attack.throws?.range ?? attack.reach + attack.lunge;
    for (const e of world.enemies) {
      // The aim does not give away who cannot be seen.
      if (!e.targetable || e.veil > 0.5) continue;
      const dist = Math.hypot(e.x - this.x, e.z - this.z);
      const gap = dist - e.radius - PLAYER.radius;
      if (gap > reach) continue;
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
    if (best) this.lungeLeft = clamp(best.gap - (this.weapon.keep ?? 0.45), 0, attack.lunge);
    if (this.hold.active) this.lungeLeft = 0;
    if (attack.weight === 'heavy')
      world.emit({ type: 'heavyWindup', x: this.x, z: this.z, duration: attack.windup / this.pace });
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
    // Attack speed makes the clock of the attack run faster, never the clock of the world.
    const beat = dt * this.pace;

    if (this.t < activeFrom * 0.6) this.facing = turnTowards(this.facing, this.aimAngle(input), 5 * dt);

    // The step forward starts late in the wind-up, so the body moves with the blade.
    const lungeFrom = activeFrom * 0.55;
    if (this.t > lungeFrom && this.t <= recoverFrom && this.lungeLeft > 0) {
      const d = Math.min(this.lungeLeft, (a.lunge / (recoverFrom - lungeFrom)) * beat);
      this.lungeLeft -= d;
      // Walking already covers part of the way. Walking backwards means no step forward at all.
      const ahead = this.vx * dirX(this.facing) + this.vz * dirZ(this.facing);
      const speed = Math.hypot(this.vx, this.vz);
      const wish = speed > 0.5 ? clamp(0.5 + ahead / speed, 0, 1) : 1;
      const step = Math.max(0, d * wish - Math.max(0, ahead) * dt);
      const careful = this.careful(world);
      world.field.move(
        this,
        dirX(this.facing) * step,
        dirZ(this.facing) * step,
        PLAYER.radius,
        false,
        careful,
      );
    }
    this.walk(world, input, dt, a.walk);

    if (this.t >= activeFrom && this.t - beat < activeFrom) {
      world.emit({
        type: 'swing',
        attack: a.id,
        weight: a.weight,
        x: this.x,
        z: this.z,
        facing: this.facing,
      });
      countStroke(world, this, a);
      // Slow weapons cut deeper. Whatever they hit, the roots are always in the way.
      this.hold.cut(world, Math.max(0.6, (this.weapon.baseDamage * (a.orbit ? 1 : a.damage)) / 10));
      if (a.throws) world.blows.throwBlades(world, a, this.x, this.z, this.facing);
      const lasts = this.weapon.orbits?.[this.kit.gear.weapon.tier - 1];
      if (a.orbit && lasts) this.orbit.start(world, this, a, lasts);
      if (this.stats.powers.has('gale') && ++this.breath >= POWERS.gale.every) {
        this.breath = 0;
        world.blows.sendWind(world, a, this.x, this.z, this.facing);
      }
    }
    if (!a.orbit && this.t >= activeFrom && this.t - beat < recoverFrom)
      this.hitEnemies(world, a, clamp((this.t - activeFrom) / a.active, 0, 1));
    if (this.t >= recoverFrom && this.t - beat < recoverFrom) this.endSwing(world, a);

    if (this.t >= recoverFrom) {
      const p = (this.t - recoverFrom) / a.recovery;
      if (p >= a.chainAt && this.tryAttack(world, input)) return;
      const wantsToWalk = Math.hypot(input.moveX, input.moveZ) > 0.1;
      if (this.t >= end || (p >= a.moveAt && wantsToWalk)) {
        this.comboTimer = this.weapon.comboReset + Math.max(0, end - this.t) / this.pace;
        this.enter('free');
      }
    }
  }

  /** The blade has come to rest. Some blows go on without it. */
  private endSwing(world: World, a: AttackDef): void {
    const { powers } = this.stats;
    if (a.impact) {
      const { ahead, radius, damage } = a.impact;
      const x = this.x + dirX(this.facing) * ahead;
      const z = this.z + dirZ(this.facing) * ahead;
      world.blows.quake(a, x, z, radius, damage, 0, new Set(this.alreadyHit));
      if (a.weight === 'heavy' && powers.has('maul')) {
        const m = POWERS.maul;
        world.blows.quake(a, x, z, radius * m.radius, m.damage, m.delay);
      }
    }
    if (a.weight === 'heavy' && powers.has('vigil')) sendIce(world, this, a);
    if (a.weight === 'heavy' && powers.has('fists')) openGround(world, this);
    if (a.weight === 'finisher' && powers.has('powder'))
      world.bombs.plant(world, this.x + dirX(this.facing) * 1.4, this.z + dirZ(this.facing) * 1.4);
  }

  /** The copies of the hammers are gone. */
  afterOrbit(world: World, a: AttackDef): void {
    if (this.stats.powers.has('thunder')) thunder(world, this, a);
  }

  private hitEnemies(world: World, a: AttackDef, progress: number): void {
    const now = a.sweepFrom + (a.sweepTo - a.sweepFrom) * progress;
    const lo = Math.min(a.sweepFrom, now);
    const hi = Math.max(a.sweepFrom, now);
    const { hits, stop } = this.strikeArc(world, a, this.facing, lo, hi, this.alreadyHit);
    if (hits > 0) this.freeze = Math.max(this.freeze, stop);
  }

  /** Hits everything between two angles, counted from a direction. `done` is who was hit before. */
  strikeArc(
    world: World,
    a: AttackDef,
    facing: number,
    lo: number,
    hi: number,
    done: Set<number>,
  ): { hits: number; stop: number } {
    let hits = 0;
    let stop: number = HIT_STOP[a.weight];
    // Copies of a splitting elite appear in the middle of this loop. They are not hit by the same swing.
    // Thrown blades do their own work, the empty hands hit only things.
    const count = a.throws ? 0 : world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || done.has(e.id)) continue;
      const dx = e.x - this.x;
      const dz = e.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist > a.reach + e.radius) continue;
      // An enemy's body takes up part of the arc. Very close enemies are always in it.
      const margin = dist < 0.9 ? 1 : Math.asin(clamp(e.radius / dist, 0, 1)) + 0.08;
      const rel = angleDelta(facing, angleOf(dx, dz));
      if (rel < lo - margin || rel > hi + margin) continue;
      done.add(e.id);
      hits++;
      const landed = hitEnemy(
        world,
        e,
        a,
        angleOf(dx, dz),
        force(this, a),
        this.gustNow ? POWERS.wind.damage : 0,
      );
      if (landed) this.onLanded();
      if (e.state === 'dead' && e.elite) stop = HIT_STOP.eliteKill;
      // Steel on wood: the blow comes back.
      if (!landed && !a.orbit) {
        this.knockX = -dirX(this.facing) * 2.6;
        this.knockZ = -dirZ(this.facing) * 2.6;
      }
    }
    const x = this.x;
    const z = this.z;
    // Enemies feel the copies as many light touches, walls and barrels as the heavy attack they are.
    const weight = a.orbit ? 'heavy' : a.weight;
    if (world.bombs.strike(world, x, z, facing, a.reach, lo, hi)) hits++;
    if (world.shots.strike(world, x, z, facing, a.reach, lo, hi)) hits++;
    if (world.hazards.strike(world, x, z, facing, a.reach, lo, hi, weight, done)) hits++;
    if (world.wild.strike(world, x, z, facing, a.reach, lo, hi, weight, done)) hits++;
    if (world.gloom.strike(world, x, z, facing, a.reach, lo, hi, done)) hits++;
    if (world.carts.strike(world, x, z, facing, a.reach, lo, hi, weight, done)) hits++;
    if (world.works.strike(world, x, z, facing, a.reach, lo, hi, weight, done)) hits++;
    if (world.realm?.strike(world, x, z, facing, a.reach, lo, hi, weight, done)) hits++;
    if (world.prologue?.strike(world, x, z, facing, a.reach, lo, hi, weight, done)) hits++;
    return { hits, stop };
  }

  private onLanded(): void {
    this.gust = 0;
    if (!this.stats.powers.has('rage')) return;
    this.rage = Math.min(POWERS.rage.most, this.rage + POWERS.rage.perHit);
    this.rageTime = POWERS.rage.lasts;
  }

  private startDash(world: World, input: PlayerInput): void {
    const wish = Math.hypot(input.moveX, input.moveZ);
    const [tx, tz] =
      wish > 0.1 ? [input.moveX / wish, input.moveZ / wish] : [dirX(this.facing), dirZ(this.facing)];
    const hollow = this.stats.powers.has('hollow');
    const gap = this.gapAhead(world, tx, tz);
    if (gap && !hollow) {
      this.jump(world, tx, tz);
      this.bufferedDash = 0;
      return;
    }
    this.enter('dash');
    this.bufferedDash = 0;
    // The dash cancels attacks from before it. Pressed at the same moment, they follow it.
    if (!input.attack) this.bufferedAttack = 0;
    if (!input.heavy) this.bufferedHeavy = 0;
    this.comboIndex = 0;
    this.comboTimer = 0;
    // Whoever crosses a gap may go on as soon as after a jump, or falling slabs would be the end of the way.
    this.dashCooldown = gap ? DASH.duration + LEAP.again : this.stats.dashCooldown * this.blessing.dash;
    this.gust = this.stats.powers.has('wind') ? POWERS.wind.lasts : 0;
    this.brushed.clear();
    this.ash = POWERS.ashwalkers.gap;
    this.invulnerable = DASH.invulnerable;
    this.blaze.douse(world);
    const len = Math.hypot(input.moveX, input.moveZ);
    this.dashX = len > 0.1 ? input.moveX / len : dirX(this.facing);
    this.dashZ = len > 0.1 ? input.moveZ / len : dirZ(this.facing);
    world.emit({ type: 'dash', x: this.x, z: this.z, angle: angleOf(this.dashX, this.dashZ), hollow });
    if (hollow) blink(world, this);
  }

  private stepDash(world: World, dt: number): void {
    // Fast start, soft landing. The curve ends exactly at the dash distance.
    const curve = (t: number): number => {
      const p = clamp(t / DASH.duration, 0, 1);
      return DASH.distance * (1 - (1 - p) ** 1.5);
    };
    // A teleport is over before it has begun. What is left of the time, nobody can touch the hero.
    const d = this.stats.powers.has('hollow') ? 0 : curve(this.t) - curve(this.t - dt);
    world.field.move(this, this.dashX * d, this.dashZ * d, PLAYER.radius);
    if (this.stats.powers.has('silk')) brush(world, this, this.brushed);
    if (this.stats.powers.has('ashwalkers')) this.ash = leaveAsh(world, this, this.ash + d);
    if (this.t >= DASH.duration - 1e-6) {
      this.vx = this.dashX * PLAYER.runSpeed * 0.8;
      this.vz = this.dashZ * PLAYER.runSpeed * 0.8;
      this.enter('free');
    }
  }

  private applyKnockback(world: World, dt: number): void {
    const { field } = world;
    if (this.hold.active) this.knockX = this.knockZ = 0;
    this.lean = Math.max(0, this.lean - VOID.regain * dt);
    if (Math.abs(this.knockX) + Math.abs(this.knockZ) < 0.05) return;
    field.move(
      this,
      this.knockX * dt,
      this.knockZ * dt,
      PLAYER.radius,
      false,
      this.careful(world),
      this.lean,
    );
    if (field.hollow) this.lean = Math.max(this.lean, PLAYER.radius + field.chasmDistance(this.x, this.z));
    const f = Math.exp(-11 * (this.slides(world) ? ICE.thrown : 1) * dt);
    this.knockX *= f;
    this.knockZ *= f;
  }

  /** A push that does not break off what the hero is doing. */
  push(angle: number, speed: number): void {
    if (this.state === 'dead' || this.state === 'fall' || this.state === 'leap' || this.steadfast) return;
    this.knockX = dirX(angle) * speed;
    this.knockZ = dirZ(angle) * speed;
  }

  /** Pushed away without being hurt. */
  shove(angle: number, speed: number): void {
    if (this.state === 'dead' || this.state === 'fall' || this.steadfast) return;
    this.knockX = dirX(angle) * speed;
    this.knockZ = dirZ(angle) * speed;
    if (!this.flies) this.enter('stagger');
  }

  /** Poison does its work. It hurts, but it never takes the last of the health. */
  wither(world: World, amount: number): void {
    if (this.state === 'dead' || world.cheats.godMode) return;
    const taken = Math.min(amount, Math.floor(this.health) - 1);
    if (taken < 1) return;
    this.health -= taken;
    world.emit({ type: 'wither', x: this.x, z: this.z, amount: taken });
  }

  /** A burn: no push, no pause, and no mercy afterwards. */
  scorch(world: World, amount: number, from: Scorch): void {
    if (this.state === 'dead' || world.cheats.godMode) return;
    const share = reductionOf(this.stats, world.depth, 'fire');
    const { powers } = this.stats;
    const tough = powers.has('ashwalkers') ? POWERS.ashwalkers : powers.has('ember') ? POWERS.ember : null;
    const felt = tough && from !== 'lava' ? 1 - tough.holds : 1;
    const scale = enemyDamageScale(world.layer, world.floor);
    const dealt = Math.max(1, Math.round(amount * scale * felt * (1 - share)));
    if (this.survives(world, dealt))
      world.emit({ type: 'scorch', x: this.x, z: this.z, amount: dealt, from });
  }

  /** The shadow takes a share of all health. No armour helps against it, only light. */
  gnaw(world: World, share: number): void {
    if (this.state === 'dead' || world.cheats.godMode) return;
    const amount = Math.max(1, Math.round(this.maxHealth * share));
    if (this.survives(world, amount)) world.emit({ type: 'gnaw', x: this.x, z: this.z, amount });
  }

  /** In a room full of traps the last blow only ends this attempt. */
  private forgiven(world: World, trap: boolean): boolean {
    if (!world.works.trials.forgives(world, trap)) return false;
    this.health = 1;
    this.fail(world, 'trap');
    return true;
  }

  /** Takes health without a blow. False if that was the end. */
  private survives(world: World, dealt: number): boolean {
    this.health = dealt >= this.health && graceHolds(world, this) ? 1 : Math.max(0, this.health - dealt);
    if (this.health > 0) return true;
    if (this.forgiven(world, false)) return true;
    const { x, z, facing } = this;
    this.enter('dead');
    this.freeze = 0.16;
    world.emit({
      type: 'playerHurt',
      amount: dealt,
      x,
      z,
      angle: facing + Math.PI,
      heavy: false,
      killed: true,
    });
    return false;
  }

  /** Returns true if the attack connected. */
  takeHit(world: World, amount: number, angle: number, heavy: boolean, cause: Cause = PLAIN): boolean {
    if (this.state === 'dead' || this.state === 'fall' || this.state === 'climb' || this.lift > 1.6)
      return false;
    if (this.beyond > 0) return false;
    const { powers } = this.stats;
    if (cause.blast && powers.has('powder')) return false;
    if (this.invulnerable > 0) {
      world.emit({ type: 'dodge', x: this.x, z: this.z });
      if (powers.has('canary')) world.slowDown(POWERS.canary.slow);
      return false;
    }
    if (this.mercy > 0) return false;
    if (this.blessing.guards(world, angle)) {
      this.mercy = PLAYER.mercyTime;
      return false;
    }
    if (powers.has('guardian') && this.guardianIn <= 0) {
      this.guardianIn = POWERS.guardian.every;
      this.mercy = PLAYER.mercyTime;
      world.emit({ type: 'guardian', x: this.x, z: this.z, angle });
      return false;
    }
    const share = reductionOf(this.stats, world.depth, cause.element ?? null);
    let load = amount * (1 - share) * (1 - POWERS.slag.holds * this.slag) * this.dread.spend(world, heavy);
    if (powers.has('colossus')) {
      cause.by?.status.add(world, cause.by, 'frost', POWERS.colossus.chill);
      if (this.plateIn <= 0) {
        this.plateIn = POWERS.colossus.every;
        load *= 1 - POWERS.colossus.holds;
        world.emit({ type: 'plateBreaks', x: this.x, z: this.z, angle });
      }
    }
    const dealt = Math.max(1, Math.round(load));
    const saved = !world.cheats.godMode && dealt >= this.health && graceHolds(world, this);
    if (!world.cheats.godMode) this.health = saved ? 1 : Math.max(0, this.health - dealt);
    const over = this.health <= 0 && this.forgiven(world, cause.trap ?? false);
    const killed = this.health <= 0;
    this.wounds++;
    this.mercy = saved ? POWERS.grace.mercy : PLAYER.mercyTime;
    this.freeze = HIT_STOP.playerHurt;
    // Nobody is thrown out of a jump. The gap below would take them.
    const push = this.steadfast || this.state === 'leap' || this.state === 'ride' ? 0 : heavy ? 7 : 4;
    this.knockX = dirX(angle) * push;
    this.knockZ = dirZ(angle) * push;
    if (killed) {
      this.enter('dead');
      this.orbit.clear();
      this.freeze = 0.16;
    } else if (over) this.knockX = this.knockZ = 0;
    else if (heavy && !this.steadfast && !this.flies && this.state !== 'drink' && this.state !== 'ride') {
      // Nobody waits a whole pause for a blow that never fell.
      const a = this.state === 'attack' ? this.attack : null;
      if (a?.weight === 'heavy' && this.t < a.windup)
        this.heavyCooldown = Math.min(this.heavyCooldown, PLAYER.brokenHeavy);
      this.enter('stagger');
    }
    world.emit({ type: 'playerHurt', amount: dealt, x: this.x, z: this.z, angle, heavy, killed });
    if (cause.element === 'frost') this.chill.add(world, cause.chill ?? CHILL.perHit);
    if (cause.burn && !killed) this.blaze.ignite(world);
    if (cause.venom && !killed) this.venom.add(world, cause.venom);
    if (cause.element === 'shadow' && !killed) this.dread.add(world);
    if (!killed && powers.has('spores')) burstSpores(world, this);
    // Only hands get hurt, not what somebody throws.
    if (cause.by && powers.has('thorns')) prick(world, this, cause.by);
    return true;
  }

  /** A share of the whole health comes back without any words about it. */
  mend(share: number): void {
    if (this.state !== 'dead') this.health = Math.min(this.maxHealth, this.health + this.maxHealth * share);
  }

  /** A blow gives a little of what it takes. The interface hears of it once in a while, not with every blow. */
  drain(amount: number): void {
    if (this.state === 'dead') return;
    const before = this.health;
    this.health = Math.min(this.maxHealth, this.health + amount);
    this.drained += this.health - before;
  }

  private tellDrain(world: World, dt: number): void {
    this.drainIn -= dt;
    if (this.drained < 1 || this.drainIn > 0) return;
    world.emit({ type: 'steal', amount: Math.round(this.drained), x: this.x, z: this.z });
    this.drained = 0;
    this.drainIn = STEAL_TELLS;
  }

  heal(world: World, amount: number): void {
    const before = this.health;
    this.health = Math.min(this.maxHealth, this.health + amount);
    const gained = Math.round(this.health - before);
    if (gained > 0) world.emit({ type: 'heal', amount: gained, x: this.x, z: this.z });
  }
}
