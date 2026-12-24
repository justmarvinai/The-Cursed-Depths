import { PLAYER } from '../../content/balance.ts';
import type { Item } from '../../content/items/types.ts';
import { POWERS } from '../../content/items/uniques.ts';
import type { AttackDef } from '../../content/weapons.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { Player } from '../entities/player.ts';
import type { World } from '../world.ts';
import { hitEnemy } from './playerHit.ts';

/** What the unique pieces of the tomb do. The numbers are in `POWERS`. */

const TOUCH = { weight: 'light', poise: 6, knockback: 2, guardBreak: false } as const;
/** Metres between two looks at the ground during a teleport. */
const STRIDE = 0.2;

/** Somewhere below the steel there is a second blade. */
export function secondBlade(world: World, p: Player, e: Enemy, angle: number): void {
  const { chance, damage } = POWERS.shadowBlade;
  if (e.state === 'dead' || !world.combatRng.chance(chance)) return;
  world.emit({ type: 'secondBlade', enemy: e.id, x: e.x, z: e.z, angle });
  e.takeHit(world, Math.max(1, Math.round(p.stats.hit * damage)), false, TOUCH, angle, 'status', 'shadow');
}

/** The spade has heard enough. Neither those with a name nor anybody who rules a layer can be interrupted like that. */
export function lastWord(world: World, p: Player, e: Enemy, a: AttackDef, angle: number): void {
  const { below, heals } = POWERS.lastWord;
  if (e.state === 'dead' || e.def.role === 'boss' || e.elite || e.health >= e.maxHealth * below) return;
  world.emit({ type: 'interred', x: e.x, z: e.z, size: e.radius });
  e.takeHit(world, Math.ceil(e.health) + 1, false, a, angle, 'status');
  p.heal(world, heals);
}

/** Metres between a point and the way from a to b. */
function besides(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const [dx, dz] = [bx - ax, bz - az];
  const u = clamp(((x - ax) * dx + (z - az) * dz) / Math.max(1e-6, dx * dx + dz * dz), 0, 1);
  return Math.hypot(ax + dx * u - x, az + dz * u - z);
}

/** Here, and then there. Walls hold the hero, everybody else does not. Never ends above nothing. */
export function blink(world: World, p: Player): void {
  const { distance, more, reach, damage } = POWERS.hollow;
  const { field } = world;
  const from = { x: p.x, z: p.z };
  const firm = { x: p.x, z: p.z };
  for (let far = STRIDE; far <= distance + more + 1e-6; far += STRIDE) {
    const { x, z } = p;
    field.move(p, p.dashX * STRIDE, p.dashZ * STRIDE, PLAYER.radius);
    const good = field.dry(p.x, p.z) > PLAYER.radius * 0.8;
    if (good) {
      firm.x = p.x;
      firm.z = p.z;
      if (far >= distance - 1e-6) break;
    }
    if (Math.hypot(p.x - x, p.z - z) < STRIDE * 0.1) break;
  }
  p.x = firm.x;
  p.z = firm.z;
  world.emit({ type: 'heroBlink', x: from.x, z: from.z, tx: p.x, tz: p.z });
  const count = world.enemies.length;
  const amount = Math.max(1, Math.round(p.stats.hit * damage));
  for (let i = 0; i < count; i++) {
    const e = world.enemies[i];
    if (!e.targetable || besides(e.x, e.z, from.x, from.z, p.x, p.z) > reach + e.radius) continue;
    e.takeHit(world, amount, false, TOUCH, angleOf(p.dashX, p.dashZ), 'status', 'shadow');
    e.status.add(world, e, 'shadow', 1, p.stats.hit / p.stats.weapon.baseDamage);
  }
}

/** A blow that will fall a second time. */
export interface Shadow {
  a: AttackDef;
  x: number;
  z: number;
  facing: number;
  left: number;
}

/** Every fifth blow stays in the air for a moment. */
export function countStroke(world: World, p: Player, a: AttackDef): void {
  const { every, wait } = POWERS.echo;
  if (!p.stats.powers.has('echo-ring') || ++p.strokes < every) return;
  p.strokes = 0;
  const { x, z, facing } = p;
  p.shadow = { a, x, z, facing, left: wait };
  world.emit({ type: 'shadowBlow', phase: 'stand', x, z, facing, attack: a.id, duration: wait });
}

export function stepShadow(world: World, p: Player, dt: number): void {
  const s = p.shadow;
  if (!s) return;
  s.left -= dt;
  if (s.left > 0) return;
  p.shadow = null;
  const { a, x, z, facing } = s;
  const { damage } = POWERS.echo;
  world.emit({ type: 'shadowBlow', phase: 'strike', x, z, facing, attack: a.id, duration: 0 });
  if (a.throws) {
    world.blows.throwBlades(world, a, x, z, facing);
    return;
  }
  const whole = a.whirl !== undefined;
  const lo = whole ? -Math.PI : Math.min(a.sweepFrom, a.sweepTo);
  const hi = whole ? Math.PI : Math.max(a.sweepFrom, a.sweepTo);
  const done = new Set<number>();
  const count = world.enemies.length;
  for (let i = 0; i < count; i++) {
    const e = world.enemies[i];
    const d = Math.hypot(e.x - x, e.z - z);
    if (!e.targetable || d > a.reach + e.radius) continue;
    const angle = angleOf(e.x - x, e.z - z);
    const rel = angleDelta(facing, angle);
    const margin = d < 0.9 ? Math.PI : Math.asin(clamp(e.radius / d, 0, 1)) + 0.1;
    if (rel < lo - margin || rel > hi + margin) continue;
    done.add(e.id);
    hitEnemy(world, e, a, d > 0.05 ? angle : facing, damage * (whole ? POWERS.echo.whirl : 1));
  }
  if (a.impact) {
    const { ahead, radius, damage: shake } = a.impact;
    world.blows.quake(a, x + dirX(facing) * ahead, z + dirZ(facing) * ahead, radius, shake * damage, 0, done);
  }
}

/** The blow that would have been the last one. Returns true if a small flame has taken it. */
export function graceHolds(world: World, p: Player): boolean {
  if (!p.grace || !p.stats.powers.has('lanternbearers-grace')) return false;
  const { radius, dazed, slow } = POWERS.grace;
  p.grace = false;
  world.emit({ type: 'grace', x: p.x, z: p.z, radius });
  world.slowDown(slow);
  for (const e of world.enemies)
    if (e.targetable && e.def.role !== 'boss' && Math.hypot(e.x - p.x, e.z - p.z) < radius + e.radius)
      e.daze(world, dazed);
  return true;
}

export const isPick = (item: Item | null): item is Item => item?.unique === 'gravediggers-pick';

/** The pick remembers every group that has been put to rest while somebody carried it. */
export function countGraves(world: World): void {
  const p = world.player;
  const { weapon } = p.gear.worn;
  let any = false;
  for (const item of [weapon, ...p.gear.bag])
    if (isPick(item)) {
      item.packs = Math.min(POWERS.pick.most, (item.packs ?? 0) + 1);
      any ||= item === weapon;
    }
  if (!any || !weapon) return;
  p.refresh();
  world.emit({ type: 'pickGrows', x: p.x, z: p.z, packs: weapon.packs ?? 0 });
}
