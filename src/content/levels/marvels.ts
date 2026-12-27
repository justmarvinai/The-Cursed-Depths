import { Rng } from '../../shared/rng.ts';
import type { MarvelSpot, Spot } from '../map.ts';
import {
  BUDS,
  type BudKind,
  GAS,
  MARVEL_COUNT,
  MARVEL_OF,
  MARVEL_PROPS,
  type MarvelKind,
  OMEN_FROM,
  OMEN_OF,
  THIN_ICE,
} from '../marvels.ts';
import type { Extras } from '../world/compose.ts';
import { DEG, type Ring } from '../world/furnish.ts';
import type { Task } from './settle.ts';
import { Site } from './site.ts';

/** Two of them never touch. */
const APART = 9;
/** Metres around a group of enemies in which gas and thin ice are worth something. */
const FIGHTS = 9;

/**
 * What only this stage has, and near its end the first sign of the next one. All of it comes after everything
 * else and has luck of its own: nothing else in a level depends on it.
 */
export function marvels(
  {
    cells,
    field,
    level,
    plan,
    prefix,
    realm,
    map,
    seed,
  }: Pick<Task, 'cells' | 'field' | 'level' | 'plan' | 'prefix' | 'realm' | 'map' | 'seed'>,
  can: (x: number, z: number) => boolean,
  taken: Ring[],
  out: Extras,
  task = false,
): void {
  if (realm.bosses.length > 0) return;
  const rng = new Rng((seed * 6101 + level * 130363 + prefix.length * 17) >>> 0, 53);
  const packs = [...realm.packs, ...out.packs];
  const lairs = new Set(packs.map((p) => `${p.x}/${p.z}`));
  // Enemies may stand on ice and in gas. That is what it is for.
  const things = taken.filter(([x, z]) => !lairs.has(`${x}/${z}`));
  const sites = cells
    .filter((c) => c.role !== 'start')
    .map((cell) => ({
      site: new Site(rng, field, cell, can, taken),
      flat: new Site(rng, field, cell, can, things),
    }));
  if (sites.length === 0) return;

  const apart = (x: number, z: number): boolean =>
    out.marvels.every((m) => Math.hypot(m.x - x, m.z - z) > APART) &&
    Math.hypot(x - map.start[0], z - map.start[1]) > 12;
  const add = (kind: MarvelKind, x: number, z: number, more: Partial<MarvelSpot> = {}): void => {
    out.marvels.push({
      id: `${prefix}-${kind}${out.marvels.length + 1}`,
      kind,
      x,
      z,
      r: 0,
      turn: 0,
      ...more,
    });
  };
  /** Even ground where somebody has to fight. */
  const flatland = (kind: 'gas' | 'ice', [least, most]: readonly [number, number]): boolean => {
    for (let i = 0; i < 60; i++) {
      const { flat } = rng.pick(sites);
      const r = Math.round((kind === 'ice' && i > 25 ? least : rng.range(least, most)) * 10) / 10;
      // Later tries are content with a smaller one closer to the walls.
      const at =
        kind === 'gas'
          ? flat.ground(r * 0.62, 1)
          : flat.ground(i < 25 ? r + 0.1 : r * 0.86, i < 25 ? r - 0.7 : r - 1.1);
      if (!at || !apart(...at)) continue;
      if (i < 40 && !packs.some((p) => Math.hypot(p.x - at[0], p.z - at[1]) < FIGHTS)) continue;
      const bird = kind === 'gas' ? perch(at, r) : undefined;
      if (kind === 'gas' && !bird) continue;
      add(kind, ...at, { r, ...(bird && { bird }) });
      things.push([...at, r]);
      return true;
    }
    return false;
  };
  /** The pole with the cage stands where the bad air ends. */
  const perch = ([x, z]: Spot, r: number): Spot | undefined => {
    for (let i = 0; i < 24; i++) {
      // Best behind the gas, where nothing covers it.
      const a = Math.PI + rng.range(-1, 1) * Math.min(Math.PI, 0.5 + i * 0.15);
      const [bx, bz] = [x + Math.sin(a) * (r + 0.5), z + Math.cos(a) * (r + 0.5)];
      if (!can(bx, bz) || field.wallDistance(bx, bz) < 0.5) continue;
      if (things.some(([tx, tz, tr]) => Math.hypot(tx - bx, tz - bz) < tr * 0.6 + 0.4)) continue;
      return [bx, bz];
    }
    return undefined;
  };
  const buds: BudKind[] = [];
  const bud = (): boolean => {
    for (let i = 0; i < 30; i++) {
      const at = rng.pick(sites).site.ground(1.1, 1.1);
      if (!at || !apart(...at)) continue;
      if (i < 18 && !packs.some((p) => Math.hypot(p.x - at[0], p.z - at[1]) < FIGHTS)) continue;
      if (buds.length === 0) buds.push(...BUDS, ...(['thorns', 'sleep'] as const));
      const [kind] = buds.splice(rng.int(0, buds.length - 1), 1);
      add('bud', ...at, { bud: kind, turn: rng.int(0, 359), r: 0.5 });
      taken.push([...at, 1.2]);
      return true;
    }
    return false;
  };
  const upright = (kind: 'basin' | 'mirror'): boolean => {
    for (let i = 0; i < 24; i++) {
      const { site } = rng.pick(sites);
      const f = site.foot(0.95, 1.5, i < 16 ? 0.3 : 0, 0.9);
      if (!f || !apart(f.x, f.z) || !site.open(f.x + f.nx * 1.7, f.z + f.nz * 1.7, 0.8)) continue;
      add(kind, f.x, f.z, { r: 0.7, turn: Math.round(Math.atan2(f.nx, f.nz + 0.7) * DEG) });
      taken.push([f.x, f.z, 1.7]);
      return true;
    }
    return false;
  };
  const build = (kind: MarvelKind): boolean =>
    kind === 'gas'
      ? flatland('gas', GAS.radius)
      : kind === 'ice'
        ? flatland('ice', THIN_ICE.radius)
        : kind === 'bud'
          ? bud()
          : upright(kind);

  const own = MARVEL_OF[plan.look];
  // The very first level is there to learn how to walk.
  if (own && (plan.look !== 1 || level > 1)) {
    const { caves, task: few } = MARVEL_COUNT[own];
    for (let n = task ? few : rng.int(...caves); n > 0; n--) build(own);
  }
  const omen = OMEN_OF[plan.look];
  if (omen && level >= OMEN_FROM) build(omen);
  for (const { kind, x, z, turn, bird } of out.marvels) {
    const prop = MARVEL_PROPS[kind];
    if (prop) out.props.push({ kind: prop, x: bird?.[0] ?? x, z: bird?.[1] ?? z, turn });
    if (kind === 'basin')
      out.lights.push({
        kind: 'fire',
        x: x + Math.sin(turn / DEG),
        y: 2.6,
        z: z + Math.cos(turn / DEG),
        strength: 0.55,
      });
    if (kind === 'mirror')
      out.lights.push({
        kind: 'soul',
        x: x + Math.sin(turn / DEG) * 1.3,
        y: 2.7,
        z: z + Math.cos(turn / DEG) * 1.3,
        strength: 0.5,
      });
  }
}
