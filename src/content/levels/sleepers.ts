import type { SleeperSpot } from '../map.ts';
import type { PropPlacement } from '../rooms/types.ts';
import { HIDINGS, SLEEPER } from '../sleepers.ts';
import type { Extras } from '../world/compose.ts';
import { DEG, type Ring } from '../world/furnish.ts';
import type { Task } from './settle.ts';
import { Site } from './site.ts';

/** At most this share of the graves and statues that were there anyway. The others are only stone. */
const SHARE = 0.6;
/** Groups that wake up together stay this far apart. */
const APART = 14;
/** Some more that hold nobody, so nobody can be sure. */
const EMPTY = 2;

/** Decides which graves and statues of a level are not empty, and adds some where there are too few. */
export function lull(
  { map, realm, cells, rooms, field, rng, level, prefix, plan, shells }: Omit<Task, 'seed'>,
  can: (x: number, z: number) => boolean,
  taken: Ring[],
  out: Extras,
  wanted = SLEEPER.count(level),
): void {
  if (realm.bosses.length > 0) {
    out.props.push(...shells);
    return;
  }
  const calm = [
    { x: map.start[0], z: map.start[1] },
    ...[...realm.camps, ...out.camps, ...realm.traders, ...out.traders, ...realm.ambushes],
  ];
  const wild = ({ x, z }: { x: number; z: number }): boolean =>
    calm.every((c) => Math.hypot(c.x - x, c.z - z) > SLEEPER.calm);
  /** Somebody has to be able to walk past, or it would wait forever. */
  const near = ({ x, z }: { x: number; z: number }): boolean => {
    for (let a = 0; a < 6.28; a += 0.4) if (can(x + Math.sin(a) * 1.7, z + Math.cos(a) * 1.7)) return true;
    return false;
  };
  const chosen: PropPlacement[] = [];
  const fill = (p: PropPlacement): void => {
    chosen.push(p);
  };

  const all = [...shells, ...out.props.filter((p) => HIDINGS[p.kind])];
  const fit = all.filter((p) => wild(p) && near(p));
  rng.shuffle(fit);
  const most = Math.min(wanted, Math.ceil(fit.length * SHARE));
  for (const p of fit) {
    if (chosen.length >= most) break;
    if (chosen.includes(p) || chosen.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < APART)) continue;
    fill(p);
    for (const o of fit) {
      if (chosen.length >= most) break;
      if (
        o !== p &&
        !chosen.includes(o) &&
        Math.hypot(o.x - p.x, o.z - p.z) < SLEEPER.chain &&
        rng.chance(0.7)
      )
        fill(o);
    }
  }
  out.props = [...out.props.filter((p) => !HIDINGS[p.kind]), ...all.filter((p) => !chosen.includes(p))];

  // The caves get their own.
  const caves = cells.filter((c) => rooms.has(c) && c.role !== 'start');
  for (let i = 0; i < 40 && chosen.length < wanted + EMPTY; i++) {
    const site = new Site(rng, field, rng.pick(caves), can, taken);
    const model = rng.pick(plan.kit.shells);
    const long = HIDINGS[model]?.shell === 'earth';
    const f = site.foot(long ? 1.35 : 0.85, long ? 1.7 : 1.3);
    if (!f || !wild(f)) continue;
    site.take(f.x, f.z, 1.6);
    const p: PropPlacement = {
      ...{ kind: model, x: f.x, z: f.z },
      turn: Math.round(Math.atan2(f.nx, f.nz) * DEG + rng.range(-14, 14)),
      scale: rng.range(0.94, 1.06),
    };
    if (chosen.length < wanted) fill(p);
    else {
      out.props.push(p);
      if (i > 34 || rng.chance(1 / EMPTY)) break;
    }
  }
  out.sleepers = chosen.map((p, i): SleeperSpot => {
    const kinds = HIDINGS[p.kind]?.kinds ?? [];
    return {
      ...{ id: `${prefix}-sleeper${i}`, x: p.x, z: p.z, turn: p.turn ?? 0, scale: p.scale ?? 1 },
      ...{ model: p.kind, kind: rng.pick(kinds) },
    };
  });
}
