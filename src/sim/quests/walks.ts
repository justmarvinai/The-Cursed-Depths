import { HOLD, LEAD } from '../../content/quests/rules.ts';
import { angleDelta, angleOf, damp } from '../../shared/math.ts';
import type { World } from '../world.ts';
import { Mob } from './mob.ts';
import { type Progress, Quest, type Soul } from './quest.ts';
import { findWay, lengthOf } from './way.ts';

/** Metres between two footsteps that are remembered. */
const STRIDE = 0.7;

/** Somebody wants to go to a fire, and does not dare to go alone. */
export class LeadQuest extends Quest {
  readonly mob = new Mob();
  /** Where the hero has walked, the oldest step first. */
  private readonly steps: { x: number; z: number }[] = [];
  private following = false;
  /** Metres to the fire when it began, and how often somebody has already come for the soul. */
  private way = 1;
  private hunts = 0;
  private walked = 0;
  /** They are there, but the fire does not burn yet. */
  private cold = false;
  /** Seconds that a mole still digs. */
  private digs = 0;
  private wasClear = true;

  /** They have reached the fire, and nothing brings them away from it. */
  protected override get hears(): number {
    return LEAD.waits;
  }

  protected override appear(): void {}

  /** Whoever has already arrived sits at the fire. */
  protected override person(x: number, z: number): Soul {
    const [fx, fz] = this.spot.points[0];
    return this.ready || this.after
      ? { ...super.person(fx - 1.6, fz + 1.4), mood: 'sits' }
      : super.person(x, z);
  }

  protected override begin(world: World): void {
    const { soul } = this;
    if (!soul) return;
    if (this.way === 1) {
      const way = findWay(world.field, soul, this.fire);
      this.way = way ? lengthOf(soul, way) : 60;
    }
    this.following = true;
    this.steps.length = 0;
  }

  private get fire(): { x: number; z: number } {
    const [x, z] = this.spot.points[0];
    return { x, z };
  }

  private burns(world: World): boolean {
    const { x, z } = this.fire;
    const camp = world.realm?.camps.find((c) => Math.hypot(c.spot.x - x, c.spot.z - z) < 1);
    return !camp || camp.done;
  }

  protected override get next(): Progress['next'] {
    return this.cold ? 'light' : null;
  }

  protected override run(world: World, dt: number): void {
    this.mob.step(world, dt, world.player.x, world.player.z);
    const { soul } = this;
    if (!soul || !this.open || this.ready) return;
    const p = world.player;
    const far = Math.hypot(p.x - soul.x, p.z - soul.z);
    // Whoever comes back after a break is known already.
    if (!this.following && far < 4 && p.state !== 'dead') this.begin(world);
    // Whoever waits at a cold fire sees it burn, wherever the hero stands.
    if (this.cold && this.burns(world)) this.following = true;
    if (!this.following) return;
    const last = this.steps.at(-1) ?? soul;
    if (Math.hypot(p.x - last.x, p.z - last.z) > STRIDE) this.steps.push({ x: p.x, z: p.z });

    const scared = world.enemies.some(
      (e) => e.engaged && e.state !== 'dead' && Math.hypot(e.x - soul.x, e.z - soul.z) < LEAD.fears,
    );
    if (scared !== !this.wasClear) {
      this.wasClear = !scared;
      world.emit({ type: 'soulFeels', tale: this.tale.id, x: soul.x, z: soul.z, afraid: scared });
    }
    if (scared) {
      soul.mood = 'cowers';
      soul.speed = 0;
      return;
    }
    if (far > LEAD.waits && !this.cold) {
      this.rest(soul);
      // Too far to be heard. They wait here until somebody comes back.
      this.following = false;
      return;
    }
    if (this.digs > 0) this.dig(world, soul, dt);
    else if (!this.cold) this.follow(world, soul, far, dt);
    this.hunt(world, soul);
    const { fire } = this;
    this.cold = false;
    if (Math.hypot(soul.x - fire.x, soul.z - fire.z) > LEAD.home) return;
    // Nobody gets warm beside cold ashes. They wait until it burns.
    if (!this.burns(world)) {
      this.cold = true;
      this.rest(soul);
      return;
    }
    this.rest(soul);
    this.following = false;
    soul.mood = 'sits';
    soul.facing = angleOf(fire.x - soul.x, fire.z - soul.z);
    this.mob.clear(world);
    this.arrive(world);
  }

  private rest(soul: Soul): void {
    soul.mood = 'stands';
    soul.speed = 0;
  }

  /** In the footsteps of the hero. That way nobody ever gets stuck. */
  private follow(world: World, soul: Soul, far: number, dt: number): void {
    const { steps } = this;
    if (far < LEAD.behind || steps.length === 0) {
      this.rest(soul);
      return;
    }
    // Straight on where nothing is in the way
    for (let i = steps.length - 1; i > 0; i--)
      if (world.field.lineClear(soul.x, soul.z, steps[i].x, steps[i].z, 0.35)) {
        steps.splice(0, i);
        break;
      }
    const next = steps[0];
    const dx = next.x - soul.x;
    const dz = next.z - soul.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) {
      steps.shift();
      return;
    }
    // A little faster if the hero is far ahead
    const speed = LEAD.speed * Math.min(1.25, 0.45 + (far - LEAD.behind) * 0.25);
    const step = Math.min(d, speed * dt);
    soul.x += (dx / d) * step;
    soul.z += (dz / d) * step;
    soul.speed = speed;
    soul.mood = 'walks';
    soul.facing += angleDelta(soul.facing, angleOf(dx, dz)) * damp(9, dt);
    this.walked += step;
    if (this.tale.body === 'mole' && this.walked > LEAD.digs) {
      this.walked = 0;
      this.digs = LEAD.dig;
      soul.mood = 'works';
      soul.speed = 0;
    }
  }

  /** It has smelt something in the ground. */
  private dig(world: World, soul: Soul, dt: number): void {
    const before = this.digs;
    this.digs = before - dt;
    // Earth flies twice, and what was in it comes with the second load.
    const half = LEAD.dig / 2;
    if ((before > half && this.digs <= half) || this.digs <= 0)
      world.emit({
        type: 'soulDigs',
        x: soul.x + Math.sin(soul.facing) * 0.6,
        z: soul.z + Math.cos(soul.facing) * 0.6,
      });
    if (this.digs > 0) return;
    this.rest(soul);
    world.realm?.scatter(world, soul.x + Math.sin(soul.facing), soul.z + Math.cos(soul.facing), 7);
  }

  /** The curse does not like to let go of anybody. */
  private hunt(world: World, soul: Soul): void {
    const share = LEAD.hunts[this.hunts];
    if (share === undefined) return;
    const { fire } = this;
    const left = Math.hypot(soul.x - fire.x, soul.z - fire.z) / Math.max(1, this.way);
    // Straight ahead is shorter than the way around the corners, so it counts a little more.
    if (1 - left * 1.25 < share || world.realm?.peaceful(soul.x, soul.z)) return;
    this.hunts++;
    this.mob.call(world, LEAD.budget(world.floor));
    world.emit({ type: 'quest', phase: 'hunted', tale: this.tale.id, x: soul.x, z: soul.z });
  }

  protected override speaks(): boolean {
    return !this.following;
  }

  override leave(world: World): void {
    super.leave(world);
    this.mob.clear(world);
    this.following = false;
    this.digs = 0;
    if (this.soul && !this.ready) this.rest(this.soul);
  }

  override marks(mark: Parameters<Quest['marks']>[0]): void {
    super.marks(mark);
    if (this.open && !this.ready) mark('errand', this.fire.x, this.fire.z, true);
  }
}

/** Something needs time, and everybody down here wants to stop it. */
export class HoldQuest extends Quest {
  readonly mob = new Mob();
  running = false;
  /** Share of the time that has passed, 0 to 1. */
  meter = 0;
  private wave = 0;
  private outside = 0;

  protected override person(x: number, z: number): Soul {
    // Beside what they are talking about
    return super.person(x + 1.25, z + 0.55);
  }

  protected override begin(world: World): void {
    this.running = true;
    this.meter = 0;
    this.wave = 0;
    this.outside = 0;
    this.emit(world, 'starts');
  }

  protected override run(world: World, dt: number): void {
    const { x, z } = this.spot;
    this.mob.step(world, dt, x, z, HOLD.radius + 0.6, HOLD.radius + 3.4);
    if (!this.running) return;
    const p = world.player;
    if (p.state === 'dead') {
      this.fail(world);
      return;
    }
    const inside = Math.hypot(p.x - x, p.z - z) < HOLD.radius + 0.25;
    if (inside) {
      this.meter += dt / HOLD.time;
      this.outside = 0;
    } else {
      this.meter = Math.max(0, this.meter - (dt / HOLD.time) * HOLD.falls);
      this.outside += dt;
      if (this.outside > HOLD.lost) {
        this.fail(world);
        return;
      }
    }
    const next = HOLD.waves[this.wave];
    if (next !== undefined && this.meter > next) {
      this.wave++;
      this.mob.call(world, HOLD.budget(world.floor));
      this.emit(world, 'wave');
    }
    if (this.meter < 1) return;
    this.running = false;
    this.meter = 1;
    this.mob.clear(world);
    this.emit(world, 'won');
    this.arrive(world);
  }

  private fail(world: World): void {
    this.running = false;
    this.meter = 0;
    this.mob.clear(world);
    this.mob.again = true;
    this.emit(world, 'lost');
  }

  private emit(world: World, phase: 'starts' | 'wave' | 'won' | 'lost'): void {
    world.emit({ type: 'hold', phase, tale: this.tale.id, x: this.spot.x, z: this.spot.z });
  }

  protected override speaks(): boolean {
    return !this.running;
  }

  override leave(world: World): void {
    super.leave(world);
    if (this.running) this.fail(world);
  }

  protected override count(): Omit<Progress, 'tale' | 'next'> {
    return { done: Math.round(this.meter * 100), all: 100, left: null };
  }
}
