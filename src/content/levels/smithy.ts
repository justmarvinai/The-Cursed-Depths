import { FORGE } from '../forge.ts';
import { HOLLOW } from '../hollows.ts';
import type { HollowSpot } from '../map.ts';
import type { Extras } from '../world/compose.ts';
import { DEG, type Foot, type Ring } from '../world/furnish.ts';
import { buried } from './hollows.ts';
import type { Task } from './settle.ts';

/** The next gate and everything else that stands at the wall of a hall keeps this distance. */
const KEEPS = { gate: 3.9, prop: 1.9 } as const;

/**
 * Behind a wall of the hall lies the smithy of those who worked here first. Nobody can see or open it. The
 * wall falls when the boss does.
 */
export function smithy(task: Task, can: (x: number, z: number) => boolean, taken: Ring[], out: Extras): void {
  const { field, map, prefix, realm } = task;
  const boss = realm.bosses[0];
  // The very last one has nothing behind it but the way home.
  if (!boss || !realm.exit) return;
  const [x0, z0, x1, z1] = boss.hall;
  const mid = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  const r = FORGE.room;
  // Once the boss has fallen, its lake is a floor of stone.
  const { lake } = boss;
  const cools = (x: number, z: number): boolean =>
    lake !== undefined && x > lake[0] && z > lake[1] && x < lake[2] && z < lake[3];
  let best: { f: Foot; room: HollowSpot['room']; score: number } | null = null;
  const n = { x: 0, z: 0 };
  // From the middle to all sides, until the rock begins
  for (let turn = -120; turn <= 120; turn += 1.5) {
    const [sin, cos] = [Math.sin(turn / DEG), -Math.cos(turn / DEG)];
    let far = 3;
    while (far < 24 && field.wallDistance(mid.x + sin * far, mid.z + cos * far) > 0.06) far += 0.06;
    const f = { x: mid.x + sin * far, z: mid.z + cos * far, nx: 0, nz: 0 };
    field.away(f.x, f.z, n);
    f.nx = n.x;
    f.nz = n.z;
    // The camera looks north. A wall in the south would hide what is behind it.
    if (f.nz < -0.1 || !(cools(f.x, f.z) || can(f.x + f.nx * 1.6, f.z + f.nz * 1.6))) continue;
    if (realm.gates.some((g) => Math.hypot(g.x - f.x, g.z - f.z) < KEEPS.gate)) continue;
    if (map.props.some((p) => (p.y ?? 0) < 1 && Math.hypot(p.x - f.x, p.z - f.z) < KEEPS.prop)) continue;
    const deep = HOLLOW.deep + r;
    const room = { x: f.x - f.nx * deep, z: f.z - f.nz * deep, r };
    if (!buried(field, map.bounds, room, f)) continue;
    // Best in the north, where everybody sees it when it opens
    const score = f.nz * 6 - Math.abs(f.x - mid.x) * 0.1;
    if (!best || score > best.score) best = { f, room, score };
  }
  if (!best) return;
  const { f, room } = best;
  const id = `${prefix}-forge`;
  out.hollows.push({
    ...{ id, x: f.x, z: f.z, room, kind: 'forge' },
    turn: Math.round(Math.atan2(f.nx, f.nz) * DEG),
  });
  taken.push([f.x + f.nx * 0.8, f.z + f.nz * 0.8, 2]);
  const { x, z } = room;
  const back = z - r * 0.92;
  const anvil = { x: x - 0.25, z: back + 3.35 };
  out.forges.push({ id: `${id}-anvil`, ...anvil, hollow: id, smith: [anvil.x - 0.1, anvil.z - 0.92] });
  out.props.push(
    { kind: 'forgeHearth', x: x - 0.35, z: back + 1.12 },
    { kind: 'forgeAnvil', ...anvil, turn: 8 },
    { kind: 'forgeRack', x: x - r * 0.74, z: back + r * 0.72, turn: 62 },
    { kind: 'bucket', x: anvil.x + 1.02, z: anvil.z - 0.3, turn: 30 },
    { kind: 'ropeCoil', x: x + r * 0.7, z: back + r * 0.98, turn: 45 },
  );
  out.lights.push(
    { kind: 'fire', x: x - 0.35, y: 1.5, z: back + 1.75, strength: 1.25, hollow: id },
    { kind: 'fire', x: x + 0.4, y: 1.2, z: z + r * 0.4, strength: 0.5, hollow: id },
  );
}
