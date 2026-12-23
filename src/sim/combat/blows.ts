import { POWERS } from '../../content/items/uniques.ts';
import type { AttackDef } from '../../content/weapons.ts';
import { angleDelta, angleOf, dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../world.ts';
import { hitEnemy } from './playerHit.ts';

/** The ground shakes in a circle, now or in a moment. */
interface Quake {
  attack: AttackDef;
  x: number;
  z: number;
  radius: number;
  share: number;
  wait: number;
  /** These are not hit. A row of ice notes here whom it has already hit. */
  spared: Set<number> | null;
  ice: boolean;
}

/** A blade that left the hand. */
export interface Thrown {
  id: number;
  attack: AttackDef;
  x: number;
  z: number;
  px: number;
  pz: number;
  angle: number;
  left: number;
  hit: Set<number>;
  /** Half of its width. */
  half: number;
  /** Only air. It does not come back. */
  wind: boolean;
}

/** Attacks of the player that go on without them. */
export class Blows {
  readonly thrown: Thrown[] = [];
  private readonly quakes: Quake[] = [];
  private nextId = 1;

  quake(
    attack: AttackDef,
    x: number,
    z: number,
    radius: number,
    share: number,
    wait: number,
    spared: Set<number> | null = null,
    ice = false,
  ): void {
    this.quakes.push({ attack, x, z, radius, share, wait, spared, ice });
  }

  throwBlades(world: World, attack: AttackDef, x: number, z: number, facing: number): void {
    const t = attack.throws;
    if (!t) return;
    for (let i = 0; i < t.count; i++) {
      const angle = facing + (i - (t.count - 1) / 2) * t.spread;
      const from = { x: x + dirX(angle) * 0.6, z: z + dirZ(angle) * 0.6 };
      const id = this.nextId++;
      this.thrown.push({
        id,
        attack,
        ...from,
        px: from.x,
        pz: from.z,
        angle,
        left: t.range,
        hit: new Set(),
        half: 0.3,
        wind: false,
      });
      world.emit({ type: 'throwBlade', blade: id, ...from, angle });
    }
  }

  /** A blade of wind. It goes through everybody who does not block it. */
  sendWind(world: World, a: AttackDef, x: number, z: number, angle: number): void {
    const { damage, range, speed, half } = POWERS.gale;
    // Whatever threw it, the wind itself is light.
    const attack: AttackDef = {
      ...a,
      id: 'windBlade',
      weight: 'light',
      damage,
      guardBreak: false,
      throws: { count: 1, spread: 0, range, speed },
    };
    const from = { x: x + dirX(angle) * 0.7, z: z + dirZ(angle) * 0.7 };
    const id = this.nextId++;
    this.thrown.push({
      id,
      attack,
      ...from,
      px: from.x,
      pz: from.z,
      angle,
      left: range,
      hit: new Set(),
      half,
      wind: true,
    });
    world.emit({ type: 'windBlade', blade: id, ...from, angle });
  }

  step(world: World, dt: number): void {
    for (let i = this.quakes.length - 1; i >= 0; i--) {
      const q = this.quakes[i];
      q.wait -= dt;
      if (q.wait > 0) continue;
      this.quakes.splice(i, 1);
      this.shake(world, q);
    }
    for (let i = this.thrown.length - 1; i >= 0; i--) {
      if (this.fly(world, this.thrown[i], dt)) continue;
      const [t] = this.thrown.splice(i, 1);
      if (t.wind) world.emit({ type: 'windBladeGone', blade: t.id, x: t.x, z: t.z, angle: t.angle });
      else world.emit({ type: 'bladeGone', blade: t.id, x: t.x, z: t.z });
    }
  }

  private shake(world: World, q: Quake): void {
    const heavy = q.attack.weight === 'heavy';
    world.emit({ type: 'quake', x: q.x, z: q.z, radius: q.radius, heavy, ice: q.ice });
    // Enemies that appear while others die are not part of this shock.
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || e.def.flying || q.spared?.has(e.id)) continue;
      const d = Math.hypot(e.x - q.x, e.z - q.z);
      if (d > q.radius + e.radius * 0.5) continue;
      const angle = d > 0.05 ? angleOf(e.x - q.x, e.z - q.z) : e.facing;
      const landed = hitEnemy(world, e, q.attack, angle, q.share);
      if (!q.ice) continue;
      q.spared?.add(e.id);
      if (landed) e.status.add(world, e, 'frost');
    }
    if (heavy) world.realm?.blast(world, q.x, q.z, q.radius);
  }

  /** Returns false when the blade is gone. */
  private fly(world: World, t: Thrown, dt: number): boolean {
    t.px = t.x;
    t.pz = t.z;
    const d = Math.min(t.left, (t.attack.throws?.speed ?? 0) * dt);
    t.left -= d;
    const wall = world.field.move(t, dirX(t.angle) * d, dirZ(t.angle) * d, 0.12, true);
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e.targetable || t.hit.has(e.id)) continue;
      const [dx, dz] = [e.x - t.x, e.z - t.z];
      const across = Math.abs(dx * dirZ(t.angle) - dz * dirX(t.angle));
      const along = Math.abs(dx * dirX(t.angle) + dz * dirZ(t.angle));
      // A dagger is a point, the wind is as wide as a gate.
      if (Math.hypot(Math.max(0, across - t.half + 0.3), along) > e.radius + 0.3) continue;
      t.hit.add(e.id);
      // A blade that hits from the side still pushes away from the thrower.
      const side = angleDelta(t.angle, angleOf(e.x - t.x, e.z - t.z));
      if (!hitEnemy(world, e, t.attack, t.angle + side * 0.2)) return false;
    }
    return !wall && t.left > 0.001;
  }

  clear(): void {
    this.quakes.length = 0;
    this.thrown.length = 0;
  }
}
