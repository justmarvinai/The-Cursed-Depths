import { Rng } from '../../shared/rng.ts';
import type { WonderSpot } from '../map.ts';
import type { PropKind, RoomLight } from '../rooms/types.ts';
import { BLESSINGS, type BlessingId, CRITTER, GONG, SHRINE, WELL } from '../wonders.ts';
import type { Extras } from '../world/compose.ts';
import { DEG, type Foot, type Ring } from '../world/furnish.ts';
import { CELL } from './layout.ts';
import type { Task } from './settle.ts';
import { Site } from './site.ts';

/** The part of each that stands still. */
export const WONDER_PROPS = {
  shrine: 'shrine',
  well: 'wishWell',
  gong: 'gongFrame',
} as const satisfies Record<WonderSpot['kind'], PropKind>;

/** Which of the lamps shines above each gift. */
export const SHRINE_LIGHTS = {
  hammer: 'fire',
  wind: 'ice',
  stone: 'soul',
  vein: 'bloom',
  hearth: 'fire',
} as const satisfies Record<BlessingId, RoomLight['kind']>;

/** What stands there for each of them, and the lamp that shows it. */
export function showWonders(out: Pick<Extras, 'wonders' | 'props' | 'lights'>): void {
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
}

/** Turned a little out of the rock, so that the camera sees its face. */
const facing = (f: Foot): number => Math.round(Math.atan2(f.nx, f.nz + 0.7) * DEG);

/**
 * Altars, wells, gongs and small animals. They come last and have luck of their own, so that nothing else in a
 * level depends on them.
 */
export function wonders(
  {
    cells,
    field,
    level,
    map,
    prefix,
    realm,
    seed,
  }: Pick<Task, 'cells' | 'field' | 'level' | 'map' | 'prefix' | 'realm' | 'seed'>,
  can: (x: number, z: number) => boolean,
  taken: Ring[],
  out: Extras,
): void {
  if (realm.bosses.length > 0) return;
  const rng = new Rng((seed * 7919 + level * 104729 + prefix.length * 31) >>> 0, 47);
  const sites = cells.map((cell) => ({ cell, site: new Site(rng, field, cell, can, taken) }));
  const deep = sites.filter(({ cell }) => cell.role !== 'start');
  const add = (kind: WonderSpot['kind'], x: number, z: number, turn: number, room: number): void => {
    const gift = kind === 'shrine' ? { gift: rng.pick(BLESSINGS) } : {};
    out.wonders.push({ id: `${prefix}-${kind}`, kind, x, z, turn, ...gift });
    taken.push([x, z, room]);
  };
  const altar = (): boolean => {
    rng.shuffle(deep);
    for (const { site } of deep) {
      const f = site.foot(0.95, 1.5, 0.35, 0.9);
      if (!f || !site.open(f.x + f.nx * 1.7, f.z + f.nz * 1.7, 0.8)) continue;
      add('shrine', f.x, f.z, facing(f), 1.7);
      return true;
    }
    return false;
  };
  const well = (): boolean => {
    rng.shuffle(sites);
    for (const { site } of sites) {
      const at = site.ground(2.7, 2.3);
      if (!at) continue;
      add('well', at[0], at[1], rng.int(0, 359), 2.2);
      return true;
    }
    return false;
  };
  /** Where somebody has to fight. */
  const gong = (): boolean => {
    const packs = [...realm.packs, ...out.packs];
    rng.shuffle(deep);
    for (const { site } of deep)
      for (let i = 0; i < 6; i++) {
        const f = site.foot(1.1, 1.5, 0.35, 0.9);
        if (!f || !packs.some((p) => Math.hypot(p.x - f.x, p.z - f.z) < GONG.dazes)) continue;
        if (!site.open(f.x + f.nx * 2, f.z + f.nz * 2, 0.9)) continue;
        add('gong', f.x, f.z, facing(f), 1.8);
        return true;
      }
    return false;
  };
  const all = [
    { build: altar, chance: SHRINE.chance },
    { build: well, chance: WELL.chance },
    { build: gong, chance: GONG.chance },
  ];
  rng.shuffle(all);
  // Every level has at least one.
  for (const { build, chance } of all) if (out.wonders.length === 0 || rng.chance(chance)) build();
  // Small animals sit at the foot of the walls, between everything that stands there.
  let holes = rng.int(...CRITTER.holes);
  for (let i = 0; i < 900 && holes > 0; i++) {
    const { x: cx, z: cz } = rng.pick(cells);
    const [x, z] = [cx + rng.range(-CELL.w / 2, CELL.w / 2), cz + rng.range(-CELL.d / 2, CELL.d / 2)];
    const wall = field.wallDistance(x, z);
    if (wall < 0.5 || wall > 1.5 || field.dry(x, z) < 0.5 || field.pondDistance(x, z) > -0.2) continue;
    if (!can(x, z) || Math.hypot(x - map.start[0], z - map.start[1]) < 6) continue;
    if (taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r * 0.5 + 0.3)) continue;
    if (out.critters.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 5)) continue;
    holes--;
    out.critters.push([x, z]);
  }
}
