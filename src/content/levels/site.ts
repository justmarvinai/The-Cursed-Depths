import type { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { CrackSpot, GateSpot, Spot } from '../map.ts';
import { CRACK, GATE } from '../realm.ts';
import { DEG, type Foot, narrows, type Ring } from '../world/furnish.ts';
import { CELL, type Cell } from './layout.ts';

const STEP = 0.5;

/**
 * Everywhere somebody can walk to from here, without a jump, a broken wall or an open gate. `room` is half the
 * width that every way must have. The hero needs 0.42 to squeeze through.
 */
export function reachable(
  field: RoomField,
  bounds: readonly [number, number, number, number],
  start: Spot,
  cracks: readonly CrackSpot[],
  gates: readonly GateSpot[] = [],
  room = 0.45,
  /** Whoever dashes also gets over poison, lava and the void. */
  leaps = false,
): (x: number, z: number) => boolean {
  const [x0, z0, x1, z1] = bounds;
  const cols = Math.ceil((x1 - x0) / STEP);
  const rows = Math.ceil((z1 - z0) / STEP);
  const seen = new Uint8Array(cols * rows);
  const shut = [
    ...cracks.map((c) => ({ ...c, w: CRACK.w, d: CRACK.d })),
    ...gates.map((g) => ({ ...g, w: GATE.w, d: GATE.d })),
  ];
  const blocked = (x: number, z: number): boolean =>
    shut.some((c) => {
      const [sin, cos] = [Math.sin(c.turn / DEG), Math.cos(c.turn / DEG)];
      const [dx, dz] = [x - c.x, z - c.z];
      return Math.abs(dx * cos - dz * sin) < c.w + 0.4 && Math.abs(dx * sin + dz * cos) < c.d + STEP / 2;
    });
  const index = (x: number, z: number): number =>
    Math.round((z - z0) / STEP) * cols + Math.round((x - x0) / STEP);
  const queue = [index(...start)];
  seen[queue[0]] = 1;
  for (const i of queue)
    for (const j of [i - 1, i + 1, i - cols, i + cols]) {
      if (j < 0 || j >= seen.length || seen[j] === 1) continue;
      const x = x0 + (j % cols) * STEP;
      const z = z0 + Math.floor(j / cols) * STEP;
      if (field.distance(x, z) < room) continue;
      if (!leaps && (field.dry(x, z) < 0.3 || field.bogDistance(x, z) > -0.1)) continue;
      if (blocked(x, z)) continue;
      seen[j] = 1;
      queue.push(j);
    }
  return (x, z) => seen[index(x, z)] === 1;
}

/** Metres to the next rock, lava, void, poison or water. */
export const firmGround = (field: RoomField, x: number, z: number): number =>
  Math.min(field.dry(x, z), -field.bogDistance(x, z), -field.pondDistance(x, z));

/** One cell of a level while it is being filled. Finds free ground, and remembers what already stands somewhere. */
export class Site {
  readonly rng: Rng;
  readonly field: RoomField;
  readonly cell: Cell;
  private readonly can: (x: number, z: number) => boolean;
  private readonly taken: Ring[];

  constructor(
    rng: Rng,
    field: RoomField,
    cell: Cell,
    can: (x: number, z: number) => boolean,
    /** Shared by all cells of the level. */
    taken: Ring[],
  ) {
    this.rng = rng;
    this.field = field;
    this.cell = cell;
    this.can = can;
    this.taken = taken;
  }

  take(x: number, z: number, r: number): void {
    this.taken.push([x, z, r]);
  }

  free(x: number, z: number, r: number): boolean {
    return !this.taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + r);
  }

  /** Can the hero stand here? */
  open(x: number, z: number, room: number): boolean {
    return (
      this.field.wallDistance(x, z) >= room && firmGround(this.field, x, z) >= room * 0.8 && this.can(x, z)
    );
  }

  /** Free ground with this much room around it, close to a point or anywhere in the cell. */
  ground(room: number, keep: number, near?: { x: number; z: number; r: number }): Spot | null {
    const { rng, cell } = this;
    for (let i = 0; i < 90; i++) {
      let [x, z] = [0, 0];
      if (near) {
        const a = rng.range(0, 6.283);
        // Every try looks a little further away.
        const far = Math.sqrt(rng.next()) * near.r * (0.3 + i / 40);
        [x, z] = [cell.x + near.x + Math.sin(a) * far, cell.z + near.z + Math.cos(a) * far];
      } else {
        x = cell.x + rng.range(-CELL.w / 2, CELL.w / 2);
        z = cell.z + rng.range(-CELL.d / 2, CELL.d / 2);
      }
      if (this.open(x, z, room) && this.free(x, z, keep)) return [x, z];
    }
    return null;
  }

  /** The foot of a wall, this far away from the rock. `facing` asks for walls that look at the camera. */
  foot(far: number, keep: number, facing = -1, dry = 0.4): Foot | null {
    const { rng, cell, field } = this;
    const n = { x: 0, z: 0 };
    for (let i = 0; i < 260; i++) {
      let x = cell.x + rng.range(-CELL.w / 2, CELL.w / 2);
      let z = cell.z + rng.range(-CELL.d / 2, CELL.d / 2);
      const d = field.wallDistance(x, z);
      if (d < 0.1 || d > 1.8) continue;
      for (let k = 0; k < 4; k++) {
        field.away(x, z, n);
        const off = far - field.wallDistance(x, z);
        x += n.x * off * 0.8;
        z += n.z * off * 0.8;
      }
      field.away(x, z, n);
      if (n.z < facing || !this.free(x, z, keep)) continue;
      // In front of it somebody has to be able to stand.
      const [fx, fz] = [x + n.x * 1.1, z + n.z * 1.1];
      if (firmGround(field, x, z) < dry || !this.can(fx, fz) || field.wallDistance(fx, fz) < far + 0.5)
        continue;
      // Not in the mouth of a tunnel, where nobody would get past it.
      if (narrows(field, x, z, far)) continue;
      return { x, z, nx: n.x, nz: n.z };
    }
    return null;
  }

  /** Metres to the nearest tunnel that leads out of this cell. */
  inside(x: number, z: number): number {
    const { cell } = this;
    return Math.min(
      ...cell.links.map(({ mouth }) => Math.hypot(cell.x + mouth[0] - x, cell.z + mouth[1] - z)),
    );
  }
}
