import type { RoomField } from '../room/field.ts';

const CELL = 0.5;
const COLS = 84;
const ROWS = 72;
const FAR = 1e6;

/**
 * Shared way-finding: every cell knows the shortest way to the player around obstacles.
 * The map covers the surroundings of the player and moves along.
 */
export class FlowField {
  private readonly cost = new Float32Array(COLS * ROWS).fill(FAR);
  private readonly open = new Uint8Array(COLS * ROWS);
  private readonly queue = new Int32Array(COLS * ROWS * 8);
  private readonly field: RoomField;
  private readonly clearance: number;
  private ox = 0;
  private oz = 0;

  constructor(field: RoomField, clearance = 0.42) {
    this.field = field;
    this.clearance = clearance;
  }

  update(targetX: number, targetZ: number): void {
    // The map sits on a fixed grid, so the same place always belongs to the same cell.
    this.ox = (Math.floor(targetX / CELL) - COLS / 2) * CELL;
    this.oz = (Math.floor(targetZ / CELL) - ROWS / 2) * CELL;
    const { field, open } = this;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        open[r * COLS + c] =
          field.distance(this.ox + (c + 0.5) * CELL, this.oz + (r + 0.5) * CELL) > this.clearance ? 1 : 0;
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
          if (!open[j]) continue;
          // No cutting corners past obstacles.
          if (dx !== 0 && dz !== 0 && (!open[i + dx] || !open[i + dz * COLS])) continue;
          const next = this.cost[i] + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1);
          if (next < this.cost[j] - 1e-3 && tail < this.queue.length) {
            this.cost[j] = next;
            this.queue[tail++] = j;
          }
        }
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
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    let best = this.cost[r * COLS + c];
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (c + dx < 0 || c + dx >= COLS || r + dz < 0 || r + dz >= ROWS) continue;
        const v = this.cost[(r + dz) * COLS + c + dx];
        if (v < best) {
          best = v;
          out.x = this.ox + (c + dx + 0.5) * CELL - x;
          out.z = this.oz + (r + dz + 0.5) * CELL - z;
        }
      }
    const l = Math.hypot(out.x, out.z);
    if (l > 1e-4) {
      out.x /= l;
      out.z /= l;
    }
  }
}
