import type { Spot } from '../map.ts';
import { type Errand, errandsOf } from '../quests/deal.ts';
import { HOLD, LAMPS, LEAD, MELODY, PICK, SEARCH, WAGER } from '../quests/rules.ts';
import type { QuestKind } from '../quests/types.ts';
import type { Extras } from '../world/compose.ts';
import { DEG, type Foot, type Ring } from '../world/furnish.ts';
import type { Cell } from './layout.ts';
import type { Task } from './settle.ts';
import { Site } from './site.ts';
import { Ways } from './ways.ts';

/** Finds a place for one part of a tale, or returns null if there is none. */
type Placer = (d: Desk, errand: Errand) => { at: Spot; turn?: number; points?: Spot[]; keep: number } | null;

/** Everything a placer needs. */
interface Desk {
  task: Task;
  out: Extras;
  taken: Ring[];
  /** Caves in a new order each time, without the one where the hero arrives. */
  caves: () => Cell[];
  site: (cell: Cell) => Site;
  ways: Ways;
}

const first = <T>(cells: readonly Cell[], find: (cell: Cell) => T | null): T | null => {
  for (const c of cells) {
    const found = find(c);
    if (found) return found;
  }
  return null;
};
const turnOf = ({ nx, nz }: Foot): number => Math.round(Math.atan2(nx, nz) * DEG);

/** Somebody who stands around, with room for two. */
const somebody: Placer = ({ caves, site }) => {
  const at = first(caves(), (c) => site(c).ground(1.8, 1.8));
  return at && { at, keep: 1.8 };
};
/** An open round of ground: a light, a duel or an instrument needs it. */
const round =
  (radius: number): Placer =>
  ({ caves, site }) => {
    for (const r of [radius, radius * 0.85, radius * 0.72]) {
      const at = first(caves(), (c) => site(c).ground(r, r * 0.8));
      if (at) return { at, keep: r * 0.8 };
    }
    return null;
  };

const PLACERS: Record<QuestKind, Placer> = {
  /** She sits where the hero sees her first. One of the strong ones further away has what is hers. */
  pickaxe: ({ task, out, ways, site }) => {
    const { cells, map, rng } = task;
    const far = ways.from(map.start);
    const cell = cells.find((c) => c.role === 'home') ?? cells[0];
    let best: Foot | null = null;
    for (let i = 0; i < 24; i++) {
      const f = site(cell).foot(0.62, 1.5, 0.35);
      if (!f) continue;
      const d = far(f.x + f.nx, f.z + f.nz);
      if (d < 6 || d > 40) continue;
      if (!best || Math.abs(d - 13) < Math.abs(far(best.x + best.nx, best.z + best.nz) - 13)) best = f;
    }
    if (!best) return null;
    // The first vein is right beside her.
    const { x, z, nx, nz } = best;
    let vein: Foot | null = null;
    for (let i = 0; i < 60 && !vein; i++) {
      const f = site(cell).foot(0.5, 1, 0.2);
      if (f && Math.hypot(f.x - x, f.z - z) > 2.6 && Math.hypot(f.x - x, f.z - z) < 7) vein = f;
    }
    if (!vein) return null;
    const guards = [...task.realm.packs, ...out.packs].filter((p) => p.guard && far(p.x, p.z) > PICK.away);
    if (guards.length === 0) return null;
    const thief = rng.pick(guards);
    // A rat has no hands.
    thief.bearer = 'miner';
    site(cell).take(vein.x, vein.z, 1.2);
    out.ores.push({ id: `${task.prefix}-vein`, x: vein.x, z: vein.z, turn: turnOf(vein), first: true });
    return {
      at: [x + nx * 0.1, z + nz * 0.1],
      turn: turnOf(best),
      points: [[thief.x, thief.z]],
      keep: 1.6,
    };
  },

  /** As far from the fire as a good walk. */
  lead: ({ task, out, ways, caves, site }) => {
    const camps = [...task.realm.camps, ...out.camps];
    const far = camps.map((c) => ({ c, to: ways.from([c.x, c.z]) }));
    let best: { at: Spot; fire: Spot; d: number } | null = null;
    for (const cell of caves()) {
      const at = site(cell).ground(1.7, 1.8);
      if (!at) continue;
      let near = Number.POSITIVE_INFINITY;
      let fire: Spot = [0, 0];
      for (const { c, to } of far)
        if (to(...at) < near) {
          near = to(...at);
          fire = [c.x, c.z];
        }
      if (near < LEAD.way[0] || near > LEAD.way[1]) continue;
      if (!best || near > best.d) best = { at, fire, d: near };
    }
    return best && { at: best.at, points: [best.fire], keep: 1.8 };
  },

  hold: round(HOLD.radius * 0.84),
  // The ring is wider than that, but walls may stand in it.
  wager: round(WAGER.radius * 0.5),

  search: ({ caves, site }) => {
    const points: Spot[] = [];
    const cells = caves();
    const at = first(cells, (c) => site(c).ground(1.8, 1.8));
    if (!at) return null;
    for (let n = 0; n < 40 && points.length < SEARCH.count; n++) {
      const f = site(cells[(n + 1) % cells.length]).foot(0.85, 1);
      if (!f) continue;
      if ([at, ...points].some(([x, z]) => Math.hypot(x - f.x, z - f.z) < SEARCH.apart)) continue;
      points.push([f.x, f.z]);
    }
    return points.length === SEARCH.count ? { at, points, keep: 1.8 } : null;
  },

  /** A chain of lamps, each a short run away from the one before. */
  lamps: ({ task, ways, caves, site }) => {
    const all = task.cells.filter((c) => c.role !== 'start');
    for (const cell of caves()) {
      const at = site(cell).ground(1.7, 1.8);
      if (!at) continue;
      const points: Spot[] = [];
      let last: Spot = at;
      for (let n = 0; n < 160 && points.length < LAMPS.count; n++) {
        const near = all.filter((c) => Math.hypot(c.x - last[0], c.z - last[1]) < 45);
        const f = site(task.rng.pick(near.length > 0 ? near : all)).foot(0.7, 1);
        if (!f) continue;
        if ([at, ...points].some(([x, z]) => Math.hypot(x - f.x, z - f.z) < LAMPS.gap[0] * 0.8)) continue;
        if (Math.hypot(f.x - last[0], f.z - last[1]) > LAMPS.gap[1]) continue;
        const d = ways.from(last)(f.x + f.nx * 0.6, f.z + f.nz * 0.6);
        if (d < LAMPS.gap[0] * 0.8 || d > LAMPS.gap[1] * 1.25) continue;
        last = [f.x, f.z];
        points.push(last);
      }
      if (points.length === LAMPS.count) return { at, points, keep: 1.8 };
    }
    return null;
  },

  /** Four voices in a half circle, and somebody in the middle of it. */
  melody: (desk, errand) => {
    const found = round(MELODY.radius + 0.7)(desk, errand);
    if (!found) return null;
    const [x, z] = found.at;
    const points = MELODY.notes.map((_, i): Spot => {
      const a = ((i - 1.5) / 1.5) * 1.15;
      return [x + Math.sin(a) * MELODY.radius, z + 0.4 - Math.cos(a) * MELODY.radius];
    });
    const { field } = desk.task;
    return points.every(([px, pz]) => field.wallDistance(px, pz) > 0.6) ? { ...found, points } : null;
  },

  /** Four hiding places, as far apart as the level allows. */
  thief: ({ caves, site }) => {
    const points: Spot[] = [];
    for (const cell of [...caves(), ...caves()]) {
      if (points.length === 4) break;
      const f = site(cell).foot(1, 0.8, -1, 0.9);
      if (f && points.every(([x, z]) => Math.hypot(x - f.x, z - f.z) > 22)) points.push([f.x, f.z]);
    }
    return points.length > 2 ? { at: points[0], points, keep: 0.6 } : null;
  },

  letter: somebody,
  parts: (desk, errand) => (errand.part === 0 ? somebody(desk, errand) : round(2.6)(desk, errand)),
};

/** Gives every tale of this level its places. Returns false if one of them finds none: then the level is dug anew. */
export function settleErrands(
  task: Task,
  can: (x: number, z: number) => boolean,
  taken: Ring[],
  out: Extras,
): boolean {
  const { plan, level, seed, rng, field, map, cells, prefix, realm } = task;
  if (realm.bosses.length > 0) return true;
  const errands = errandsOf(seed, plan.layer, level);
  if (errands.length === 0) return true;
  const desk: Desk = {
    ...{ task, out, taken },
    caves: () => {
      const list = cells.filter((c) => c.role !== 'start');
      rng.shuffle(list);
      return list;
    },
    site: (cell) => new Site(rng, field, cell, can, taken),
    ways: new Ways(map, can),
  };
  for (const e of errands) {
    const found = PLACERS[e.tale.kind](desk, e);
    if (!found) return false;
    const [x, z] = found.at;
    taken.push([x, z, found.keep]);
    const points = found.points ?? [];
    if (e.tale.kind !== 'lead') for (const [px, pz] of points) taken.push([px, pz, 1.1]);
    out.quests.push({
      ...{ id: `${prefix}-${e.tale.id}`, tale: e.tale.id, part: e.part, x, z, points },
      ...(found.turn !== undefined && { turn: found.turn }),
    });
  }
  return true;
}
