import { HOLLOW } from '../hollows.ts';
import type { HollowKind, HollowSpot, SleeperSpot } from '../map.ts';
import type { PropPlacement } from '../rooms/types.ts';
import { HIDINGS } from '../sleepers.ts';
import type { Extras } from '../world/compose.ts';
import { DEG, type Ring } from '../world/furnish.ts';
import type { Task } from './settle.ts';
import { Site } from './site.ts';
import { smithy } from './smithy.ts';

const KINDS: readonly HollowKind[] = ['hoard', 'hoard', 'lair'];

/** Hides a room behind the rock of some levels. Whatever is in it has its place before anybody finds it. */
export function hide(task: Task, can: (x: number, z: number) => boolean, taken: Ring[], out: Extras): void {
  const { cells, field, map, prefix, realm, rng } = task;
  if (realm.bosses.length > 0) {
    smithy(task, can, taken, out);
    return;
  }
  if (!rng.chance(HOLLOW.chance)) return;
  for (let tries = 0; tries < 60; tries++) {
    const site = new Site(rng, field, rng.pick(cells), can, taken);
    // The camera looks north, so a wall in the south could never give itself away.
    const f = site.foot(0, 1.5, -0.25, -1);
    if (!f || !site.open(f.x + f.nx * 1.6, f.z + f.nz * 1.6, 1)) continue;
    const r = rng.range(HOLLOW.room[0], HOLLOW.room[1]);
    const far = HOLLOW.deep + r;
    const room = { x: f.x - f.nx * far, z: f.z - f.nz * far, r };
    if (!buried(field, map.bounds, room, f)) continue;
    const spot: HollowSpot = {
      ...{ id: `${prefix}-hollow`, x: f.x, z: f.z, room },
      turn: Math.round(Math.atan2(f.nx, f.nz) * DEG),
      kind: rng.pick(KINDS),
    };
    site.take(f.x + f.nx * 0.6, f.z + f.nz * 0.6, 1.7);
    out.hollows.push(spot);
    fill(task, spot, out);
    return;
  }
}

/** Is there nothing but rock around the room and around the way in? */
export function buried(
  field: Task['field'],
  [x0, z0, x1, z1]: Task['map']['bounds'],
  room: HollowSpot['room'],
  f: { x: number; z: number; nx: number; nz: number },
): boolean {
  const wide = room.r + HOLLOW.rock;
  if (room.x - wide < x0 + 1 || room.x + wide > x1 - 1 || room.z - wide < z0 + 1 || room.z + wide > z1 - 1)
    return false;
  for (let dx = -wide; dx <= wide; dx += 0.7)
    for (let dz = -wide; dz <= wide; dz += 0.7)
      if (Math.hypot(dx, dz) <= wide && field.wallDistance(room.x + dx, room.z + dz) > -0.4) return false;
  for (let k = 0.9; k < HOLLOW.deep; k += 0.4)
    for (const side of [-1.9, 0, 1.9])
      if (field.wallDistance(f.x - f.nx * k + f.nz * side, f.z - f.nz * k - f.nx * side) > -0.25 * k)
        return false;
  return true;
}

function fill({ plan: { kit }, rng, prefix }: Task, spot: HollowSpot, out: Extras): void {
  const { room, turn } = spot;
  // Away from the way in, and to its side
  const [ax, az] = [-Math.sin(turn / DEG), -Math.cos(turn / DEG)];
  const at = (deep: number, side: number): { x: number; z: number } => ({
    x: room.x + (ax * deep - az * side) * room.r,
    z: room.z + (az * deep + ax * side) * room.r * 0.92,
  });
  const face = ({ x, z }: { x: number; z: number }): number =>
    Math.round(Math.atan2(room.x - ax * 2 - x, room.z - az * 2 - z) * DEG);
  const chest = at(0.42, 0);
  out.chests.push({ id: `${spot.id}-chest`, ...chest, turn: face(chest), rich: true, hollow: spot.id });
  const { prop, light, y } = kit.glimmer;
  const lamp = at(0.35, rng.sign() * 0.62);
  out.props.push({ kind: prop, ...lamp, turn: face(lamp) });
  out.lights.push({ kind: light, x: lamp.x, y, z: lamp.z + 0.3, strength: 1, hollow: spot.id });
  const bones = at(-0.1, rng.sign() * 0.3);
  out.props.push({ kind: 'bones', ...bones, turn: rng.range(0, 360) });

  if (spot.kind === 'lair') {
    // Whoever hid the treasure left somebody to watch over it.
    for (const side of [-1, 1]) {
      const model = rng.pick(kit.shells);
      const p = at(-0.02, side * 0.64);
      out.sleepers.push({
        ...{ id: `${prefix}-sleeper${out.sleepers.length}`, ...p, turn: face(p), scale: 1, model },
        kind: rng.pick(HIDINGS[model]?.kinds ?? ['miner']) as SleeperSpot['kind'],
      });
    }
    return;
  }
  // Things along the walls
  const spots = [0.05, 0.3, -0.25, 0.62, -0.5].flatMap((deep) =>
    [-1, 1].map((side) => [deep, side * Math.sqrt(1 - deep * deep) * 0.72] as const),
  );
  rng.shuffle(spots);
  let left = rng.int(3, 5);
  for (const [deep, side] of spots) {
    const p = at(deep, side);
    if (left === 0) break;
    if ([lamp, chest].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 1.25)) continue;
    left--;
    const thing: PropPlacement = { kind: rng.pick(kit.stash), ...p, turn: rng.range(0, 360) };
    out.props.push(thing);
  }
}
