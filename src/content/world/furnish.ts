import type { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, Realm } from '../map.ts';
import { taleOf } from '../quests/tales.ts';
import type { PartSpot, Step } from '../works/types.ts';
import { type CellPlan, halfOf } from './plan.ts';

export type Ring = readonly [number, number, number];

/** A point at the foot of a wall. The normal points away from the rock. */
export interface Foot {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

const STEP = 0.7;
export const DEG = 180 / Math.PI;

/** Ground that machines and traps need for themselves. */
function busy(parts: readonly PartSpot[]): Ring[] {
  const out: Ring[] = [];
  /** Boards of riddles stay free as a whole. */
  const boards = new Set<string>();
  const line = (ax: number, az: number, bx: number, bz: number, r: number): void => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / r));
    for (let k = 0; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, r]);
  };
  for (const p of parts) {
    const [dx, dz] = [Math.sin((p.turn ?? 0) / DEG), Math.cos((p.turn ?? 0) / DEG)];
    if (p.kind === 'dart') line(p.x, p.z, p.x + dx * p.reach, p.z + dz * p.reach, 1.1);
    else if (p.kind === 'boulder') line(p.x, p.z, ...p.to, 1.6);
    else if (p.kind === 'blade')
      line(p.x - dx * p.reach, p.z - dz * p.reach, p.x + dx * p.reach, p.z + dz * p.reach, 1);
    else if (p.kind === 'mover')
      for (let i = 0; i < p.path.length - 1; i++)
        line(...p.path[i], ...p.path[i + 1], Math.max(p.w, p.d) + 0.4);
    else if (p.kind === 'gate') out.push([p.x, p.z, p.w + 1]);
    else if (p.kind === 'stone') {
      const [x0, z0, x1, z1] = p.within ?? [p.x, p.z, p.x, p.z];
      const key = `${x0}/${z0}`;
      if (!boards.has(key) || !p.within) for (let x = x0; x <= x1; x += 2) line(x, z0, x, z1, 1.9);
      boards.add(key);
    } else if ('w' in p) {
      const long = Math.max(p.w, p.d);
      const [ux, uz] = p.w > p.d ? [dz, -dx] : [dx, dz];
      line(p.x - ux * long, p.z - uz * long, p.x + ux * long, p.z + uz * long, Math.min(p.w, p.d) + 0.6);
    } else if (p.kind !== 'order' && p.kind !== 'latch' && p.kind !== 'brood') out.push([p.x, p.z, 1.7]);
  }
  return out;
}

/** Everything that needs free ground around it. */
export function clearings(map: GameMap, realm: Realm): Ring[] {
  const out: Ring[] = [[map.start[0], map.start[1], 2.5]];
  for (const c of realm.camps) out.push([c.x, c.z, 3.4]);
  for (const c of realm.chests) out.push([c.x, c.z, 1.7]);
  for (const k of realm.keepsakes) out.push([k.x, k.z, 1.5]);
  for (const t of realm.traders) out.push([t.x, t.z + 0.6, 3.1]);
  for (const c of realm.cracks) out.push([c.x, c.z, 3]);
  for (const q of realm.quests) {
    const { kind } = taleOf(q.tale);
    out.push([q.x, q.z, kind === 'hold' || kind === 'melody' || kind === 'wager' ? 4 : 1.6]);
    // A fire is somewhere else, and has a ring of its own.
    if (kind !== 'lead') for (const [x, z] of q.points) out.push([x, z, 1.2]);
  }
  for (const o of realm.ores) out.push([o.x, o.z, 1.3]);
  for (const h of realm.hollows) {
    const [dx, dz] = [Math.sin(h.turn / DEG), Math.cos(h.turn / DEG)];
    out.push([h.x + dx * 0.6, h.z + dz * 0.6, 1.9]);
  }
  for (const s of realm.sleepers) out.push([s.x, s.z, 1.6]);
  for (const g of realm.gates) {
    out.push([g.x, g.z, 3.2]);
    if (g.lever) out.push([g.lever[0], g.lever[1], 1.8]);
  }
  for (const a of realm.ambushes) {
    out.push([a.x, a.z, 5.4]);
    for (const [x, z] of a.bars) out.push([x, z, 3]);
    for (const [x, z] of a.spawns) out.push([x, z, 1.3]);
  }
  for (const b of realm.bosses) for (const [x, z] of b.bars) out.push([x, z, 2.6]);
  for (const [x, z] of map.traps?.spikes ?? []) out.push([x, z, 2]);
  for (const [x, z] of [...(map.traps?.geysers ?? []), ...(map.traps?.slabs ?? [])]) out.push([x, z, 1.8]);
  for (const [x, z, turn] of [
    ...(map.traps?.vents ?? []),
    ...(map.traps?.spears ?? []),
    ...(map.traps?.jets ?? []),
  ]) {
    const [dx, dz] = [Math.sin(turn / DEG), Math.cos(turn / DEG)];
    for (const far of [0, 1.6, 3.2]) out.push([x + dx * far, z + dz * far, 1.5]);
  }
  for (const [x, z] of map.traps?.vines ?? []) out.push([x, z, 1.5]);
  for (const [x, z] of map.traps?.snappers ?? []) out.push([x, z, 1.7]);
  for (const [x, z] of [...(map.traps?.puffs ?? []), ...(map.traps?.dewcups ?? [])]) out.push([x, z, 1.3]);
  for (const [x, z, turn] of map.traps?.rifts ?? []) {
    const [dx, dz] = [Math.sin(turn / DEG), Math.cos(turn / DEG)];
    for (const far of [-2, 0, 2]) out.push([x + dx * far, z + dz * far, 1.5]);
  }
  for (const [x, z] of map.traps?.wells ?? []) out.push([x, z, 2.8]);
  for (const [x, z] of map.traps?.candles ?? []) out.push([x, z, 1.5]);
  for (const [x, z] of map.traps?.kegs ?? []) out.push([x, z, 1.3]);
  for (const t of map.tracks)
    for (let i = 0; i < t.points.length - 1; i++) {
      const [ax, az] = t.points[i];
      const [bx, bz] = t.points[i + 1];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az));
      for (let k = 0; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 1.35]);
    }
  out.push(...busy(realm.works?.parts ?? []), ...trodden(realm.works?.guide ?? []));
  const siege = realm.works?.siege;
  if (siege) {
    out.push([siege.x, siege.z, 6]);
    for (const [x, z] of siege.bars) out.push([x, z, 3]);
    // Whoever comes out of a hole has to get into the hall, and a hero who was thrown into one has to get out.
    for (const [x, z] of siege.spawns) {
      const far = Math.hypot(siege.x - x, siege.z - z) || 1;
      const [dx, dz] = [(siege.x - x) / far, (siege.z - z) / far];
      for (const by of [0, 2.2, 4.4]) out.push([x + dx * by, z + dz * by, 2]);
    }
  }
  if (realm.exit) out.push([realm.exit[0], realm.exit[1], 3]);
  for (const d of [realm.door, realm.back])
    if (d) for (const far of [0, 2.4, 4.8]) out.push([d.x, d.z + far, 2.9]);
  return out;
}

/** Where the way through a level leads. Nothing may stand there. */
function trodden(guide: readonly Step[]): (readonly [number, number, number])[] {
  return guide.flatMap((s): (readonly [number, number, number])[] => {
    if ('unless' in s) return trodden(s.steps);
    return Object.values(s).flatMap((v: unknown) =>
      Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number')
        ? [[v[0], v[1], 1.1] as const]
        : [],
    );
  });
}

const LOOKS = 24;
/** Room that has to stay between a thing and the wall on its other side. */
const PASS = 1;

/** Would something this big leave only a gap in a narrow way? Then there is rock on two sides of it. */
export function narrows(field: RoomField, x: number, z: number, r: number): boolean {
  let sides = 0;
  let before = true;
  for (let i = 0; i <= LOOKS; i++) {
    const a = (i / LOOKS) * Math.PI * 2;
    const free = field.distance(x + Math.sin(a) * (r + PASS), z + Math.cos(a) * (r + PASS)) > 0.1;
    if (i > 0 && free && !before) sides++;
    before = free;
  }
  return sides > 1;
}

/** Everything of one kind keeps its distance from its own kind. */
export class Spread {
  private readonly taken: (readonly [number, number])[] = [];

  add(x: number, z: number): void {
    this.taken.push([x, z]);
  }

  free(x: number, z: number, gap: number): boolean {
    return !this.taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < gap);
  }
}

/** All free spots at the foot of the walls and near them, in a random order that never changes. */
/** Is there rock behind most of something this wide? Whatever hangs on a wall needs one, or it hangs in the air. */
export function backed(field: RoomField, x: number, z: number, turn: number, half: number): boolean {
  const a = (turn * Math.PI) / 180;
  let free = 0;
  for (let i = -4; i <= 4; i++) {
    const u = (i / 4) * half;
    if (field.wallDistance(x + Math.cos(a) * u, z - Math.sin(a) * u) > 0.6) free++;
  }
  return free < 4 && field.wallDistance(x, z) < 0.35;
}

export function survey(
  plan: CellPlan,
  field: RoomField,
  rng: Rng,
): { feet: Foot[]; floor: Foot[]; foot: (f: Foot, far: number) => Foot } {
  const n = { x: 0, z: 0 };
  const feet: Foot[] = [];
  const floor: Foot[] = [];
  const half = halfOf(plan);
  // Nothing stands over a hole or at the bottom of deep water. Only levels with machines ask, older ones stay as they are.
  const firm = (x: number, z: number): boolean =>
    !plan.works || (field.chasmDistance(x, z) < -0.7 && field.sunken(x, z) < 0.4);
  for (let z = plan.z - half.d; z < plan.z + half.d; z += STEP)
    for (let x = plan.x - half.w; x < plan.x + half.w; x += STEP) {
      const px = x + rng.range(-0.3, 0.3);
      const pz = z + rng.range(-0.3, 0.3);
      const d = field.wallDistance(px, pz);
      if (!firm(px, pz)) continue;
      if (d > 0.25 && d < 0.75) {
        field.away(px, pz, n);
        feet.push({ x: px, z: pz, nx: n.x, nz: n.z });
      } else if (d >= 0.9 && d < 2.8) {
        field.away(px, pz, n);
        floor.push({ x: px, z: pz, nx: n.x, nz: n.z });
      }
    }
  rng.shuffle(feet);
  rng.shuffle(floor);

  /** The spot at exactly this distance from the rock. */
  const foot = (f: Foot, far: number): Foot => {
    const at = { ...f };
    for (let i = 0; i < 5; i++) {
      const off = far - field.wallDistance(at.x, at.z);
      at.x += at.nx * off * 0.8;
      at.z += at.nz * off * 0.8;
    }
    return at;
  };
  return { feet, floor, foot };
}
