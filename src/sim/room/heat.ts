import { enemyDamageScale, enemyHealthScale, PLAYER } from '../../content/balance.ts';
import { FIRE, GEYSER, JET, LAVA, LUMP, RAISE, SLAB } from '../../content/fire.ts';
import { POWERS } from '../../content/items/uniques.ts';
import type { GameMap } from '../../content/map.ts';
import { angleOf, dirX, dirZ } from '../../shared/math.ts';
import { hazardHit, TICK } from '../combat/hitSource.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';
import { Tide } from './tide.ts';

/** Ground that burns. */
export interface Fire {
  id: number;
  x: number;
  z: number;
  radius: number;
  age: number;
  left: number;
  /** Molten rock instead of flames. */
  pool: boolean;
  /** Made by the hero: hurts only enemies, and this much with every touch. */
  own: number | null;
}

export interface Jet {
  id: number;
  x: number;
  z: number;
  angle: number;
  /** When it is its turn, as a share of the common clock. */
  beat: number;
  state: 'rest' | 'warn' | 'blow';
}

export interface Geyser {
  id: number;
  x: number;
  z: number;
  state: 'rest' | 'warn' | 'blow';
  t: number;
  readonly struck: Set<number>;
}

/** Basalt on the lava. `gone` until it comes up again. */
export interface Slab {
  id: number;
  x: number;
  z: number;
  state: 'whole' | 'cracks' | 'gone';
  t: number;
}

/** A piece of lava on its way through the air. */
export interface Lump {
  id: number;
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  wait: number;
  damage: number;
  burn: boolean;
}

/** What is left of somebody who can still be called back. */
export interface Ashes {
  kind: Enemy['def']['kind'];
  x: number;
  z: number;
  floor: number;
  home: Enemy['home'];
  /** Seconds since the death. */
  t: number;
}

const HERO = -1;
/** Traps further away than this rest. */
const HEARD = 21;

/** Everything hot that is not alive: lava, burning ground, flames out of walls and floors, and floating basalt. */
export class Heat {
  readonly fires: Fire[] = [];
  readonly jets: Jet[];
  readonly geysers: Geyser[];
  readonly slabs: Slab[];
  readonly lumps: Lump[] = [];
  readonly ashes: Ashes[] = [];
  /** Floods and walls of fire in the hall of the Colossus. */
  readonly tide = new Tide();
  /** The clock of all jets, in seconds. */
  clock = 0;
  private nextId = 1;
  /** Seconds until lava and burning ground can hurt the hero again. */
  private lavaIn = 0;
  private fireIn = 0;
  private jetIn = 0;
  /** The same for everybody else, by number. */
  private readonly singed = new Map<number, number>();

  constructor(map: GameMap) {
    this.jets = (map.traps?.jets ?? []).map(([x, z, turn, beat = 0], id) => ({
      id,
      x,
      z,
      angle: (turn * Math.PI) / 180,
      beat,
      state: 'rest',
    }));
    this.geysers = (map.traps?.geysers ?? []).map(([x, z], id) => ({
      id,
      x,
      z,
      state: 'rest',
      // Never all at once.
      t: 0.6 + ((id * 1.13) % 3.2),
      struck: new Set(),
    }));
    this.slabs = (map.traps?.slabs ?? []).map(([x, z], id) => ({ id, x, z, state: 'whole', t: 0 }));
  }

  clear(): void {
    this.fires.length = this.lumps.length = this.ashes.length = 0;
    this.singed.clear();
    this.tide.clear();
    this.lavaIn = this.fireIn = this.jetIn = 0;
    for (const s of this.slabs) s.state = 'whole';
  }

  /** The basalt below this point, if it still carries. */
  slabAt(x: number, z: number): Slab | null {
    for (const s of this.slabs)
      if (s.state !== 'gone' && Math.hypot(x - s.x, z - s.z) < SLAB.carries) return s;
    return null;
  }

  /** Does whoever stands here stand in lava? */
  molten(world: World, x: number, z: number): boolean {
    if (this.tide.covers(x, z)) return true;
    return world.field.lavaDistance(x, z) > LAVA.rim && !this.slabAt(x, z);
  }

  /** The ground begins to burn. */
  kindle(
    world: World,
    x: number,
    z: number,
    shape: { radius: number; lasts: number },
    options: { pool?: boolean; own?: number } = {},
  ): void {
    if (world.field.wallDistance(x, z) < 0.1) return;
    if (this.fires.length >= FIRE.most) this.fires.shift();
    const f: Fire = {
      id: this.nextId++,
      x,
      z,
      radius: shape.radius,
      age: 0,
      left: shape.lasts,
      pool: options.pool ?? false,
      own: options.own ?? null,
    };
    this.fires.push(f);
    world.emit({
      type: 'fire',
      fire: f.id,
      x,
      z,
      radius: f.radius,
      duration: shape.lasts,
      pool: f.pool,
      own: f.own !== null,
    });
  }

  /** Is this point on ground that burns the hero? */
  burning(x: number, z: number, margin = 0): boolean {
    for (const f of this.fires)
      if (f.own === null && f.age > FIRE.grows && Math.hypot(x - f.x, z - f.z) < f.radius + margin)
        return true;
    return false;
  }

  /** Somebody throws a piece of lava. */
  hurl(
    world: World,
    fromX: number,
    fromZ: number,
    x: number,
    z: number,
    damage: number,
    burn: boolean,
  ): void {
    const l: Lump = { id: this.nextId++, x, z, fromX, fromZ, wait: LUMP.flight, damage, burn };
    this.lumps.push(l);
    world.emit({ type: 'lump', lump: l.id, x, z, fromX, fromZ, radius: LUMP.radius, duration: LUMP.flight });
  }

  step(world: World, dt: number): void {
    this.lavaIn -= dt;
    this.fireIn -= dt;
    this.jetIn -= dt;
    for (const [id, t] of this.singed) {
      if (t <= dt) this.singed.delete(id);
      else this.singed.set(id, t - dt);
    }
    this.tide.step(world, dt);
    this.stepSlabs(world, dt);
    this.stepLava(world);
    this.stepFires(world, dt);
    this.stepLumps(world, dt);
    this.stepJets(world, dt);
    for (const g of this.geysers) this.stepGeyser(world, g, dt);
    for (let i = this.ashes.length - 1; i >= 0; i--) {
      this.ashes[i].t += dt;
      if (this.ashes[i].t > RAISE.within) this.ashes.splice(i, 1);
    }
  }

  private stepLava(world: World): void {
    if (!world.field.lava) return;
    const p = world.player;
    if (p.state !== 'dead' && p.state !== 'dash' && this.lavaIn <= 0 && this.molten(world, p.x, p.z)) {
      this.lavaIn = LAVA.every;
      world.emit({ type: 'lavaHiss', x: p.x, z: p.z, enemy: 0 });
      p.scorch(world, LAVA.player, 'lava');
      p.blaze.ignite(world);
    }
  }

  private stepSlabs(world: World, dt: number): void {
    const p = world.player;
    for (const s of this.slabs) {
      s.t += dt;
      if (s.state === 'gone') {
        if (s.t < SLAB.back) continue;
        s.state = 'whole';
        world.emit({ type: 'slab', slab: s.id, x: s.x, z: s.z, phase: 'rise' });
      } else if (s.state === 'cracks') {
        if (s.t < SLAB.holds) continue;
        s.state = 'gone';
        s.t = 0;
        world.emit({ type: 'slab', slab: s.id, x: s.x, z: s.z, phase: 'sink' });
      } else if (
        p.state !== 'dead' &&
        p.state !== 'dash' &&
        Math.hypot(p.x - s.x, p.z - s.z) < SLAB.carries
      ) {
        s.state = 'cracks';
        s.t = 0;
        world.emit({ type: 'slab', slab: s.id, x: s.x, z: s.z, phase: 'crack' });
      }
    }
  }

  private stepFires(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.age += dt;
      f.left -= dt;
      if (f.left <= 0) {
        this.fires.splice(i, 1);
        continue;
      }
      if (f.own === null || f.age < FIRE.grows) continue;
      const count = world.enemies.length;
      for (let k = 0; k < count; k++) {
        const e = world.enemies[k];
        if (!e.targetable || e.def.flying || this.singed.has(e.id)) continue;
        if (Math.hypot(e.x - f.x, e.z - f.z) > f.radius + e.radius * 0.6) continue;
        this.singed.set(e.id, FIRE.every);
        e.status.add(world, e, 'fire', 1, p.stats.hit / p.stats.weapon.baseDamage);
        e.takeHit(world, Math.round(f.own), false, TICK, e.hitAngle, 'status', 'fire');
      }
    }
    if (this.fireIn > 0 || p.state === 'dead' || p.state === 'dash') return;
    if (!this.burning(p.x, p.z, PLAYER.radius * 0.3)) return;
    this.fireIn = FIRE.every;
    if (p.stats.powers.has('salamander-hide')) {
      p.heal(world, p.maxHealth * POWERS.hide.heal);
      return;
    }
    p.scorch(world, FIRE.player, 'fire');
    p.blaze.ignite(world);
  }

  private stepLumps(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.lumps.length - 1; i >= 0; i--) {
      const l = this.lumps[i];
      l.wait -= dt;
      if (l.wait > 0) continue;
      this.lumps.splice(i, 1);
      world.emit({ type: 'lumpLands', lump: l.id, x: l.x, z: l.z, radius: LUMP.radius });
      this.kindle(world, l.x, l.z, LUMP.pool, { pool: true });
      const d = Math.hypot(p.x - l.x, p.z - l.z);
      if (d < LUMP.radius + PLAYER.radius * 0.4)
        p.takeHit(world, l.damage, d > 0.05 ? angleOf(p.x - l.x, p.z - l.z) : p.facing, false, {
          element: 'fire',
          burn: l.burn,
        });
    }
  }

  // ---- Flames out of the walls

  /** Is this point where the flames run? */
  inJet(j: Jet, x: number, z: number, margin: number): boolean {
    const dx = x - j.x;
    const dz = z - j.z;
    const along = dx * dirX(j.angle) + dz * dirZ(j.angle);
    const side = Math.abs(dx * dirZ(j.angle) - dz * dirX(j.angle));
    return along > -0.3 && along < JET.length && side < JET.half * (0.6 + along / JET.length / 2) + margin;
  }

  private stepJets(world: World, dt: number): void {
    if (this.jets.length === 0) return;
    this.clock += dt;
    const p = world.player;
    for (const j of this.jets) {
      if (Math.abs(p.x - j.x) > HEARD || Math.abs(p.z - j.z) > HEARD) {
        j.state = 'rest';
        continue;
      }
      const t = (this.clock / JET.period + j.beat) % 1;
      const now = t * JET.period;
      const state = now < JET.warn ? 'warn' : now < JET.warn + JET.blow ? 'blow' : 'rest';
      if (state !== j.state) {
        j.state = state;
        if (state !== 'rest')
          world.emit({
            type: 'jet',
            jet: j.id,
            x: j.x,
            z: j.z,
            angle: j.angle,
            phase: state,
            duration: JET[state],
          });
      }
      // The first moment belongs to those who are just leaving.
      if (state !== 'blow' || now < JET.warn + 0.06) continue;
      if (this.jetIn <= 0 && p.state !== 'dead' && this.inJet(j, p.x, p.z, PLAYER.radius * 0.4)) {
        const amount = JET.player * enemyDamageScale(world.layer, world.floor);
        if (p.takeHit(world, amount, j.angle, false, { element: 'fire', burn: true })) this.jetIn = JET.every;
      }
      this.singe(
        world,
        (e) => this.inJet(j, e.x, e.z, 0),
        JET,
        () => j.angle,
      );
    }
  }

  /** Everybody who is not made of fire burns as well. */
  private singe(
    world: World,
    there: (e: Enemy) => boolean,
    { enemy, knockback }: { enemy: number; knockback: number },
    angle: (e: Enemy) => number,
    struck?: Set<number>,
  ): void {
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (e.def.hot || !e.targetable || this.singed.has(e.id) || struck?.has(e.id) || !there(e)) continue;
      struck?.add(e.id);
      this.singed.set(e.id, JET.every);
      const amount = Math.round(enemy * enemyHealthScale(world.layer, world.floor));
      e.takeHit(world, amount, false, hazardHit(knockback), angle(e), 'hazard', 'fire');
    }
  }

  // ---- Holes that spit lava

  private stepGeyser(world: World, g: Geyser, dt: number): void {
    const p = world.player;
    if (Math.abs(p.x - g.x) > HEARD || Math.abs(p.z - g.z) > HEARD) return;
    g.t -= dt;
    if (g.t <= 0) {
      if (g.state === 'blow') {
        this.kindle(world, g.x, g.z, GEYSER.fire);
        g.state = 'rest';
        g.t = world.trapRng.range(GEYSER.rest[0], GEYSER.rest[1]);
        return;
      }
      g.state = g.state === 'rest' ? 'warn' : 'blow';
      g.t = GEYSER[g.state];
      g.struck.clear();
      world.emit({
        type: 'geyser',
        geyser: g.id,
        x: g.x,
        z: g.z,
        radius: GEYSER.radius,
        phase: g.state,
        duration: g.t,
      });
    }
    if (g.state !== 'blow') return;
    const d = Math.hypot(p.x - g.x, p.z - g.z);
    if (!g.struck.has(HERO) && p.state !== 'dead' && d < GEYSER.radius + PLAYER.radius * 0.4) {
      g.struck.add(HERO);
      const angle = d > 0.05 ? angleOf(p.x - g.x, p.z - g.z) : p.facing + Math.PI;
      const amount = GEYSER.player * enemyDamageScale(world.layer, world.floor);
      p.takeHit(world, amount, angle, true, { element: 'fire', burn: true });
    }
    this.singe(
      world,
      (e) => Math.hypot(e.x - g.x, e.z - g.z) < GEYSER.radius + e.radius * 0.5,
      GEYSER,
      (e) => angleOf(e.x - g.x, e.z - g.z),
      g.struck,
    );
  }
}
