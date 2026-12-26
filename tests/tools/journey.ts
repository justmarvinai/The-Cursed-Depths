import { Bot } from '../../src/app/bot.ts';
import { keepDry } from '../../src/app/botFire.ts';
import type { Spot } from '../../src/content/map.ts';
import { CAMP, UPGRADES, type Upgrade } from '../../src/content/realm.ts';
import { Rng } from '../../src/shared/rng.ts';
import { idleInput, type PlayerInput } from '../../src/sim/core/input.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import type { Fallen } from '../../src/sim/items/loot.ts';
import { levelsOf, openLevel } from '../../src/sim/realm/layers.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { Expedition, minefield } from './expedition.ts';
import type { Style } from './styles.ts';

/** Size of one square of the walking map, in metres. */
const CELL = 0.5;
const CLEAR = 0.6;
const NARROW = 0.44;

/** What waits until the rest is done, in steps on the way. */
const LATE: Partial<Record<Goal['kind'], number>> = { boss: 1e5, door: 1e6, exit: 1e6 };

/** The same hero, one level deeper. */
export function deeper(world: World): World {
  const { layer, realm } = world;
  if (!realm) throw new Error('no realm');
  const last = realm.level >= levelsOf(layer);
  const to = openLevel(realm.snapshot(world).seed, last ? layer + 1 : layer, last ? 1 : realm.level + 1);
  const run = realm.elsewhere(world, to);
  return new World(run.seed, to.map, to.field, run);
}

/** Metres that one dash carries over, with a step before and one after it. */
const ONE_DASH = 4.5;

/** How often somebody without any skill runs into traps without a look. */
const HASTY = 0.35;

/** Something worth walking to. */
export interface Goal {
  id: string;
  kind:
    | 'camp'
    | 'chest'
    | 'keepsake'
    | 'crack'
    | 'gate'
    | 'fight'
    | 'strong'
    | 'boss'
    | 'grave'
    | 'door'
    | 'exit'
    | 'candle';
  x: number;
  z: number;
}

export interface Leg {
  goal: string;
  deaths: number;
  /** Seconds. */
  time: number;
  gold: number;
}

/** Walks through one level after the other without a screen: for tests and for balancing. */
export class Traveller {
  readonly legs: Leg[] = [];
  readonly bot: Bot;
  world: World;
  private readonly skill: number;
  private readonly luck: Rng;
  /** In a level with a way of its own: squares that nobody crosses without a plan. */
  private mines: Uint8Array | null = null;
  /** Somebody died or was thrown over a gap, and what they wanted has to wait. */
  private lost = false;
  private cols = 0;
  private rows = 0;
  private far = new Float32Array(0);
  private goalX = 0;
  private goalZ = 0;
  private breaking = false;
  private lighting = false;
  private down = false;
  private stuck = 0;
  private rested = false;
  private lastX = 0;
  private lastZ = 0;
  /** Called after every step, before the events are thrown away. */
  onStep: (world: World) => void = () => {};
  private readonly style: Style | null;

  constructor(world: World, skill: number, seed = 7, style: Style | null = null) {
    this.style = style;
    this.skill = skill;
    this.luck = new Rng(seed, 11);
    this.world = world;
    this.bot = new Bot(skill, seed);
    this.bot.heavies = style?.heavies ?? 0.12;
    this.enter(world);
  }

  mined(x: number, z: number): boolean {
    return this.mines?.[Math.round(z / CELL) * this.cols + Math.round(x / CELL)] === 1;
  }

  /** The hero goes on in another level. */
  enter(world: World): void {
    this.world = world;
    this.cols = Math.ceil(world.map.bounds[2] / CELL);
    this.rows = Math.ceil(world.map.bounds[3] / CELL);
    this.far = new Float32Array(this.cols * this.rows);
    this.down = false;
    this.skipped.clear();
    this.mine();
  }

  private mine(): void {
    const { world, cols, rows } = this;
    this.mines = world.works.plan?.guide ? minefield(world, CELL, cols, rows) : null;
  }

  /** Everything that is still open in this level. */
  goals(): Goal[] {
    const { realm } = this.world;
    if (!realm) throw new Error('no realm');
    const { data } = realm;
    const out: Goal[] = [];
    const add = (kind: Goal['kind'], id: string, x: number, z: number): void =>
      void out.push({ kind, id, x, z });
    for (const { spot, done } of realm.camps) if (!done) add('camp', spot.id, spot.x, spot.z);
    for (const { spot, done } of realm.chests) {
      const locked = realm.ambushes.some((a) => a.spot.id === spot.ambush && a.phase !== 'won');
      if (!done && !locked) add('chest', spot.id, spot.x, spot.z);
    }
    for (const { spot, done } of realm.keepsakes) if (!done) add('keepsake', spot.id, spot.x, spot.z);
    for (const { spot, done } of realm.cracks) if (!done) add('crack', spot.id, spot.x, spot.z);
    for (const { spot, done } of realm.gates) {
      if (done) continue;
      if (spot.lever) add('gate', spot.id, spot.lever[0], spot.lever[1]);
      else if (realm.bosses.some((b) => b.spot.id === spot.boss && b.record.taken))
        add('gate', spot.id, spot.x, spot.z);
    }
    for (const c of this.mines ? [] : this.world.gloom.candles)
      if (c.hall && c.hall.free === null && !c.lit) add('candle', `candle-${c.id}`, c.x, c.z);
    for (const a of realm.ambushes) if (a.phase !== 'won') add('fight', a.spot.id, a.spot.x, a.spot.z);
    for (const p of realm.packs) {
      if (!p.strong) continue;
      // Some of them bathe in lava. They come out as soon as somebody stands at their home.
      const body = p.members.find((m) => m.guard || m.champion)?.body;
      const at = body && this.room(body.x, body.z) > NARROW ? body : p.spot;
      add('strong', p.spot.id, at.x, at.z);
    }
    for (const { spot, record, seal } of realm.bosses) {
      const [x0, , x1, z1] = spot.hall;
      if (!record.won) add('boss', spot.id, (x0 + x1) / 2, z1 - 1.5);
      else if (!record.taken) add('grave', spot.id, seal.x, seal.z);
    }
    if (data.door && realm.goals.ready) add('door', data.door.id, data.door.x, data.door.z);
    if (data.exit && realm.bosses.every((b) => b.record.taken))
      add('exit', 'exit', data.exit[0], data.exit[1] + 2.6);
    return out;
  }

  /** Is this goal reached for good? */
  private done({ kind, id }: Goal): boolean {
    const { realm, player } = this.world;
    if (!realm) return true;
    if (kind === 'exit' || kind === 'door') return this.down;
    if (kind === 'camp') return realm.camp === id && player.health === player.maxHealth;
    return !this.goals().some((g) => g.kind === kind && g.id === id);
  }

  /** The closest goal on foot. What only a jump leads to is left out: a traveller never jumps. */
  next(but: ReadonlySet<string> = new Set()): Goal | null {
    const { player: p, realm } = this.world;
    this.mine();
    const goals = this.goals().filter((g) => !but.has(g.id));
    this.chart(p.x, p.z);
    const ways = goals
      .map((goal) => ({ goal, far: this.way(goal) + (LATE[goal.kind] ?? 0) }))
      .filter((w) => w.far < 1e8)
      .sort((a, b) => a.far - b.far);
    const first = ways[0]?.goal ?? (this.mines ? null : this.across(goals));
    // Whoever is hurt goes back to a fire first, as everybody does. So does everybody in front of a boss.
    const tired = p.health < p.maxHealth * 0.5 || p.potions === 0 || first?.kind === 'boss';
    if (!tired || (!first && !this.mines) || first?.kind === 'camp' || this.rested) {
      this.rested = false;
      return first;
    }
    const fires = (realm?.camps ?? [])
      .filter((c) => c.done)
      .map(({ spot }) => ({ kind: 'camp', id: spot.id, x: spot.x, z: spot.z }) as const)
      .map((goal) => ({ goal, far: this.way(goal) }))
      .filter((w) => w.far < 1e8)
      .sort((a, b) => a.far - b.far);
    this.rested = fires.length > 0;
    return fires[0]?.goal ?? first;
  }

  /**
   * A blow has thrown the traveller over a narrow stream. One dash leads back, to anything that stands
   * on firm ground. Wider than that, nobody would get out, and that is a mistake of the level.
   */
  private across(goals: readonly Goal[]): Goal | null {
    const { player: p } = this.world;
    const { cols } = this;
    const island = [...this.far.keys()].filter((i) => this.far[i] < 1e9);
    const wide = Math.ceil(ONE_DASH / CELL);
    for (const goal of goals) {
      if (goal.kind === 'chest') continue;
      this.chart(goal.x, goal.z);
      for (const i of island)
        for (let r = -wide; r <= wide; r++)
          for (let c = -wide; c <= wide; c++)
            if (this.far[i + r * cols + c] < 1e9 && Math.hypot(r, c) <= wide) {
              this.stranded = true;
              return goal;
            }
    }
    this.chart(p.x, p.z);
    return null;
  }

  private stranded = false;
  /** Seconds since the last firm ground. */
  private hopping = 0;

  /** The closest square from which the goal can be reached on foot. */
  private shore(): { x: number; z: number; far: number } {
    const { player: p } = this.world;
    const out = { x: 0, z: 0, far: 1e9 };
    for (let i = 0; i < this.far.length; i++) {
      if (this.far[i] >= 1e9) continue;
      const [x, z] = [(i % this.cols) * CELL - p.x, Math.floor(i / this.cols) * CELL - p.z];
      const far = Math.hypot(x, z);
      if (far < out.far) Object.assign(out, { x: x / (far || 1), z: z / (far || 1), far });
    }
    return out;
  }

  /** Steps to a goal, on the map that was last drawn from the hero. */
  private way({ x, z }: Goal): number {
    let best = 1e9;
    for (let r = Math.floor((z - 1.7) / CELL); r <= (z + 1.7) / CELL; r++)
      for (let c = Math.floor((x - 1.7) / CELL); c <= (x + 1.7) / CELL; c++) {
        if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) continue;
        if (Math.hypot(c * CELL - x, r * CELL - z) < 1.7) best = Math.min(best, this.far[r * this.cols + c]);
      }
    return best;
  }

  /** Metres to everything that a traveller does not touch: rock, lava and poison water. */
  private room(x: number, z: number): number {
    const { field } = this.world;
    return Math.min(field.dry(x, z), -field.bogDistance(x, z));
  }

  /**
   * Rooted plants at the edge of the peace around a fire. They let everybody pass and nobody fights them there,
   * so they are only in the way (4.5 of seed 2).
   */
  private calm: Enemy[] = [];
  /** Until when a traveller walks through poison instead of around it. */
  private wading = 0;
  /** Until when, and in which direction, somebody behind a chest feels their way out. */
  private groping = { until: 0, turn: 0 };

  /** Does something here wait for feet? */
  private bites(x: number, z: number): boolean {
    const { vines, snappers, puffs } = this.world.wild;
    const { rifts, wells } = this.world.gloom;
    const kegs = this.world.hazards.kegs.filter((k) => k.state !== 'gone');
    const close = (list: readonly { x: number; z: number }[], r: number): boolean =>
      list.some((t) => Math.abs(t.x - x) < r && Math.hypot(t.x - x, t.z - z) < r);
    return (
      close(kegs, 1.1) ||
      close(this.calm, 1.4) ||
      close(vines, 1.3) ||
      close(snappers, 1.5) ||
      close(puffs, 1.9) ||
      close(rifts, 2) ||
      close(wells, 2.6)
    );
  }

  /** How far every square is from the goal. */
  private chart(x: number, z: number): void {
    const { far, cols, rows } = this;
    const { field } = this.world;
    this.goalX = x;
    this.goalZ = z;
    const fires = this.world.realm?.camps.filter((f) => f.done) ?? [];
    this.calm = this.world.enemies.filter(
      (e) =>
        e.def.rooted &&
        e.state === 'idle' &&
        fires.some(({ spot }) => Math.hypot(spot.x - e.x, spot.z - e.z) < CAMP.safe + 2),
    );
    far.fill(1e9);
    const queue: number[] = [];
    // Goals may be solid, so the walk ends next to them.
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        if (Math.hypot(c * CELL - x, r * CELL - z) < 1.7 && this.room(c * CELL, r * CELL) > CLEAR * 0.7) {
          far[r * cols + c] = 0;
          queue.push(r * cols + c);
        }
    // First the wide ways, around plants that bite. Narrow gaps lead out to them, never into them.
    // What is left then lies behind a stream of poison, and only a dash leads there.
    for (const [room, careful, wet] of [
      [CLEAR, true, false],
      [NARROW, false, false],
      [NARROW, false, true],
    ] as const)
      for (let i = 0; i < queue.length; i++) {
        const q = queue[i];
        for (const j of [q - 1, q + 1, q - cols, q + cols]) {
          if (j < 0 || j >= far.length || far[j] < 1e9) continue;
          const [x, z] = [(j % cols) * CELL, Math.floor(j / cols) * CELL];
          if (this.mines?.[j]) continue;
          if ((wet ? field.dry(x, z) : this.room(x, z)) < room || (careful && this.bites(x, z))) continue;
          far[j] = far[q] + 1;
          queue.push(j);
        }
      }
  }

  private step(): void {
    const { world } = this;
    const p = world.player;
    const input: PlayerInput = idleInput();
    // The closest square of the walking map, then downhill from there.
    const cx = Math.round(p.x / CELL);
    const cz = Math.round(p.z / CELL);
    let here = -1;
    let near = 1e9;
    for (let r = cz - 7; r <= cz + 7; r++)
      for (let c = cx - 7; c <= cx + 7; c++) {
        const i = r * this.cols + c;
        const d = Math.hypot(c * CELL - p.x, r * CELL - p.z);
        if (this.far[i] < 1e9 && d < near) {
          near = d;
          here = i;
        }
      }
    if (here < 0 || near > (this.mines ? 1.8 : 1.2)) {
      if (this.mines) {
        this.lost = true;
        world.step(idleInput());
        return;
      }
      this.hop();
      return;
    }
    this.stranded = false;
    this.hopping = 0;
    let best = this.far[here];
    if (near < CELL)
      for (const j of [here - 1, here + 1, here - this.cols, here + this.cols])
        if (this.far[j] < best) {
          best = this.far[j];
          here = j;
        }
    input.moveX = (here % this.cols) * CELL - p.x;
    input.moveZ = Math.floor(here / this.cols) * CELL - p.z;
    const l = Math.hypot(input.moveX, input.moveZ);
    if (l > 0.01) {
      input.moveX /= l;
      input.moveZ /= l;
    }
    if (world.time < this.groping.until) {
      input.moveX = Math.cos(this.groping.turn);
      input.moveZ = Math.sin(this.groping.turn);
    }
    input.aimX = p.x + input.moveX;
    input.aimZ = p.z + input.moveZ;
    if (best === 0) {
      const d = Math.hypot(this.goalX - p.x, this.goalZ - p.z);
      input.moveX = (this.goalX - p.x) / d;
      input.moveZ = (this.goalZ - p.z) / d;
      input.aimX = this.goalX;
      input.aimZ = this.goalZ;
      input.interact = !this.quiet;
      // Loose stones are not used but broken, and only a heavy blow does that.
      input.heavy = this.breaking && Math.round(world.time * 60) % 100 === 0;
      input.attack = this.lighting && p.state === 'free';
    }
    if (p.health < p.maxHealth * 0.5 && p.potions > 0) input.potion = true;
    // Small things that block the straight way: step aside for a moment.
    if (Math.hypot(p.x - this.lastX, p.z - this.lastZ) > 0.6) {
      this.lastX = p.x;
      this.lastZ = p.z;
      this.stuck = 0;
    } else if (best > 0) this.stuck += STEP;
    if (this.stuck > 2.4) this.stuck = 0;
    else if (this.stuck > 0.7 && this.stuck < 1.6) {
      const side = Math.floor(world.time / 0.6) % 2 === 0 ? 1 : -1;
      [input.moveX, input.moveZ] = [input.moveZ * side, -input.moveX * side];
    }
    if (best > 0) this.dodge(input);
    // In a niche between rock and lava no step seems safe. Then the map knows better.
    if (!this.leap(here, input) && this.stuck < 1.6 && world.time > this.wading) keepDry(world, input);
    world.step(input);
  }

  /** Around a keg, not against it. */
  private dodge(input: PlayerInput): void {
    const { player: p, hazards } = this.world;
    for (const k of hazards.kegs) {
      const [dx, dz] = [k.x - p.x, k.z - p.z];
      const d = Math.hypot(dx, dz);
      if (k.state === 'gone' || d > 1.2 || d === 0 || (dx * input.moveX + dz * input.moveZ) / d < 0.2)
        continue;
      const side = dx * input.moveZ - dz * input.moveX > 0 ? 1 : -1;
      input.moveX = (-dz / d) * side;
      input.moveZ = (dx / d) * side;
      return;
    }
  }

  /** The way leads through poison: run up to the shore, wait for the dash, and over it. */
  private leap(here: number, input: PlayerInput): boolean {
    const { far, cols } = this;
    const { field, player: p } = this.world;
    const wet = (x: number, z: number): boolean => field.bogDistance(x, z) > -0.2;
    let [at, streams] = [here, wet(p.x, p.z)];
    for (let k = 0; k < 14; k++) {
      const [x, z] = [(at % cols) * CELL, Math.floor(at / cols) * CELL];
      const now = wet(x, z);
      // Too far away for a dash. But who stands still in front of it may be right on a shore that is hard to walk.
      if (now && !streams && k > (this.stuck > 1 ? 5 : 2)) return false;
      streams ||= now;
      if (streams && !now) {
        const d = Math.hypot(x - p.x, z - p.z) || 1;
        input.moveX = (x - p.x) / d;
        input.moveZ = (z - p.z) / d;
        input.aimX = x;
        input.aimZ = z;
        input.dash = p.dashCooldown <= 0;
        if (!input.dash && !wet(p.x, p.z)) input.moveX = input.moveZ = 0;
        return true;
      }
      const next = [at - 1, at + 1, at - cols, at + cols].find((j) => far[j] < far[at]);
      if (next === undefined) return false;
      at = next;
    }
    return false;
  }

  /** Somewhere behind a stream, after a fight for example. Back over it with a dash. */
  private hop(): void {
    const { world } = this;
    const p = world.player;
    const input = idleInput();
    const { x, z, far: best } = this.shore();
    // A rock in the way: another direction every second, always further round.
    this.hopping += STEP;
    const turn = Math.floor(this.hopping / 1.5);
    const a = Math.atan2(x, z) + (turn % 2 === 0 ? 0.35 : -0.35) * turn;
    input.moveX = Math.sin(a);
    input.moveZ = Math.cos(a);
    // Locked in between two waves: wait for the next one.
    if (best > ONE_DASH && world.realm?.ambushes.some((a) => a.phase === 'intro' || a.phase === 'fight')) {
      world.step(idleInput());
      return;
    }
    // Travellers do not know how to use floating stones. Somebody carries them back from an island of lava.
    // Big caves are up to 30 m deep (3.9 of seed 1). A player leaves them with one dash over the stream.
    if (best > 30) throw new Error(`no way from ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    if (best > ONE_DASH && !this.stranded) p.place(p.x + input.moveX * best, p.z + input.moveZ * best);
    input.aimX = p.x + input.moveX;
    input.aimZ = p.z + input.moveZ;
    if (world.field.dry(p.x + input.moveX * 0.5, p.z + input.moveZ * 0.5) < 0.1) {
      input.dash = p.dashCooldown <= 0;
      if (!input.dash && !world.heat.molten(world, p.x, p.z) && turn < 4) input.moveX = input.moveZ = 0;
    }
    world.step(input);
  }

  /** A blow has thrown the traveller into a pool. Straight to the closest shore. */
  private swim(): boolean {
    const { player: p, field } = this.world;
    if (field.dry(p.x, p.z) > 0.2) return false;
    let to: Spot | null = null;
    let near = 40;
    for (let i = 0; i < this.far.length; i++) {
      const [x, z] = [(i % this.cols) * CELL, Math.floor(i / this.cols) * CELL];
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < near && this.room(x, z) > CLEAR) [to, near] = [[x, z], d];
    }
    if (!to) return false;
    for (let t = 0; t < 15 && Math.hypot(to[0] - p.x, to[1] - p.z) > 0.4 && p.state !== 'dead'; t += STEP) {
      const input = idleInput();
      [input.moveX, input.moveZ] = [(to[0] - p.x) / near, (to[1] - p.z) / near];
      this.world.step(input);
      this.look();
    }
    return true;
  }

  fighting(): boolean {
    const { player: p, enemies, realm } = this.world;
    // Nobody can leave a locked fight, so look for whoever is left.
    const locked = realm?.ambushes.some((a) => a.phase === 'fight') || this.world.works.siege?.active;
    const sight = locked ? 30 : 8.5;
    return enemies.some(
      (e) =>
        e.engaged &&
        (e.def.role === 'boss'
          ? !/colossusHand|rootNode/.test(e.def.kind) && e.state !== 'alert'
          : Math.hypot(e.x - p.x, e.z - p.z) < sight),
    );
  }

  /** Pieces that lie where the straight way does not lead. */
  private readonly skipped = new Set<number>();
  private tried = 0;

  private nearest(): Fallen | undefined {
    const { player: p, loot } = this.world;
    if (p.gear.full || p.state === 'dead') return undefined;
    return loot.list.find((f) => !this.skipped.has(f.item.id) && Math.hypot(f.x - p.x, f.z - p.z) < 5);
  }

  /** Picks up what lies around before going on. */
  private collect(it: Fallen): void {
    const { player: p } = this.world;
    const d = Math.hypot(it.x - p.x, it.z - p.z);
    const input = idleInput();
    if (d > 0.3) {
      input.moveX = (it.x - p.x) / d;
      input.moveZ = (it.z - p.z) / d;
    }
    input.aimX = it.x;
    input.aimZ = it.z;
    keepDry(this.world, input);
    this.world.step(input);
    this.tried += STEP;
    if (this.tried < 2.5) return;
    this.skipped.add(it.item.id);
    this.tried = 0;
  }

  /** Spends the gold at a fire, as everybody does. */
  spend(): void {
    const { world } = this;
    for (const u of Object.keys(UPGRADES) as Upgrade[]) while (world.realm?.buy(world, u));
  }

  /**
   * Looks for everything in this level and leaves it through the door. `until` ends the visit early,
   * `after` is called behind every goal.
   */
  explore(until: (goal: Goal) => boolean = () => false, after: (leg: Leg) => void = () => {}): void {
    if (this.mines) {
      const way = new Expedition(this, () => this.luck.chance((1 - this.skill) * HASTY));
      if (!way.go(until, after, this.patience * 2)) return;
      if (this.down) return;
    }
    for (let i = 0; i < 90; i++) {
      const goal = this.next();
      if (!goal && this.swim()) continue;
      if (!goal)
        throw new Error(
          `${this.world.map.id}: nothing left to do, and no way out. Left: ${this.goals()
            .map((g) => `${g.kind} ${g.id}`)
            .join(', ')} ${JSON.stringify(this.world.realm?.goals)}`,
        );
      if (until(goal)) return;
      after(this.visit(goal, goal.kind === 'boss' ? 1500 : this.patience));
      if (this.down) return;
    }
    throw new Error(`${this.world.map.id}: never comes to an end`);
  }

  /** After every step of the world. True if the hero has left the level. */
  look(): boolean {
    this.style?.look(this.world);
    this.onStep(this.world);
    if (this.world.drainEvents().some((e) => e.type === 'descend')) this.down = true;
    return this.down;
  }

  reach(): (to: Spot) => boolean {
    const { player: p } = this.world;
    this.mine();
    this.chart(p.x, p.z);
    return ([x, z]) => {
      for (let r = Math.floor((z - 0.8) / CELL); r <= (z + 0.8) / CELL; r++)
        for (let c = Math.floor((x - 0.8) / CELL); c <= (x + 0.8) / CELL; c++)
          if (this.far[r * this.cols + c] < 1e9) return true;
      return false;
    };
  }

  /** Only walks. Whoever presses the key beside a boat is on the other shore at once. */
  private quiet = false;

  /** Walks to a place without touching anything. */
  back(to: Spot): boolean {
    this.quiet = true;
    const there = this.walkTo(to);
    this.quiet = false;
    return there;
  }

  private walkTo([x, z]: Spot): boolean {
    const { world } = this;
    this.chart(x, z);
    this.breaking = this.lighting = this.lost = false;
    for (let t = 0; t < 25; t += STEP) {
      const { player: p } = world;
      if (Math.hypot(p.x - x, p.z - z) < 1.6 && p.state === 'free') return true;
      if (p.state === 'dead' || this.fighting()) return false;
      this.step();
      if (this.look() || this.lost) return false;
    }
    return false;
  }

  /** Seconds for one goal. Tests want to hear of a standstill soon, balance runs may need many attempts. */
  patience = 400;

  /** Goes to one goal. Wakes up at the last fire after every death. */
  visit(goal: Goal, seconds = 400): Leg {
    const { id, kind } = goal;
    const { world } = this;
    const { realm } = world;
    if (!realm) throw new Error('no realm');
    const start = world.time;
    const died = realm.deaths;
    let at = goal;
    this.breaking = kind === 'crack';
    this.lighting = kind === 'candle';
    this.chart(at.x, at.z);
    // Gates open, and bars close during a special fight.
    const doors = (): string =>
      [...realm.gates, ...realm.cracks].map((g) => g.done).join() +
      realm.ambushes.map((a) => a.phase).join() +
      world.works.parts.map((p) => (p.spot.kind === 'gate' && p.on ? 1 : 0)).join('') +
      realm.door?.done;
    let closed = doors();
    const here = { x: world.player.x, z: world.player.z, since: world.time, times: 0 };
    let down = 0;
    let bored = 0;
    let vain = 0;
    let last = '';
    this.lost = false;
    while (!this.done(goal) || this.nearest()) {
      if (this.down || this.lost) break;
      if (world.time - start > seconds)
        throw new Error(
          `${this.world.map.id} ${id} not reached: stands at ${world.player.x.toFixed(1)}, ${world.player.z.toFixed(1)} after ${realm.deaths - died} deaths, near ${world.enemies
            .filter((e) => e.engaged)
            .map((e) => `${e.def.kind} ${e.state} ${e.x.toFixed(1)} ${e.z.toFixed(1)}`)
            .join(', ')}`,
        );
      if (world.player.state === 'dead') {
        world.step(idleInput());
        down += STEP;
        if (down > 1) {
          realm.wakeUp(world);
          down = 0;
          if (this.mines) break;
        }
      } else if (bored < 5 && this.fighting()) {
        world.step(this.bot.play(world));
        // Nothing happens for a while: the enemy is behind a wall. Walk on for some seconds.
        const now = world.enemies.map((e) => Math.round(e.health)).join() + Math.round(world.player.health);
        // In a locked fight there is nowhere else to go. Whoever walks back never catches an archer.
        const locked = realm.ambushes.some((a) => a.phase === 'fight');
        bored = now === last && !locked ? bored + STEP : 0;
        // At the edge of a fire a group gives up and comes back again and again. Then straight through it.
        vain = now === last && !locked ? vain + STEP : 0;
        if (vain > 12) [bored, vain] = [9, 0];
        last = now;
      } else if (this.nearest()) this.collect(this.nearest() as Fallen);
      else {
        this.step();
        this.tried = 0;
        if (bored > 0) bored -= STEP * 0.4;
        if (bored < 4 && bored > 0) bored = 0;
      }
      this.look();
      const now = doors();
      if (now !== closed) {
        closed = now;
        this.chart(at.x, at.z);
      }
      // Four seconds in one place without a fight: something stands in the way that was not there before.
      const { x, z } = world.player;
      if (this.fighting() || Math.hypot(x - here.x, z - here.z) > 1.5)
        Object.assign(here, { x, z, since: world.time, times: 0 });
      else if (world.time - here.since > 4) {
        here.since = world.time;
        this.chart(at.x, at.z);
        // Still here the second time: an island in the poison, too far from everything for a dash. A player wades.
        if (++here.times > 1) this.wading = world.time + 5;
        // Squeezed in behind something: push to every side in turn, as anybody would.
        if (here.times > 3) this.groping = { until: world.time + 1.5, turn: here.times * 2.36 };
      }
      // Strong ones walk around, so look for them again from time to time.
      if (kind === 'strong' && Math.round(world.time * 60) % 180 === 0) {
        at = this.goals().find((g) => g.kind === kind && g.id === id) ?? at;
        this.chart(at.x, at.z);
      }
    }
    const leg = {
      goal: `${kind} ${id}`,
      deaths: realm.deaths - died,
      time: world.time - start,
      gold: world.player.gold,
    };
    this.legs.push(leg);
    return leg;
  }
}
