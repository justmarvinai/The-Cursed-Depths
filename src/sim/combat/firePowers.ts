import { POWERS } from '../../content/items/uniques.ts';
import type { AttackDef } from '../../content/weapons.ts';
import { angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { Player } from '../entities/player.ts';
import type { World } from '../world.ts';
import { TICK } from './hitSource.ts';

/** What the unique pieces of the Lava Chambers do. The numbers are in `POWERS`. */

/** The heavy attack opens the ground: a line of lava runs away from the hero. */
export function openGround(world: World, p: Player): void {
  const { count, first, step, radius, lasts, damage } = POWERS.fists;
  const [sin, cos] = [dirX(p.facing), dirZ(p.facing)];
  for (let i = 0; i < count; i++) {
    const far = first + i * step;
    const [x, z] = [p.x + sin * far, p.z + cos * far];
    if (world.field.distance(x, z) < 0.15) return;
    world.heat.kindle(world, x, z, { radius, lasts }, { pool: true, own: p.stats.hit * damage });
  }
}

/** Boots that leave fire behind. Returns the metres since the last flame. */
export function leaveAsh(world: World, p: Player, way: number): number {
  const { gap, radius, lasts, damage } = POWERS.ashwalkers;
  if (way < gap) return way;
  world.heat.kindle(world, p.x, p.z, { radius, lasts }, { own: p.stats.hit * damage });
  return 0;
}

/** More damage from equipment that depends on the moment. */
export function fervour(p: Player): number {
  const { powers } = p.stats;
  const crown = powers.has('crown-of-cinders') ? POWERS.crown.most * (1 - p.health / p.maxHealth) : 0;
  return (1 + crown) * (p.smelt > 0 ? 1 + POWERS.smelter.damage : 1);
}

/** The ring grows hot when gold touches it. */
export function touchGold(world: World, p: Player): void {
  if (!p.stats.powers.has('smelters-ring')) return;
  if (p.smelt <= 0) world.emit({ type: 'smelt', x: p.x, z: p.z });
  p.smelt = POWERS.smelter.lasts;
}

/** Embers stick to whoever is hit by the twins. The last blow of the combo sets all of them off. */
export function addEmber(world: World, p: Player, e: Enemy, a: AttackDef): void {
  const { most, lasts, damage, radius } = POWERS.twins;
  if (a.weight === 'light') {
    if (e.state !== 'dead') e.embers = Math.min(most, e.embers + 1);
    e.embersLeft = lasts;
    return;
  }
  const { embers } = e;
  if (embers <= 0) return;
  e.embers = 0;
  world.emit({ type: 'emberBurst', x: e.x, z: e.z, radius, count: embers });
  const amount = Math.max(1, Math.round(p.stats.hit * damage * embers));
  const count = world.enemies.length;
  for (let i = 0; i < count; i++) {
    const o = world.enemies[i];
    if (!o.targetable || Math.hypot(o.x - e.x, o.z - e.z) > radius + o.radius) continue;
    o.takeHit(
      world,
      amount,
      false,
      TICK,
      o === e ? e.hitAngle : angleOf(o.x - e.x, o.z - e.z),
      'status',
      'fire',
    );
  }
}

/** Whoever stands still grows a crust. Walking breaks it. */
export function growSlag(world: World, p: Player, dt: number): void {
  if (!p.stats.powers.has('slag-greaves')) {
    p.slag = 0;
    return;
  }
  const { grows, breaks, still } = POWERS.slag;
  const before = p.slag;
  const stands = p.state !== 'dash' && Math.hypot(p.vx, p.vz) < still;
  p.slag = clamp(p.slag + (stands ? dt / grows : -dt / breaks), 0, 1);
  if (before < 1 && p.slag >= 1) world.emit({ type: 'slag', x: p.x, z: p.z, up: true });
  else if (before >= 1 && p.slag < 1) world.emit({ type: 'slag', x: p.x, z: p.z, up: false });
}

/** The heavy attack waits as long as the button is held. Returns true while it does. */
export function chargeUp(world: World, p: Player, held: boolean, dt: number): boolean {
  const { attack: a } = p;
  const { time, keeps, from } = POWERS.furnace;
  if (!held || a?.weight !== 'heavy' || !p.stats.powers.has('furnace-blade')) return false;
  if (p.t < a.windup * from || p.t >= a.windup || p.charge >= 1 + keeps / time) return false;
  const before = Math.floor(Math.min(1, p.charge) * 3);
  p.charge += dt / time;
  const now = Math.floor(Math.min(1, p.charge) * 3);
  if (now > before) world.emit({ type: 'charge', x: p.x, z: p.z, step: now });
  return true;
}
/** How much harder the blow is that has waited for so long. */
export const force = (p: Player, a: AttackDef): number =>
  a.weight === 'heavy' ? 1 + (POWERS.furnace.most - 1) * Math.min(1, p.charge) : 1;
