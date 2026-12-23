import { HIT_STOP } from '../../content/balance.ts';
import { POWERS } from '../../content/items/uniques.ts';
import type { AttackDef } from '../../content/weapons.ts';
import { angleOf, clamp } from '../../shared/math.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { Player } from '../entities/player.ts';
import type { World } from '../world.ts';
import { hitEnemy } from './playerHit.ts';

/** What the unique pieces of the Enchanted Jungle do. The numbers are in `POWERS`. */

/** Heavy blows let roots grow around whoever they hit. */
export function rootDown(world: World, e: Enemy): void {
  const { holds, boss } = POWERS.root;
  if (e.state === 'dead') return;
  const seconds = e.def.role === 'boss' ? boss : holds;
  if (e.snared <= 0) world.emit({ type: 'snared', enemy: e.id, x: e.x, z: e.z, duration: seconds });
  e.snared = Math.max(e.snared, seconds);
}

/** Whoever does nothing loud for a moment fades from sight. */
export function fade(world: World, p: Player, dt: number): void {
  if (!p.stats.powers.has('whisper')) {
    p.hidden = p.quiet = 0;
    return;
  }
  const { after, fades } = POWERS.whisper;
  const loud = p.state === 'attack' || p.state === 'stagger' || p.state === 'dead';
  p.quiet = loud ? 0 : p.quiet + dt;
  const before = p.hidden;
  p.hidden = clamp(p.hidden + (p.quiet > after ? dt / fades : loud ? -1 : 0), 0, 1);
  if (before < 1 && p.hidden >= 1) world.emit({ type: 'faded', x: p.x, z: p.z });
}

/** Everybody who strikes the hero with their own hands hurts themselves. */
export function prick(world: World, p: Player, e: Enemy): void {
  const { damage, boss } = POWERS.thorns;
  const amount = Math.max(1, Math.round(p.stats.hit * (e.def.role === 'boss' ? boss : damage)));
  world.emit({ type: 'thorns', x: p.x, z: p.z, angle: angleOf(e.x - p.x, e.z - p.z) });
  e.takeHit(world, amount, false, THORN, angleOf(e.x - p.x, e.z - p.z), 'status', null);
}
const THORN = { weight: 'light', poise: 4, knockback: 1, guardBreak: false } as const;

/** Spores burst out of the hero and poison everybody around. */
export function burstSpores(world: World, p: Player): void {
  const { every, cloud, damage } = POWERS.spores;
  if (p.sporesIn > 0) return;
  p.sporesIn = every;
  world.wild.spill(world, 'cloud', p.x, p.z, cloud, p.stats.hit * damage);
}

/** The last turn of the hammers ends in thunder. */
export function thunder(world: World, p: Player, a: AttackDef): void {
  const { radius, damage, poise } = POWERS.thunder;
  world.emit({ type: 'thunder', x: p.x, z: p.z, radius });
  p.freeze = Math.max(p.freeze, HIT_STOP.finisher);
  const blow: AttackDef = { ...a, weight: 'heavy', damage, poise, knockback: 9, guardBreak: true };
  delete (blow as { whirl?: unknown }).whirl;
  const count = world.enemies.length;
  for (let i = 0; i < count; i++) {
    const e = world.enemies[i];
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (!e.targetable || d > radius + e.radius * 0.5) continue;
    hitEnemy(world, e, blow, d > 0.05 ? angleOf(e.x - p.x, e.z - p.z) : p.facing);
  }
}
