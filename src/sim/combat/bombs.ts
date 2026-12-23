import { PLAYER } from '../../content/balance.ts';
import { ELITE } from '../../content/elites.ts';
import { BLAST, DYNAMITE } from '../../content/hazards.ts';
import { POWERS } from '../../content/items/uniques.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../world.ts';
import { explode } from './blast.ts';

export interface Bomb {
  id: number;
  kind: 'dynamite' | 'charge';
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Height above the ground, only for drawing. */
  y: number;
  py: number;
  /** Seconds in the air so far, and in total. */
  t: number;
  flight: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  /** Seconds until it goes off, counted from landing. */
  fuse: number;
  /** Knocked back by the player: direction of flight and metres left. */
  returned: { angle: number; left: number } | null;
  /** Left behind by the player: this much damage, only for enemies. */
  own?: number;
}

/** Dynamite in the air and on the ground, and the charges some elites leave behind. */
export class Bombs {
  readonly list: Bomb[] = [];
  private nextId = 1;

  throwAt(world: World, x: number, z: number, toX: number, toZ: number): void {
    const b: Bomb = {
      id: this.nextId++,
      kind: 'dynamite',
      x,
      z,
      px: x,
      pz: z,
      y: 1.5,
      py: 1.5,
      t: 0,
      flight: DYNAMITE.flight,
      fromX: x,
      fromZ: z,
      toX,
      toZ,
      fuse: DYNAMITE.fuse,
      returned: null,
    };
    this.list.push(b);
    world.emit({
      type: 'bombThrown',
      bomb: b.id,
      x,
      z,
      toX,
      toZ,
      radius: BLAST.dynamite.radius,
      duration: DYNAMITE.flight + DYNAMITE.fuse,
    });
  }

  /** The bundle of a dead fuse rat stays behind. The player can knock it away like any other dynamite. */
  leave(world: World, x: number, z: number): void {
    const b = this.lay(x, z, DYNAMITE.left, 'dynamite');
    world.emit({
      type: 'bombThrown',
      bomb: b.id,
      x,
      z,
      toX: x,
      toZ: z,
      radius: BLAST.dynamite.radius,
      duration: DYNAMITE.left,
    });
  }

  /** An elite leaves a charge behind. */
  drop(world: World, x: number, z: number): void {
    this.charge(world, x, z, ELITE.volatile.fuse);
  }

  /** The player leaves a small one that only enemies have to fear. */
  plant(world: World, x: number, z: number): void {
    const at = { x, z };
    world.field.resolve(at, 0.2);
    this.charge(world, at.x, at.z, POWERS.powder.fuse, world.player.stats.hit * POWERS.powder.damage);
  }

  private charge(world: World, x: number, z: number, fuse: number, own?: number): void {
    const b = this.lay(x, z, fuse, 'charge', own);
    world.emit({
      type: 'chargeDropped',
      bomb: b.id,
      x,
      z,
      radius: BLAST.charge.radius,
      duration: fuse,
      own: own !== undefined,
    });
  }

  private lay(x: number, z: number, fuse: number, kind: Bomb['kind'], own?: number): Bomb {
    const b: Bomb = {
      id: this.nextId++,
      kind,
      x,
      z,
      px: x,
      pz: z,
      y: 0.12,
      py: 0.12,
      t: 0,
      flight: 0,
      fromX: x,
      fromZ: z,
      toX: x,
      toZ: z,
      fuse,
      returned: null,
      ...(own !== undefined && { own }),
    };
    this.list.push(b);
    return b;
  }

  /** An explosion next door makes everything that lies here go off almost at once. */
  shake(x: number, z: number, radius: number): void {
    for (const b of this.list)
      if (!b.returned && b.t >= b.flight && Math.hypot(b.x - x, b.z - z) < radius)
        b.fuse = Math.min(b.fuse, BLAST.chainDelay);
  }

  /** The player's blade meets dynamite: it flies back. Aims at an enemy close to that direction. */
  strike(world: World, x: number, z: number, facing: number, reach: number, lo: number, hi: number): boolean {
    let any = false;
    for (const b of this.list) {
      if (b.returned || b.kind !== 'dynamite' || (b.t < b.flight && b.y > 1.5)) continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d > reach + 0.35) continue;
      const rel = angleDelta(facing, angleOf(b.x - x, b.z - z));
      if (d > 0.7 && (rel < lo - 0.3 || rel > hi + 0.3)) continue;
      let angle = facing;
      let best = 0.8;
      for (const e of world.enemies) {
        if (!e.targetable) continue;
        const a = angleOf(e.x - b.x, e.z - b.z);
        const off =
          Math.abs(angleDelta(facing, a)) +
          Math.hypot(e.x - b.x, e.z - b.z) * 0.03 -
          (e.def.role === 'ranged' ? 0.2 : 0);
        if (off < best) {
          best = off;
          angle = a;
        }
      }
      b.returned = { angle, left: DYNAMITE.returned.range };
      b.y = 0.7;
      any = true;
      world.emit({ type: 'bombReturned', bomb: b.id, x: b.x, z: b.z, angle });
    }
    return any;
  }

  step(world: World, dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.px = b.x;
      b.pz = b.z;
      b.py = b.y;
      if (this.stepOne(world, b, dt)) continue;
      this.list.splice(i, 1);
      world.emit({ type: 'bombGone', bomb: b.id });
      explode(
        world,
        b.kind,
        b.x,
        b.z,
        b.own !== undefined
          ? { own: b.own }
          : b.returned
            ? { enemyDamage: DYNAMITE.returned.damage, sparePlayer: true }
            : {},
      );
    }
  }

  /** Returns false when it goes off. */
  private stepOne(world: World, b: Bomb, dt: number): boolean {
    if (b.returned) {
      const d = DYNAMITE.returned.speed * dt;
      b.returned.left -= d;
      const wall = world.field.move(b, dirX(b.returned.angle) * d, dirZ(b.returned.angle) * d, 0.15, true);
      if (wall || b.returned.left <= 0) return false;
      for (const e of world.enemies)
        if (e.targetable && Math.hypot(e.x - b.x, e.z - b.z) < e.radius + DYNAMITE.hitRadius) return false;
      return true;
    }
    b.t += dt;
    if (b.t < b.flight) {
      const p = clamp(b.t / b.flight, 0, 1);
      b.x = b.fromX + (b.toX - b.fromX) * p;
      b.z = b.fromZ + (b.toZ - b.fromZ) * p;
      b.y = 1.5 * (1 - p) + 0.12 * p + DYNAMITE.height * 4 * p * (1 - p) * 0.6;
      return true;
    }
    b.y = 0.12;
    b.fuse -= dt;
    return b.fuse > 0;
  }

  clear(): void {
    this.list.length = 0;
  }

  /** Where to throw so the player has to move. Leads a little, stays inside the room. */
  static aim(world: World, x: number, z: number, range: number): { x: number; z: number } {
    const p = world.player;
    const at = { x: p.x + p.vx * 0.45, z: p.z + p.vz * 0.45 };
    const d = Math.hypot(at.x - x, at.z - z);
    if (d > range) {
      at.x = x + ((at.x - x) / d) * range;
      at.z = z + ((at.z - z) / d) * range;
    }
    world.field.resolve(at, PLAYER.radius);
    return at;
  }
}
