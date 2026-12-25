import type { GameMap, Spot } from '../map.ts';

/** Metres between two points of the map of distances. */
const STEP = 1;

/** Measures ways along the ground, around all corners. */
export class Ways {
  private readonly x0: number;
  private readonly z0: number;
  private readonly cols: number;
  private readonly open: Uint8Array;

  constructor({ bounds }: GameMap, can: (x: number, z: number) => boolean) {
    const [x0, z0, x1, z1] = bounds;
    [this.x0, this.z0] = [x0, z0];
    this.cols = Math.ceil((x1 - x0) / STEP) + 1;
    const rows = Math.ceil((z1 - z0) / STEP) + 1;
    this.open = new Uint8Array(this.cols * rows);
    for (let i = 0; i < this.open.length; i++) {
      const [x, z] = [x0 + (i % this.cols) * STEP, z0 + Math.floor(i / this.cols) * STEP];
      if (can(x, z)) this.open[i] = 1;
    }
  }

  /** Metres from this point to every other one. Whoever asks for a spot that nobody can reach gets infinity. */
  from([x, z]: Spot): (x: number, z: number) => number {
    const { cols, open } = this;
    const far = new Float32Array(open.length).fill(Number.POSITIVE_INFINITY);
    const index = (px: number, pz: number): number =>
      Math.round((pz - this.z0) / STEP) * cols + Math.round((px - this.x0) / STEP);
    const queue: number[] = [];
    // The point itself may be solid, like a fire. Then the ground around it counts.
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const i = index(x + dx, z + dz);
        if (!open[i]) continue;
        far[i] = Math.hypot(dx, dz);
        queue.push(i);
      }
    for (const i of queue)
      for (const j of [i - 1, i + 1, i - cols, i + cols])
        if (open[j] && far[j] > far[i] + STEP) {
          far[j] = far[i] + STEP;
          queue.push(j);
        }
    return (px, pz) => far[index(px, pz)] ?? Number.POSITIVE_INFINITY;
  }
}
