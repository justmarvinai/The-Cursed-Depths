import { ANCIENT, ROOT_MOVES as MOVES, PETAL, ROOT_STRINGS } from '../../content/ancientRoot.ts';
import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import type { Element } from '../../content/hazards.ts';
import type { BossSpot } from '../../content/map.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import { type HitSource, TICK } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { BossFight } from '../realm/bossFight.ts';
import type { RoomField } from '../room/field.ts';
import type { Fence } from '../room/wild.ts';
import type { World } from '../world.ts';
import { Boss, type Choice } from './boss.ts';
import type { SpawnOptions } from './enemy.ts';
import { RootPart } from './rootPart.ts';
import { grasp } from './thorns.ts';

type Special = keyof typeof ANCIENT.again;

const DEG = Math.PI / 180;
const { walls: WALLS, node: NODE, fall: FALL, sweep: SWEEP } = ANCIENT;

/**
 * The Ancient Root. It stands in the middle of its clearing and never moves, but everything around it belongs to it.
 * First roots strike from below. Then its heart closes: walls divide the clearing, and three nodes have to die before
 * it opens again. In the end it blooms, throws seeds and lets the poison rise.
 */
export class AncientRoot extends Boss<Special> {
  protected readonly until: Record<Special, number> = {
    rings: 4,
    sweep: 7,
    grip: 9,
    spit: 99,
    petals: 99,
    seeds: 99,
    mire: 99,
  };
  protected readonly again = ANCIENT.again;
  protected readonly cry = MOVES.cry;
  protected readonly crowdedMove = MOVES.rings;
  readonly nodes: RootPart[] = [];
  readonly clubs: RootPart[] = [];
  /** Two halves for each wall, the inner one first. */
  readonly fences: Fence[] = [];
  /** Nobody can hurt it, and its nodes are alive. */
  closed = false;
  /** The arm that wipes around: where it is now and one step ago, and in which direction it goes. */
  readonly arm = { angle: 0, pangle: 0, dir: 1, out: false };
  /** Seconds until the poison goes down again. */
  private mireLeft = 0;
  private mireAge = 0;
  /** Things sent in this move so far. */
  private sent = 0;
  private club: RootPart | null = null;
  private outwards = true;
  private hitByArm = false;
  private spiral = 0;

  constructor(world: World, id: number, x: number, z: number, fight: BossFight, options: SpawnOptions) {
    super(world, id, 'ancientRoot', x, z, fight, options);
  }

  override get parts(): readonly RootPart[] {
    return [...this.nodes, ...this.clubs];
  }

  override arrive(world: World): void {
    const { x, z } = this;
    const bar = this.fight.spot.id;
    WALLS.turns.forEach((turn, i) => {
      const a = (turn + 60) * DEG;
      const at: [number, number] = [x + dirX(a) * NODE.at, z + dirZ(a) * NODE.at];
      this.nodes.push(world.summon((id) => new RootPart(world, id, this, 'node', i, at)));
      for (let k = 0; k < 2; k++) {
        const [from, to] = [WALLS.edges[k], WALLS.edges[k + 1]];
        const r = (from + to) / 2;
        this.fences.push({
          id: i * 2 + k,
          bar: rootWall(bar, i * 2 + k),
          x: x + dirX(turn * DEG) * r,
          z: z + dirZ(turn * DEG) * r,
          turn,
          half: (to - from) / 2,
          state: 'down',
          tough: WALLS.tough,
          full: WALLS.tough,
        });
      }
    });
    for (let i = 0; i < 2; i++)
      this.clubs.push(world.summon((id) => new RootPart(world, id, this, 'club', i, [x, z])));
    world.wild.fences.length = 0;
    world.wild.fences.push(...this.fences);
  }

  /** Behind closed bark nobody can reach it. */
  override get targetable(): boolean {
    return super.targetable && this.state !== 'alert' && !this.closed;
  }

  /** Damage to a part, compared to what the blade would do. */
  felt(amount: number, part: RootPart): number {
    return part.job === 'club' ? amount * ANCIENT.bark[this.phase] * FALL.soft : amount;
  }

  /** How far the poison has risen: 0 is not at all, 1 is as far as it goes. */
  get flood(): number {
    const { rises, ebbs } = ANCIENT.mire;
    if (this.mireLeft <= 0) return 0;
    return clamp(Math.min(this.mireAge / rises, this.mireLeft / ebbs), 0, 1);
  }

  // ---- Every step

  protected override stepHall(world: World, dt: number): void {
    const p = world.player;
    // Its face turns with the hero. The trunk does not.
    if (this.state === 'approach' || this.state === 'windup')
      this.facing = turnTowards(this.facing, angleOf(p.x - this.x, p.z - this.z), 1.6 * dt);
    for (const c of this.clubs) {
      if (c.mode === 'lies' && c.since >= c.lasts) {
        c.go('lift', FALL.lifts);
        world.emit({ type: 'club', part: c.id, x: c.x, z: c.z, phase: 'lift', duration: FALL.lifts });
      } else if (c.mode === 'lift' && c.since >= c.lasts) c.go('rest', 0);
    }
    for (const n of this.nodes) if (n.mode === 'lift' && n.since >= n.lasts) n.go('rest', 0);
    this.stepMire(world, dt);
  }

  private stepMire(world: World, dt: number): void {
    if (this.mireLeft <= 0) return;
    const before = this.mireLeft;
    this.mireLeft -= dt;
    this.mireAge += dt;
    const { ebbs, dry } = ANCIENT.mire;
    if (before > ebbs && this.mireLeft <= ebbs)
      world.emit({ type: 'swamp', x: this.x, z: this.z, rises: false });
    if (this.mireLeft <= 0) {
      world.wild.mire = null;
      return;
    }
    const r = ANCIENT.arena + 0.6 + (dry - ANCIENT.arena - 0.6) * this.flood;
    world.wild.mire = { x: this.x, z: this.z, w: r, d: r };
  }

  // ---- What comes next

  protected override seesDrink(): void {}
  protected override interrupt(): void {}

  protected override reachOut(world: World, dist: number): EnemyAttack {
    return this.choose(world, dist);
  }

  /** It never walks, and it does not have to look at anybody. */
  protected override stepApproach(world: World): void {
    const p = world.player;
    if (p.state === 'dead') return;
    if (this.roused && !this.closed) {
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

  protected override choose(world: World, dist: number): EnemyAttack {
    const { until, phase } = this;
    if (phase === 1 && !this.closed) return MOVES.walls;
    if (until.mire <= 0) return MOVES.mire;
    if (until.seeds <= 0 && this.flood === 0) return MOVES.seeds;
    if (until.petals <= 0) return MOVES.petals;
    const list: Choice[] = [
      [MOVES.lines, dist > 6 ? 3 : 2],
      [MOVES.fall, 4],
    ];
    // Walls would be in the way of the arm.
    if (until.sweep <= 0 && phase !== 1) list.push([MOVES.sweep, 5]);
    if (until.rings <= 0) list.push([MOVES.rings, dist < 5.5 ? 7 : 3]);
    if (until.grip <= 0 && !world.player.hold.active) list.push([MOVES.grip, 4]);
    if (until.spit <= 0) list.push([MOVES.spit, 4]);
    return this.draw(world, list, MOVES.fall);
  }

  protected override launch(world: World, a: EnemyAttack): void {
    const rng = world.aiRng;
    const { series, phase } = this;
    switch (a) {
      case MOVES.fall:
      case MOVES.lines: {
        const strings = ROOT_STRINGS[phase].filter((s) => s[0] === a);
        const [, ...others] = strings.length > 0 ? rng.pick(strings) : [a];
        series.push(...others);
        break;
      }
      case MOVES.rings:
        this.rest('rings', world);
        if (phase > 1 && rng.chance(0.5)) series.push(MOVES.fallAgain);
        break;
      case MOVES.sweep:
        this.rest('sweep', world);
        if (phase > 1 && rng.chance(0.5)) series.push(MOVES.lines);
        break;
      case MOVES.grip:
        this.rest('grip', world);
        // Whoever has been caught has just enough time to cut themselves free.
        series.push(MOVES.fall);
        break;
      case MOVES.spit:
        this.rest('spit', world);
        if (rng.chance(0.4)) series.push(MOVES.lines);
        break;
      case MOVES.petals:
        this.rest('petals', world);
        break;
      case MOVES.seeds:
        this.rest('seeds', world);
        series.push(rng.chance(0.5) ? MOVES.lines : MOVES.fall);
        break;
      case MOVES.mire:
        this.rest('mire', world);
        // The dry part is small, so nothing that needs all of it.
        this.until.rings = Math.max(this.until.rings, 6);
        break;
    }
    this.startWindup(world, a);
  }

  protected override startWindup(world: World, a: EnemyAttack): void {
    this.sent = 0;
    this.club = null;
    const p = world.player;
    if (a.kind === 'rootFall') {
      const free = this.clubs.find((c) => !c.busy && c.mode === 'rest') ?? this.clubs.find((c) => !c.busy);
      if (!free) {
        this.startWindup(world, MOVES.lines);
        return;
      }
      this.club = free;
    }
    super.startWindup(world, a);
    switch (a.kind) {
      case 'rootFall':
        this.club?.go('aim', this.windup);
        this.aim(world);
        break;
      case 'grasp':
        this.aim(world);
        break;
      case 'rootRings':
        // Whoever stands close has to leave first, whoever stands far away has to come.
        this.outwards = world.aiRng.chance(Math.hypot(p.x - this.x, p.z - this.z) < 6 ? 0.75 : 0.25);
        break;
      case 'rootSweep': {
        const { arm } = this;
        arm.dir = world.aiRng.chance(0.5) ? 1 : -1;
        arm.angle = arm.pangle = angleOf(p.x - this.x, p.z - this.z) - arm.dir * SWEEP.before;
        arm.out = false;
        this.hitByArm = false;
        break;
      }
      case 'petals':
        this.spiral = angleOf(p.x - this.x, p.z - this.z) + 0.6;
        break;
    }
  }

  /** What falls or grabs follows the hero until it has made up its mind. */
  private aim(world: World): void {
    const p = world.player;
    // Not into the trunk and not over the edge.
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    const angle = angleOf(p.x - this.x, p.z - this.z);
    const r = clamp(d, this.radius + 1.3, ANCIENT.arena - 0.8);
    this.goal.x = this.x + dirX(angle) * r;
    this.goal.z = this.z + dirZ(angle) * r;
    const c = this.club;
    if (!c) return;
    c.x = c.px = this.goal.x;
    c.z = c.pz = this.goal.z;
    c.facing = c.pfacing = angle;
  }

  protected override stepWindup(world: World, dt: number): void {
    const a = this.attack;
    if (a && (a.kind === 'rootFall' || a.kind === 'grasp') && this.t < this.windup * a.trackUntil)
      this.aim(world);
    const { facing, pfacing } = this;
    super.stepWindup(world, dt);
    this.facing = facing;
    this.pfacing = pfacing;
  }

  protected override changed(world: World): void {
    const { until, phase } = this;
    if (phase === 1) {
      until.spit = 4;
      until.rings = 6;
      return;
    }
    this.sink(world);
    until.seeds = 1;
    until.petals = 5;
    until.sweep = 9;
    until.rings = 7;
    until.mire = 14;
  }

  /** The walls go back into the ground. */
  private sink(world: World): void {
    for (const f of this.fences) world.wild.lower(world, f, 'sink');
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
      case 'rootLines':
        this.lines(world, a);
        break;
      case 'rootRings':
        this.rings(world, a);
        break;
      case 'rootSweep':
        this.wipe(world, a, dt);
        break;
      case 'rootFall':
        if (first) this.club?.go('fall', a.active);
        if (this.t >= a.active) this.land(world, a);
        break;
      case 'grasp':
        if (first)
          grasp(world, this.goal.x, this.goal.z, this.damage * a.damage, a.reach, ANCIENT.grip.holds, this);
        break;
      case 'rootWalls':
        this.divide(world, a, first);
        break;
      case 'glob':
        this.spit(world, a);
        break;
      case 'petals':
        this.petals(world, a);
        break;
      case 'sow':
        if (first) this.scatter(world);
        break;
      case 'mire':
        if (first) this.rise(world);
        break;
      case 'roar':
        if (first) this.shout(world);
        break;
    }
    this.finishMove(a);
  }

  private lines(world: World, a: EnemyAttack): void {
    const { count, spread, volleys, gap, warn, half, from } = ANCIENT.lines;
    if (this.sent >= volleys[this.phase] || this.t < this.sent * gap) return;
    const p = world.player;
    const n = count[this.phase];
    const aim = angleOf(p.x - this.x + p.vx * 0.2, p.z - this.z + p.vz * 0.2);
    // The second fan goes through the gaps of the first.
    const off = this.sent % 2 ? spread[this.phase] / 2 : 0;
    this.sent++;
    for (let i = 0; i < n; i++) {
      const angle = aim + (i - (n - 1) / 2) * spread[this.phase] + off;
      world.spears.call(
        world,
        {
          kind: 'lane',
          x: this.x + dirX(angle) * from,
          z: this.z + dirZ(angle) * from,
          angle,
          length: ANCIENT.arena - from + 0.4,
          half,
        },
        warn,
        this.damage * a.damage,
      );
    }
  }

  private rings(world: World, a: EnemyAttack): void {
    const { edges, warn, gap } = ANCIENT.rings;
    const n = edges.length - 1;
    // In the last phase it goes there and back again.
    const all = this.phase > 1 ? n * 2 - 1 : n;
    if (this.sent >= all || this.t < this.sent * gap) return;
    const step = this.sent < n ? this.sent : 2 * n - 2 - this.sent;
    const i = this.outwards ? step : n - 1 - step;
    this.sent++;
    world.spears.call(
      world,
      { kind: 'ring', x: this.x, z: this.z, from: edges[i], to: edges[i + 1] },
      warn,
      this.damage * a.damage,
    );
  }

  /** The arm goes round. It starts slowly, so everybody can see where it goes. */
  private wipe(world: World, a: EnemyAttack, dt: number): void {
    const { arm } = this;
    const p = world.player;
    const u = clamp(this.t / a.active, 0, 1);
    const pu = clamp((this.t - dt) / a.active, 0, 1);
    const ease = (v: number): number => v * v * (3 - 2 * v) * 0.55 + v * 0.45;
    const turn = SWEEP.turn[this.phase];
    arm.out = u < 1;
    arm.pangle = arm.angle;
    arm.angle += arm.dir * turn * (ease(u) - ease(pu));
    if (this.hitByArm || p.state === 'dead') return;
    const [dx, dz] = [p.x - this.x, p.z - this.z];
    const d = Math.hypot(dx, dz);
    if (d > SWEEP.reach) return;
    // How far the hero is in front of the arm, measured along the circle.
    const off = angleDelta(arm.angle, angleOf(dx, dz)) * d;
    const swept = Math.abs(angleDelta(arm.pangle, arm.angle)) * d;
    const ahead = off * arm.dir;
    if (ahead > SWEEP.half + PLAYER.radius * 0.6 || ahead < -swept - SWEEP.half * 0.6) return;
    this.hitByArm = p.takeHit(world, this.damage * a.damage, angleOf(dx, dz) + arm.dir * 1.1, true, {
      by: this,
    });
  }

  private land(world: World, a: EnemyAttack): void {
    const c = this.club;
    if (c?.mode !== 'fall') return;
    const p = world.player;
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    if (d < a.reach + PLAYER.radius * 0.6)
      p.takeHit(world, this.damage * a.damage, d > 0.1 ? angleOf(p.x - c.x, p.z - c.z) : c.facing, true, {
        by: this,
      });
    const lasts = this.series.some((s) => s.kind === 'rootFall') ? FALL.passing : FALL.lies[this.phase];
    c.go('lies', lasts);
    world.emit({ type: 'club', part: c.id, x: c.x, z: c.z, phase: 'land', duration: lasts });
    world.emit({
      type: 'land',
      enemy: c.id,
      kind: 'rootNode',
      x: c.x,
      z: c.z,
      facing: c.facing,
      radius: a.reach,
    });
  }

  /** The heart closes, the walls grow, and three nodes wake up. */
  private divide(world: World, a: EnemyAttack, first: boolean): void {
    if (first) {
      this.closed = true;
      world.emit({ type: 'heart', x: this.x, z: this.z, open: false });
      const [from, , to] = WALLS.edges;
      for (const turn of WALLS.turns)
        world.spears.call(
          world,
          {
            kind: 'lane',
            x: this.x + dirX(turn * DEG) * from,
            z: this.z + dirZ(turn * DEG) * from,
            angle: turn * DEG,
            length: to - from,
            half: WALLS.half + 0.2,
          },
          WALLS.warn,
          this.damage * a.damage,
          true,
        );
      for (const n of this.nodes) {
        n.health = n.maxHealth;
        n.go('aim', WALLS.warn);
      }
    }
    if (this.sent > 0 || this.t < WALLS.warn) return;
    this.sent = 1;
    const p = world.player;
    for (const f of this.fences) {
      const angle = angleOf(p.x - this.x, p.z - this.z);
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      const side = angleDelta(f.turn * DEG, angle);
      // Nobody is buried in a wall: it pushes them to the side they are closer to.
      const room = WALLS.half + PLAYER.radius + 0.1;
      if (Math.abs(side) < 1 && Math.abs(Math.sin(side)) * d < room) {
        const to = f.turn * DEG + (side < 0 ? -1 : 1) * Math.asin(clamp(room / Math.max(d, room), 0, 1));
        p.x = this.x + dirX(to) * d;
        p.z = this.z + dirZ(to) * d;
      }
      world.wild.raise(world, f);
    }
    for (const n of this.nodes) n.go('lies', Number.POSITIVE_INFINITY);
  }

  private spit(world: World, a: EnemyAttack): void {
    const { count, gap, spread } = ANCIENT.spit;
    if (this.sent >= count || this.t < this.sent * gap) return;
    const p = world.player;
    const rng = world.aiRng;
    const first = this.sent === 0;
    this.sent++;
    const at = {
      x: p.x + p.vx * 0.4 + (first ? 0 : rng.range(-spread, spread)),
      z: p.z + p.vz * 0.4 + (first ? 0 : rng.range(-spread, spread)),
    };
    world.field.resolve(at, 0.3);
    world.wild.lob(world, this.x, this.z, at.x, at.z, this.damage * a.damage, a.venom ?? 0);
  }

  private petals(world: World, a: EnemyAttack): void {
    const { arms, every, turn } = ANCIENT.petals;
    if (this.t > a.active - 0.3 || this.t < this.sent * every) return;
    this.sent++;
    this.spiral += turn;
    for (let i = 0; i < arms; i++) {
      const angle = this.spiral + (i / arms) * Math.PI * 2;
      world.shots.fire(world, this.x + dirX(angle) * 1.9, this.z + dirZ(angle) * 1.9, angle, {
        damage: this.damage * a.damage,
        shape: PETAL,
        heavy: false,
        chill: 0,
        element: 'poison',
      });
    }
  }

  private scatter(world: World): void {
    const { count, most } = ANCIENT.seeds;
    let there = world.wild.seeds.length;
    for (const e of world.enemies) if (e.parent === this.id && e.state !== 'dead') there++;
    const n = Math.min(count, most - there);
    const from = world.aiRng.range(0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const angle = from + (i / n) * Math.PI * 2 + world.aiRng.range(-0.3, 0.3);
      const r = world.aiRng.range(4.4, 9);
      world.wild.sow(world, this, this.x + dirX(angle) * r, this.z + dirZ(angle) * r);
    }
  }

  private rise(world: World): void {
    const { rises, stays, ebbs } = ANCIENT.mire;
    this.mireLeft = rises + stays + ebbs;
    this.mireAge = 0;
    world.emit({ type: 'swamp', x: this.x, z: this.z, rises: true });
  }

  // ---- What happens to it

  /** Somebody has hurt a node or a root that lies on the ground. */
  hurt(world: World, lost: number, part: RootPart, angle: number): void {
    if (this.state === 'dead' || this.state === 'idle') return;
    this.health -= lost;
    this.hitAngle = angle;
    if (this.health <= 0) {
      this.fall(world);
      return;
    }
    if (part.job === 'node' && part.health <= 0) this.wither(world, part);
  }

  /** A node dies. After the last one the heart lies open. */
  private wither(world: World, node: RootPart): void {
    node.go('lift', 0.9);
    const left = this.nodes.filter((n) => n.mode === 'lies').length;
    world.emit({ type: 'nodeGone', x: node.x, z: node.z, left });
    if (left > 0) return;
    this.closed = false;
    this.sink(world);
    world.emit({ type: 'heart', x: this.x, z: this.z, open: true });
    this.crashed = true;
    this.tell(world, 'cart');
    this.daze(world, NODE.open);
  }

  private fall(world: World): void {
    this.closed = false;
    this.health = 1;
    super.takeHit(world, 10, false, TICK, this.hitAngle, 'player');
  }

  override daze(world: World, seconds: number): void {
    // Only an open heart hurts so much that it cannot do anything.
    if (!this.crashed) return;
    this.arm.out = false;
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
    if (!this.targetable) return false;
    const share = this.open ? 1 : ANCIENT.bark[this.phase];
    const landed = super.takeHit(world, amount * share, crit, source, angle, by, element);
    if (this.health <= 0) this.sinkAll(world);
    return landed;
  }

  private sinkAll(world: World): void {
    this.sink(world);
    this.arm.out = false;
    this.mireLeft = 0;
    world.wild.mire = null;
  }
}

/** The barriers of its walls and of its trunk on the collision map. */
export const rootWall = (boss: string, i: number): string => `${boss}/root${i}`;
export const rootTrunk = (boss: string, i: number): string => `${boss}/trunk${i}`;

/** Its trunk stands there from the beginning, the walls grow later. */
export function plantRoot(field: RoomField, spot: BossSpot): void {
  const w = 1.95;
  // Two squares on top of each other are round enough.
  for (let i = 0; i < 2; i++) {
    const id = rootTrunk(spot.id, i);
    field.addBarrier(id, { x: spot.x, z: spot.z, turn: i * 45, w: w * 0.94, d: w * 0.94 });
    field.setClosed(id, true);
  }
  WALLS.turns.forEach((turn, i) => {
    for (let k = 0; k < 2; k++) {
      const [from, to] = [WALLS.edges[k], WALLS.edges[k + 1]];
      const r = (from + to) / 2;
      field.addBarrier(rootWall(spot.id, i * 2 + k), {
        x: spot.x + dirX(turn * DEG) * r,
        z: spot.z + dirZ(turn * DEG) * r,
        turn,
        w: WALLS.half,
        d: (to - from) / 2,
      });
    }
  });
}
