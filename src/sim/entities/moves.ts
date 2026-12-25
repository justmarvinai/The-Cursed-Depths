import { PLAYER } from '../../content/balance.ts';
import type { EnemyAttack } from '../../content/enemies.ts';
import { ICE_LINE, ICICLE, WARD, WEB } from '../../content/frost.ts';
import { CRACK_LINE } from '../../content/hazards.ts';
import { angleOf, dirX, dirZ } from '../../shared/math.ts';
import { explode } from '../combat/blast.ts';
import { Bombs } from '../combat/bombs.ts';
import { TICK } from '../combat/hitSource.ts';
import type { World } from '../world.ts';
import { pickEmber, strikeEmber } from './embers.ts';
import type { Enemy } from './enemy.ts';
import { pickShade, strikeShade } from './shades.ts';
import { pickThorn, strikeThorn } from './thorns.ts';

/** Somebody nearby who is worth protecting: the most expensive one that has no ice yet. */
function friendInNeed(world: World, e: Enemy): Enemy | null {
  let best: Enemy | null = null;
  for (const o of world.enemies) {
    if (o === e || !o.engaged || o.ward || o.def.role === 'support' || o.def.role === 'boss') continue;
    if (o.state === 'spawn' || Math.hypot(o.x - e.x, o.z - e.z) > WARD.reach) continue;
    if (!best || o.maxHealth > best.maxHealth) best = o;
  }
  return best;
}

/** What it wants to do next. `null` means that there is nothing to do but walk. */
export function pickAttack(world: World, e: Enemy, dist: number): EnemyAttack | null {
  const ember = pickEmber(world, e, dist);
  if (ember !== undefined) return ember;
  const thorn = pickThorn(world, e, dist);
  if (thorn !== undefined) return thorn;
  const shade = pickShade(world, e, dist);
  if (shade !== undefined) return shade;
  const list = e.def.attacks;
  switch (e.def.kind) {
    case 'frostWraith': {
      const [ward, breath] = list;
      if (dist < breath.range + 0.6) return breath;
      // One friend at a time.
      return world.enemies.some((o) => o.ward === e) || !friendInNeed(world, e) ? null : ward;
    }
    case 'frostSpider': {
      const [web, pounce, stab] = list;
      if (dist < (pounce.from ?? 0)) return stab;
      const p = world.player;
      const caught = world.cold.webs.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < WEB.radius * 1.6);
      return caught || world.cold.webs.length >= WEB.most || dist < (web.from ?? 0) ? pounce : web;
    }
  }
  // A golem reaches far with the ice, and takes its fists for whoever stands close.
  if (e.def.plated) return dist < list[1].range + 0.5 && world.aiRng.chance(0.6) ? list[1] : list[0];
  // Some moves need room.
  if (list.length > 1 && list[0].from !== undefined) return dist < list[0].from ? list[1] : list[0];
  // The first attack in the list is the signature move and comes up most often.
  return list.length > 1 && world.aiRng.chance(0.35) ? list[1] : list[0];
}

/** Jumps aside to the freer side. Returns the seconds it takes. */
export function skipAside(world: World, e: Enemy, metres: number): number {
  const p = world.player;
  const to = angleOf(p.x - e.x, p.z - e.z);
  const open = (side: number): number => {
    const a = to + side * 1.75;
    return world.field.distance(e.x + dirX(a) * metres, e.z + dirZ(a) * metres);
  };
  const side = open(1) + world.aiRng.range(-0.6, 0.6) > open(-1) ? 1 : -1;
  const angle = to + side * 1.75;
  const time = 0.34;
  e.vx = (dirX(angle) * metres) / time;
  e.vz = (dirZ(angle) * metres) / time;
  e.orbit = side === 1 ? 1 : -1;
  world.emit({ type: 'skip', enemy: e.id, kind: e.def.kind, x: e.x, z: e.z, angle });
  return time;
}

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
  if (a.kind === 'rush') return world.field.lineClear(e.x, e.z, p.x, p.z, e.radius, !e.def.wades);
  if (e.def.hunts) return world.field.lineClear(e.x, e.z, p.x, p.z, 0.2, true);
  if (a.kind === 'shoot' || a.kind === 'fan' || a.kind === 'shards')
    return world.field.lineClear(e.x, e.z, p.x, p.z, 0.25);
  if (a.kind === 'pounce' || a.kind === 'crack' || a.kind === 'web')
    return world.field.lineClear(e.x, e.z, p.x, p.z, 0.1);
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
    case 'shoot':
      world.shots.fire(world, e.x, e.z, e.facing, {
        damage: e.damage * a.damage,
        shape: ICICLE,
        heavy: a.heavy,
        chill: a.chill ?? 0,
        ...(a.element && { element: a.element }),
      });
      break;
    case 'web': {
      const at = Bombs.aim(world, e.x, e.z, a.range + 1);
      world.cold.throwWeb(world, e.x, e.z, at.x, at.z);
      break;
    }
    case 'pound':
      for (const side of [-0.5, 0, 0.5])
        world.shocks.send(
          world,
          e.x + dirX(e.facing) * 1.1,
          e.z + dirZ(e.facing) * 1.1,
          e.facing + side,
          e.damage * a.damage * 0.75,
          ICE_LINE,
        );
      break;
    case 'ward': {
      const friend = friendInNeed(world, e);
      if (!friend) break;
      friend.ward = e;
      friend.wardLeft = WARD.lasts;
      world.emit({ type: 'ward', enemy: friend.id, by: e.id, x: friend.x, z: friend.z, up: true });
      break;
    }
    case 'detonate':
      explode(world, e.def.kind === 'magmaTick' ? 'magma' : 'dynamite', e.x, e.z);
      // Its own bundle, so nothing is left to lie around.
      e.spent = true;
      e.takeHit(world, e.maxHealth * 4, false, TICK, e.facing, 'hazard');
      break;
    default:
      strikeEmber(world, e, a);
      strikeThorn(world, e, a);
      strikeShade(world, e, a);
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
      by: e,
      ...(a.element && { element: a.element }),
      ...(a.chill !== undefined && { chill: a.chill }),
      burn: a.burn || e.kindled > 0,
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
  // Whatever stands there breaks.
  world.realm?.brittle.blast(world, e.x + dirX(e.facing) * 0.6, e.z + dirZ(e.facing) * 0.6, 0.7);
  e.daze(world, seconds);
}
