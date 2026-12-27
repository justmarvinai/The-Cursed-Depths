import type { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { Room } from '../levels/caves.ts';
import { hide } from '../levels/hollows.ts';
import type { Cell } from '../levels/layout.ts';
import { marvels } from '../levels/marvels.ts';
import { reachable, Site } from '../levels/site.ts';
import { lull } from '../levels/sleepers.ts';
import { showWonders, wonders } from '../levels/wonders.ts';
import type { GameMap, Realm } from '../map.ts';
import { ORE } from '../ores.ts';
import type { PropPlacement } from '../rooms/types.ts';
import { SLEEPER } from '../sleepers.ts';
import type { Extras, LayerPlan } from '../world/compose.ts';
import { clearings, DEG, type Foot, type Ring } from '../world/furnish.ts';

/** A chamber in which nobody has to hurry: its middle, and half of its size. */
export interface Calm {
  x: number;
  z: number;
  w: number;
  d: number;
}

/** A level with fewer chests gets some more. */
const CHESTS = 4;
/** Sleepers, as a share of those in the caves. */
const FEWER = 0.5;

interface Surroundings {
  plan: LayerPlan;
  /** Graves and statues that stand in this level anyway. */
  shells: readonly PropPlacement[];
  rooms: readonly Calm[];
  map: GameMap;
  realm: Realm;
  field: RoomField;
  rng: Rng;
  level: number;
  seed: number;
}

/**
 * What the caves have in every corner and the special levels would miss: gems in the rock, graves that are not
 * empty, walls with a secret, altars, wells, gongs and small animals. Everything stands in the caves between the riddles, never where somebody jumps or runs.
 */
export function enrich(around: Surroundings, out: Extras): void {
  const { rooms, map, realm, field, rng, level, plan, seed, shells } = around;
  const prefix = `${plan.layer}.${level}`;
  const walk = reachable(field, map.bounds, map.start, [], [], 0.55, true);
  const inside = ({ x, z, w, d }: Calm, px: number, pz: number): boolean =>
    Math.abs(px - x) < w + 1.5 && Math.abs(pz - z) < d + 1.5;
  const can = (x: number, z: number): boolean => rooms.some((r) => inside(r, x, z)) && walk(x, z);
  const taken: Ring[] = clearings(map, { ...realm, quests: out.quests });
  for (const p of [...map.props, ...shells]) taken.push([p.x, p.z, 0.9]);
  for (const p of realm.packs) taken.push([p.x, p.z, 1.6]);
  const cells = rooms.map(({ x, z }, i): Cell => ({ x, z, c: i, r: 0, role: 'cave', arms: null, links: [] }));

  const order = rooms.map((room, i) => ({ room, site: new Site(rng, field, cells[i], can, taken) }));
  /** Somewhere at a wall of one of these caves, not twice in the same one as long as there are others. */
  const place = (count: number, far: number, keep: number, put: (f: Foot) => void): void => {
    let left = count;
    for (let round = 0; round < 3 && left > 0; round++) {
      rng.shuffle(order);
      for (const { room, site } of order) {
        if (left <= 0) return;
        for (let i = 0; i < 40; i++) {
          const f = site.foot(far, keep, 0.1);
          if (!f || !inside(room, f.x, f.z)) continue;
          left--;
          put(f);
          break;
        }
      }
    }
  };
  const turned = ({ nx, nz }: Foot): number => Math.round(Math.atan2(nx, nz) * DEG);
  place(CHESTS - realm.chests.length, 0.7, 1.4, (f) => {
    taken.push([f.x, f.z, 1.7]);
    out.chests.push({ id: `${prefix}-spare${out.chests.length}`, x: f.x, z: f.z, turn: turned(f) });
  });
  place(rng.int(...ORE.count) + (level > 5 ? 1 : 0), 0.5, 1.1, (f) => {
    taken.push([f.x, f.z, 3]);
    out.ores.push({ id: `${prefix}-ore${out.ores.length + 1}`, x: f.x, z: f.z, turn: turned(f) });
  });
  const none: Room[] = [];
  const task = {
    ...{ plan, level, prefix, cells, map, realm, field, shells, rng, seed },
    rooms: new Map(cells.map((c) => [c, none])),
  };
  lull(task, can, taken, out, Math.ceil(SLEEPER.count(level) * FEWER));
  hide(task, can, taken, out);
  wonders(task, can, taken, out);
  showWonders(out);
  marvels(task, can, taken, out, true);
}
