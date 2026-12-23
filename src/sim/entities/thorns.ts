import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import { BURROW, GLOB, GRASP, MEND, SEED, SOW, VEIL } from '../../content/wild.ts';
import { angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../world.ts';
import type { Enemy } from './enemy.ts';

/** What only the people of the Enchanted Jungle can do. */

/** The friend who needs help most. */
function wounded(world: World, e: Enemy): Enemy | null {
  let best: Enemy | null = null;
  let least = 0.72;
  for (const o of world.enemies) {
    if (o === e || !o.engaged || o.state === 'spawn' || o.def.role === 'boss' || o.def.role === 'swarm')
      continue;
    const share = o.health / o.maxHealth;
    if (share >= least || Math.hypot(o.x - e.x, o.z - e.z) > MEND.reach) continue;
    least = share;
    best = o;
  }
  return best;
}

const childrenOf = (world: World, e: Enemy): number => {
  let n = 0;
  for (const o of world.enemies) if (o.parent === e.id && o.state !== 'dead') n++;
  for (const s of world.wild.seeds) if (s.by === e.id) n++;
  return n;
};

/** What it wants to do next. `undefined` for everybody this file knows nothing about. */
export function pickThorn(world: World, e: Enemy, dist: number): EnemyAttack | null | undefined {
  const list = e.def.attacks;
  switch (e.def.kind) {
    case 'rootwalker': {
      const [lash, grasp, stomp] = list;
      if (dist < (lash.from ?? 0)) return stomp;
      const { hold } = world.player;
      return dist > (grasp.from ?? 0) && !hold.active && world.aiRng.chance(0.45) ? grasp : lash;
    }
    case 'spittingBloom':
      return dist < list[1].range + 0.5 ? list[1] : list[0];
    case 'sporeMother': {
      const [mend, sow, ring] = list;
      if (dist < ring.range + 0.6) return ring;
      if (e.mendIn <= 0 && wounded(world, e)) return mend;
      return e.sowIn <= 0 && childrenOf(world, e) < SOW.most ? sow : null;
    }
    default:
      return undefined;
  }
}

/** Things that happen at the end of the warning. */
export function strikeThorn(world: World, e: Enemy, a: EnemyAttack): void {
  switch (a.kind) {
    case 'puff':
      world.wild.spill(world, 'cloud', e.x, e.z, { radius: a.reach * e.size, lasts: 3 });
      break;
    case 'grasp':
      grasp(world, e.goal.x, e.goal.z, e.damage * a.damage, GRASP.radius, GRASP.holds, e);
      break;
    case 'mend': {
      const friend = wounded(world, e);
      e.mendIn = world.aiRng.range(MEND.again[0], MEND.again[1]);
      if (friend) world.wild.spill(world, 'mend', friend.x, friend.z, MEND);
      break;
    }
    case 'sow': {
      e.sowIn = world.aiRng.range(SOW.again[0], SOW.again[1]);
      const p = world.player;
      const to = angleOf(p.x - e.x, p.z - e.z);
      for (let i = 0; i < SOW.count; i++) throwSeed(world, e, to + (i - (SOW.count - 1) / 2) * 1.1);
      break;
    }
  }
}

/** A seed flies in roughly this direction and lands where there is room. */
export function throwSeed(
  world: World,
  e: Enemy,
  angle: number,
  near: number = SEED.near,
  far: number = SEED.far,
): void {
  for (let i = 0; i < 10; i++) {
    const a = angle + world.aiRng.range(-0.4, 0.4) * (1 + i * 0.3);
    const r = world.aiRng.range(near, far);
    const [x, z] = [e.x + dirX(a) * r, e.z + dirZ(a) * r];
    if (world.field.dry(x, z) < 0.5) continue;
    world.wild.sow(world, e, x, z);
    return;
  }
}

/** Roots come out of the ground here and hold whoever stands there. */
export function grasp(
  world: World,
  x: number,
  z: number,
  damage: number,
  radius: number,
  holds: number,
  by?: Enemy,
): boolean {
  const p = world.player;
  const d = Math.hypot(p.x - x, p.z - z);
  let caught = false;
  if (p.state !== 'dead' && d < radius + PLAYER.radius * 0.4)
    caught =
      p.takeHit(world, damage, d > 0.05 ? angleOf(p.x - x, p.z - z) : p.facing, false, {
        ...(by && { by }),
      }) && p.hold.grab(world, holds);
  world.emit({ type: 'grasp', x, z, radius, caught });
  return caught;
}

/** The roots follow the feet of the hero below the ground. */
export function aimGrasp(world: World, e: Enemy): void {
  const p = world.player;
  e.goal.x = p.x + p.vx * 0.04;
  e.goal.z = p.z + p.vz * 0.04;
}

/** Clump after clump. The first is meant for the hero, the others for where they could run to. */
export function stepVolley(world: World, e: Enemy, a: EnemyAttack): void {
  if (e.spat >= GLOB.volley || e.t < e.spat * GLOB.gap) return;
  const p = world.player;
  const rng = world.aiRng;
  const first = e.spat === 0;
  const lead = first ? 0.35 : 0.8;
  const at = {
    x: p.x + p.vx * lead + (first ? 0 : rng.range(-GLOB.spread, GLOB.spread)),
    z: p.z + p.vz * lead + (first ? 0 : rng.range(-GLOB.spread, GLOB.spread)),
  };
  e.spat++;
  world.field.resolve(at, 0.3);
  world.wild.lob(world, e.x, e.z, at.x, at.z, e.damage * a.damage, a.venom ?? 0);
}

/** Fades away while it waits, and appears when it strikes or is struck. */
export function stepVeil(world: World, e: Enemy, dt: number): void {
  e.pveil = e.veil;
  e.seen -= dt;
  const busy = e.state === 'windup' || e.state === 'attack' || e.state === 'recover' || e.state === 'stagger';
  if (busy) e.seen = Math.max(e.seen, 0.5);
  // Fire and ice give everybody away.
  const marked = e.status.burn > 0 || e.status.frozen > 0 || e.state === 'dead' || e.state === 'spawn';
  const goal = busy || marked || e.seen > 0 ? 0 : 1;
  const before = e.veil;
  e.veil = clamp(e.veil + (goal ? dt / VEIL.fades : -dt / VEIL.shows), 0, 1);
  if (before > 0.6 && e.veil <= 0.6) world.emit({ type: 'unveil', enemy: e.id, x: e.x, z: e.z });
  if (e.veil < 0.5) return;
  e.rustled += Math.hypot(e.vx, e.vz) * dt;
  if (e.rustled < VEIL.rustle) return;
  e.rustled = 0;
  world.emit({ type: 'rustle', enemy: e.id, x: e.x, z: e.z });
}

/** Somebody with roots cannot walk to the hero, so the ground carries it there. Returns true if it is gone. */
export function burrow(world: World, e: Enemy, dist: number, dt: number): boolean {
  const p = world.player;
  const blind = dist > BURROW.far || !world.field.lineClear(e.x, e.z, p.x, p.z, 0.2);
  e.outOfReach = blind ? e.outOfReach + dt : 0;
  if (e.outOfReach < BURROW.time) return false;
  e.outOfReach = 0;
  for (let i = 0; i < 24; i++) {
    const a = world.aiRng.range(0, Math.PI * 2);
    const r = world.aiRng.range(BURROW.from, BURROW.to);
    const [x, z] = [p.x + dirX(a) * r, p.z + dirZ(a) * r];
    if (world.field.dry(x, z) < e.radius + 0.3 || !world.field.lineClear(x, z, p.x, p.z, 0.2)) continue;
    if (world.realm?.peaceful(x, z)) continue;
    world.emit({ type: 'burrow', enemy: e.id, kind: e.def.kind, x: e.x, z: e.z });
    e.appearAt(x, z, e.def.spawnTime);
    world.emit({
      type: 'spawn',
      enemy: e.id,
      kind: e.def.kind,
      x,
      z,
      duration: e.def.spawnTime,
      elite: e.elite?.modifiers[0] ?? null,
    });
    return true;
  }
  return false;
}
