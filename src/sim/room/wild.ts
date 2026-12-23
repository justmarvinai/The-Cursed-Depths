import { enemyDamageScale, enemyHealthScale, PLAYER } from '../../content/balance.ts';
import { POWERS } from '../../content/items/uniques.ts';
import type { GameMap } from '../../content/map.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { BOG, DEWCUP, GLOB, MEND, POND, PUFF, SEED, SNAPPER, TAINT, VINES } from '../../content/wild.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import { hazardHit, TICK } from '../combat/hitSource.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';

/** Poison on the ground or in the air, or good spores that only help enemies. */
export interface Patch {
  id: number;
  kind: 'puddle' | 'cloud' | 'mend';
  x: number;
  z: number;
  radius: number;
  age: number;
  left: number;
  /** Made by the hero: it poisons enemies, and this much with every touch. */
  own: number | null;
}

export interface Vine {
  id: number;
  x: number;
  z: number;
  state: 'open' | 'warn' | 'rest' | 'cut';
  t: number;
  /** Blows it still takes. */
  tough: number;
}

export interface Snapper {
  id: number;
  x: number;
  z: number;
  state: 'open' | 'warn' | 'shut' | 'opening';
  t: number;
}

export interface Puff {
  id: number;
  x: number;
  z: number;
  state: 'ripe' | 'swell' | 'gone';
  t: number;
}

export interface Dewcup {
  id: number;
  x: number;
  z: number;
  full: boolean;
  t: number;
}

/** Something thrown: a clump of poison, or a seed. */
export interface Toss {
  id: number;
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  wait: number;
  /** What happens where it comes down. */
  damage: number;
  venom: number;
  seed: { floor: number; home: Enemy['home']; by: number } | null;
}

/** A seed on the ground. */
export interface Seed {
  id: number;
  x: number;
  z: number;
  /** Seconds until it hatches. */
  t: number;
  floor: number;
  home: Enemy['home'];
  /** Who has thrown it. */
  by: number;
}

/** A wall of roots that somebody has let grow. Blades cut it. */
export interface Fence {
  id: number;
  /** The barrier on the collision map. */
  bar: string;
  x: number;
  z: number;
  /** Direction of its length, in degrees, and half of the length. */
  turn: number;
  half: number;
  state: 'down' | 'up';
  tough: number;
  full: number;
}

/** Grown out of a fallen enemy. It heals. */
export interface Flower {
  id: number;
  x: number;
  z: number;
  left: number;
}

/** Traps further away than this rest. */
const HEARD = 22;

const plate = (
  list: readonly (readonly [number, number])[] | undefined,
): { id: number; x: number; z: number }[] => (list ?? []).map(([x, z], id) => ({ id, x, z }));

/** Everything that grows: poison, clear water, vines, plants with teeth, mushrooms, flowers and seeds. */
export class Wild {
  readonly patches: Patch[] = [];
  readonly tosses: Toss[] = [];
  readonly seeds: Seed[] = [];
  readonly vines: Vine[];
  readonly snappers: Snapper[];
  readonly puffs: Puff[];
  readonly dewcups: Dewcup[];
  readonly fences: Fence[] = [];
  readonly flowers: Flower[] = [];
  /** Poison that has risen from the edge of a hall: middle, and half sizes of what is still dry. */
  mire: { x: number; z: number; w: number; d: number } | null = null;
  private nextId = 1;
  /** Seconds until poison can touch the hero again. */
  private taintIn = 0;
  private bogIn = 0;
  /** The same for everybody else. */
  private readonly tainted = new Map<number, number>();
  private washing = false;

  constructor(map: GameMap) {
    const { traps } = map;
    this.vines = plate(traps?.vines).map((v) => ({ ...v, state: 'open', t: 0, tough: VINES.tough }));
    this.snappers = plate(traps?.snappers).map((s) => ({ ...s, state: 'open', t: 0 }));
    this.puffs = plate(traps?.puffs).map((p) => ({ ...p, state: 'ripe', t: 0 }));
    this.dewcups = plate(traps?.dewcups).map((d) => ({ ...d, full: true, t: 0 }));
  }

  /** What fights leave behind. The plants themselves stay. */
  clear(): void {
    this.patches.length = this.tosses.length = this.seeds.length = 0;
    this.tainted.clear();
    this.mire = null;
    this.taintIn = this.bogIn = 0;
  }

  // ---- Water

  /** Does whoever stands here stand in poison water? */
  foul(world: World, x: number, z: number): boolean {
    const m = this.mire;
    if (m && Math.hypot((x - m.x) / m.w, (z - m.z) / m.d) > 1) return true;
    return world.field.bogDistance(x, z) > BOG.rim;
  }

  /** Is the water clear here? */
  clean(world: World, x: number, z: number): boolean {
    return world.field.pondDistance(x, z) > POND.rim;
  }

  private stepWater(world: World, dt: number): void {
    const p = world.player;
    if (p.state === 'dead') return;
    if (world.field.pond && this.clean(world, p.x, p.z)) {
      if (!this.washing && p.venom.pending > 0) world.emit({ type: 'wash', x: p.x, z: p.z });
      this.washing = true;
      p.venom.wash(world, p.maxHealth * POND.washes * dt);
      return;
    }
    this.washing = false;
    if (p.state === 'dash' || this.bogIn > 0 || (!world.field.bog && !this.mire)) return;
    if (!this.foul(world, p.x, p.z)) return;
    this.bogIn = BOG.every;
    world.emit({ type: 'bogStep', x: p.x, z: p.z });
    p.venom.add(world, BOG.dose);
  }

  // ---- Poison that comes and goes

  spill(
    world: World,
    kind: Patch['kind'],
    x: number,
    z: number,
    shape: { radius: number; lasts: number },
    own: number | null = null,
  ): void {
    if (world.field.wallDistance(x, z) < 0.05) return;
    if (this.patches.length >= TAINT.most) this.patches.shift();
    const patch: Patch = {
      id: this.nextId++,
      kind,
      x,
      z,
      radius: shape.radius,
      age: 0,
      left: shape.lasts,
      own,
    };
    this.patches.push(patch);
    world.emit({
      type: 'patch',
      patch: patch.id,
      kind,
      x,
      z,
      radius: shape.radius,
      duration: shape.lasts,
      own: own !== null,
    });
  }

  /** Is there poison at this point that touches the hero? */
  poisoned(x: number, z: number, margin = 0): boolean {
    for (const c of this.patches)
      if (
        c.kind !== 'mend' &&
        c.own === null &&
        c.age > TAINT.grows &&
        Math.hypot(x - c.x, z - c.z) < c.radius + margin
      )
        return true;
    return false;
  }

  private stepPatches(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const c = this.patches[i];
      c.age += dt;
      c.left -= dt;
      if (c.left <= 0) {
        this.patches.splice(i, 1);
        continue;
      }
      if (c.age < TAINT.grows) continue;
      if (c.kind === 'mend') this.mend(world, c, dt);
      else this.taint(world, c);
    }
    if (this.taintIn > 0 || p.state === 'dead' || p.state === 'dash') return;
    if (!this.poisoned(p.x, p.z, PLAYER.radius * 0.3)) return;
    this.taintIn = TAINT.every;
    p.venom.add(world, TAINT.dose);
  }

  /** Good for everybody except the hero. */
  private mend(world: World, c: Patch, dt: number): void {
    for (const e of world.enemies) {
      if (e.state === 'dead' || e.state === 'spawn' || e.health >= e.maxHealth || e.def.role === 'boss')
        continue;
      if (Math.hypot(e.x - c.x, e.z - c.z) > c.radius + e.radius * 0.5) continue;
      e.mendBy(world, e.maxHealth * (e.elite?.champion ? MEND.champion : MEND.heal) * dt);
    }
  }

  private taint(world: World, c: Patch): void {
    const { player: p } = world;
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || (c.kind === 'puddle' && e.def.flying) || this.tainted.has(e.id)) continue;
      // Plants have drunk nothing else all their lives.
      if (c.own === null && e.def.plant) continue;
      if (Math.hypot(e.x - c.x, e.z - c.z) > c.radius + e.radius * 0.5) continue;
      this.tainted.set(e.id, TAINT.every);
      if (c.own !== null) {
        e.status.add(world, e, 'poison', 0.7, p.stats.hit / p.stats.weapon.baseDamage);
        if (c.own > 0) e.takeHit(world, Math.round(c.own), false, TICK, e.hitAngle, 'status', 'poison');
        continue;
      }
      const amount = Math.round(TAINT.enemy * enemyHealthScale(world.layer, world.floor));
      e.takeHit(world, amount, false, TICK, e.hitAngle, 'hazard', 'poison');
    }
  }

  // ---- Things in the air, and seeds

  /** A clump of poison. */
  lob(world: World, fromX: number, fromZ: number, x: number, z: number, damage: number, venom: number): void {
    this.toss(world, { fromX, fromZ, x, z, damage, venom, seed: null, wait: GLOB.flight });
  }

  sow(world: World, from: Enemy, x: number, z: number): void {
    this.toss(world, {
      fromX: from.x,
      fromZ: from.z,
      x,
      z,
      damage: 0,
      venom: 0,
      seed: { floor: from.floor, home: from.home, by: from.id },
      wait: SEED.flight,
    });
  }

  private toss(world: World, load: Omit<Toss, 'id'>): void {
    const t: Toss = { id: this.nextId++, ...load };
    this.tosses.push(t);
    world.emit({
      type: 'toss',
      toss: t.id,
      x: t.x,
      z: t.z,
      fromX: t.fromX,
      fromZ: t.fromZ,
      radius: t.seed ? SEED.crush : GLOB.radius,
      duration: t.wait,
      seed: t.seed !== null,
    });
  }

  private stepTosses(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.tosses.length - 1; i >= 0; i--) {
      const t = this.tosses[i];
      t.wait -= dt;
      if (t.wait > 0) continue;
      this.tosses.splice(i, 1);
      world.emit({ type: 'tossLands', toss: t.id, x: t.x, z: t.z, seed: t.seed !== null });
      if (t.seed) {
        this.seeds.push({ id: t.id, x: t.x, z: t.z, t: SEED.hatches, ...t.seed });
        continue;
      }
      this.spill(world, 'puddle', t.x, t.z, GLOB.puddle);
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d < GLOB.radius + PLAYER.radius * 0.4)
        p.takeHit(world, t.damage, d > 0.05 ? angleOf(p.x - t.x, p.z - t.z) : p.facing, false, {
          element: 'poison',
          venom: t.venom,
        });
    }
  }

  private crush(world: World, i: number): void {
    const [s] = this.seeds.splice(i, 1);
    world.emit({ type: 'seed', seed: s.id, x: s.x, z: s.z, crushed: true });
  }

  private stepSeeds(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.seeds.length - 1; i >= 0; i--) {
      const s = this.seeds[i];
      if (p.state !== 'dead' && Math.hypot(p.x - s.x, p.z - s.z) < SEED.crush) {
        this.crush(world, i);
        continue;
      }
      s.t -= dt;
      if (s.t > 0) continue;
      this.seeds.splice(i, 1);
      world.emit({ type: 'seed', seed: s.id, x: s.x, z: s.z, crushed: false });
      const e = world.spawn('thornling', s.x, s.z, {
        floor: s.floor,
        rises: true,
        again: true,
        ...(s.home && { home: s.home }),
      });
      e.parent = s.by;
    }
  }

  // ---- Plants that stay where they are

  private near(world: World, t: { x: number; z: number }): boolean {
    return Math.abs(world.player.x - t.x) < HEARD && Math.abs(world.player.z - t.z) < HEARD;
  }

  private stepVine(world: World, v: Vine, dt: number): void {
    if (v.state !== 'cut' && !this.near(world, v)) return;
    v.t += dt;
    const p = world.player;
    const over = p.state !== 'dead' && Math.hypot(p.x - v.x, p.z - v.z) < VINES.radius;
    switch (v.state) {
      case 'open':
        // A dash is too fast for them.
        if (!over || p.state === 'dash') return;
        v.state = 'warn';
        v.t = 0;
        world.emit({ type: 'vine', vine: v.id, x: v.x, z: v.z, phase: 'warn', duration: VINES.warn });
        return;
      case 'warn':
        if (v.t < VINES.warn) return;
        v.state = 'rest';
        v.t = 0;
        world.emit({ type: 'vine', vine: v.id, x: v.x, z: v.z, phase: 'close', duration: VINES.rest });
        if (over) p.hold.grab(world, VINES.holds);
        return;
      case 'rest':
        if (v.t >= VINES.rest) v.state = 'open';
        return;
      case 'cut':
        if (v.t < VINES.back || over) return;
        v.state = 'open';
        v.tough = VINES.tough;
        world.emit({ type: 'vine', vine: v.id, x: v.x, z: v.z, phase: 'grow', duration: 1 });
    }
  }

  private stepSnapper(world: World, s: Snapper, dt: number): void {
    if (s.state === 'open' && !this.near(world, s)) return;
    s.t += dt;
    const p = world.player;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    const go = (state: Snapper['state']): void => {
      s.state = state;
      s.t = 0;
    };
    if (s.state === 'open') {
      if (p.state === 'dead' || d > SNAPPER.wakes) return;
      go('warn');
      const duration = SNAPPER.warn;
      world.emit({ type: 'snapper', snapper: s.id, x: s.x, z: s.z, phase: 'warn', duration });
    } else if (s.state === 'warn' && s.t >= SNAPPER.warn) {
      go('shut');
      world.emit({ type: 'snapper', snapper: s.id, x: s.x, z: s.z, phase: 'bite', duration: SNAPPER.shut });
      this.bite(world, s);
    } else if (s.state === 'shut' && s.t >= SNAPPER.shut) {
      go('opening');
      world.emit({ type: 'snapper', snapper: s.id, x: s.x, z: s.z, phase: 'open', duration: SNAPPER.opens });
    } else if (s.state === 'opening' && s.t >= SNAPPER.opens) go('open');
  }

  private bite(world: World, s: Snapper): void {
    const p = world.player;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    if (p.state !== 'dead' && d < SNAPPER.radius + PLAYER.radius * 0.4)
      p.takeHit(
        world,
        SNAPPER.player * enemyDamageScale(world.layer, world.floor),
        d > 0.05 ? angleOf(p.x - s.x, p.z - s.z) : p.facing + Math.PI,
        true,
      );
    const amount = Math.round(SNAPPER.enemy * enemyHealthScale(world.layer, world.floor));
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      const far = Math.hypot(e.x - s.x, e.z - s.z);
      if (!e.targetable || e.def.flying || far > SNAPPER.radius + e.radius * 0.5) continue;
      const angle = far > 0.05 ? angleOf(e.x - s.x, e.z - s.z) : e.facing;
      e.takeHit(world, amount, false, hazardHit(SNAPPER.knockback), angle, 'hazard');
    }
  }

  private stepPuff(world: World, m: Puff, dt: number): void {
    if (m.state === 'ripe' && !this.near(world, m)) return;
    m.t -= dt;
    if (m.state === 'ripe') {
      const p = world.player;
      if (p.state === 'dead' || Math.hypot(p.x - m.x, p.z - m.z) > PUFF.wakes) return;
      this.swell(world, m, PUFF.warn);
    } else if (m.state === 'swell' && m.t <= 0) {
      m.state = 'gone';
      m.t = PUFF.back;
      world.emit({
        type: 'puff',
        puff: m.id,
        x: m.x,
        z: m.z,
        phase: 'burst',
        radius: PUFF.cloud.radius,
        duration: 0,
      });
      this.spill(world, 'cloud', m.x, m.z, PUFF.cloud);
    } else if (m.state === 'gone' && m.t <= 0) {
      m.state = 'ripe';
      world.emit({ type: 'puff', puff: m.id, x: m.x, z: m.z, phase: 'grow', radius: 0, duration: 1.5 });
    }
  }

  private swell(world: World, m: Puff, seconds: number): void {
    m.state = 'swell';
    m.t = seconds;
    const { radius } = PUFF.cloud;
    world.emit({ type: 'puff', puff: m.id, x: m.x, z: m.z, phase: 'swell', radius, duration: seconds });
  }

  private spring(world: World, c: Dewcup): void {
    c.full = false;
    c.t = DEWCUP.back;
    world.emit({ type: 'dewcup', cup: c.id, x: c.x, z: c.z, radius: DEWCUP.radius, open: true });
    const p = world.player;
    if (Math.hypot(p.x - c.x, p.z - c.z) > DEWCUP.radius) return;
    p.venom.cure(world);
    p.heal(world, p.maxHealth * DEWCUP.heal);
  }

  /** Where an enemy fell, something grows. */
  bloom(world: World, x: number, z: number): void {
    const f: Flower = { id: this.nextId++, x, z, left: POWERS.garden.lasts };
    this.flowers.push(f);
    world.emit({ type: 'flower', flower: f.id, x, z, phase: 'grow' });
  }

  private stepFlowers(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.flowers.length - 1; i >= 0; i--) {
      const f = this.flowers[i];
      f.left -= dt;
      const near = p.state !== 'dead' && Math.hypot(p.x - f.x, p.z - f.z) < POWERS.garden.reach;
      // A whole hero leaves it for later.
      const taken = near && p.health < p.maxHealth;
      if (!taken && f.left > 0) continue;
      this.flowers.splice(i, 1);
      world.emit({ type: 'flower', flower: f.id, x: f.x, z: f.z, phase: taken ? 'taken' : 'gone' });
      if (taken) p.heal(world, p.maxHealth * POWERS.garden.heal);
    }
  }

  // ---- Walls of roots

  raise(world: World, f: Fence): void {
    if (f.state === 'up') return;
    f.state = 'up';
    f.tough = f.full;
    world.field.setClosed(f.bar, true);
    this.tell(world, f, 'grow');
  }

  lower(world: World, f: Fence, phase: 'cut' | 'sink'): void {
    if (f.state === 'down') return;
    f.state = 'down';
    world.field.setClosed(f.bar, false);
    this.tell(world, f, phase);
  }

  private tell(world: World, f: Fence, phase: 'grow' | 'hurt' | 'cut' | 'sink'): void {
    const { id, x, z, turn, half } = f;
    world.emit({ type: 'fence', fence: id, x, z, turn, half, phase });
  }

  /** Does a blade that reaches this far touch the wall? */
  private meetsFence(
    f: Fence,
    x: number,
    z: number,
    facing: number,
    reach: number,
    lo: number,
    hi: number,
  ): boolean {
    const a = (f.turn * Math.PI) / 180;
    const along = clamp((x - f.x) * dirX(a) + (z - f.z) * dirZ(a), -f.half, f.half);
    const dx = f.x + dirX(a) * along - x;
    const dz = f.z + dirZ(a) * along - z;
    const d = Math.hypot(dx, dz);
    if (d > reach + 0.4) return false;
    const rel = angleDelta(facing, angleOf(dx, dz));
    return d < 0.6 || (rel > lo - 0.35 && rel < hi + 0.35);
  }

  // ---- What the hero does to all of it

  /** A blade meets plants. The angles are relative to where the hero looks. */
  strike(
    world: World,
    x: number,
    z: number,
    facing: number,
    reach: number,
    lo: number,
    hi: number,
    weight: AttackWeight,
    done: Set<number>,
  ): boolean {
    let any = false;
    const meets = (t: { x: number; z: number }, size: number, key: number): boolean => {
      if (done.has(key)) return false;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d > reach + size) return false;
      const rel = angleDelta(facing, angleOf(t.x - x, t.z - z));
      if (d > size + 0.3 && (rel < lo - 0.25 || rel > hi + 0.25)) return false;
      done.add(key);
      return true;
    };
    for (let i = this.seeds.length - 1; i >= 0; i--)
      if (meets(this.seeds[i], 0.45, -20_000 - this.seeds[i].id)) {
        this.crush(world, i);
        any = true;
      }
    for (const v of this.vines) {
      if (v.state === 'cut' || !meets(v, VINES.radius * 0.6, -30_000 - v.id)) continue;
      v.tough -= weight === 'light' ? 1 : 2;
      any = true;
      if (v.tough > 0) {
        world.emit({ type: 'vine', vine: v.id, x: v.x, z: v.z, phase: 'hurt', duration: 0 });
        continue;
      }
      v.state = 'cut';
      v.t = 0;
      world.emit({ type: 'vine', vine: v.id, x: v.x, z: v.z, phase: 'cut', duration: VINES.back });
    }
    for (const f of this.fences) {
      const key = -60_000 - f.id;
      if (f.state !== 'up' || done.has(key) || !this.meetsFence(f, x, z, facing, reach, lo, hi)) continue;
      done.add(key);
      any = true;
      f.tough -= weight === 'light' ? 1 : 3;
      if (f.tough > 0) this.tell(world, f, 'hurt');
      else this.lower(world, f, 'cut');
    }
    for (const m of this.puffs)
      if (m.state === 'ripe' && meets(m, 0.5, -40_000 - m.id)) {
        this.swell(world, m, PUFF.struck);
        any = true;
      }
    for (const c of this.dewcups)
      if (c.full && meets(c, 0.45, -50_000 - c.id)) {
        this.spring(world, c);
        any = true;
      }
    return any;
  }

  step(world: World, dt: number): void {
    this.taintIn -= dt;
    this.bogIn -= dt;
    for (const [id, t] of this.tainted) {
      if (t <= dt) this.tainted.delete(id);
      else this.tainted.set(id, t - dt);
    }
    this.stepWater(world, dt);
    this.stepPatches(world, dt);
    this.stepTosses(world, dt);
    this.stepSeeds(world, dt);
    this.stepFlowers(world, dt);
    for (const v of this.vines) this.stepVine(world, v, dt);
    for (const s of this.snappers) this.stepSnapper(world, s, dt);
    for (const m of this.puffs) this.stepPuff(world, m, dt);
    for (const c of this.dewcups) {
      if (c.full) continue;
      c.t -= dt;
      if (c.t > 0) continue;
      c.full = true;
      world.emit({ type: 'dewcup', cup: c.id, x: c.x, z: c.z, radius: 0, open: false });
    }
  }
}
