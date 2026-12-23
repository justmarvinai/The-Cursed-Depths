import { PLAYER } from '../../content/balance.ts';
import { ELITE } from '../../content/elites.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import {
  BLINK,
  FAN,
  FIREBALL,
  HUNT,
  KINDLE,
  LAVA,
  LUMP,
  RAISE,
  SLAM_POOL,
  TICK_BOMB,
  TRAIL,
} from '../../content/fire.ts';
import { angleDelta, angleOf, dirX, dirZ } from '../../shared/math.ts';
import { explode } from '../combat/blast.ts';
import { Bombs } from '../combat/bombs.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { Ashes } from '../room/heat.ts';
import type { World } from '../world.ts';
import type { Enemy } from './enemy.ts';

/** What only the people of the Lava Chambers can do. */

/** A friend whose weapon does not burn yet: the one who hits hardest. */
function friendWithoutFire(world: World, e: Enemy): Enemy | null {
  let best: Enemy | null = null;
  for (const o of world.enemies) {
    if (o === e || !o.engaged || o.kindled > 0 || o.state === 'spawn') continue;
    if (o.def.role === 'support' || o.def.role === 'boss' || o.def.role === 'swarm') continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) > KINDLE.reach) continue;
    if (!best || o.damage > best.damage) best = o;
  }
  return best;
}

/** The nearest of those who can be called back. */
function ashesNear(world: World, e: Enemy): Ashes | null {
  let best: Ashes | null = null;
  let near: number = RAISE.reach;
  for (const a of world.heat.ashes) {
    const d = Math.hypot(a.x - e.x, a.z - e.z);
    // Whoever has just fallen is still too hot.
    if (d >= near || a.t < 1 || a.t > RAISE.within - 3) continue;
    near = d;
    best = a;
  }
  return best;
}

/** What it wants to do next. `undefined` for everybody this file knows nothing about. */
export function pickEmber(world: World, e: Enemy, dist: number): EnemyAttack | null | undefined {
  const list = e.def.attacks;
  const { aiRng, player: p } = world;
  switch (e.def.kind) {
    case 'salamander': {
      const [dart, tail, bite] = list;
      if (dist > 2.9) return dart;
      // Somebody at its side meets the tail.
      const side = Math.abs(angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z))) > 0.9;
      return side || aiRng.chance(0.4) ? tail : bite;
    }
    case 'ashHound':
      return dist < (list[0].from ?? 0) ? list[1] : list[0];
    case 'lavaGolem': {
      const [slam, lump, whirl] = list;
      if (dist > (lump.from ?? 0)) return lump;
      const behind = Math.abs(angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z))) > 1.7;
      return behind && dist < 2.9 ? whirl : slam;
    }
    case 'cinderPriest': {
      const [kindle, raise, ring] = list;
      if (dist < ring.range + 0.6) return ring;
      const ashes = ashesNear(world, e);
      if (ashes) {
        e.goal.x = ashes.x;
        e.goal.z = ashes.z;
        return raise;
      }
      return friendWithoutFire(world, e) ? kindle : null;
    }
    default:
      return undefined;
  }
}

/** Things that leave the body at the end of the warning. */
export function strikeEmber(world: World, e: Enemy, a: EnemyAttack): void {
  switch (a.kind) {
    case 'fan':
      for (let i = 0; i < FAN.count; i++)
        world.shots.fire(world, e.x, e.z, e.facing + (i - (FAN.count - 1) / 2) * FAN.spread, {
          damage: e.damage * a.damage,
          shape: FIREBALL,
          heavy: a.heavy,
          chill: 0,
          burn: a.burn ?? false,
          ...(a.element && { element: a.element }),
        });
      break;
    case 'slam':
      world.heat.kindle(
        world,
        e.x + dirX(e.facing) * SLAM_POOL.ahead,
        e.z + dirZ(e.facing) * SLAM_POOL.ahead,
        SLAM_POOL,
        { pool: true },
      );
      break;
    case 'lump': {
      const at = Bombs.aim(world, e.x, e.z, a.range + LUMP.radius);
      world.heat.hurl(world, e.x, e.z, at.x, at.z, e.damage * a.damage, true);
      break;
    }
    case 'kindle': {
      const friend = friendWithoutFire(world, e);
      e.cooldown = Math.max(e.cooldown, world.aiRng.range(KINDLE.again[0], KINDLE.again[1]));
      if (!friend) break;
      friend.kindled = KINDLE.lasts;
      world.emit({ type: 'kindle', enemy: friend.id, by: e.id, x: friend.x, z: friend.z, up: true });
      break;
    }
    case 'raise': {
      const { ashes } = world.heat;
      const i = ashes.findIndex((q) => q.x === e.goal.x && q.z === e.goal.z);
      if (i < 0) break;
      const [who] = ashes.splice(i, 1);
      const back = world.spawn(who.kind, who.x, who.z, {
        floor: who.floor,
        health: RAISE.health,
        rises: true,
        again: true,
        ...(who.home && { home: who.home }),
      });
      world.emit({ type: 'raised', enemy: back.id, by: e.id, x: who.x, z: who.z });
      break;
    }
  }
}

/** Burning ground behind somebody who darts through the room. `far` is the way since the last flame. */
export function leaveTrail(world: World, e: Enemy, far: number): number {
  if (far < TRAIL.gap) return far;
  world.heat.kindle(world, e.x, e.z, TRAIL);
  return far - TRAIL.gap;
}

/** Vanishes and comes back at another side of the hero. Returns false if there is no good place. */
export function blink(world: World, e: Enemy): boolean {
  const p = world.player;
  const away = angleOf(e.x - p.x, e.z - p.z);
  for (let i = 0; i < 18; i++) {
    const a = away + world.aiRng.range(-1, 1) * (0.5 + i * 0.16);
    const r = world.aiRng.range(BLINK.from, BLINK.to);
    const [x, z] = [p.x + dirX(a) * r, p.z + dirZ(a) * r];
    if (world.field.dry(x, z) < e.radius + 0.35 || !world.field.lineClear(x, z, p.x, p.z, 0.2)) continue;
    world.emit({ type: 'blink', enemy: e.id, x: e.x, z: e.z, toX: x, toZ: z, duration: BLINK.time });
    world.heat.kindle(world, e.x, e.z, BLINK.fire);
    e.appearAt(x, z, BLINK.time);
    return true;
  }
  return false;
}

/** The other one of a pair of hounds. */
export function partnerOf(world: World, e: Enemy): Enemy | null {
  let best: Enemy | null = null;
  let near = 14;
  for (const o of world.enemies) {
    if (o === e || !o.def.hunts || !o.engaged || o.state === 'spawn') continue;
    const d = Math.hypot(o.x - e.x, o.z - e.z);
    if (d >= near) continue;
    near = d;
    best = o;
  }
  return best;
}

/** One of them jumps, so the other one does not wait for permission. */
export function joinHunt(world: World, e: Enemy): void {
  const o = partnerOf(world, e);
  const p = world.player;
  if (o?.state !== 'approach' || o.hasToken || Math.hypot(o.x - p.x, o.z - p.z) > HUNT.joins) return;
  o.hasToken = true;
  o.waited = 0;
  o.cooldown = 0;
}

/** Somebody who was thrown into the lava. */
export function scald(world: World, e: Enemy): void {
  if (e.def.wades || e.def.flying || e.def.role === 'boss' || e.scalded > 0) return;
  const deep = world.field.lavaDistance(e.x, e.z);
  if (deep <= LAVA.rim) return;
  e.scalded = LAVA.climb + 0.25;
  world.emit({ type: 'lavaHiss', x: e.x, z: e.z, enemy: e.id });
  e.status.add(world, e, 'fire', 1, 1);
  // Back to the shore on the shortest way.
  const to = { x: e.x, z: e.z };
  world.field.resolve(to, e.radius * 0.6, false, true);
  const [dx, dz] = [to.x - e.x, to.z - e.z];
  const way = Math.hypot(dx, dz);
  const amount = Math.round(LAVA.enemy * world.toughness);
  e.takeHit(world, amount, false, hazardHit(0), e.hitAngle, 'hazard', 'fire');
  if (e.state === 'dead') return;
  e.daze(world, LAVA.climb * (e.elite ? ELITE.stagger : 1));
  // A push fades within a ninth of a second, so this speed ends just behind the edge.
  e.push(way > 0.01 ? angleOf(dx, dz) : e.hitAngle + Math.PI, (way + 0.5) * 9);
}

/** Dead ticks burst where the blow has sent them. */
export function burstLater(world: World, e: Enemy): void {
  if (e.def.kind !== 'magmaTick' || e.spent || e.t < TICK_BOMB.wait) return;
  e.spent = true;
  explode(world, 'magma', e.x, e.z);
}

/** Damage of a golem depends on where it is hit: `angle` is the direction in which the blow travels. */
export function onShell(world: World, e: Enemy, amount: number, angle: number): number {
  const { core } = e.def;
  if (!core) return amount;
  const weak = Math.abs(angleDelta(e.facing, angle)) < core.arc / 2;
  world.emit({ type: 'core', enemy: e.id, x: e.x, z: e.z, angle, weak });
  return amount * (weak ? core.weak : core.shell);
}

/** How close somebody has to come before a demon has enough. */
export const cornered = (e: Enemy, dist: number): boolean =>
  (e.def.blinks ?? false) && e.blinkIn <= 0 && dist < BLINK.near + PLAYER.radius;
