import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import { CRACK_LINE } from '../../content/hazards.ts';
import { angleOf, dirX, dirZ } from '../../shared/math.ts';
import { explode } from '../combat/blast.ts';
import { Bombs } from '../combat/bombs.ts';
import { TICK } from '../combat/hitSource.ts';
import type { World } from '../world.ts';
import type { Enemy } from './enemy.ts';

/** The spot an enemy wants to jump to: a little ahead of the player, never further than it can jump. */
export function aimJump(world: World, e: Enemy, a: EnemyAttack, out: { x: number; z: number }): void {
  const p = world.player;
  let x = p.x + p.vx * 0.3 - e.x;
  let z = p.z + p.vz * 0.3 - e.z;
  const d = Math.hypot(x, z);
  if (d > a.lunge) {
    x *= a.lunge / d;
    z *= a.lunge / d;
  }
  out.x = e.x + x;
  out.z = e.z + z;
  world.field.resolve(out, e.radius);
}

/** Can this attack reach the player at all from here? */
export function wayIsFree(world: World, e: Enemy, a: EnemyAttack): boolean {
  const p = world.player;
  if (a.kind === 'rush') return world.field.lineClear(e.x, e.z, p.x, p.z, e.radius);
  if (a.kind === 'pounce' || a.kind === 'crack') return world.field.lineClear(e.x, e.z, p.x, p.z, 0.1);
  return true;
}

/** The warning is over. Things that leave the body happen now. */
export function strikeNow(world: World, e: Enemy, a: EnemyAttack): void {
  switch (a.kind) {
    case 'throw': {
      const at = Bombs.aim(world, e.x, e.z, a.range);
      world.bombs.throwAt(world, e.x, e.z, at.x, at.z);
      break;
    }
    case 'crack':
      world.shocks.send(world, e.x, e.z, e.facing, e.damage * a.damage, CRACK_LINE);
      break;
    case 'detonate':
      explode(world, 'dynamite', e.x, e.z);
      // Its own bundle, so nothing is left to lie around.
      e.spent = true;
      e.takeHit(world, e.maxHealth * 4, false, TICK, e.facing, 'hazard');
      break;
  }
}

/** One step through the air. Comes down on the marked spot, whatever stands in between. */
export function stepJump(world: World, e: Enemy, a: EnemyAttack, dt: number): void {
  const left = Math.max(dt, a.active - e.t + dt);
  e.x += ((e.goal.x - e.x) / left) * dt;
  e.z += ((e.goal.z - e.z) / left) * dt;
  if (e.t < a.active) return;
  e.x = e.goal.x;
  e.z = e.goal.z;
  world.field.resolve(e, e.radius);
  const radius = a.reach * e.size;
  world.emit({ type: 'land', enemy: e.id, kind: e.def.kind, x: e.x, z: e.z, facing: e.facing, radius });
  const p = world.player;
  const d = Math.hypot(p.x - e.x, p.z - e.z);
  if (d < radius + PLAYER.radius * 0.7)
    p.takeHit(world, e.damage * a.damage, d > 0.05 ? angleOf(p.x - e.x, p.z - e.z) : e.facing, a.heavy, {
      ...(a.element && { element: a.element }),
    });
}

/** Ran into something hard. */
export function crash(world: World, e: Enemy, seconds: number): void {
  world.emit({
    type: 'wallSlam',
    enemy: e.id,
    kind: e.def.kind,
    x: e.x + dirX(e.facing) * 0.2,
    z: e.z + dirZ(e.facing) * 0.2,
    angle: e.facing,
  });
  e.daze(world, seconds);
}
