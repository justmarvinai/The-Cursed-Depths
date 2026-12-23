import { PLAYER } from '../../content/balance.ts';
import { angleOf } from '../../shared/math.ts';
import type { World } from '../world.ts';

/** How a platform is divided when the lake rises. */
export const TIDE_GRID = { cols: 5, rows: 2 } as const;
/** Metres at the edge of a flooded part that are still safe. */
const SHORE = 0.18;

type Edges = readonly [number, number, number, number];

/** Lava that covers parts of a platform for a while. The pattern is shown long before it comes. */
export interface Flood {
  id: number;
  edges: Edges;
  /** One entry for each part, row by row from the north. */
  wet: readonly boolean[];
  state: 'warn' | 'high' | 'ebb';
  t: number;
  warn: number;
  stays: number;
  ebbs: number;
}

/** A row of flames that runs from north to south. There are holes in it. */
export interface FireWall {
  id: number;
  x0: number;
  x1: number;
  /** Where it is, now and one step ago, and where it ends. */
  z: number;
  pz: number;
  end: number;
  speed: number;
  half: number;
  /** Middle of each hole, and half of its width. */
  holes: readonly number[];
  hole: number;
  damage: number;
  /** Seconds until it starts to run. */
  wait: number;
  hit: boolean;
}

/** What the Colossus does with its lake: floods and walls of fire. */
export class Tide {
  flood: Flood | null = null;
  readonly walls: FireWall[] = [];
  private nextId = 1;

  clear(): void {
    this.flood = null;
    this.walls.length = 0;
  }

  rise(
    world: World,
    edges: Edges,
    parts: readonly number[],
    times: { warn: number; stays: number; ebbs: number },
  ): void {
    const wet = Array.from({ length: TIDE_GRID.cols * TIDE_GRID.rows }, (_, i) => parts.includes(i));
    this.flood = { id: this.nextId++, edges, wet, state: 'warn', t: 0, ...times };
    world.emit({ type: 'tide', phase: 'warn', duration: times.warn });
  }

  /** Number of the part that this point lies in, or -1 outside. */
  partAt(x: number, z: number): number {
    if (!this.flood) return -1;
    const [x0, z0, x1, z1] = this.flood.edges;
    const c = Math.floor(((x - x0) / (x1 - x0)) * TIDE_GRID.cols);
    const r = Math.floor(((z - z0) / (z1 - z0)) * TIDE_GRID.rows);
    if (c < 0 || r < 0 || c >= TIDE_GRID.cols || r >= TIDE_GRID.rows) return -1;
    return r * TIDE_GRID.cols + c;
  }

  /** Will this point drown, or has it already? */
  marked(x: number, z: number): boolean {
    const { flood } = this;
    return flood !== null && flood.state !== 'ebb' && (flood.wet[this.partAt(x, z)] ?? false);
  }

  /** Is there lava here right now? */
  covers(x: number, z: number): boolean {
    const { flood } = this;
    if (flood?.state !== 'high') return false;
    if (!flood.wet[this.partAt(x, z)]) return false;
    // Close to a dry part it is only wet stone.
    for (const [dx, dz] of [
      [SHORE, 0],
      [-SHORE, 0],
      [0, SHORE],
      [0, -SHORE],
    ]) {
      const i = this.partAt(x + dx, z + dz);
      if (i >= 0 && !flood.wet[i]) return false;
    }
    return true;
  }

  send(world: World, wall: Omit<FireWall, 'id' | 'hit' | 'pz'>): void {
    const w: FireWall = { ...wall, id: this.nextId++, pz: wall.z, hit: false };
    this.walls.push(w);
    world.emit({ type: 'fireWall', wall: w.id, x: (w.x0 + w.x1) / 2, z: w.z, duration: w.wait });
  }

  step(world: World, dt: number): void {
    const { flood } = this;
    if (flood) {
      flood.t += dt;
      if (flood.state === 'warn' && flood.t >= flood.warn) {
        flood.state = 'high';
        flood.t = 0;
        world.emit({ type: 'tide', phase: 'rise', duration: flood.stays });
      } else if (flood.state === 'high' && flood.t >= flood.stays) {
        flood.state = 'ebb';
        flood.t = 0;
        world.emit({ type: 'tide', phase: 'ebb', duration: flood.ebbs });
      } else if (flood.state === 'ebb' && flood.t >= flood.ebbs) this.flood = null;
    }
    const p = world.player;
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      if (w.wait > 0) {
        w.wait -= dt;
        continue;
      }
      w.pz = w.z;
      w.z += w.speed * dt;
      if (w.z > w.end) {
        this.walls.splice(i, 1);
        continue;
      }
      if (w.hit || p.state === 'dead' || p.x < w.x0 || p.x > w.x1) continue;
      const reach = w.half + PLAYER.radius * 0.5;
      if (p.z < w.pz - reach || p.z > w.z + reach) continue;
      if (w.holes.some((h) => Math.abs(p.x - h) < w.hole - PLAYER.radius * 0.3)) continue;
      w.hit = p.takeHit(world, w.damage, angleOf(0, 1), true, { element: 'fire', burn: true });
    }
  }
}
