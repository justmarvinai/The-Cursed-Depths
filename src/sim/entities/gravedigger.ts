import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack, EnemyKind } from '../../content/enemies.ts';
import { DIGGER, DIGGER_STRINGS, DIGGER_MOVES as MOVES } from '../../content/gravedigger.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { World } from '../world.ts';
import { Boss, type Choice } from './boss.ts';
import type { Enemy, SpawnOptions } from './enemy.ts';

/** Moves that need a rest before he can use them again. */
type Special = keyof typeof DIGGER.again;

/** A hole in the floor of his hall. */
export interface Grave {
  id: number;
  x: number;
  z: number;
  /** Direction of its length. */
  angle: number;
  state: 'warn' | 'open' | 'fills';
  /** Seconds in this state. */
  t: number;
  /** Seconds until the player can step into it again. */
  wait: number;
  /** He lies in it himself. */
  his: boolean;
}

const { grave: GRAVE, dig: DIG } = DIGGER;
/** Metres from which he sees his holes, and how close he comes to one on foot. */
const ROOM = { sees: 1.5, keeps: 0.55 } as const;

/** How far a point is from the edge of a grave. Below zero it is inside. */
export function fromGrave(g: Pick<Grave, 'x' | 'z' | 'angle'>, x: number, z: number): number {
  const [dx, dz] = [x - g.x, z - g.z];
  const along = Math.abs(dx * dirX(g.angle) + dz * dirZ(g.angle)) - GRAVE.d;
  const beside = Math.abs(dx * dirZ(g.angle) - dz * dirX(g.angle)) - GRAVE.w;
  return Math.max(along, beside) > 0
    ? Math.hypot(Math.max(0, along), Math.max(0, beside))
    : Math.max(along, beside);
}

/**
 * The Gravedigger. He opens graves below the feet of the player, and he is far too heavy to jump over them himself:
 * whoever makes him leap or run into one has a few seconds to strike. Later those who lie in them get up, and in
 * the end the only light in the hall hangs from his own belt.
 */
export class Gravedigger extends Boss<Special> {
  protected readonly until: Record<Special, number> = {
    leap: 4,
    plough: 9,
    step: 5,
    dig: 1.5,
    rows: 99,
    knock: 99,
    reap: 99,
    hush: 99,
  };
  protected readonly again = DIGGER.again;
  protected readonly cry = MOVES.amen;
  protected readonly crowdedMove = MOVES.pat;
  readonly graves: Grave[] = [];
  /** Lies in one of his own graves right now. */
  buried = false;
  /** Carries the coffin on his back. He throws it off in the last phase. */
  coffin = true;
  /** Seconds until he takes his hand off the lantern again. */
  dimmed = 0;
  private readonly risen: Enemy[] = [];
  private nextId = 1;
  private sent = 0;
  private runs = 0;

  constructor(world: World, id: number, x: number, z: number, fight: BossFight, options: SpawnOptions) {
    super(world, id, 'gravedigger', x, z, fight, options);
  }

  override get parts(): readonly Enemy[] {
    return this.risen;
  }

  /** Graves that are open right now. */
  get holes(): Grave[] {
    return this.graves.filter((g) => g.state === 'open');
  }

  protected override anywhere(a: EnemyAttack): boolean {
    return super.anywhere(a) || a === MOVES.dig || a === MOVES.knock || a === MOVES.hush;
  }

  // ---- The hall

  protected override stepHall(world: World, dt: number): void {
    for (let i = this.graves.length - 1; i >= 0; i--)
      if (!this.stepGrave(world, this.graves[i], dt)) this.graves.splice(i, 1);
    for (let i = this.risen.length - 1; i >= 0; i--)
      if (!world.enemies.includes(this.risen[i])) this.risen.splice(i, 1);
    if (this.state !== 'stagger') this.buried = false;
    this.carryLight(world, dt);
  }

  /** His lantern is a light like every candle, but it walks. */
  private carryLight(world: World, dt: number): void {
    const { gloom } = world;
    if (this.phase < 2 || this.state === 'dead') {
      gloom.carried = null;
      return;
    }
    const before = this.dimmed;
    this.dimmed = Math.max(0, this.dimmed - dt);
    if (before > 0 && this.dimmed === 0) world.emit({ type: 'lamp', x: this.x, z: this.z, on: true });
    gloom.carried =
      this.dimmed > 0 ? null : { x: this.x, z: this.z, px: this.px, pz: this.pz, radius: DIGGER.lamp.radius };
  }

  private digAt(world: World, x: number, z: number, angle: number, warn: number): void {
    const most = DIG.most[this.phase];
    const [x0, z0, x1, z1] = this.fight.spot.hall;
    const at = { x: clamp(x, x0 + 2, x1 - 2), z: clamp(z, z0 + 2, z1 - 2) };
    world.field.resolve(at, 1.1);
    // Two holes in the same place would be one.
    if (this.graves.some((g) => g.state !== 'fills' && Math.hypot(g.x - at.x, g.z - at.z) < GRAVE.d * 1.5))
      return;
    const open = this.graves.filter((g) => g.state !== 'fills');
    if (open.length >= most) this.fill(world, open[0]);
    const g: Grave = { id: this.nextId++, ...at, angle, state: 'warn', t: -warn, wait: 0, his: false };
    this.graves.push(g);
    this.tellGrave(world, g, 'warn', warn);
  }

  private fill(world: World, g: Grave): void {
    g.state = 'fills';
    g.t = 0;
    this.tellGrave(world, g, 'fills', GRAVE.fills);
  }

  private tellGrave(
    world: World,
    g: Grave,
    phase: 'warn' | 'open' | 'fills' | 'his',
    duration: number,
  ): void {
    const { id, x, z, angle } = g;
    world.emit({ type: 'grave', grave: id, x, z, angle, phase, duration });
  }

  private stepGrave(world: World, g: Grave, dt: number): boolean {
    g.t += dt;
    g.wait -= dt;
    if (g.state === 'warn') {
      if (g.t < 0) return true;
      g.state = 'open';
      g.t = 0;
      this.tellGrave(world, g, 'open', GRAVE.lasts);
      this.swallow(world, g, this.damage * MOVES.dig.damage);
      return true;
    }
    if (g.state === 'fills') return g.t < GRAVE.fills;
    if (this.state !== 'dead' && g.wait <= 0) this.swallow(world, g, this.damage * GRAVE.bite);
    if (g.t > GRAVE.lasts && !g.his) this.fill(world, g);
    return true;
  }

  /** The player stands on nothing, falls, and climbs out on the closest side. */
  private swallow(world: World, g: Grave, damage: number): void {
    const p = world.player;
    if (p.state === 'dead' || p.state === 'dash' || p.state === 'fall') return;
    if (fromGrave(g, p.x, p.z) > -0.05) return;
    const beside = (p.x - g.x) * dirZ(g.angle) - (p.z - g.z) * dirX(g.angle);
    const out = g.angle + (beside >= 0 ? Math.PI / 2 : -Math.PI / 2);
    if (p.takeHit(world, damage, out, true)) g.wait = GRAVE.again;
  }

  /** The open grave closest to this point, if it is close enough for him to fall into it. */
  private tripsAt(x: number, z: number, near: number): Grave | null {
    let best: Grave | null = null;
    let far = near;
    for (const g of this.graves) {
      const d = g.state === 'open' ? fromGrave(g, x, z) : 99;
      if (d >= far) continue;
      far = d;
      best = g;
    }
    return best;
  }

  /** Into a hole that he has dug himself. */
  private fallIn(world: World, g: Grave): void {
    g.his = true;
    this.series.length = 0;
    this.halt();
    this.x = g.x;
    this.z = g.z;
    const { costs, dazed } = DIGGER.buried;
    super.takeHit(world, this.maxHealth * costs, false, hazardHit(0), this.facing, 'hazard');
    if (this.health <= 0) return;
    this.tellGrave(world, g, 'his', dazed);
    this.crashed = true;
    this.attack = null;
    this.daze(world, dazed);
    this.buried = true;
    this.tell(world, 'cart');
    this.fill(world, g);
    // The earth comes down on him, and he needs the whole time to get out of it.
    g.t = -dazed;
  }

  // ---- What comes next

  protected override seesDrink(world: World, dist: number): void {
    if (dist < 3 || !world.aiRng.chance(DIGGER.greedy)) return;
    if (this.until.leap < 3) this.attack = MOVES.leap;
    else if (this.until.dig < 4) this.attack = MOVES.dig;
    else return;
    this.cooldown = 0;
  }

  protected override interrupt(world: World, dist: number): void {
    if (this.sore < DIGGER.sore.limit || this.until.step > 0 || dist > MOVES.step.range) return;
    this.attack = MOVES.step;
    this.cooldown = Math.min(this.cooldown, world.aiRng.range(0, 0.1));
  }

  protected override choose(world: World, dist: number): EnemyAttack {
    const { until, phase } = this;
    if (until.knock <= 0) return MOVES.knock;
    if (until.hush <= 0) return MOVES.hush;
    const far = dist > DIGGER.sprint.from;
    const list: Choice[] = [[MOVES.mow, far ? 1.4 : 5]];
    if (dist < 2.8) list.push([MOVES.pat, 1]);
    if (until.dig <= 0) list.push([MOVES.dig, 4]);
    if (until.leap <= 0) list.push([MOVES.leap, far ? 6 : 1.6]);
    if (until.plough <= 0 && dist > 3) list.push([MOVES.plough, far ? 6 : 2.4]);
    if (until.rows <= 0) list.push([MOVES.rows, far ? 4 : 2.4]);
    if (until.reap <= 0) list.push([MOVES.reap, far ? 1 : 3 + phase]);
    return this.draw(world, list, MOVES.mow);
  }

  protected override reachOut(world: World, dist: number): EnemyAttack {
    const { until } = this;
    if (until.leap <= 1.5) return MOVES.leap;
    if (until.plough <= 1.5) return MOVES.plough;
    if (until.dig <= 2) return MOVES.dig;
    if (until.rows <= 1) return MOVES.rows;
    return this.choose(world, dist);
  }

  protected override launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    const { series, phase } = this;
    switch (a) {
      case MOVES.mow: {
        const [first, ...others] = rng.pick(DIGGER_STRINGS[phase]);
        series.push(...others);
        a = first;
        break;
      }
      case MOVES.pat:
        // Whoever stumbles is easy to hit.
        series.push(rng.chance(0.5) ? MOVES.chop : MOVES.mow);
        break;
      case MOVES.leap:
        if (rng.chance(0.25 + phase * 0.2)) series.push(MOVES.leapAgain);
        if (rng.chance(0.4)) series.push(MOVES.mow, MOVES.mowBack);
        break;
      case MOVES.step:
        this.sore = 0;
        series.push(rng.pick([MOVES.dig, MOVES.leap, phase > 0 ? MOVES.rows : MOVES.plough]));
        break;
      case MOVES.dig:
        // He knows where they will run to.
        if (rng.chance(0.35 + phase * 0.15)) series.push(rng.chance(0.6) ? MOVES.leap : MOVES.plough);
        break;
      case MOVES.hush:
        series.push(MOVES.leap);
        break;
    }
    this.startWindup(world, a);
  }

  protected override startWindup(world: World, a: EnemyAttack): void {
    this.sent = 0;
    if (a === MOVES.plough) this.runs = DIGGER.runs[this.phase];
    if (a === MOVES.step) this.pickRoom(world, MOVES.step.lunge, [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]);
    for (const move of ['leap', 'plough', 'step', 'dig', 'rows', 'knock', 'reap', 'hush'] as const)
      if (a === MOVES[move]) this.rest(move, world);
    super.startWindup(world, a);
  }

  protected override changed(world: World): void {
    const { until, phase } = this;
    if (phase === 1) {
      until.knock = 0.3;
      until.rows = 6;
      until.reap = 9;
      return;
    }
    // Without the coffin he is fast, and without the candles it is dark.
    this.coffin = false;
    world.emit({ type: 'coffin', x: this.x, z: this.z, facing: this.facing });
    const [x0, z0, x1, z1] = this.fight.spot.hall;
    for (const c of world.gloom.candles)
      if (c.x > x0 - 1 && c.x < x1 + 1 && c.z > z0 - 1 && c.z < z1 + 1) world.gloom.snuff(world, c);
    world.gloom.night = [x0 - 1, z0 - 1, x1 + 1, z1 + 5];
    world.gloom.hungry = true;
    until.hush = 11;
    until.knock = 16;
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
        this.stepPlough(world, a, dt);
        return;
      case 'dig':
        this.digAgain(world);
        break;
      case 'line':
        if (first) this.raiseRows(world, a);
        break;
      case 'call':
        this.stepKnock(world);
        break;
      case 'dim':
        if (!first) break;
        this.dimmed = DIGGER.lamp.dark;
        world.emit({ type: 'lamp', x: this.x, z: this.z, on: false });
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
        if (a === MOVES.pat && p.health < health) p.shove(angleOf(p.x - this.x, p.z - this.z), 11);
        if ((this.state as string) !== 'recover') return;
        const g = a.kind === 'pounce' ? this.tripsAt(this.x, this.z, DIGGER.trips.leap) : null;
        if (g) this.fallIn(world, g);
        else this.followUp = this.series[0] ?? null;
        return;
      }
    }
    this.finishMove(a);
  }

  /** One grave where the player is going, and another one where they went instead. */
  private digAgain(world: World): void {
    const { count, gap, warn, ahead } = DIG;
    if (this.sent >= count[this.phase] || this.t < this.sent * gap) return;
    this.sent++;
    const p = world.player;
    const angle = angleOf(p.x - this.x, p.z - this.z) + (this.sent % 2 ? 0 : Math.PI / 2);
    this.digAt(world, p.x + p.vx * ahead, p.z + p.vz * ahead, angle, warn);
  }

  private raiseRows(world: World, a: EnemyAttack): void {
    const { off, shape } = DIGGER.rows;
    const x = this.x + dirX(this.facing) * 0.9;
    const z = this.z + dirZ(this.facing) * 0.9;
    for (const o of off[this.phase])
      world.shocks.send(world, x, z, this.facing + o, this.damage * a.damage, shape);
  }

  private stepKnock(world: World): void {
    const { graves, times } = DIGGER.knock;
    if (this.pt === 0) {
      // Without open graves there is nobody to wake.
      const rng = world.encounterRng;
      const [x0, z0, x1, z1] = this.fight.spot.hall;
      for (let tries = 0; tries < 24 && this.holes.length + this.fresh < graves; tries++)
        this.digAt(
          world,
          rng.range(x0 + 2.5, x1 - 2.5),
          rng.range(z0 + 2, z1 - 2),
          rng.range(0, Math.PI),
          0.3,
        );
    }
    for (const [i, at] of times.entries()) {
      if (this.t < at || this.pt >= at) continue;
      world.emit({ type: 'knock', x: this.x, z: this.z, n: i });
      if (i === times.length - 1) this.wake(world);
    }
  }

  private get fresh(): number {
    return this.graves.filter((g) => g.state === 'warn').length;
  }

  /** Out of every open grave climbs somebody. */
  private wake(world: World): void {
    const { most, kinds } = DIGGER.knock;
    for (const g of this.holes) {
      if (this.risen.filter((e) => e.state !== 'dead').length >= most) return;
      const kind: EnemyKind = world.encounterRng.pick(kinds);
      const e = world.spawn(kind, g.x, g.z, { floor: this.fight.depth, rises: true });
      this.risen.push(e);
    }
  }

  private stepPlough(world: World, a: EnemyAttack, dt: number): void {
    const go = DIGGER.run.speed * dt;
    const [fromX, fromZ] = [this.x, this.z];
    world.field.move(this, dirX(this.facing) * go, dirZ(this.facing) * go, this.radius);
    const p = world.player;
    const [dx, dz] = [p.x - this.x, p.z - this.z];
    const ahead = dx * dirX(this.facing) + dz * dirZ(this.facing);
    const beside = Math.abs(dx * dirZ(this.facing) - dz * dirX(this.facing));
    if (!this.struck && ahead > -0.5 && ahead < 1.9 && beside < DIGGER.run.reach + PLAYER.radius * 0.6) {
      const side = Math.sign(angleDelta(this.facing, angleOf(dx, dz))) || 1;
      this.struck = p.takeHit(world, this.damage * a.damage, this.facing + side * 0.8, true, { by: this });
    }
    const g = this.tripsAt(this.x, this.z, DIGGER.trips.plough);
    if (g) {
      this.fallIn(world, g);
      return;
    }
    const moved = Math.hypot(this.x - fromX, this.z - fromZ);
    if (this.t < a.active && (this.t < 0.15 || moved > go * 0.55)) return;
    if (moved <= go * 0.55)
      world.emit({
        type: 'wallSlam',
        enemy: this.id,
        kind: this.def.kind,
        x: this.x,
        z: this.z,
        angle: this.facing,
      });
    this.runs--;
    this.vx = this.vz = 0;
    if (this.runs > 0 && !this.roused && p.state !== 'dead') {
      this.startWindup(world, MOVES.ploughAgain);
      return;
    }
    this.followUp = this.series[0] ?? null;
    this.enter('recover');
  }

  /** On foot he knows very well where his holes are. */
  protected override stepApproach(world: World, dt: number): void {
    super.stepApproach(world, dt);
    if (this.state !== 'approach') return;
    const now = Math.hypot(this.vx, this.vz);
    // Changing the direction must not cost him his speed.
    const speed = now > 0.4 ? Math.max(now, this.def.speed * DIGGER.speed[this.phase]) : now;
    for (const g of this.graves) {
      if (g.state !== 'open') continue;
      const d = fromGrave(g, this.x, this.z);
      if (d > ROOM.sees) continue;
      const [dx, dz] = [this.x - g.x, this.z - g.z];
      const far = Math.hypot(dx, dz) || 1;
      const [nx, nz] = [dx / far, dz / far];
      if (this.vx * nx + this.vz * nz > 0) continue;
      // Around it on the side to which he is already turning.
      const side = this.vz * nx - this.vx * nz >= 0 ? 1 : -1;
      const share = clamp((ROOM.sees - d) / (ROOM.sees - ROOM.keeps), 0, 1);
      const out = d < ROOM.keeps ? 0.8 : 0;
      this.vx += ((nx * out - nz * side) * speed - this.vx) * share;
      this.vz += ((nz * out + nx * side) * speed - this.vz) * share;
    }
  }
}
