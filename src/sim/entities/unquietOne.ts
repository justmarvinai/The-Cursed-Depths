import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import type { Element } from '../../content/hazards.ts';
import {
  ECHO_JOBS,
  UNQUIET_MOVES as MOVES,
  SPLINTER,
  UNQUIET,
  UNQUIET_STRINGS,
} from '../../content/unquietOne.ts';
import { angleOf, clamp, damp, dirX, dirZ } from '../../shared/math.ts';
import { type HitSource, TICK } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { World } from '../world.ts';
import { Boss, type Choice } from './boss.ts';
import { Echo } from './echo.ts';
import type { SpawnOptions } from './enemy.ts';

type Special = keyof typeof UNQUIET.again;

const { ritual: RITUAL, dark: DARK, echo: ECHO } = UNQUIET;
/** More health than anybody can take away in one step. */
const PLENTY = 1e7;

/** One of the four empty places around the tomb. */
export interface Seat {
  x: number;
  z: number;
  /** 0 to 1. */
  filled: number;
  done: boolean;
}

/**
 * The Unquiet One. First it wears the body of the lamplighter and fights like the hero. Then it leaves the body and
 * calls back those who have already lost. Then it puts out the light. It cannot die: in the end the four seals
 * have to be set around its tomb while it holds on to the world with everything it has.
 */
export class UnquietOne extends Boss<Special> {
  protected readonly until: Record<Special, number> = {
    pass: 4,
    dodge: 2,
    splinters: 7,
    volley: 99,
    well: 99,
    sink: 99,
    wisps: 99,
    snuff: 99,
    tear: 99,
  };
  protected readonly again = UNQUIET.again;
  protected readonly cry = MOVES.cry;
  /** Whoever stays behind it: the body turns around, the darkness reaches everywhere at once. */
  protected get crowdedMove(): EnemyAttack {
    return this.phase === 0 ? MOVES.cut : MOVES.reap;
  }
  /** Middle of the chamber. */
  readonly tomb: { x: number; z: number };
  readonly echoes: Echo[] = [];
  readonly seats: Seat[];
  /** Floats above the tomb, out of reach. */
  aloft = false;
  /** Everything is over but the seals. */
  ritual = false;
  /** The body it has left behind: where, and which way it looks. */
  husk: { x: number; z: number; facing: number } | null = null;
  /** Echoes that have been shattered since it was last on the ground. */
  shattered = 0;
  /** Things sent in this move so far. */
  private sent = 0;
  private lastJob = -1;
  private runX = 0;
  private runZ = 0;
  private wick = -1;
  /** Clocks of the ritual. */
  private readonly clock = { lanes: 0, drift: 0, slam: 0, quiet: 0 };
  private spokes = 0;
  private spiral = 0;
  private wounds = 0;
  private ending = -1;

  constructor(world: World, id: number, x: number, z: number, fight: BossFight, options: SpawnOptions) {
    super(world, id, 'unquietOne', x, z, fight, options);
    const [x0, z0, x1, z1] = fight.spot.hall;
    this.tomb = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    this.seats = (fight.spot.seats ?? []).map(([sx, sz]) => ({ x: sx, z: sz, filled: 0, done: false }));
  }

  override get parts(): readonly Echo[] {
    return this.echoes;
  }

  override arrive(world: World): void {
    for (const job of ECHO_JOBS) this.echoes.push(world.summon((id) => new Echo(world, id, this, job)));
    // He has lit all of them himself. It was his work.
    for (const c of this.candles(world)) world.gloom.light(world, c, Number.POSITIVE_INFINITY);
  }

  private candles(world: World): World['gloom']['candles'] {
    const { x, z } = this.tomb;
    return world.gloom.candles.filter((c) => Math.hypot(c.x - x, c.z - z) < UNQUIET.arena + 1);
  }

  override get bodiless(): boolean {
    return this.aloft || this.ritual || super.bodiless;
  }

  override get targetable(): boolean {
    return super.targetable && this.state !== 'alert' && !this.aloft && !this.ritual && !this.sunken;
  }

  /** Seals that are already set. */
  get set(): number {
    return this.seats.filter((s) => s.done).length;
  }

  // ---- Every step

  protected override stepHall(world: World, dt: number): void {
    this.pveil = this.veil;
    const dark = this.phase === 2 && !this.ritual;
    const seen = !dark || world.gloom.lit(this.x, this.z) || this.state === 'stagger';
    // Before a blow it shows a little of itself, so that everybody has the chance to see it.
    const goal = seen ? 0 : this.state === 'windup' ? DARK.left * 0.55 : DARK.left;
    this.veil += clamp(goal - this.veil, -dt / DARK.fades, dt / DARK.fades);
    if (this.aloft || this.ritual) this.float(dt);
    if (this.ritual) this.stepRitual(world, dt);
    if (this.state === 'dead' || this.ritual) return;
    // Nobody can fight in the dark forever: the light wins in the end.
    if (this.phase === 2 && this.health <= 1) this.beginRitual(world);
  }

  /** Above the tomb, always turned towards the hero. */
  private float(dt: number): void {
    const k = damp(3.2, dt);
    this.x += (this.tomb.x - this.x) * k;
    this.z += (this.tomb.z - this.z) * k;
    this.vx = this.vz = 0;
  }

  // ---- What comes next

  protected override seesDrink(world: World, dist: number): void {
    if (this.phase === 0 && dist > 2.6 && this.until.pass < 4) this.attack = MOVES.pass;
    else if (this.phase === 2 && this.until.sink < 4) this.attack = MOVES.sink;
    else return;
    this.cooldown = Math.min(this.cooldown, world.aiRng.range(0, 0.15));
  }

  protected override interrupt(world: World, dist: number): void {
    const { until, phase } = this;
    const p = world.player;
    if (phase === 0 && until.dodge <= 0 && dist < UNQUIET.dodge.sees) {
      const comes = p.state === 'attack' && p.attack?.weight === 'heavy' && p.t < p.attack.windup;
      if (!comes && this.sore < UNQUIET.sore.limit) return;
      this.rest('dodge', world);
      this.sore = 0;
      if (!world.aiRng.chance(UNQUIET.dodge.chance)) return;
      this.attack = MOVES.dodge;
      this.cooldown = 0;
      return;
    }
    // A candle that burns is worth more to the hero than a wound.
    if (phase === 2 && until.snuff <= 0 && this.nearestLight(world) >= 0) {
      this.attack = MOVES.snuff;
      this.cooldown = Math.min(this.cooldown, 0.2);
    }
  }

  protected override choose(world: World, dist: number): EnemyAttack {
    const { until, phase } = this;
    const far = dist > UNQUIET.sprint.from;
    if (phase === 0) {
      const list: Choice[] = [
        [MOVES.cut, far ? 1.6 : 5],
        [MOVES.cleave, far ? 1 : 1.8],
      ];
      if (until.pass <= 0) list.push([MOVES.pass, far ? 7 : 3]);
      if (until.splinters <= 0) list.push([MOVES.splinters, far ? 5 : 1.4]);
      return this.draw(world, list, MOVES.cut);
    }
    if (phase === 1) {
      if (until.volley <= 0) return MOVES.volley;
      if (until.well <= 0) return MOVES.well;
      return MOVES.echo;
    }
    const list: Choice[] = [
      [MOVES.claw, far ? 1.4 : 5],
      [MOVES.reap, far ? 0.4 : 1.6],
    ];
    if (until.sink <= 0) list.push([MOVES.sink, far ? 8 : 3]);
    if (until.wisps <= 0) list.push([MOVES.wisps, far ? 5 : 2]);
    if (until.tear <= 0) list.push([MOVES.tear, 3]);
    if (until.well <= 0) list.push([MOVES.well, 3]);
    return this.draw(world, list, MOVES.claw);
  }

  protected override reachOut(world: World, dist: number): EnemyAttack {
    const { until, phase } = this;
    if (phase === 0) return until.pass <= 2 ? MOVES.pass : MOVES.splinters;
    if (phase === 2 && until.sink <= 2.5) return MOVES.sink;
    if (phase === 2) return until.wisps < 5 ? MOVES.wisps : MOVES.tear;
    return this.choose(world, dist);
  }

  protected override stepApproach(world: World, dt: number): void {
    if (this.ritual) return;
    if (!this.aloft) {
      super.stepApproach(world, dt);
      return;
    }
    // Out of reach there is no need to walk or to aim.
    this.crashed = false;
    const p = world.player;
    this.facing = angleOf(p.x - this.x, p.z - this.z);
    if (p.state === 'dead') return;
    if (this.roused) {
      this.series.length = 0;
      this.startWindup(world, this.cry);
      return;
    }
    if (this.cooldown > 0) return;
    const a = this.choose(world, Math.hypot(p.x - this.x, p.z - this.z));
    this.last = a;
    this.series.length = 0;
    this.launch(world, a);
  }

  protected override launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    const { series, phase } = this;
    switch (a) {
      case MOVES.cut:
      case MOVES.echo:
      case MOVES.claw: {
        const strings = UNQUIET_STRINGS[phase].filter((s) => s[0] === a);
        const [, ...others] = strings.length > 0 ? rng.pick(strings) : [a];
        series.push(...others);
        break;
      }
      case MOVES.dodge:
        series.push(rng.chance(0.5) ? MOVES.cleave : MOVES.cut);
        if (series[0] === MOVES.cut) series.push(MOVES.cutLast);
        break;
      case MOVES.pass:
        this.rest('pass', world);
        series.push(rng.chance(0.55) ? MOVES.passAgain : MOVES.cutLast);
        break;
      case MOVES.splinters:
        this.rest('splinters', world);
        if (rng.chance(0.5)) series.push(MOVES.pass);
        break;
      case MOVES.volley:
        this.rest('volley', world);
        series.push(MOVES.echo);
        break;
      case MOVES.well:
        this.rest('well', world);
        // While it pulls, something else is already on its way.
        series.push(phase === 1 ? MOVES.echo : MOVES.tear);
        break;
      case MOVES.sink:
        this.rest('sink', world);
        break;
      case MOVES.wisps:
        this.rest('wisps', world);
        if (rng.chance(0.4)) series.push(MOVES.claw);
        break;
      case MOVES.tear:
        this.rest('tear', world);
        break;
      case MOVES.snuff:
        this.rest('snuff', world);
        break;
    }
    this.startWindup(world, a);
  }

  protected override startWindup(world: World, a: EnemyAttack): void {
    this.sent = 0;
    const p = world.player;
    if (a === MOVES.dodge) this.pickRoom(world, UNQUIET.dodge.metres, [1.3, -1.3, 1, -1, 0.5, -0.5]);
    super.startWindup(world, a);
    if (a !== MOVES.snuff) return;
    this.wick = this.nearestLight(world);
    const c = world.gloom.candles[this.wick];
    Object.assign(this.goal, c ? { x: c.x, z: c.z } : { x: p.x, z: p.z });
    // Next to the candle and not into the wall behind it.
    const [dx, dz] = [this.tomb.x - this.goal.x, this.tomb.z - this.goal.z];
    const d = Math.hypot(dx, dz) || 1;
    this.goal.x += (dx / d) * 0.9;
    this.goal.z += (dz / d) * 0.9;
  }

  /** The burning candle that is closest to the hero, or -1. */
  private nearestLight(world: World): number {
    const p = world.player;
    let best = -1;
    let far = Number.POSITIVE_INFINITY;
    for (const c of world.gloom.candles) {
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (!c.lit || d >= far || Math.hypot(c.x - this.tomb.x, c.z - this.tomb.z) > UNQUIET.arena + 1)
        continue;
      far = d;
      best = c.id;
    }
    return best;
  }

  protected override changed(world: World): void {
    const { until, phase, fight } = this;
    if (phase === 1) {
      this.husk = { x: this.x, z: this.z, facing: this.facing };
      this.aloft = true;
      until.volley = 5;
      until.well = 9;
      world.emit({ type: 'husk', x: this.x, z: this.z, facing: this.facing });
      return;
    }
    this.aloft = false;
    this.land(world);
    for (const e of this.echoes) e.leave();
    // All of them at once.
    for (const c of this.candles(world)) world.gloom.snuff(world, c);
    const [x0, z0, x1, z1] = fight.spot.hall;
    world.gloom.night = [x0 - 1, z0 - 1, x1 + 1, z1 + 5];
    until.sink = 1.5;
    until.wisps = 7;
    until.snuff = 6;
    until.tear = 10;
    until.well = 14;
  }

  /** Down to the ground, next to the tomb, on the side of the hero. */
  private land(world: World): void {
    const p = world.player;
    const angle = angleOf(p.x - this.tomb.x, p.z - this.tomb.z);
    this.x = this.tomb.x + dirX(angle) * (UNQUIET.tomb + 0.6);
    this.z = this.tomb.z + dirZ(angle) * (UNQUIET.tomb + 0.6);
    world.field.resolve(this, this.radius);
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
        this.stepPass(world, a, dt, first);
        break;
      case 'hop':
        this.stepHop(a, dt);
        break;
      case 'fan':
        this.throwSplinters(world, a);
        break;
      case 'echo':
        if (first) this.callEcho(world, a);
        break;
      case 'bend':
        if (first) world.gloom.bend(world, world.player.x, world.player.z, this.damage * a.damage);
        break;
      case 'wisps':
        this.sendWisps(world, a);
        break;
      case 'tear':
        if (first) this.tearFloor(world, a);
        break;
      case 'roar':
        if (first) this.shout(world);
        break;
      default:
        super.stepAttack(world, dt);
        if ((this.state as string) !== 'recover') return;
        if (a === MOVES.snuff) {
          const c = world.gloom.candles[this.wick];
          if (c) world.gloom.snuff(world, c);
        }
        this.followUp = a.next
          ? (this.def.attacks.find((o) => o.id === a.next) ?? null)
          : (this.series[0] ?? null);
        if (a.next && this.followUp) this.series.unshift(this.followUp);
        return;
    }
    this.finishMove(a);
  }

  /** Right through the hero. Where it was, the floor tears open. */
  private stepPass(world: World, a: EnemyAttack, dt: number, first: boolean): void {
    const { far, reach, crack } = UNQUIET.pass;
    const p = world.player;
    if (first) {
      this.runX = this.x;
      this.runZ = this.z;
    }
    const step = (far / a.active) * dt;
    world.field.move(this, dirX(this.facing) * step, dirZ(this.facing) * step, this.radius);
    if (!this.struck && Math.hypot(p.x - this.x, p.z - this.z) < reach + PLAYER.radius) {
      const side = Math.sin(angleOf(p.x - this.x, p.z - this.z) - this.facing) >= 0 ? 1 : -1;
      this.struck = p.takeHit(world, this.damage * a.damage, this.facing + side * 1.1, true, {
        by: this,
        element: 'shadow',
      });
    }
    if (this.t < a.active) return;
    const gone = Math.hypot(this.x - this.runX, this.z - this.runZ);
    if (gone > 2)
      world.gloom.tear(
        world,
        (this.x + this.runX) / 2,
        (this.z + this.runZ) / 2,
        this.facing,
        Math.min(crack.half, gone / 2),
        this.damage * crack.damage,
        crack.warn,
      );
    const to = angleOf(p.x - this.x, p.z - this.z);
    this.facing = to;
  }

  private throwSplinters(world: World, a: EnemyAttack): void {
    const { count, apart, volleys, gap } = UNQUIET.splinters;
    const { phase } = this;
    if (this.sent >= volleys[phase] || this.t < this.sent * gap) return;
    const p = world.player;
    const aim = angleOf(p.x - this.x, p.z - this.z);
    // The second fan fills the gaps of the first.
    const n = count[phase] - (this.sent % 2);
    this.sent++;
    for (let i = 0; i < n; i++)
      world.shots.fire(world, this.x, this.z, aim + (i - (n - 1) / 2) * apart, {
        damage: this.damage * a.damage,
        shape: SPLINTER,
        heavy: false,
        chill: 0,
        element: 'shadow',
      });
  }

  /** Never the same one twice in a row, and nobody who is still there. */
  private callEcho(world: World, a: EnemyAttack): void {
    const free = this.echoes.filter((e, i) => i !== this.lastJob && e.mode === 'rest');
    if (free.length === 0) return;
    const one = world.aiRng.pick(free);
    this.lastJob = this.echoes.indexOf(one);
    one.strike(world, this.damage * a.damage);
  }

  private sendWisps(world: World, a: EnemyAttack): void {
    const { count, gap } = UNQUIET.wisps;
    if (this.sent >= count || this.t < this.sent * gap) return;
    const angle = this.facing + (this.sent - (count - 1) / 2) * 1.1;
    this.sent++;
    world.gloom.free(world, this.x + dirX(angle) * 1.3, this.z + dirZ(angle) * 1.3, this.damage * a.damage);
  }

  /** Cracks all around it, one of them right below the hero. */
  private tearFloor(world: World, a: EnemyAttack): void {
    const { lanes, warn, half, from } = UNQUIET.tear;
    const p = world.player;
    const aim = angleOf(p.x - this.x, p.z - this.z);
    for (let i = 0; i < lanes; i++) {
      const angle = aim + (i / lanes) * Math.PI * 2;
      const r = i === 0 ? Math.max(from, Math.hypot(p.x - this.x, p.z - this.z)) : from + half;
      const [x, z] = [this.x + dirX(angle) * r, this.z + dirZ(angle) * r];
      if (world.field.wallDistance(x, z) < 0.4) continue;
      world.gloom.tear(world, x, z, angle, half, this.damage * a.damage, warn);
    }
  }

  // ---- The seals

  private beginRitual(world: World): void {
    this.ritual = true;
    this.health = 1;
    this.series.length = 0;
    this.releaseToken(world);
    this.attack = null;
    this.enter('approach');
    world.gloom.wisps.length = 0;
    this.clock.quiet = RITUAL.first;
    this.clock.slam = RITUAL.slam.every;
    this.wounds = world.player.wounds;
    world.emit({
      type: 'ritual',
      x: this.tomb.x,
      z: this.tomb.z,
      phase: 'begin',
      seat: -1,
      left: this.seats.length,
    });
  }

  private stepRitual(world: World, dt: number): void {
    const p = world.player;
    const { x, z } = this.tomb;
    this.facing = angleOf(p.x - this.x, p.z - this.z);
    if (this.ending >= 0) {
      this.ending -= dt;
      if (this.ending <= 0) this.sleep(world);
      return;
    }
    if (p.state === 'dead') return;
    this.fillSeats(world, dt);
    if (this.ending >= 0) return;
    const { clock } = this;
    clock.quiet -= dt;
    if (clock.quiet > 0) return;
    const done = Math.min(3, this.set);
    const { lanes, drift, slam } = RITUAL;
    clock.lanes -= dt;
    if (clock.lanes <= 0) {
      clock.lanes = lanes.every[done];
      this.spokes += lanes.turn;
      const n = lanes.count[done];
      for (let i = 0; i < n; i++) {
        const angle = this.spokes + (i / n) * Math.PI * 2;
        const from = UNQUIET.tomb - 0.3;
        world.spears.call(
          world,
          {
            kind: 'lane',
            x: x + dirX(angle) * from,
            z: z + dirZ(angle) * from,
            angle,
            length: UNQUIET.arena - from + 0.3,
            half: lanes.half,
          },
          lanes.warn,
          this.damage * lanes.damage,
          true,
          'shadow',
        );
      }
    }
    clock.drift -= dt;
    if (done >= drift.from && clock.drift <= 0) {
      clock.drift = drift.every;
      this.spiral += drift.turn;
      for (let i = 0; i < drift.arms; i++) {
        const angle = this.spiral + (i / drift.arms) * Math.PI * 2;
        world.shots.fire(world, x + dirX(angle) * 1.8, z + dirZ(angle) * 1.8, angle, {
          damage: this.damage * drift.damage,
          shape: drift.shape,
          heavy: false,
          chill: 0,
          element: 'shadow',
        });
      }
    }
    clock.slam -= dt;
    if (done >= slam.from && clock.slam <= 0) {
      clock.slam = slam.every;
      const one = this.echoes.find((e) => e.mode === 'rest' && e.job === (done % 2 ? 'foreman' : 'hand'));
      one?.strike(world, this.damage * slam.damage);
    }
  }

  /** Whoever stands in one of the four places without being hurt sets a seal there. */
  private fillSeats(world: World, dt: number): void {
    const p = world.player;
    const hurt = p.wounds > this.wounds;
    this.wounds = p.wounds;
    this.seats.forEach((s, i) => {
      if (s.done) return;
      const here = Math.hypot(p.x - s.x, p.z - s.z) < RITUAL.radius;
      if (here && hurt && s.filled > 0.02) {
        s.filled = 0;
        world.emit({
          type: 'ritual',
          x: s.x,
          z: s.z,
          phase: 'broken',
          seat: i,
          left: this.seats.length - this.set,
        });
        return;
      }
      const before = s.filled;
      s.filled = here
        ? s.filled + dt / RITUAL.needs
        : Math.max(0, s.filled - (dt * RITUAL.fades) / RITUAL.needs);
      if (here && before <= 0) {
        const left = this.seats.length - this.set;
        world.emit({ type: 'ritual', x: s.x, z: s.z, phase: 'touch', seat: i, left });
      }
      if (s.filled >= 1) this.setSeal(world, s, i);
    });
  }

  private setSeal(world: World, s: Seat, i: number): void {
    s.filled = 1;
    s.done = true;
    const left = this.seats.length - this.set;
    this.clock.quiet = RITUAL.quiet;
    world.shots.clear();
    world.spears.clear();
    world.emit({ type: 'ritual', x: s.x, z: s.z, phase: 'set', seat: i, left });
    // The light comes back, close to where the seal lies.
    const near = this.candles(world)
      .filter((c) => !c.lit)
      .sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z));
    for (const c of near.slice(0, RITUAL.candles)) world.gloom.light(world, c, Number.POSITIVE_INFINITY);
    if (left > 0) return;
    for (const e of this.echoes) e.leave();
    this.ending = RITUAL.ends;
  }

  /** It lies down. */
  private sleep(world: World): void {
    this.ending = -1;
    this.ritual = false;
    this.aloft = false;
    world.gloom.night = null;
    this.health = 1;
    super.takeHit(world, 10, false, TICK, this.hitAngle, 'player');
  }

  // ---- What happens to it

  /** Somebody has hurt an echo. After a few of them it cannot hold itself up any more. */
  hurt(world: World, lost: number, echo: Echo, angle: number): void {
    if (this.state === 'dead' || this.state === 'idle' || this.ritual) return;
    this.hitAngle = angle;
    this.health = Math.max(this.least, this.health - lost);
    if (echo.health > 0) return;
    echo.leave();
    if (!this.aloft) return;
    this.shattered++;
    const left = Math.max(0, ECHO.needed - this.shattered);
    world.emit({ type: 'echoGone', x: echo.x, z: echo.z, job: echo.job, left });
    if (left > 0) return;
    this.shattered = 0;
    this.aloft = false;
    this.land(world);
    this.crashed = true;
    this.tell(world, 'cart');
    this.daze(world, ECHO.down);
  }

  override daze(world: World, seconds: number): void {
    if (this.aloft || this.ritual) return;
    super.daze(world, this.crashed || this.phase !== 2 ? seconds : Math.max(seconds, DARK.burned));
  }

  override enter(state: Parameters<Boss['enter']>[0]): void {
    // Back up as soon as it can stand again.
    if (this.phase === 1 && this.state === 'stagger' && state === 'approach') this.aloft = true;
    super.enter(state);
  }

  /** It cannot lose more than this before something else has to happen. */
  private get least(): number {
    if (this.phase === 2) return 1;
    return Math.max(1, Math.round(this.maxHealth * (UNQUIET.phases[this.phase] - 0.03)));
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
    const dark = this.phase === 2 && !this.crashed;
    const share = dark ? (world.gloom.lit(this.x, this.z) ? DARK.seen : DARK.unseen) : 1;
    const mine = this.health;
    // Blows alone never kill it.
    this.health = mine + PLENTY;
    const landed = super.takeHit(world, amount * share, crit, source, angle, by, element);
    this.health = Math.max(this.least, this.health - PLENTY);
    return landed;
  }
}
