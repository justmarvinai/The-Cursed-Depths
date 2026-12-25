import { ORE } from '../ores.ts';
import type { Extras } from '../world/compose.ts';
import { DEG, type Foot, type Ring } from '../world/furnish.ts';
import type { Task } from './settle.ts';
import { Site } from './site.ts';
import { Ways } from './ways.ts';

/**
 * Gems in the rock, where the diggers gave up. A dead end is a corner from which the way back to the door gets
 * longer than from everywhere around it. Only some of them have a vein.
 */
export function veins(
  { cells, field, map, prefix, realm, rng, level }: Task,
  can: (x: number, z: number) => boolean,
  taken: Ring[],
  out: Extras,
): void {
  if (realm.bosses.length > 0) return;
  const ways = new Ways(map, can);
  const start = ways.from(map.start);
  const { door } = realm;
  const end = door ? ways.from([door.x, door.z + 2]) : start;
  /** How much of a detour this corner is. */
  const aside = (f: Foot): number =>
    start(f.x + f.nx, f.z + f.nz) + end(f.x + f.nx, f.z + f.nz) - (door ? start(door.x, door.z + 2) : 0);
  const found: { f: Foot; d: number }[] = [];
  for (const cell of cells) {
    const site = new Site(rng, field, cell, can, taken);
    for (let i = 0; i < 22; i++) {
      const f = site.foot(0.5, 1.1, 0.1);
      if (!f) continue;
      const d = aside(f);
      if (d > ORE.aside && d < 1e4) found.push({ f, d });
    }
  }
  found.sort((a, b) => b.d - a.d);
  let left = rng.int(...ORE.count) + (level > 5 ? 1 : 0);
  const mine: Foot[] = [];
  for (const { f } of found) {
    if (left === 0) return;
    if (mine.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < ORE.apart)) continue;
    // Not in every dead end, or nobody would have to look.
    if (rng.chance(0.25)) continue;
    left--;
    mine.push(f);
    taken.push([f.x, f.z, 1.2]);
    out.ores.push({
      ...{ id: `${prefix}-ore${mine.length}`, x: f.x, z: f.z },
      turn: Math.round(Math.atan2(f.nx, f.nz) * DEG),
    });
  }
}
