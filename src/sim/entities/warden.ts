import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import type { Element } from '../../content/hazards.ts';
import { WARDEN_MOVES as MOVES, WARDEN, WARDEN_STRINGS } from '../../content/warden.ts';
import { angleDelta, angleOf, dirX, dirZ } from '../../shared/math.ts';
import { type HitSource, hazardHit } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { World } from '../world.ts';
import { Boss, type Choice } from './boss.ts';
import type { SpawnOptions } from './enemy.ts';

/** Moves that need a rest before she can use them again. */
type Special = keyof typeof WARDEN.again;

/** Steps of the beam when it looks for something in its way. */
const FEEL = 0.22;

/**
 * The Frost Warden. First a duel against a shield, then a storm on bare ice with pillars as the only shelter,
 * and at last a spear in both hands and nothing to protect her any more.
 */
export class FrostWarden extends Boss<Special> {
  protected readonly until: Record<Special, number> = {
    lance: 5,
    spikes: 7,
    hail: 4,
    beam: 99,
    gale: 99,
    skate: 3,
    leap: 99,
    dance: 99,
  };
  protected readonly again = WARDEN.again;
  protected readonly cry = MOVES.vow;
  /** Whoever gets behind her is swept away. */
  protected readonly crowdedMove = MOVES.sweep;
  /** She throws it away in the last phase. */
  shield = true;
  /** Seconds the shield is out of the way, and how long it was in total. */
  aside = 0;
  asideFor = 0;
  /** The line of cold: where it points, now and one step ago, and how far it reaches. */
  readonly beam = { on: false, angle: 0, pangle: 0, length: 0, side: 1, ahead: 0 };
  /** Blows that the shield has caught lately, and how long ago the last one was. */
  private refused = 0;
  private calm = 0;
  private runs = 0;
  /** Things thrown or grown in this move. */
  private sent = 0;
  /** Pillars that the beam has touched, and for how long. */
  private readonly worn = new Map<number, number>();
  private wait = 0;

  constructor(world: World, id: number, x: number, z: number, fight: BossFight, options: SpawnOptions) {
    super(world, id, 'frostWarden', x, z, fight, options);
  }

  override get guarding(): boolean {
    if (!this.shield || this.aside > 0) return false;
    return this.state === 'approach' || (this.state === 'windup' && this.attack?.kind !== 'roar');
  }

  override get open(): boolean {
    return super.open || (this.aside > 0 && this.state !== 'dead');
  }

  protected override anywhere(a: EnemyAttack): boolean {
    return super.anywhere(a) || a === MOVES.gale || a === MOVES.spikes;
  }

  protected override stepHall(_world: World, dt: number): void {
    this.aside -= dt;
    this.calm += dt;
    if (this.calm > WARDEN.shield.forgets) this.refused = 0;
  }

  // ---- What comes next

  protected override seesDrink(world: World, dist: number): void {
    if (dist < 2.6 || !world.aiRng.chance(WARDEN.greedy)) return;
    const { until } = this;
    if (this.phase > 1 && until.leap < 3) this.attack = MOVES.leap;
    else if (until.lance < 4) this.attack = MOVES.lance;
    else if (until.hail < 5) this.attack = MOVES.hail;
    else return;
    this.cooldown = 0;
  }

  protected override interrupt(world: World, dist: number): void {
    // Whoever only hits the shield is taught better.
    if (this.refused >= WARDEN.shield.patience && dist < MOVES.bash.range + 0.4) {
      this.attack = MOVES.bash;
      this.cooldown = 0;
      return;
    }
    if (this.sore < WARDEN.sore.limit || this.until.skate > 0 || dist > MOVES.skate.range) return;
    this.attack = MOVES.skate;
    this.cooldown = Math.min(this.cooldown, world.aiRng.range(0, 0.1));
  }

  protected override choose(world: World, dist: number): EnemyAttack {
    const { until, phase } = this;
    if (until.beam <= 0) return MOVES.beam;
    if (until.gale <= 0) return MOVES.gale;
    const far = dist > WARDEN.sprint.from;
    const list: Choice[] = [
      [MOVES.thrust, far ? 1.4 : 4.4],
      [MOVES.sweep, far ? 0.4 : 1.8],
    ];
    if (dist < 2.4 && this.shield) list.push([MOVES.bash, 1]);
    if (until.lance <= 0 && dist > 3) list.push([MOVES.lance, far ? 6 : 2]);
    if (until.spikes <= 0) list.push([MOVES.spikes, far ? 3 : 1.4]);
    if (until.hail <= 0 && dist > 3) list.push([MOVES.hail, far ? 4 : 2]);
    if (until.leap <= 0) list.push([MOVES.leap, far ? 7 : 3]);
    if (until.dance <= 0) list.push([MOVES.dance, far ? 2 : 4]);
    if (until.skate <= 0 && dist < 4) list.push([MOVES.skate, 1.6 + phase * 0.6]);
    return this.draw(world, list, MOVES.thrust);
  }

  protected override reachOut(world: World, dist: number): EnemyAttack {
    const { until } = this;
    if (until.leap <= 1) return MOVES.leap;
    if (until.lance <= 1.5) return MOVES.lance;
    if (until.hail <= 2) return MOVES.hail;
    if (until.spikes <= 2) return MOVES.spikes;
    return this.choose(world, dist);
  }

  protected override launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    const { series, phase } = this;
    switch (a) {
      case MOVES.thrust:
      case MOVES.sweep: {
        const strings = WARDEN_STRINGS[phase].filter((s) => s[0] === a);
        const [first, ...others] = strings.length > 0 ? rng.pick(strings) : [a];
        series.push(...others);
        a = first;
        break;
      }
      case MOVES.bash:
        this.refused = 0;
        // The player slides away, and the spear follows.
        series.push(phase > 0 && this.until.lance < 4 ? MOVES.lance : MOVES.lunge);
        break;
      case MOVES.skate: {
        this.rest('skate', world);
        this.sore = 0;
        const next: EnemyAttack[] = [MOVES.thrust, MOVES.hail];
        if (this.until.lance < 4) next.push(MOVES.lance, MOVES.lance);
        if (phase > 1) next.push(MOVES.leap, MOVES.dance);
        series.push(rng.pick(next));
        if (series[0] === MOVES.thrust) series.push(MOVES.sweep, MOVES.lunge);
        break;
      }
      case MOVES.hail:
        this.rest('hail', world);
        if (rng.chance(0.3 + phase * 0.2)) series.push(rng.chance(0.5) ? MOVES.lance : MOVES.skate);
        break;
      case MOVES.spikes:
        this.rest('spikes', world);
        // While the ground still bursts she is already on her way.
        if (phase > 0) series.push(phase > 1 ? MOVES.leap : MOVES.lance);
        break;
      case MOVES.gale:
        this.rest('gale', world);
        series.push(MOVES.hail, rng.chance(0.5) ? MOVES.hail : MOVES.lance);
        break;
      case MOVES.beam:
        this.rest('beam', world);
        break;
      case MOVES.leap:
        series.push(MOVES.leapAgain);
        if (rng.chance(0.6)) series.push(MOVES.leapAgain);
        series.push(rng.pick([MOVES.lunge, MOVES.sweep, MOVES.dance]));
        break;
      case MOVES.dance:
        this.rest('dance', world);
        break;
    }
    this.startWindup(world, a);
  }

  protected override startWindup(world: World, a: EnemyAttack): void {
    this.sent = 0;
    this.beam.on = false;
    switch (a) {
      case MOVES.lance:
        this.rest('lance', world);
        this.runs = WARDEN.runs[this.phase];
        break;
      case MOVES.leap:
        this.rest('leap', world);
        break;
      case MOVES.skate:
        // Around the player rather than straight away from them.
        this.pickRoom(world, MOVES.skate.lunge, [1.1, -1.1, 0.6, -0.6, 1.6, -1.6, 0]);
        break;
      case MOVES.beam:
        this.beam.side = world.aiRng.sign();
        this.beam.length = 0;
        break;
    }
    super.startWindup(world, a);
  }

  protected override changed(world: World): void {
    const { until, phase } = this;
    if (phase === 1) {
      // The storm takes the snow with it. What is left is bare ice.
      this.fight.bare(world);
      until.beam = 0.2;
      until.gale = 9;
      return;
    }
    this.shield = false;
    until.leap = 0;
    until.dance = 5;
    until.beam = 99;
    until.gale = 12;
    world.cold.wind.left = 0;
    const { count, damage } = WARDEN.shards;
    for (let i = 0; i < count; i++)
      world.shots.fire(world, this.x, this.z, this.facing + ((i + 0.5) / count) * Math.PI * 2, {
        damage: this.damage * damage,
        shape: WARDEN.hail.shape,
        heavy: false,
        chill: 0.15,
        element: 'frost',
      });
  }

  // ---- The moves

  protected override stepAttack(world: World, dt: number): void {
    const a = this.attack;
    if (!a) {
      this.enter('approach');
      return;
    }
    const first = this.pt === 0;
    switch (a.kind) {
      case 'charge':
        this.stepLance(world, a, dt);
        return;
      case 'line':
        this.growSpikes(world, a);
        break;
      case 'hurl':
        this.throwHail(world, a);
        break;
      case 'beam':
        this.stepBeam(world, a, dt);
        break;
      case 'call':
        if (first) this.raiseStorm(world);
        break;
      case 'roar':
        if (first) this.shout(world);
        break;
      case 'spin':
        this.stepSpin(world, a, dt);
        break;
      case 'hop':
        this.stepHop(a, dt);
        break;
      default: {
        const p = world.player;
        const { health } = p;
        super.stepAttack(world, dt);
        if (a === MOVES.bash && p.health < health)
          p.shove(angleOf(p.x - this.x, p.z - this.z), WARDEN.shield.push);
        if ((this.state as string) !== 'recover') return;
        if (a.kind === 'pounce') this.landed(world);
        this.followUp = this.series[0] ?? null;
        return;
      }
    }
    this.finishMove(a);
  }

  protected override finishMove(a: EnemyAttack): void {
    super.finishMove(a);
    if (this.state !== 'attack') this.beam.on = false;
  }

  private landed(world: World): void {
    const { lines, damage, shape } = WARDEN.landing;
    for (let i = 0; i < lines; i++)
      world.shocks.send(
        world,
        this.x,
        this.z,
        this.facing + ((i + 0.5) / lines) * Math.PI * 2,
        this.damage * damage,
        shape,
      );
  }

  private growSpikes(world: World, a: EnemyAttack): void {
    const { count, gap, wait, radius, ahead } = WARDEN.spikes;
    if (this.sent >= count[this.phase] || this.t < this.sent * gap) return;
    this.sent++;
    const p = world.player;
    const at = { x: p.x + p.vx * ahead, z: p.z + p.vz * ahead };
    world.field.resolve(at, 0.3);
    world.cold.erupt(world, at.x, at.z, {
      wait,
      radius,
      damage: this.damage * a.damage,
      chill: a.chill ?? 0,
    });
  }

  private throwHail(world: World, a: EnemyAttack): void {
    const { count, apart, volleys, gap, shape } = WARDEN.hail;
    if (this.sent >= volleys[this.phase] || this.t < this.sent * gap) return;
    const p = world.player;
    const aim = angleOf(p.x - this.x, p.z - this.z);
    // The second fan fills the gaps of the first.
    const n = count[this.phase] - (this.sent % 2);
    this.sent++;
    for (let i = 0; i < n; i++)
      world.shots.fire(world, this.x, this.z, aim + (i - (n - 1) / 2) * apart, {
        damage: this.damage * a.damage,
        shape,
        heavy: false,
        chill: a.chill ?? 0,
        element: 'frost',
      });
  }

  private raiseStorm(world: World): void {
    const { speed, lasts } = WARDEN.gale;
    const [x0, z0, x1, z1] = this.fight.spot.hall;
    const p = world.player;
    // From the middle to the shore, never along with somebody who already stands there.
    const inward = angleOf((x0 + x1) / 2 - p.x, (z0 + z1) / 2 - p.z);
    world.cold.blow(world, inward + world.aiRng.range(-0.9, 0.9), speed, lasts);
  }

  /** How far the cold reaches in this direction, and which pillar it meets there. */
  private feel(world: World, angle: number): { length: number; pillar: number } {
    const sin = dirX(angle);
    const cos = dirZ(angle);
    let far = 0.6;
    for (; far < WARDEN.beam.length; far += FEEL)
      if (world.field.distance(this.x + sin * far, this.z + cos * far) < 0.04) break;
    const x = this.x + sin * far;
    const z = this.z + cos * far;
    const { girth } = this.fight.spot;
    const pillar = this.fight.pillars.findIndex(
      (q) => q.standing && Math.hypot(q.x - x, q.z - z) < girth * 1.45 + 0.25,
    );
    return { length: far, pillar };
  }

  /** The angle of the beam at this moment of the attack. It begins slowly. */
  private beamAt(a: EnemyAttack, t: number): number {
    const u = Math.min(1, t / a.active);
    const smooth = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
    return this.facing + this.beam.side * WARDEN.beam.sweep * (smooth - 0.5);
  }

  /** Where the beam will begin, for the warning. */
  get beamStart(): number {
    return this.facing - (this.beam.side * WARDEN.beam.sweep) / 2;
  }

  private stepBeam(world: World, a: EnemyAttack, dt: number): void {
    const { beam, worn } = this;
    const { half, every, wears } = WARDEN.beam;
    if (!beam.on) {
      worn.clear();
      this.wait = 0;
      beam.on = true;
      beam.angle = this.beamAt(a, 0);
    }
    beam.pangle = beam.angle;
    beam.angle = this.beamAt(a, this.t);
    const { length, pillar } = this.feel(world, beam.angle);
    beam.length = length;
    if (pillar >= 0) worn.set(pillar, (worn.get(pillar) ?? 0) + dt);
    // A pillar stands as long as the cold touches it, then it falls apart.
    for (const [i, time] of worn)
      if (i !== pillar && time > wears) {
        this.fight.wearPillar(world, i, beam.angle);
        worn.delete(i);
      }
    this.wait -= dt;
    const p = world.player;
    if (this.wait > 0 || p.state === 'dead') return;
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const along = dx * dirX(beam.angle) + dz * dirZ(beam.angle);
    // What it has swept over since the last step counts as well.
    const swept = Math.abs(angleDelta(beam.pangle, beam.angle)) * Math.max(0, along) * 0.5;
    const side = Math.abs(dx * dirZ(beam.angle) - dz * dirX(beam.angle));
    if (along < 0.2 || along > length + 0.2 || side > half + PLAYER.radius * 0.6 + swept) return;
    if (!world.field.lineClear(this.x, this.z, p.x, p.z, 0.02)) return;
    const hit = p.takeHit(world, this.damage * a.damage, beam.angle, false, {
      element: 'frost',
      chill: a.chill ?? 0,
    });
    if (hit) this.wait = every;
  }

  private stepLance(world: World, a: EnemyAttack, dt: number): void {
    const step = WARDEN.run.speed * dt;
    const fromX = this.x;
    const fromZ = this.z;
    world.field.move(this, dirX(this.facing) * step, dirZ(this.facing) * step, this.radius);
    const p = world.player;
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const ahead = dx * dirX(this.facing) + dz * dirZ(this.facing);
    const beside = Math.abs(dx * dirZ(this.facing) - dz * dirX(this.facing));
    // The spear reaches further than her body.
    if (!this.struck && ahead > -0.4 && ahead < 2.4 && beside < WARDEN.run.reach * 0.62 + PLAYER.radius) {
      const side = Math.sign(angleDelta(this.facing, angleOf(dx, dz))) || 1;
      this.struck = p.takeHit(world, this.damage * a.damage, this.facing + side * 0.7, true, {
        by: this,
        element: 'frost',
        chill: a.chill ?? 0,
      });
    }
    const pillar = this.meetsPillar();
    if (pillar >= 0) {
      this.fight.breakPillar(world, pillar, this.facing);
      super.takeHit(world, this.maxHealth * WARDEN.pillar.costs, false, hazardHit(0), this.facing, 'hazard');
      if (this.health <= 0) return;
      this.crashed = true;
      this.daze(world, WARDEN.pillar.dazed);
      return;
    }
    const moved = Math.hypot(this.x - fromX, this.z - fromZ);
    if (this.t < a.active && (this.t < 0.15 || moved > step * 0.55)) return;
    this.runs--;
    this.vx = this.vz = 0;
    if (this.runs > 0 && !this.roused && p.state !== 'dead') {
      this.startWindup(world, MOVES.lanceAgain);
      return;
    }
    this.followUp = this.series[0] ?? null;
    this.enter('recover');
  }

  // ---- What happens to her

  override daze(world: World, seconds: number): void {
    this.beam.on = false;
    this.refused = 0;
    super.daze(world, seconds);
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
    if (by === 'player' && this.blocks(angle)) {
      this.calm = 0;
      const { weight } = WARDEN.shield;
      if (!source.guardBreak && source.poise < weight) this.refused++;
      else if (this.steady > 0 || !source.guardBreak) {
        // She has just been open and knows this blow now, or it was the last one of a slow string:
        // the shield flies aside, but she stands.
        const { aside, longest } = WARDEN.shield;
        this.aside = this.asideFor = Math.min(longest, aside * Math.max(1, source.poise / weight));
        world.emit({
          type: 'guardBreak',
          enemy: this.id,
          x: this.x,
          z: this.z,
          angle,
          duration: this.aside,
        });
      }
    }
    const landed = super.takeHit(
      world,
      this.shield ? amount : amount * WARDEN.shield.bare,
      crit,
      source,
      angle,
      by,
      element,
    );
    if (this.guardBroken && this.steady <= 0) this.steady = WARDEN.poise.rest;
    if (this.health <= 0) this.beam.on = false;
    return landed;
  }
}
