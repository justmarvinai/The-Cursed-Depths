import { angleDelta, angleOf, clamp, damp, dirX, dirZ } from '../../shared/math.ts';
import { partnerOf } from '../entities/embers.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';

const want = { x: 0, z: 0 };

/** Walks straight if the way is free, otherwise along the shared path around obstacles. */
function towardsPlayer(world: World, e: Enemy, dx: number, dz: number, dist: number): void {
  const p = world.player;
  const wades = e.def.wades ?? false;
  if (e.def.flying || world.field.lineClear(e.x, e.z, p.x, p.z, e.radius, !wades)) {
    want.x = dx / dist;
    want.z = dz / dist;
  } else (wades ? world.wadeFlow : world.flow).direction(e.x, e.z, want);
}

/** Moves sideways around the player and keeps a distance. */
function circle(
  world: World,
  e: Enemy,
  dx: number,
  dz: number,
  dist: number,
  keep: number,
  dt: number,
): void {
  e.orbitTimer -= dt;
  if (e.orbitTimer <= 0) {
    e.orbitTimer = world.aiRng.range(1.2, 2.8);
    if (world.aiRng.chance(0.45)) e.orbit = e.orbit === 1 ? -1 : 1;
  }
  const inward = (dist - keep) * 0.9;
  want.x = (dx / dist) * inward + (dz / dist) * e.orbit;
  want.z = (dz / dist) * inward - (dx / dist) * e.orbit;
  const l = Math.max(1, Math.hypot(want.x, want.z));
  want.x /= l;
  want.z /= l;
}

/** Hounds hunt in pairs: each of them wants to be on the other side of the hero. */
function stalk(world: World, e: Enemy, dx: number, dz: number, dist: number, dt: number): void {
  const other = partnerOf(world, e);
  if (!other || !world.field.lineClear(e.x, e.z, world.player.x, world.player.z, e.radius, true)) {
    if (dist > e.def.waitDistance + 1) towardsPlayer(world, e, dx, dz, dist);
    else circle(world, e, dx, dz, dist, e.def.waitDistance, dt);
    return;
  }
  const p = world.player;
  const mine = angleOf(e.x - p.x, e.z - p.z);
  const goal = angleOf(other.x - p.x, other.z - p.z) + Math.PI;
  const off = angleDelta(mine, goal);
  // Around the hero, faster the further it still has to go.
  const go = clamp(off * 1.6, -1, 1);
  const inward = clamp((dist - e.def.waitDistance) * 0.9, -1, 1);
  want.x = (dx / dist) * inward - (dz / dist) * go;
  want.z = (dz / dist) * inward + (dx / dist) * go;
}

/** A support stays behind its friends: as far from the player as they allow, but close enough to help them. */
function behindFriends(world: World, e: Enemy, dx: number, dz: number, dist: number, dt: number): void {
  let x = 0;
  let z = 0;
  let n = 0;
  for (const o of world.enemies) {
    if (o === e || !o.engaged || o.def.role === 'support') continue;
    x += o.x;
    z += o.z;
    n++;
  }
  if (n === 0 || dist < 4.6) {
    circle(world, e, dx, dz, dist, e.def.waitDistance, dt);
    return;
  }
  x /= n;
  z /= n;
  const p = world.player;
  const away = angleOf(x - p.x, z - p.z);
  const tx = x + dirX(away) * 2.6 - e.x;
  const tz = z + dirZ(away) * 2.6 - e.z;
  const l = Math.hypot(tx, tz);
  want.x = l > 0.6 ? tx / l : 0;
  want.z = l > 0.6 ? tz / l : 0;
}

/** Decides where an enemy walks while it is not attacking, and changes its speed smoothly. */
export function steer(world: World, e: Enemy, dx: number, dz: number, dist: number, dt: number): void {
  const { role, waitDistance } = e.def;
  let speed = e.speed;
  want.x = want.z = 0;
  switch (role) {
    case 'assassin':
      if (e.def.hunts) {
        stalk(world, e, dx, dz, dist, dt);
        break;
      }
      // Bats never stop. They swing around the player and dive when it is their turn.
      circle(world, e, dx, dz, dist, e.hasToken ? waitDistance * 0.85 : waitDistance, dt);
      want.x += dirX(world.time * 5 + e.id) * 0.35;
      want.z += dirZ(world.time * 4.1 + e.id * 2) * 0.35;
      break;
    case 'ranged':
      circle(world, e, dx, dz, dist, waitDistance, dt);
      // Steps back quickly when the player comes close, otherwise takes its time.
      speed *= dist < waitDistance * 0.6 ? 1 : 0.62;
      break;
    case 'support':
      behindFriends(world, e, dx, dz, dist, dt);
      speed *= dist < 4.6 ? 1 : 0.75;
      break;
    default:
      if (e.hasToken || dist > waitDistance + 0.8) {
        towardsPlayer(world, e, dx, dz, dist);
        if (e.attack && dist < e.attack.range * 0.7) speed *= 0.2;
      } else {
        circle(world, e, dx, dz, dist, waitDistance, dt);
        speed *= role === 'swarm' ? 0.62 : 0.5;
      }
  }

  // Keep some room between bodies.
  for (const o of world.enemies) {
    if (o === e || o.state === 'dead' || (e.def.flying ?? false) !== (o.def.flying ?? false)) continue;
    const ox = e.x - o.x;
    const oz = e.z - o.z;
    const od = Math.hypot(ox, oz);
    const space = e.radius + o.radius + 0.45;
    if (od < space && od > 0.001) {
      const push = (1 - od / space) * 1.4;
      want.x += (ox / od) * push;
      want.z += (oz / od) * push;
    }
  }
  if (!e.def.flying) world.gloom.shun(e.x, e.z, want);
  const l = Math.hypot(want.x, want.z);
  if (l > 1) {
    want.x /= l;
    want.z /= l;
  }
  const k = damp((e.def.flying ? 5 : 9) * e.grip(world), dt);
  e.vx += (want.x * speed - e.vx) * k;
  e.vz += (want.z * speed - e.vz) * k;
}
