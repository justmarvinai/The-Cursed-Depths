import type { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, PackSpot, Realm } from '../map.ts';
import type { PropPlacement, RoomLight } from '../rooms/types.ts';
import type { Extras, LayerPlan } from '../world/compose.ts';
import { clearings, DEG } from '../world/furnish.ts';
import type { Room } from './caves.ts';
import { crowd } from './crowd.ts';
import { settleErrands } from './errands.ts';
import { hide } from './hollows.ts';
import { noTraps, type Scene } from './kits.ts';
import type { Cell } from './layout.ts';
import { LEVEL } from './numbers.ts';
import { veins } from './ores.ts';
import { raise } from './pillars.ts';
import { darken } from './shadows.ts';
import { reachable, Site } from './site.ts';
import { lull } from './sleepers.ts';
import { SHRINE_LIGHTS, WONDER_PROPS, wonders } from './wonders.ts';

export interface Task {
  plan: LayerPlan;
  level: number;
  prefix: string;
  /** Of the whole game. It decides which tales happen in which level. */
  seed: number;
  cells: readonly Cell[];
  /** Wide places of the caves that were dug for this game. */
  rooms: ReadonlyMap<Cell, readonly Room[]>;
  map: GameMap;
  realm: Realm;
  field: RoomField;
  /** Graves and statues of the handmade places. */
  shells: readonly PropPlacement[];
  rng: Rng;
}

/** Everybody who lives in this level and in the ones around it, in groups that somebody has tried together. */
export function crowds(plan: LayerPlan, level: number): PackSpot['kinds'][] {
  const near = plan.plans.filter((p) => Math.abs(p.depth - level) <= 1 && !p.bosses);
  return near.flatMap((p) => (p.packs ?? []).filter((o) => !o.champion).map((o) => o.kinds));
}

/** A small group of things with its back to a wall. */
function stage(site: Site, scene: Scene, props: PropPlacement[], lights: RoomLight[]): void {
  const f = site.foot(0.15, scene.half, 0.9, 1);
  if (!f) return;
  for (const side of [-1, 1])
    for (const deep of [0.6, 2])
      if (site.field.dry(f.x + side * (scene.half - 0.3), f.z + deep) < (deep > 1 ? 0.5 : 0.05)) return;
  // Everybody has to get past it.
  if (!site.open(f.x, f.z + 4, 1.1)) return;
  site.take(f.x, f.z + 1.2, scene.half + 0.2);
  for (const p of scene.props) props.push({ ...p, x: p.x + f.x, z: p.z + f.z });
  for (const l of scene.lights ?? []) lights.push({ ...l, x: l.x + f.x, z: l.z + f.z });
}

/**
 * Fills the caves of a level: who lives there, what can be found, what is dangerous, and small scenes.
 * Returns nothing if the hero could not reach everything that the door asks for.
 */
export function settle(task: Task): Extras | null {
  const { plan, level, prefix, cells, rooms, map, realm, field, rng } = task;
  const { kit } = plan;
  const can = reachable(
    field,
    map.bounds,
    map.start,
    realm.cracks,
    realm.gates.filter((g) => !g.boss),
  );
  const near = (x: number, z: number, r: number): boolean => {
    for (let a = 0; a < 6.28; a += 0.5) if (can(x + Math.sin(a) * r, z + Math.cos(a) * r)) return true;
    return can(x, z);
  };
  const { door, exit, bosses } = realm;
  if (door && !can(door.x, door.z + 2)) return null;
  if (!bosses.length && !door && !exit) return null;
  if (!realm.keepsakes.every((k) => near(k.x, k.z, 1.1))) return null;
  if (!realm.packs.every((p) => near(p.x, p.z, 1.2))) return null;

  const taken = clearings(map, realm);
  for (const p of [...map.props, ...task.shells]) taken.push([p.x, p.z, 0.8]);
  for (const p of realm.packs) taken.push([p.x, p.z, 2]);
  const traps = noTraps();
  const levers = new Map<string, readonly [number, number, number]>();
  const out: Extras = {
    ...{
      packs: [],
      chests: [],
      camps: [],
      traders: [],
      sleepers: [],
      hollows: [],
      quests: [],
      ores: [],
      forges: [],
      wonders: [],
      critters: [],
      levers,
    },
    ...{ traps, props: [], lights: [] },
  };
  const groups = crowds(plan, level);
  const scenes = [...kit.scenes];
  rng.shuffle(scenes);
  const strong = realm.packs.filter((p) => p.guard || p.champion).length;
  let guards = bosses.length > 0 ? 0 : Math.max(1, LEVEL.strong(level) - strong);

  const pack = (site: Site, room: Room, id: string, more: Partial<PackSpot>): boolean => {
    const at = site.ground(1.7, 2.2, room) ?? site.ground(1.7, 2.2);
    if (!at) return false;
    site.take(...at, 2.2);
    out.packs.push({
      id,
      x: at[0],
      z: at[1],
      radius: Math.min(4, room.r),
      budget: LEVEL.budget(level),
      kinds: rng.pick(groups),
      ...more,
    });
    return true;
  };

  cells.forEach((cell, i) => {
    const wide = rooms.get(cell);
    if (!wide) return;
    const site = new Site(rng, field, cell, can, taken);
    const id = `${prefix}.${i}`;
    if (cell.role === 'start') {
      if (bosses.length === 0) {
        const at = site.ground(2.6, 2.6, wide[0]) ?? site.ground(2.2, 2);
        if (at) {
          site.take(...at, 3.2);
          out.camps.push({ id: `fire-${prefix}`, x: at[0], z: at[1] });
        }
      }
      if (level % LEVEL.trader === 0) {
        const at = site.ground(2.4, 2.4, wide[1]) ?? site.ground(2.2, 2);
        if (at) {
          site.take(...at, 3);
          out.traders.push({ id: `trader-${prefix}`, x: at[0], z: at[1], turn: rng.range(-12, 12) });
        }
      }
    } else if (cell.role === 'end') {
      if (pack(site, wide[0], `${id}a`, { guard: true })) guards--;
      pack(site, wide[rng.int(1, 2)], `${id}b`, { beside: true });
    } else {
      const free = [...wide];
      rng.shuffle(free);
      let beside = false;
      for (let n = 0; n < Math.min(LEVEL.packs, free.length); n++) {
        // The last one is left for the door.
        const guard = guards > 1 && n === 0;
        const more: Partial<PackSpot> = guard ? { guard } : beside ? { beside: true } : {};
        if (pack(site, free[n], `${id}${'ab'[n]}`, more) && guard) {
          guards--;
          beside = true;
        }
      }
    }
    // As far from the way through as possible
    if (cell.role !== 'start') {
      let best = null;
      for (let n = 0; n < 8; n++) {
        const f = site.foot(0.7, 1.4, 0.2, 0.9);
        if (f && (!best || site.inside(f.x, f.z) > site.inside(best.x, best.z))) best = f;
      }
      if (best) {
        site.take(best.x, best.z, 1.6);
        out.chests.push({
          ...{ id: `${id}-chest`, x: best.x, z: best.z },
          turn: Math.round(Math.atan2(best.nx, best.nz) * DEG),
        });
      }
    }
    for (let n = 0; n < (cell.role === 'cave' ? 2 : 1); n++) {
      const scene = scenes.pop();
      if (scene) stage(site, scene, out.props, out.lights);
    }
    if (cell.role === 'cave') kit.traps(site, level, traps);
  });
  if (!settleErrands(task, can, taken, out)) return null;
  veins(task, can, taken, out);
  if (!bosses.length)
    for (const cell of cells)
      if (cell.role !== 'start') raise(new Site(rng, field, cell, can, taken), kit, out.props);
  if (kit.shadow && !bosses.length) darken(task, can, taken, out, traps);
  // A locked chamber is only fun if its lever is somewhere else.
  for (const { id, x, z, boss } of realm.gates) {
    if (boss) continue;
    if (can(x, z - 4)) return null;
    const far = cells.filter((c) => c.role !== 'start' && Math.hypot(c.x - x, c.z - z) > 30);
    rng.shuffle(far);
    for (const cell of far) {
      const f = new Site(rng, field, cell, can, taken).foot(0.55, 1.2, 0.2, 0.9);
      if (!f) continue;
      taken.push([f.x, f.z, 1.6]);
      levers.set(id, [f.x, f.z, Math.round(Math.atan2(f.nx, f.nz) * DEG)]);
      break;
    }
    if (!levers.has(id)) return null;
  }
  if (guards > 0) return null;
  crowd(task, groups, taken, out);
  lull(task, can, taken, out);
  hide(task, can, taken, out);
  wonders(task, can, taken, out);
  for (const { id, kind, gift, x, z, turn } of out.wonders) {
    out.props.push({ kind: WONDER_PROPS[kind], x, z, turn });
    const [nx, nz] = [Math.sin(turn / DEG), Math.cos(turn / DEG)];
    // The lamp of an altar goes out when somebody has taken its gift.
    if (gift)
      out.lights.push({
        ...{ kind: SHRINE_LIGHTS[gift], x: x + nx * 0.9, y: 2.7, z: z + nz * 0.9 },
        ...{ strength: 0.5, hollow: id },
      });
    else if (kind === 'well') out.lights.push({ kind: 'ice', x, y: 1.1, z, strength: 0.5 });
    // Somebody has to see the brass shine.
    else out.lights.push({ kind: 'lantern', x: x + nx * 1.1, y: 2.5, z: z + nz * 1.1, strength: 0.55 });
  }
  return out;
}
