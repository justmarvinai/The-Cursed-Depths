import type { Spot } from '../map.ts';
import { SHADOW } from '../tomb.ts';
import type { Extras } from '../world/compose.ts';
import type { Ring } from '../world/furnish.ts';
import type { Traps } from './kits.ts';
import { CELL, type Cell } from './layout.ts';
import type { Task } from './settle.ts';
import { Site } from './site.ts';

/**
 * The shadow takes some of the halls. Never one with a fire, a trader or a locked fight, and never the first or the
 * last one: whoever arrives has to get used to it, and whoever is locked in cannot run to the next candle.
 */
export function darken(
  { map, realm, cells, field, rng, level, prefix }: Task,
  can: (x: number, z: number) => boolean,
  taken: Ring[],
  out: Extras,
  { candles, shadows }: Traps,
): void {
  const area = ({ x, z }: Cell) => [x - CELL.w / 2, z - CELL.d / 2, x + CELL.w / 2, z + CELL.d / 2] as const;
  const holds = (cell: Cell, x: number, z: number): boolean => {
    const [x0, z0, x1, z1] = area(cell);
    return x > x0 && x < x1 && z > z0 && z < z1;
  };
  const calm = [...realm.camps, ...out.camps, ...realm.traders, ...out.traders, ...realm.ambushes];
  const halls = cells.filter(
    (c) => c.role !== 'start' && c.role !== 'end' && !calm.some((t) => holds(c, t.x, t.z)),
  );
  rng.shuffle(halls);
  const needs = SHADOW.needs(level);
  for (const cell of halls) {
    if (shadows.length >= SHADOW.halls(level)) return;
    const there = [...(map.traps?.candles ?? []), ...candles].filter(([x, z]) => holds(cell, x, z));
    // Two that stand next to each other count as one.
    const spread: Spot[] = [];
    const far = (x: number, z: number): boolean =>
      spread.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > SHADOW.apart);
    for (const [x, z] of there) if (far(x, z)) spread.push([x, z]);
    const site = new Site(rng, field, cell, can, taken);
    const more: Spot[] = [];
    for (let i = 0; i < 24 && spread.length < needs; i++) {
      const f = site.foot(0.65, 1.2);
      if (!f || !far(f.x, f.z)) continue;
      spread.push([f.x, f.z]);
      more.push([f.x, f.z]);
    }
    if (spread.length < needs) continue;
    for (const [x, z] of more) site.take(x, z, 1.2);
    candles.push(...more);
    shadows.push({ id: `${prefix}.${cells.indexOf(cell)}-dark`, area: area(cell), needs });
  }
}
