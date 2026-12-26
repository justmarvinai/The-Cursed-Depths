import { PLAYER } from '../../content/balance.ts';
import { COLOSSUS, COLOSSUS_STRINGS, COLOSSUS_MOVES as MOVES } from '../../content/colossus.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import type { Element } from '../../content/hazards.ts';
import { angleOf, clamp } from '../../shared/math.ts';
import { type HitSource, TICK } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { BossFight } from '../realm/bossFight.ts';
import { TIDE_GRID } from '../room/tide.ts';
import type { World } from '../world.ts';
import { Boss, type Choice } from './boss.ts';
import { ColossusHand } from './colossusHand.ts';
import type { SpawnOptions } from './enemy.ts';

type Special = keyof typeof COLOSSUS.again;
type Edges = readonly [number, number, number, number];

const HAND = COLOSSUS.hand;

/**
 * The Flame Colossus. It stands in its lake and never walks. Two hands come over the edge, one after the other,
 * and whoever makes them hit the rock can hurt it there. When they have had enough it falls onto the platform.
 * In the end it climbs up, burns everything around it and lies there empty, with three open cores.
 */
export class Colossus extends Boss<Special> {
  protected readonly until: Record<Special, number> = {
    rain: 6,
    spit: 3,
    clap: 99,
    wall: 99,
    tide: 99,
    nova: 99,
  };
  protected readonly again = COLOSSUS.again;
  protected readonly cry = MOVES.cry;
  protected readonly crowdedMove = MOVES.slam;
  readonly hands: ColossusHand[] = [];
  /** Cores that still burn, from left to right. */
  readonly cores: boolean[] = Array.from({ length: COLOSSUS.core.count }, () => true);
  /** 0 upright in the lake, 1 flat on the platform. */
  lean = 0;
  plean = 0;
  /** Lies there after its own nova. */
  spentOut = false;
  /** Each time it lies there, only one core can go out. */
  private coreLost = false;
  /** Damage its hands have taken lately. */
  strain = 0;
  /** Lumps, fans, walls or flames of this move so far. */
  private sent = 0;
  private hand: ColossusHand | null = null;
  private holes: number[] = [];
  private readonly homeZ: number;
  /** Seconds that the hero has been hiding on the bridge, and how much lava has already been thrown there. */
  private hiding = 0;
  private lumps = 0;

  constructor(world: World, id: number, x: number, z: number, fight: BossFight, options: SpawnOptions) {
    super(world, id, 'flameColossus', x, z, fight, options);
    this.homeZ = z;
  }

  override get parts(): readonly ColossusHand[] {
    return this.hands;
  }

  /** Its hands belong to the same body, but they are found in other places. */
  override arrive(world: World): void {
    for (const side of [-1, 1] as const)
      this.hands.push(world.summon((id) => new ColossusHand(world, id, this, side)));
  }

  /** Where the next wall of fire will have its holes. */
  get gaps(): readonly number[] {
    return this.holes;
  }

  /** The platform. */
  get stage(): Edges {
    return this.fight.spot.hall;
  }

  /** On its chest or close to it: in reach. */
  override get targetable(): boolean {
    if (!super.targetable || this.state === 'alert') return false;
    return this.phase > 1 || this.lean > 0.6;
  }

  override get open(): boolean {
    return this.state === 'stagger';
  }

  /** Damage right now, compared to what the blade would do. */
  felt(amount: number, by: HitBy): number {
    return by !== 'hazard' && this.open ? amount * this.plan.open : amount;
  }

  // ---- Every step

  override step(world: World, dt: number): void {
    if (this.fight.active && this.state !== 'dead') this.watchBridge(world, dt);
    super.step(world, dt);
  }

  /** The bridge at the entrance is no place to hide: the lake reaches it from both sides. */
  private watchBridge(world: World, dt: number): void {
    const { patience, every, damage, ahead, aside } = COLOSSUS.bridge;
    const p = world.player;
    if (p.z < this.stage[3]) {
      // Whoever runs there and back again does not start from zero.
      this.hiding = Math.max(0, this.hiding - dt);
      return;
    }
    this.hiding += dt;
    if (this.hiding < patience) return;
    this.hiding = patience - every;
    const side = this.lumps++ % 2 ? 1 : -1;
    // Every other piece lands where somebody who runs will be.
    const t = side > 0 ? ahead : 0;
    const [x, z] = [p.x + p.vx * t, p.z + p.vz * t];
    world.heat.hurl(
      world,
      this.fight.spot.bars[0][0] + aside * side,
      p.z - 1.5,
      x,
      z,
      this.damage * damage,
      true,
    );
  }

  protected override stepHall(world: World, dt: number): void {
    this.plean = this.lean;
    this.strain = Math.max(0, this.strain - HAND.forgets * this.maxHealth * dt);
    const { reach, speed, lean } = COLOSSUS.sway;
    const down = this.open || this.spentOut ? 1 : 0;
    this.lean += clamp(down - this.lean, -lean * 0.6 * dt, lean * dt);
    // It follows the hero along the edge, but not while it strikes or lies there.
    const { x } = this.fight.spot;
    if (this.state === 'approach' || (this.state === 'windup' && !this.reaching)) {
      const goal = clamp(world.player.x, x - reach, x + reach);
      this.x += clamp(goal - this.x, -speed * dt, speed * dt);
    }
    const near = this.phase > 1 ? COLOSSUS.climbs : 0;
    const goal = this.homeZ + near + (COLOSSUS.falls - near) * this.lean;
    this.z += clamp(goal - this.z, -9 * dt, 9 * dt);
    for (const h of this.hands) this.stepHand(world, h, dt);
  }

  private get reaching(): boolean {
    return this.attack !== null && /^hand/.test(this.attack.kind);
  }

  private stepHand(world: World, h: ColossusHand, dt: number): void {
    switch (h.mode) {
      case 'stuck':
        if (h.since >= h.lasts) {
          // Its print stays behind, full of lava. Whoever is greedy burns.
          if (h.job === 'slam') world.heat.kindle(world, h.x, h.z, HAND.print, { pool: true });
          h.go('lift', HAND.lifts);
          world.emit({
            type: 'hand',
            hand: h.id,
            x: h.x,
            z: h.z,
            phase: 'lift',
            job: h.job,
            duration: h.lasts,
          });
        }
        break;
      case 'lift':
        if (h.since >= h.lasts) h.go('rest', 0);
        break;
      case 'rest': {
        // Wherever the giant goes, its hands go as well.
        const goal = this.x + h.side * 5;
        h.x += clamp(goal - h.x, -9 * dt, 9 * dt);
        h.z += clamp(this.homeZ + 1.6 - h.z, -9 * dt, 9 * dt);
        break;
      }
      case 'limp':
        if (!this.open) h.go('lift', HAND.lifts);
        break;
    }
  }

  // ---- What comes next

  protected override seesDrink(): void {}
  protected override interrupt(): void {}

  protected override reachOut(world: World): EnemyAttack {
    return this.choose(world);
  }

  /** It never walks, and it does not have to look at anybody. */
  protected override stepApproach(world: World): void {
    if (world.player.state === 'dead') return;
    if (this.roused) {
      this.series.length = 0;
      this.startWindup(world, this.cry);
      return;
    }
    // First it has to get up again.
    if (this.cooldown > 0 || this.lean > 0.25) return;
    const a = this.choose(world);
    this.last = a;
    this.series.length = 0;
    this.launch(world, a);
  }

  private free(): ColossusHand[] {
    return this.hands.filter((h) => !h.busy);
  }

  protected override choose(world: World): EnemyAttack {
    const { until } = this;
    const { tide } = world.heat;
    const free = this.free().length;
    if (until.nova <= 0 && !tide.flood && tide.walls.length === 0) return MOVES.nova;
    if (until.tide <= 0 && !tide.flood && tide.walls.length === 0) return MOVES.tide;
    if (until.wall <= 0 && !tide.flood) return MOVES.wall;
    const list: Choice[] = [];
    if (free > 0) list.push([MOVES.slam, 5], [MOVES.swipe, tide.flood ? 1 : 2.6]);
    if (free > 1 && until.clap <= 0) list.push([MOVES.clap, 4]);
    if (until.rain <= 0) list.push([MOVES.rain, free > 0 ? 2.2 : 6]);
    if (until.spit <= 0) list.push([MOVES.spit, free > 0 ? 2 : 6]);
    // Both hands are stuck and nothing else is ready: it spits all the same.
    if (list.length === 0) list.push([MOVES.spit, 1]);
    return this.draw(world, list, MOVES.slam);
  }

  protected override launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    const { series, phase } = this;
    switch (a) {
      case MOVES.slam:
      case MOVES.swipe: {
        const strings = COLOSSUS_STRINGS[phase].filter((s) => s[0] === a);
        const [, ...others] = rng.pick(strings.length > 0 ? strings : [[a]]);
        series.push(...others);
        break;
      }
      case MOVES.rain:
      case MOVES.spit:
        this.rest(a === MOVES.rain ? 'rain' : 'spit', world);
        // Fire from above, and a hand on top of it.
        if (this.free().length > 0 && rng.chance(0.3 + phase * 0.2))
          series.push(rng.chance(0.5) ? MOVES.slam : MOVES.swipe);
        break;
      case MOVES.clap:
        this.rest('clap', world);
        break;
      case MOVES.wall:
        this.rest('wall', world);
        if (rng.chance(0.4)) series.push(MOVES.slam);
        break;
      case MOVES.tide:
        this.rest('tide', world);
        // The dry parts are small, and that is where the hands go.
        series.push(rng.chance(0.6) ? MOVES.slam : MOVES.rain, MOVES.slamAgain);
        break;
      case MOVES.nova:
        this.rest('nova', world);
        break;
    }
    this.startWindup(world, a);
  }

  protected override startWindup(world: World, a: EnemyAttack): void {
    this.sent = 0;
    this.hand = null;
    const [x0, , x1] = this.stage;
    const p = world.player;
    if (a.kind === 'handSlam' || a.kind === 'handSwipe') {
      const free = this.free();
      // The one on this side of the hero, or whichever is left. In a string they take turns.
      const h =
        free.length > 1 && !this.series.includes(a)
          ? free.find((f) => f.side === (p.x < this.x ? -1 : 1))
          : free[0];
      if (!h) {
        // No hand left: the giant spits instead of waiting.
        this.startWindup(world, MOVES.spit);
        return;
      }
      this.hand = h;
      h.job = a.kind === 'handSlam' ? 'slam' : 'swipe';
      h.spentBlow = false;
      if (h.job === 'swipe') {
        // From the edge that this hand is closer to.
        h.x = h.side < 0 ? x0 - HAND.beyond : x1 + HAND.beyond;
        h.z = p.z;
      }
      super.startWindup(world, a);
      h.go('aim', this.windup);
      this.aimHands(world);
      return;
    }
    super.startWindup(world, a);
    if (a.kind === 'handClap') {
      for (const h of this.hands) {
        h.job = 'clap';
        h.spentBlow = false;
        h.go('aim', this.windup);
      }
      this.aimHands(world);
    }
    if (a.kind === 'wall') this.holes = this.pickHoles(world, null);
    if (a.kind === 'nova') {
      this.spentOut = false;
      this.coreLost = false;
    }
  }

  /** The hands follow the hero until they have made up their mind. */
  private aimHands(world: World): void {
    const a = this.attack;
    const [x0, z0, x1, z1] = this.stage;
    const p = world.player;
    const x = clamp(p.x, x0 + 0.8, x1 - 0.8);
    const z = clamp(p.z, z0 + 0.8, z1 - 0.8);
    if (a?.kind === 'handClap')
      for (const h of this.hands) {
        const middle = clamp(x, x0 + 1.4, x1 - 1.4);
        h.x = middle + h.side * HAND.apart;
        h.z = z;
        Object.assign(h.to, { x: middle + h.side * 0.95, z });
      }
    const h = this.hand;
    if (!h) return;
    if (h.job === 'slam') {
      Object.assign(h.to, { x, z });
      h.x = x;
      h.z = z;
    } else {
      h.z = z;
      Object.assign(h.to, { x: h.side < 0 ? x1 + HAND.beyond : x0 - HAND.beyond, z });
    }
  }

  protected override stepWindup(world: World, dt: number): void {
    const a = this.attack;
    if (a && this.t < this.windup * a.trackUntil) this.aimHands(world);
    super.stepWindup(world, dt);
    this.facing = this.pfacing;
  }

  protected override changed(_world: World): void {
    const { until, phase } = this;
    this.strain = 0;
    if (phase === 1) {
      until.tide = 0.3;
      until.wall = 9;
      until.clap = 5;
      return;
    }
    until.nova = 7;
    until.tide = 15;
    until.wall = 11;
    until.rain = 2;
  }

  // ---- The moves

  protected override stepAttack(world: World): void {
    const a = this.attack;
    if (!a) {
      this.enter('approach');
      return;
    }
    const first = this.pt === 0;
    switch (a.kind) {
      case 'handSlam':
        if (first) this.hand?.go('strike', a.active);
        if (this.t >= a.active) this.land(world, a);
        break;
      case 'handSwipe':
        this.swipe(world, a, first);
        break;
      case 'handClap':
        this.clap(world, a, first);
        break;
      case 'rain':
        this.pour(world, a);
        break;
      case 'spit':
        this.spit(world, a);
        break;
      case 'wall':
        this.sendWalls(world, a);
        break;
      case 'tide':
        if (first) this.flood(world);
        break;
      case 'nova':
        if (first) this.burnOut(world, a);
        break;
      case 'roar':
        if (first) this.shout(world);
        break;
    }
    this.finishMove(a);
  }

  protected override finishMove(a: EnemyAttack): void {
    super.finishMove(a);
    if (this.state === 'recover' && a.kind === 'nova') this.spentOut = true;
  }

  protected override finishAttack(world: World): void {
    // Everything has burned out of it. Now it lies there.
    if (this.attack?.kind === 'nova') {
      this.releaseToken(world);
      this.daze(world, COLOSSUS.spent);
      return;
    }
    super.finishAttack(world);
  }

  private touch(world: World, h: ColossusHand, a: EnemyAttack, angle: number): void {
    if (h.spentBlow) return;
    h.spentBlow = world.player.takeHit(world, this.damage * a.damage, angle, a.heavy, {
      by: this,
      element: 'fire',
      burn: a.burn ?? false,
    });
  }

  private land(world: World, a: EnemyAttack): void {
    const h = this.hand;
    if (h?.mode !== 'strike') return;
    const p = world.player;
    const d = Math.hypot(p.x - h.x, p.z - h.z);
    if (d < a.reach + PLAYER.radius * 0.6)
      this.touch(world, h, a, d > 0.1 ? angleOf(p.x - h.x, p.z - h.z) : 0);
    const goesOn = this.series.some((s) => /^hand/.test(s.kind));
    this.stick(world, h, goesOn ? HAND.passing : HAND.stuck[this.phase], a.reach);
  }

  /** The fingers are in the rock now. */
  private stick(world: World, h: ColossusHand, seconds: number, radius: number): void {
    h.go('stuck', seconds);
    world.emit({ type: 'hand', hand: h.id, x: h.x, z: h.z, phase: 'land', job: h.job, duration: seconds });
    world.emit({
      type: 'land',
      enemy: h.id,
      kind: 'colossusHand',
      x: h.x,
      z: h.z,
      facing: h.side,
      radius,
    });
  }

  private swipe(world: World, a: EnemyAttack, first: boolean): void {
    const h = this.hand;
    if (!h) return;
    if (first) {
      h.go('strike', a.active);
      this.sent = 0;
    }
    const u = clamp(this.t / a.active, 0, 1);
    const before = h.x;
    // It begins slowly and is fastest in the middle.
    h.x = h.from.x + (h.to.x - h.from.x) * (u * u * (3 - 2 * u));
    const p = world.player;
    const [lo, hi] = [Math.min(before, h.x) - 0.9, Math.max(before, h.x) + 0.9];
    if (p.x > lo && p.x < hi && Math.abs(p.z - h.z) < a.reach + PLAYER.radius * 0.5)
      this.touch(world, h, a, h.side < 0 ? Math.PI / 2 : -Math.PI / 2);
    if (this.phase > 0) {
      const { gap, radius, lasts } = HAND.trail;
      const [x0, , x1] = this.stage;
      while (Math.abs(h.x - h.from.x) > (this.sent + 1) * gap) {
        this.sent++;
        const x = h.from.x + Math.sign(h.to.x - h.from.x) * this.sent * gap;
        if (x > x0 + 0.6 && x < x1 - 0.6) world.heat.kindle(world, x, h.z, { radius, lasts });
      }
    }
    if (this.t >= a.active && h.mode === 'strike') h.go('lift', HAND.lifts);
  }

  private clap(world: World, a: EnemyAttack, first: boolean): void {
    if (first) for (const h of this.hands) h.go('strike', a.active);
    const u = clamp(this.t / a.active, 0, 1);
    const p = world.player;
    const [left, right] = this.hands;
    for (const h of this.hands) h.x = h.from.x + (h.to.x - h.from.x) * u * u;
    if (this.t < a.active || left.mode !== 'strike') return;
    const x = (left.to.x + right.to.x) / 2;
    if (Math.abs(p.x - x) < 2.5 && Math.abs(p.z - left.z) < a.reach + PLAYER.radius * 0.5)
      this.touch(world, left, a, p.z < left.z ? Math.PI : 0);
    world.shocks.ring(world, x, left.z, this.damage * a.damage * 0.55);
    for (const h of this.hands) this.stick(world, h, HAND.clapped[this.phase], a.reach);
  }

  private pour(world: World, a: EnemyAttack): void {
    const { count, gap, spread } = COLOSSUS.rain;
    if (this.sent >= count[this.phase] || this.t < this.sent * gap) return;
    const p = world.player;
    const [x0, z0, x1, z1] = this.stage;
    const rng = world.aiRng;
    // Every third one is meant for the hero, the others keep them from running anywhere.
    const aimed = this.sent % 3 === 0;
    this.sent++;
    const x = aimed ? p.x + p.vx * 0.4 : p.x + rng.range(-spread, spread);
    const z = aimed ? p.z + p.vz * 0.4 : p.z + rng.range(-spread, spread);
    world.heat.hurl(
      world,
      this.x,
      this.z + 1,
      clamp(x, x0 + 0.5, x1 - 0.5),
      clamp(z, z0 + 0.5, z1 - 0.5),
      this.damage * a.damage,
      a.burn ?? false,
    );
  }

  private spit(world: World, a: EnemyAttack): void {
    const { count, arc, volleys, gap, shape } = COLOSSUS.spit;
    if (this.sent >= volleys[this.phase] || this.t < this.sent * gap) return;
    const p = world.player;
    const from = { x: this.x, z: this.z + 2.4 };
    const aim = angleOf(p.x - from.x, p.z - from.z);
    // The second fan fills the gaps of the first.
    const n = count[this.phase] - (this.sent % 2);
    this.sent++;
    for (let i = 0; i < n; i++)
      world.shots.fire(world, from.x, from.z, aim + (i / (n - 1) - 0.5) * arc, {
        damage: this.damage * a.damage,
        shape,
        heavy: false,
        chill: 0,
        burn: a.burn ?? false,
        element: 'fire',
      });
  }

  /** Two holes that are not next to each other, and never where those of the last wall were. */
  private pickHoles(world: World, before: readonly number[] | null): number[] {
    const [x0, , x1] = this.stage;
    const { holes, hole } = COLOSSUS.wall;
    const out: number[] = [];
    for (let i = 0; i < 60 && out.length < holes; i++) {
      const x = world.aiRng.range(x0 + hole + 0.8, x1 - hole - 0.8);
      const far = i > 40 ? hole : hole * 3;
      if ([...out, ...(before ?? [])].every((h) => Math.abs(h - x) > far)) out.push(x);
    }
    return out;
  }

  private sendWalls(world: World, a: EnemyAttack): void {
    const { count, gap, speed, half, hole } = COLOSSUS.wall;
    if (this.sent >= count[this.phase] || this.t < this.sent * gap) return;
    this.sent++;
    const [x0, z0, x1, z1] = this.stage;
    world.heat.tide.send(world, {
      x0: x0 - 0.6,
      x1: x1 + 0.6,
      z: z0 - 1,
      end: z1 + 1,
      speed,
      half,
      holes: this.holes,
      hole,
      damage: this.damage * a.damage,
      wait: 0.15,
    });
    this.holes = this.pickHoles(world, this.holes);
  }

  private flood(world: World): void {
    const { warn, stays, ebbs, patterns } = COLOSSUS.tide;
    const all = patterns[this.phase];
    if (all.length === 0) return;
    world.heat.tide.rise(world, this.stage, world.aiRng.pick(all), { warn, stays, ebbs });
  }

  private burnOut(world: World, a: EnemyAttack): void {
    const p = world.player;
    const z = this.z + 1;
    world.emit({ type: 'nova', x: this.x, z, radius: a.reach });
    if (Math.hypot(p.x - this.x, p.z - z) > a.reach + PLAYER.radius * 0.5) return;
    p.takeHit(world, this.damage * a.damage, angleOf(p.x - this.x, p.z - z), true, {
      by: this,
      element: 'fire',
      burn: true,
    });
  }

  /** The dry part that is closest to this point. For those who want to live. */
  static dryPart(world: World, x: number, z: number): { x: number; z: number } | null {
    const { flood } = world.heat.tide;
    if (!flood) return null;
    const [x0, z0, x1, z1] = flood.edges;
    const [w, d] = [(x1 - x0) / TIDE_GRID.cols, (z1 - z0) / TIDE_GRID.rows];
    let best: { x: number; z: number } | null = null;
    let far = Number.POSITIVE_INFINITY;
    flood.wet.forEach((wet, i) => {
      if (wet) return;
      const cx = x0 + ((i % TIDE_GRID.cols) + 0.5) * w;
      const cz = z0 + (Math.floor(i / TIDE_GRID.cols) + 0.5) * d;
      const at = {
        x: clamp(x, cx - w / 2 + 0.7, cx + w / 2 - 0.7),
        z: clamp(z, cz - d / 2 + 0.7, cz + d / 2 - 0.7),
      };
      const way = Math.hypot(at.x - x, at.z - z);
      if (way < far) {
        far = way;
        best = at;
      }
    });
    return best;
  }

  // ---- What happens to it

  override daze(world: World, seconds: number): void {
    if (this.attack === this.cry || this.state === 'dead') return;
    this.spentOut = false;
    this.coreLost = false;
    for (const h of this.hands) if (h.mode !== 'stuck') h.go('limp', seconds);
    super.daze(world, seconds);
    for (const h of this.hands) this.lay(h);
  }

  /** A hand without strength lies on the edge of the platform. */
  private lay(h: ColossusHand): void {
    if (h.mode !== 'limp') return;
    h.x = this.x + h.side * 3.6;
    h.z = this.stage[1] + 0.9;
  }

  /** Loses health through a hand or directly. The giant falls when its hands have had enough. */
  hurt(world: World, lost: number, angle: number, hand: boolean): void {
    if (this.state === 'dead' || this.state === 'idle') return;
    this.health -= lost;
    this.hitAngle = angle;
    if (this.health <= 0) {
      this.fall(world);
      return;
    }
    if (!hand || this.open || this.state === 'alert') return;
    this.strain += lost;
    if (this.strain < HAND.bears[this.phase] * this.maxHealth || this.attack === this.cry) return;
    this.strain = 0;
    this.crashed = true;
    world.emit({
      type: 'boss',
      boss: this.fight.spot.id,
      x: this.x,
      z: this.z,
      event: 'cart',
      phase: this.phase,
    });
    this.daze(world, COLOSSUS.fallen[this.phase]);
  }

  private fall(world: World): void {
    this.health = 1;
    for (const h of this.hands) h.go('limp', 99);
    super.takeHit(world, 10, false, TICK, this.hitAngle, 'player');
  }

  /** The core in front of the hero goes out, one in every fall. The last one ends the fight. */
  private breakCore(world: World): void {
    const { apart, costs, count } = COLOSSUS.core;
    let best = -1;
    let far = Number.POSITIVE_INFINITY;
    this.cores.forEach((burns, i) => {
      const d = Math.abs(world.player.x - (this.x + (i - (count - 1) / 2) * apart));
      if (!burns || d >= far) return;
      far = d;
      best = i;
    });
    if (best < 0) return;
    this.coreLost = true;
    this.cores[best] = false;
    const left = this.cores.filter((c) => c).length;
    const x = this.x + (best - (count - 1) / 2) * apart;
    world.emit({ type: 'coreOut', core: best, x, z: this.z + 1.4, left });
    this.hurt(world, left > 0 ? this.maxHealth * costs : this.health, this.hitAngle, false);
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
    if (!this.targetable) return false;
    const share = this.open ? 1 : COLOSSUS.shell;
    const landed = super.takeHit(world, amount * share, crit, source, angle, by, element);
    if (
      this.phase > 1 &&
      this.open &&
      !this.coreLost &&
      by === 'player' &&
      source.guardBreak &&
      this.health > 0
    )
      this.breakCore(world);
    return landed;
  }
}
