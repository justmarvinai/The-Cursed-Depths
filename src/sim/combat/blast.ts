import { enemyDamageScale, enemyHealthScale, PLAYER } from '../../content/balance.ts';
import { BLAST } from '../../content/hazards.ts';
import { angleOf, lerp } from '../../shared/math.ts';
import type { BlastKind } from '../core/events.ts';
import type { World } from '../world.ts';
import { hazardHit } from './hitSource.ts';

/** Hurts everyone in the circle, friend or foe, and lights other explosives. */
export function explode(
  world: World,
  kind: BlastKind,
  x: number,
  z: number,
  /** `own` is a charge of the player: exact damage, and nobody else is hurt. */
  options: { enemyDamage?: number; sparePlayer?: boolean; own?: number } = {},
): void {
  const b = BLAST[kind];
  const own = options.own !== undefined;
  world.emit({ type: 'blast', kind, x, z, radius: b.radius, own });
  const share = (d: number): number => lerp(1, BLAST.rim, Math.min(1, d / b.radius));

  const p = world.player;
  const pd = Math.hypot(p.x - x, p.z - z);
  if (!options.sparePlayer && !own && pd < b.radius + PLAYER.radius * 0.4) {
    const angle = pd > 0.05 ? angleOf(p.x - x, p.z - z) : p.facing + Math.PI;
    const amount = b.player * share(pd) * enemyDamageScale(world.layer, world.floor);
    p.takeHit(world, amount, angle, true, {
      element: kind === 'charge' ? 'shadow' : 'fire',
      blast: true,
      burn: kind === 'magma',
    });
  }

  const source = hazardHit(b.knockback);
  const strength =
    options.own ?? b.enemy * (options.enemyDamage ?? 1) * enemyHealthScale(world.layer, world.floor);
  // A dying enemy can add new ones to the list. Those are not part of this explosion.
  const count = world.enemies.length;
  for (let i = 0; i < count; i++) {
    const e = world.enemies[i];
    if (!e.targetable) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d > b.radius + e.radius * 0.5) continue;
    const angle = d > 0.05 ? angleOf(e.x - x, e.z - z) : e.facing;
    if (kind !== 'charge') e.status.add(world, e, 'fire');
    e.takeHit(world, Math.round(strength * share(d)), false, source, angle, 'hazard');
  }
  world.hazards.light(world, x, z, b.radius);
  if (kind !== 'charge') world.realm?.blast(world, x, z, b.radius);
  world.bombs.shake(x, z, b.radius);
}
