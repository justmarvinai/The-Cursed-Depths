import { WEB } from '../../content/frost.ts';
import { STATUS } from '../../content/hazards.ts';
import { POWERS } from '../../content/items/uniques.ts';
import type { AttackDef } from '../../content/weapons.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { Player } from '../entities/player.ts';
import type { World } from '../world.ts';

/** What the unique pieces of the caverns do on their own, step by step. The numbers are in `POWERS`. */

/** Heartbeat of the Winterheart, and ice that grows on the Colossus Plate. */
export function stepPowers(world: World, p: Player, dt: number): void {
  const { powers } = p.stats;
  if (powers.has('winterheart')) {
    p.heartIn = Math.max(0, p.heartIn - dt);
    if (p.heartIn <= 0 && nearest(world, p) < POWERS.heart.wakes) beat(world, p);
  }
  if (p.plateIn > 0) {
    p.plateIn = Math.max(0, p.plateIn - dt);
    if (p.plateIn === 0 && powers.has('colossus-plate')) world.emit({ type: 'plateGrows', x: p.x, z: p.z });
  }
}

const nearest = (world: World, p: Player): number => {
  let best = Number.POSITIVE_INFINITY;
  for (const e of world.enemies)
    if (e.targetable) best = Math.min(best, Math.hypot(e.x - p.x, e.z - p.z) - e.radius);
  return best;
};

function beat(world: World, p: Player): void {
  const { every, radius } = POWERS.heart;
  p.heartIn = every;
  world.emit({ type: 'heartbeat', x: p.x, z: p.z, radius });
  for (const e of world.enemies)
    if (e.targetable && Math.hypot(e.x - p.x, e.z - p.z) < radius + e.radius) {
      // A boss only shivers.
      if (e.def.role === 'boss') e.status.add(world, e, 'frost', POWERS.heart.boss);
      else e.status.freeze(world, e);
    }
}

/** A row of ice grows out of the ground in front of the spear. Rock stops it. */
export function sendIce(world: World, p: Player, a: AttackDef): void {
  const { count, first, step, wait, radius, damage } = POWERS.vigil;
  const [sin, cos] = [dirX(p.facing), dirZ(p.facing)];
  // Nobody is hit twice by the same row.
  const hit = new Set<number>();
  for (let i = 0; i < count; i++) {
    const far = first + i * step;
    const [x, z] = [p.x + sin * far, p.z + cos * far];
    if (world.field.distance(x, z) < 0.2) return;
    world.blows.quake(a, x, z, radius, damage, i * wait, hit, true);
  }
}

/** The last fire of the camp: burns everybody around, warms the hero. */
export function warm(world: World, p: Player): void {
  const { radius } = POWERS.ember;
  world.emit({ type: 'emberRing', x: p.x, z: p.z, radius });
  p.chill.clear();
  const power = p.stats.hit / p.stats.weapon.baseDamage;
  for (const e of world.enemies)
    if (e.targetable && Math.hypot(e.x - p.x, e.z - p.z) < radius + e.radius)
      e.status.add(world, e, 'fire', 1, power);
}

/** Frost clings to everybody whom the hero dashes past. */
export function brush(world: World, p: Player, done: Set<number>): void {
  for (const e of world.enemies)
    if (e.targetable && !done.has(e.id) && Math.hypot(e.x - p.x, e.z - p.z) < POWERS.silk.reach + e.radius) {
      done.add(e.id);
      e.status.add(world, e, 'frost', POWERS.silk.chill);
    }
}

export const diesCold = (e: Enemy): boolean => e.status.chillTime > 0 || e.status.frozen > 0;

/** Ground that holds the legs: 1 is free, less is slower. */
export const footing = (world: World, p: Player): number => {
  if (p.stats.powers.has('silkwalkers')) return 1;
  const mire = world.hazards.inMire(p.x, p.z) ? STATUS.mire.slow : 1;
  return Math.min(mire, world.cold.webbed(p.x, p.z) ? WEB.slow : 1);
};
