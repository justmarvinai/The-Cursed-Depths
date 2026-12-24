import type { RoomField } from '../room/field.ts';

const CELL = 0.5;
const COLS = 84;
const ROWS = 72;
const FAR = 1e6;
/**
 * Tight places count like many cells, so everybody walks around them. But small animals leap into them and have to
 * come out again: a place for a rat is far, a place where nothing fits is very far.
 */
const TIGHT = [
  { clearance: 0.29, cost: 4 },
  { clearance: 0.05, cost: 14 },
] as const;

/**
 * Shared way-finding: every cell knows the shortest way to the player around obstacles.
 * The map covers the surroundings of the player and moves along.
 */
export class FlowField {
  private readonly cost = new Float32Array(COLS * ROWS).fill(FAR);
  /** 0 is rock, 1 free ground, more a tight place: how many cells it counts for. */
  private readonly price = new Uint8Array(COLS * ROWS);
  private readonly queue = new Int32Array(COLS * ROWS * 8);
  private readonly field: RoomField;
  private readonly clearance: number;
  /** Keeps away from lava and from the void. */
  private readonly dry: boolean;
  private ox = 0;
  private oz = 0;

  constructor(field: RoomField, clearance = 0.42, dry = true) {
    this.field = field;
    this.clearance = clearance;
    this.dry = dry && field.perilous;
  }

  update(targetX: number, targetZ: number): void {
    // The map sits on a fixed grid, so the same place always belongs to the same cell.
    this.ox = (Math.floor(targetX / CELL) - COLS / 2) * CELL;
    this.oz = (Math.floor(targetZ / CELL) - ROWS / 2) * CELL;
    const { price } = this;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) price[r * COLS + c] = this.priceAt(c, r);
    this.cost.fill(FAR);
    const start = Math.floor((targetZ - this.oz) / CELL) * COLS + Math.floor((targetX - this.ox) / CELL);
    this.cost[start] = 0;
    this.queue[0] = start;
    let head = 0;
    let tail = 1;
    while (head < tail) {
      const i = this.queue[head++];
      const c = i % COLS;
      const r = (i / COLS) | 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dz === 0) || c + dx < 0 || c + dx >= COLS || r + dz < 0 || r + dz >= ROWS)
            continue;
          const j = i + dx + dz * COLS;
          if (!price[j]) continue;
          const tight = price[i] > 1 || price[j] > 1;
          // No cutting corners past obstacles.
          if (!tight && dx !== 0 && dz !== 0 && (price[i + dx] !== 1 || price[i + dz * COLS] !== 1)) continue;
          const length = dx !== 0 && dz !== 0 ? Math.SQRT2 : 1;
          const next = this.cost[i] + length * (tight && i !== start ? price[j] : 1);
          if (next >= this.cost[j] - 1e-3 || tail >= this.queue.length) continue;
          // The player may stand in a corner without everybody losing the way.
          const link = i === start ? length : tight ? this.link(c, r, dx, dz) : 1;
          if (link === 0) continue;
          const real = tight ? this.cost[i] + link : next;
          if (real >= this.cost[j] - 1e-3) continue;
          this.cost[j] = real;
          this.queue[tail++] = j;
        }
    }
  }

  private room(x: number, z: number): number {
    return this.dry ? this.field.dry(x, z) : this.field.distance(x, z);
  }

  private priceAt(c: number, r: number): number {
    const d = this.room(this.ox + (c + 0.5) * CELL, this.oz + (r + 0.5) * CELL);
    return d > this.clearance ? 1 : (TIGHT.find((t) => d > t.clearance)?.cost ?? 0);
  }

  /** What a step out of or into a tight place costs. 0 if rock is in between: two such cells can lie on both sides of a thin wall. */
  private link(c: number, r: number, dx: number, dz: number): number {
    const middle = this.priceAt(c + dx / 2, r + dz / 2);
    // The same in both directions, or somebody could walk to and fro between two cells.
    const from = this.price[r * COLS + c] || TIGHT[1].cost;
    const to = this.price[(r + dz) * COLS + c + dx] || TIGHT[1].cost;
    return middle && Math.max(middle, from, to) * Math.hypot(dx, dz);
  }

  /** Squeezed between walls, where no cell knows the way: go to where there is more room. */
  private away(x: number, z: number, out: { x: number; z: number }): void {
    let most = this.room(x, z) + 0.01;
    for (let i = 0; i < 8; i++) {
      const [dx, dz] = [Math.sin((i * Math.PI) / 4) * 0.3, Math.cos((i * Math.PI) / 4) * 0.3];
      const d = this.room(x + dx, z + dz);
      if (d <= most) continue;
      most = d;
      out.x = dx;
      out.z = dz;
    }
  }

  /** Metres to walk from here to the player. Very large if there is no way. */
  steps(x: number, z: number): number {
    const c = Math.floor((x - this.ox) / CELL);
    const r = Math.floor((z - this.oz) / CELL);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return FAR;
    let best = FAR;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        if (c + dx >= 0 && c + dx < COLS && r + dz >= 0 && r + dz < ROWS)
          best = Math.min(best, this.cost[(r + dz) * COLS + c + dx]);
    return best * CELL;
  }

  /** Writes the direction of travel into `out`. Zero if the target cannot be reached. */
  direction(x: number, z: number, out: { x: number; z: number }): void {
    const c = Math.floor((x - this.ox) / CELL);
    const r = Math.floor((z - this.oz) / CELL);
    out.x = 0;
    out.z = 0;
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) {
      // Beyond the map: straight on until its edge.
      const [dx, dz] = [this.ox + (COLS / 2) * CELL - x, this.oz + (ROWS / 2) * CELL - z];
      const far = Math.hypot(dx, dz);
      out.x = dx / far;
      out.z = dz / far;
      return;
    }
    const tight = this.price[r * COLS + c] !== 1;
    let best = tight ? FAR : this.cost[r * COLS + c];
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (c + dx < 0 || c + dx >= COLS || r + dz < 0 || r + dz >= ROWS || (dx === 0 && dz === 0)) continue;
        const link = tight ? this.link(c, r, dx, dz) : 0;
        if (tight && link === 0) continue;
        const v = this.cost[(r + dz) * COLS + c + dx] + link;
        if (v < best) {
          best = v;
          out.x = this.ox + (c + dx + 0.5) * CELL - x;
          out.z = this.oz + (r + dz + 0.5) * CELL - z;
        }
      }
    if (best >= FAR) this.away(x, z, out);
    const l = Math.hypot(out.x, out.z);
    if (l > 1e-4) {
      out.x /= l;
      out.z /= l;
    }
  }
}
