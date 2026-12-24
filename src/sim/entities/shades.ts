import { ELITE } from '../../content/elites.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import { isTomb } from '../../content/enemies.ts';
import { BOND, EVADE, PARRY, SHARD, SHARDS, STALK, VOID, WISP } from '../../content/tomb.ts';
import { angleOf, clamp, dirX, dirZ, turnTowards } from '../../shared/math.ts';
import { TICK } from '../combat/hitSource.ts';
import type { World } from '../world.ts';
import type { Enemy } from './enemy.ts';
import { skipAside } from './moves.ts';

/** What only the people of the tomb can do. */

const bondable = (e: Enemy, o: Enemy): boolean =>
  o !== e &&
  o.engaged &&
  o.state !== 'spawn' &&
  !o.bond &&
  o.def.role !== 'support' &&
  o.def.role !== 'boss' &&
  o.def.role !== 'swarm' &&
  Math.hypot(o.x - e.x, o.z - e.z) < BOND.reach;

/** The two who are worth most, or nobody. */
function pair(world: World, e: Enemy): readonly [Enemy, Enemy] | null {
  let a: Enemy | null = null;
  let b: Enemy | null = null;
  for (const o of world.enemies) {
    if (!bondable(e, o)) continue;
    if (!a || o.maxHealth > a.maxHealth) [a, b] = [o, a];
    else if (!b || o.maxHealth > b.maxHealth) b = o;
  }
  return a && b ? [a, b] : null;
}

/** What it wants to do next. `undefined` for everybody this file knows nothing about. */
export function pickShade(world: World, e: Enemy, dist: number): EnemyAttack | null | undefined {
  const list = e.def.attacks;
  switch (e.def.kind) {
    case 'delver':
      return dist > 2.8 ? list[1] : world.aiRng.chance(0.2) ? list[1] : list[0];
    case 'shade':
      // In the light it is a body like any other, and has to wait until the hero comes to it.
      return dist > (list[0].from ?? 0) ? (world.gloom.lit(e.x, e.z) ? null : list[0]) : list[1];
    case 'tombGuardian':
      return dist > (list[1].from ?? 0) ? list[1] : list[0];
    case 'graveSinger': {
      const [bond, wail] = list;
      if (dist < wail.range + 0.6) return wail;
      return world.enemies.some((o) => o.bondBy === e) || !pair(world, e) ? null : bond;
    }
    default:
      return undefined;
  }
}

/** The people of the tomb do not wait with a short blow for somebody who has walked away. */
export const rethinks = (e: Enemy, dist: number): boolean =>
  isTomb(e.def.kind) && e.def.attacks.length > 1 && dist > (e.attack?.range ?? 0) + 1.2;

/** Things that happen at the end of the warning. */
export function strikeShade(world: World, e: Enemy, a: EnemyAttack): void {
  if (a.kind === 'bond') {
    const two = pair(world, e);
    if (!two) return;
    const [one, other] = two;
    one.bond = other;
    other.bond = one;
    one.bondBy = other.bondBy = e;
    one.bondLeft = other.bondLeft = BOND.lasts;
    world.emit({ type: 'bond', enemy: one.id, other: other.id, by: e.id, x: one.x, z: one.z, up: true });
  }
  if (a.kind === 'stalk') {
    // The shadow is on the ground now, and nobody can strike a shadow.
    e.vx = e.vz = 0;
    world.emit({ type: 'sink', enemy: e.id, x: e.x, z: e.z, down: true });
  }
}

/** The bond between two bodies is gone. */
export function loosen(world: World, e: Enemy): void {
  const other = e.bond;
  if (!other) return;
  const by = e.bondBy;
  for (const o of [e, other]) {
    o.bond = o.bondBy = null;
    o.bondLeft = 0;
  }
  if (by) by.cooldown = Math.max(by.cooldown, world.aiRng.range(BOND.again[0], BOND.again[1]));
  world.emit({ type: 'bond', enemy: e.id, other: other.id, by: by?.id ?? 0, x: e.x, z: e.z, up: false });
}

/** She has been struck or is dead. Nobody sings any more. */
export function hush(world: World, singer: Enemy): void {
  for (const e of world.enemies) if (e.bondBy === singer) loosen(world, e);
}

/** A shadow on its way across the floor. Returns true when it is there. */
export function stepStalk(world: World, e: Enemy, a: EnemyAttack, dt: number): boolean {
  const p = world.player;
  const x = p.x - dirX(p.facing) * STALK.behind;
  const z = p.z - dirZ(p.facing) * STALK.behind;
  const at = { x, z };
  world.field.resolve(at, e.radius, false, true);
  const [dx, dz] = [at.x - e.x, at.z - e.z];
  const d = Math.hypot(dx, dz);
  const go = Math.min(d, STALK.speed * dt);
  if (d > 0.01) {
    e.x += (dx / d) * go;
    e.z += (dz / d) * go;
  }
  e.facing = turnTowards(e.facing, angleOf(p.x - e.x, p.z - e.z), 14 * dt);
  // A shadow ends where the light begins.
  if (world.gloom.lit(e.x, e.z, -0.5)) {
    world.field.resolve(e, e.radius);
    world.emit({ type: 'sink', enemy: e.id, x: e.x, z: e.z, down: false });
    e.daze(world, STALK.burned * (e.elite ? ELITE.stagger : 1));
    return false;
  }
  if (e.t < a.active && d > 0.35) return false;
  world.field.resolve(e, e.radius);
  world.emit({ type: 'sink', enemy: e.id, x: e.x, z: e.z, down: false });
  return true;
}

/** Crystal after crystal, each one meant for where the hero is right then. */
export function stepShards(world: World, e: Enemy, a: EnemyAttack, dt: number): void {
  const p = world.player;
  const aim = angleOf(p.x + p.vx * 0.12 - e.x, p.z + p.vz * 0.12 - e.z);
  e.facing = turnTowards(e.facing, aim, 5 * dt);
  if (e.spat >= SHARDS.count || e.t < e.spat * SHARDS.gap) return;
  e.spat++;
  world.shots.fire(world, e.x, e.z, e.facing, {
    damage: e.damage * a.damage,
    shape: SHARD,
    heavy: false,
    chill: 0,
    ...(a.element && { element: a.element }),
  });
}

/** Somebody has learned what a heavy blow looks like. Returns the seconds the step aside takes, or 0. */
export function evade(world: World, e: Enemy, dist: number): number {
  const p = world.player;
  const a = p.attack;
  if (e.evadeIn > 0 || dist > EVADE.sees || p.state !== 'attack' || a?.weight !== 'heavy' || p.t >= a.windup)
    return 0;
  e.evadeIn = EVADE.again;
  return world.aiRng.chance(EVADE.chance) ? skipAside(world, e, EVADE.metres) : 0;
}

/** A light blow has met the shield. The answer comes at once. */
export function parry(world: World, e: Enemy): boolean {
  const riposte = e.def.attacks.find((a) => a.id === 'riposte');
  if (!e.def.parries || !riposte || e.parryIn > 0 || e.state !== 'approach') return false;
  e.parryIn = PARRY.again;
  const p = world.player;
  p.push(angleOf(p.x - e.x, p.z - e.z), PARRY.push);
  world.emit({ type: 'parry', enemy: e.id, x: e.x, z: e.z, angle: e.facing });
  e.answer(world, riposte);
  return true;
}

/** Somebody has lost the ground under their feet. */
export function plunge(world: World, e: Enemy): void {
  if (e.def.wades || e.def.flying || e.def.role === 'boss' || e.scalded > 0) return;
  if (world.field.chasmDistance(e.x, e.z) <= VOID.rim) return;
  const { elite } = e;
  world.emit({ type: 'plunge', enemy: e.id, kind: e.def.kind, x: e.x, z: e.z, back: elite !== null });
  if (!elite) {
    // Nothing of it stays behind that could still do harm.
    e.spent = e.fell = true;
    e.takeHit(world, e.health * 9 + 999, false, TICK, e.hitAngle, 'hazard', 'shadow');
    return;
  }
  e.scalded = VOID.climb;
  const share = elite.champion ? VOID.champion : VOID.elite;
  const at = { x: e.x, z: e.z };
  world.field.resolve(at, e.radius + 0.35, false, true);
  e.takeHit(world, Math.round(e.maxHealth * share), false, TICK, e.hitAngle, 'hazard', 'shadow');
  if ((e.state as string) === 'dead') {
    e.spent = e.fell = true;
    return;
  }
  e.appearAt(at.x, at.z, VOID.climb);
  world.emit({
    type: 'spawn',
    enemy: e.id,
    kind: e.def.kind,
    x: at.x,
    z: at.z,
    duration: VOID.climb,
    elite: elite.modifiers[0] ?? null,
  });
}

/** Does the curse move somebody from another layer? */
export const isCorrupt = (layer: number, kind: Enemy['def']['kind']): boolean => layer === 5 && !isTomb(kind);

/** The body falls, the curse does not. */
export function release(world: World, e: Enemy): void {
  if (!e.corrupt || e.fell || e.raised || e.def.role === 'swarm') return;
  const strength = clamp(e.damage / Math.max(1, e.def.damage), 0, 99);
  world.gloom.free(world, e.x, e.z, WISP.damage * strength);
}
