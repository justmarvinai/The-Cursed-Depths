import { PROP_COLLIDERS, type RoomTemplate } from '../../content/rooms.ts';
import { clamp } from '../../shared/math.ts';
import { fbm } from '../../shared/noise.ts';

export const FIELD_CELL = 0.2;
export const HALF_W = 15;
export const HALF_D = 10;

/**
 * The room as a map of distances: how far is the nearest obstacle from any point?
 * Collision, enemy navigation and the visible rock walls all read the same map,
 * so what the player sees is exactly what blocks them.
 */
export class RoomField {
  readonly cols = Math.round((HALF_W * 2) / FIELD_CELL) + 1;
  readonly rows = Math.round((HALF_D * 2) / FIELD_CELL) + 1;
  /** Distance to rock only. Used to build the walls. */
  readonly walls: Float32Array;
  /** Distance to rock and props. Used for collision. */
  readonly solid: Float32Array;

  constructor(template: RoomTemplate) {
    this.walls = this.buildWalls(template.map);
    this.solid = this.walls.slice();
    for (const p of template.props) {
      const shape = PROP_COLLIDERS[p.kind];
      if (!shape || (p.y ?? 0) > 0.6 || p.tilt) continue;
      const scale = p.scale ?? 1;
      const a = ((p.turn ?? 0) * Math.PI) / 180;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      this.each((i, x, z) => {
        const dx = x - p.x;
        const dz = z - p.z;
        let d: number;
        if ('r' in shape) d = Math.hypot(dx, dz) - shape.r * scale;
        else {
          const qx = Math.abs(dx * cos - dz * sin) - shape.w * scale;
          const qz = Math.abs(dx * sin + dz * cos) - shape.d * scale;
          d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
        }
        if (d < this.solid[i]) this.solid[i] = d;
      });
    }
  }

  private each(fn: (i: number, x: number, z: number) => void): void {
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++)
        fn(r * this.cols + c, c * FIELD_CELL - HALF_W, r * FIELD_CELL - HALF_D);
  }

  private buildWalls(map: readonly string[]): Float32Array {
    const h = map.length;
    const w = map[0].length;
    const isRock = (cx: number, cz: number): boolean => map[cz]?.[cx] !== '.';
    // Outside the map, open edge cells continue as tunnels.
    const rockAt = (cx: number, cz: number): boolean =>
      isRock(clamp(cx, 0, w - 1), clamp(cz, 0, h - 1)) || cz < 0 || cz >= h;
    const range = 3;
    const raw = new Float32Array(this.cols * this.rows);
    this.each((i, x, z) => {
      const gx = x + w / 2;
      const gz = z + h / 2;
      const cx = Math.floor(gx);
      const cz = Math.floor(gz);
      const here = rockAt(cx, cz);
      let best = range;
      for (let j = -range; j <= range; j++)
        for (let k = -range; k <= range; k++) {
          if (rockAt(cx + k, cz + j) === here) continue;
          const dx = Math.max(cx + k - gx, 0, gx - (cx + k + 1));
          const dz = Math.max(cz + j - gz, 0, gz - (cz + j + 1));
          best = Math.min(best, Math.hypot(dx, dz));
        }
      raw[i] = here ? -best : best;
    });
    // Two blur passes round the corners, then noise makes the line look dug by hand.
    const soft = this.blur(this.blur(raw, 3), 3);
    this.each((i, x, z) => {
      soft[i] += fbm(x * 0.55, 3.7, z * 0.55, 3) * 0.75 - 0.05;
    });
    return soft;
  }

  private blur(src: Float32Array, r: number): Float32Array {
    const tmp = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    const n = r * 2 + 1;
    for (let z = 0; z < this.rows; z++)
      for (let x = 0; x < this.cols; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += src[z * this.cols + clamp(x + k, 0, this.cols - 1)];
        tmp[z * this.cols + x] = s / n;
      }
    for (let z = 0; z < this.rows; z++)
      for (let x = 0; x < this.cols; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += tmp[clamp(z + k, 0, this.rows - 1) * this.cols + x];
        out[z * this.cols + x] = s / n;
      }
    return out;
  }

  private sample(map: Float32Array, x: number, z: number): number {
    const gx = clamp((x + HALF_W) / FIELD_CELL, 0, this.cols - 1.001);
    const gz = clamp((z + HALF_D) / FIELD_CELL, 0, this.rows - 1.001);
    const cx = Math.floor(gx);
    const cz = Math.floor(gz);
    const fx = gx - cx;
    const fz = gz - cz;
    const i = cz * this.cols + cx;
    const top = map[i] + (map[i + 1] - map[i]) * fx;
    const bottom = map[i + this.cols] + (map[i + this.cols + 1] - map[i + this.cols]) * fx;
    return top + (bottom - top) * fz;
  }

  distance(x: number, z: number): number {
    return this.sample(this.solid, x, z);
  }

  wallDistance(x: number, z: number): number {
    return this.sample(this.walls, x, z);
  }

  /** Pushes a circle out of anything solid. Returns true if it touched something. Flying bodies only meet rock. */
  resolve(body: { x: number; z: number }, radius: number, flying = false): boolean {
    const map = flying ? this.walls : this.solid;
    let touched = false;
    for (let i = 0; i < 4; i++) {
      const d = this.sample(map, body.x, body.z);
      if (d >= radius) return touched;
      touched = true;
      const e = FIELD_CELL * 0.75;
      let nx = this.sample(map, body.x + e, body.z) - this.sample(map, body.x - e, body.z);
      let nz = this.sample(map, body.x, body.z + e) - this.sample(map, body.x, body.z - e);
      const len = Math.hypot(nx, nz);
      if (len < 1e-5) {
        // Flat spot in the middle of an obstacle: move towards the room centre.
        nx = -body.x;
        nz = -body.z;
      }
      const l = Math.hypot(nx, nz) || 1;
      body.x += (nx / l) * (radius - d + 0.001);
      body.z += (nz / l) * (radius - d + 0.001);
    }
    return touched;
  }

  /** Moves a circle in small steps, so fast bodies cannot pass through walls. */
  move(body: { x: number; z: number }, dx: number, dz: number, radius: number, flying = false): boolean {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
    let touched = false;
    for (let i = 0; i < steps; i++) {
      body.x += dx / steps;
      body.z += dz / steps;
      if (this.resolve(body, radius, flying)) touched = true;
    }
    return touched;
  }

  /** Can a circle travel in a straight line between two points? */
  lineClear(x0: number, z0: number, x1: number, z1: number, radius: number): boolean {
    const len = Math.hypot(x1 - x0, z1 - z0);
    let t = 0;
    while (t < len) {
      const d = this.distance(x0 + ((x1 - x0) * t) / len, z0 + ((z1 - z0) * t) / len);
      if (d < radius * 0.9) return false;
      t += Math.max(0.1, d - radius * 0.5);
    }
    return true;
  }
}
