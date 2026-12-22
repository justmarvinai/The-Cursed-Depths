import type { RoomField } from '../room/field.ts';

const CELL = 0.5;
const COLS = 56;
const ROWS = 34;
const OX = -(COLS * CELL) / 2;
const OZ = -(ROWS * CELL) / 2;
const FAR = 1e6;

/** Shared way-finding: every cell knows the shortest way to the player around obstacles. */
export class FlowField {
  private readonly cost = new Float32Array(COLS * ROWS);
  private readonly open: Uint8Array;
  private readonly queue = new Int32Array(COLS * ROWS * 8);

  constructor(field: RoomField, clearance = 0.42) {
    this.open = new Uint8Array(COLS * ROWS);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        this.open[r * COLS + c] =
          field.distance(OX + (c + 0.5) * CELL, OZ + (r + 0.5) * CELL) > clearance ? 1 : 0;
  }

  update(targetX: number, targetZ: number): void {
    this.cost.fill(FAR);
    const c0 = Math.floor((targetX - OX) / CELL);
    const r0 = Math.floor((targetZ - OZ) / CELL);
    if (c0 < 0 || r0 < 0 || c0 >= COLS || r0 >= ROWS) return;
    const start = r0 * COLS + c0;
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
          if (!this.open[j]) continue;
          // No cutting corners past obstacles.
          if (dx !== 0 && dz !== 0 && (!this.open[i + dx] || !this.open[i + dz * COLS])) continue;
          const next = this.cost[i] + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1);
          if (next < this.cost[j] - 1e-3 && tail < this.queue.length) {
            this.cost[j] = next;
            this.queue[tail++] = j;
          }
        }
    }
  }

  /** Writes the direction of travel into `out`. Zero if the target cannot be reached. */
  direction(x: number, z: number, out: { x: number; z: number }): void {
    const c = Math.floor((x - OX) / CELL);
    const r = Math.floor((z - OZ) / CELL);
    out.x = 0;
    out.z = 0;
    let best = this.cost[r * COLS + c] ?? FAR;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (c + dx < 0 || c + dx >= COLS || r + dz < 0 || r + dz >= ROWS) continue;
        const v = this.cost[(r + dz) * COLS + c + dx];
        if (v < best) {
          best = v;
          out.x = OX + (c + dx + 0.5) * CELL - x;
          out.z = OZ + (r + dz + 0.5) * CELL - z;
        }
      }
    const l = Math.hypot(out.x, out.z);
    if (l > 1e-4) {
      out.x /= l;
      out.z /= l;
    }
  }
}
