import type { Carve, GameMap, Spot } from '../../content/map.ts';
import { PROP_COLLIDERS, type PropPlacement } from '../../content/rooms.ts';
import { WATER } from '../../content/works/numbers.ts';
import { clamp } from '../../shared/math.ts';
import { fbm } from '../../shared/noise.ts';

export const FIELD_CELL = 0.2;
/** Distances are not followed further than this. */
const RANGE = 3;
/** Metres into wild water in which somebody still finds ground under their feet. */
const BANK = 0.55;

/** Something that can close a way and open it again: x, z, direction in degrees, half width, half depth. */
export interface Barrier {
  x: number;
  z: number;
  turn: number;
  w: number;
  d: number;
}

interface BarrierSlot extends Barrier {
  c0: number;
  c1: number;
  r0: number;
  r1: number;
  closed: boolean;
  /** The map in this area without any barrier, for bodies on the ground and in the air. */
  ground: Float32Array;
  sky: Float32Array;
}

/** Something that carries over a gap. It can move. */
export interface Support {
  x: number;
  z: number;
  /** Half width and half length. */
  w: number;
  d: number;
  angle: number;
  sin: number;
  cos: number;
  /** Carries right now. */
  firm: boolean;
  vx: number;
  vz: number;
}

/** Deep water: distance to its edge, positive in it. */
export interface Basin {
  id: string;
  map: Float32Array;
  depth: number;
  slope: number;
  /** 1 is full, 0 is empty. */
  level: number;
  /** Where the ceiling hangs into the water. */
  dives: Float32Array | null;
  /** Nobody can swim in it. */
  rapid: boolean;
}

/** Metres from a point to a support, negative on it. */
const supportGap = (s: Support, x: number, z: number, ahead: number): number => {
  const [dx, dz] = [x - s.x - s.vx * ahead, z - s.z - s.vz * ahead];
  const qx = Math.abs(dx * s.cos - dz * s.sin) - s.w;
  const qz = Math.abs(dx * s.sin + dz * s.cos) - s.d;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
};

/** Where a bridge lies on the rock, both together are one firm floor without a seam. */
const joined = (a: number, b: number): number => {
  const h = Math.max(0, 1 - Math.abs(a - b));
  return Math.min(a, b) - h * h * 0.25;
};

/** A room that is dug, but still behind whole rock. */
interface Hollow {
  area: readonly [number, number, number, number];
  whole: Float32Array;
  open: Float32Array;
  buried: boolean;
}

/** Something solid that stands on the ground. */
interface Placed {
  box: Barrier;
  round: boolean;
  /** The cells it can matter for: first column and row, last column and row. */
  area: readonly [number, number, number, number];
  /** Broken: nobody runs into it any more. */
  gone: boolean;
}

const boxDistance = (b: Barrier, x: number, z: number): number => {
  const a = (b.turn * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const qx = Math.abs((x - b.x) * cos - (z - b.z) * sin) - b.w;
  const qz = Math.abs((x - b.x) * sin + (z - b.z) * cos) - b.d;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
};

/** Distance to the edge of a carved shape. Positive inside. */
function carved(s: Exclude<Carve, { kind: 'room' }>, x: number, z: number): number {
  if (s.kind === 'path' || s.kind === 'bridge') {
    let best = 1e9;
    for (let i = 0; i < s.points.length - 1; i++) {
      const [ax, az] = s.points[i];
      const bx = s.points[i + 1][0] - ax;
      const bz = s.points[i + 1][1] - az;
      const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t));
    }
    return s.half - best;
  }
  if (s.kind === 'box') return -boxDistance({ ...s, turn: s.turn ?? 0 }, x, z);
  const a = ((s.turn ?? 0) * Math.PI) / 180;
  const px = ((x - s.x) * Math.cos(a) - (z - s.z) * Math.sin(a)) / s.w;
  const pz = ((x - s.x) * Math.sin(a) + (z - s.z) * Math.cos(a)) / s.d;
  const k = Math.hypot(px, pz);
  const g = Math.hypot(px / s.w, pz / s.d);
  return g < 1e-6 ? Math.min(s.w, s.d) : (k * (1 - k)) / g;
}

/**
 * The world as a map of distances: how far is the nearest obstacle from any point?
 * Collision, enemy navigation and the visible rock walls all read the same map,
 * so what the player sees is exactly what blocks them.
 */
export class RoomField {
  readonly x0: number;
  readonly z0: number;
  readonly cols: number;
  readonly rows: number;
  /** Distance to rock only. Used to build the walls. */
  readonly walls: Float32Array;
  /** Rooms that somebody has yet to find, and the rock in this area with and without them. */
  private readonly hollows = new Map<string, Hollow>();
  /** Distance to rock, props and closed barriers. Used for collision. */
  readonly solid: Float32Array;
  /** Outdoors: distance to the edge of the woods. Nobody walks further, but there is no rock. */
  readonly clearing: Float32Array | null = null;
  /** Slippery ground: distance to its edge, positive on the ice. */
  readonly ice: Float32Array | null = null;
  /** Melted rock: distance to its edge, positive in it. */
  readonly lava: Float32Array | null = null;
  /** Poison water and clear water: distance to the edge, positive in it. */
  readonly bog: Float32Array | null = null;
  readonly pond: Float32Array | null = null;
  /** The void: distance to its edge, positive over it. */
  readonly chasm: Float32Array | null = null;
  /** Wild water. Nobody swims in it: for everybody on foot it is like the void. */
  readonly rapids: Float32Array | null = null;
  /** Bridges and platforms, and water that is deep enough to swim in. */
  readonly supports: Support[] = [];
  readonly basins: Basin[] = [];
  /** Lava in here has turned to stone: left, top, right and bottom edge. */
  cooled: readonly [number, number, number, number] | null = null;
  /** The same for bodies in the air: rock and closed barriers. */
  private air: Float32Array;
  private readonly barriers = new Map<string, BarrierSlot>();
  private readonly placed = new Map<PropPlacement, Placed>();
  /** Stuck bodies are pushed this way. */
  private readonly home: readonly [number, number];

  constructor(map: GameMap) {
    [this.x0, this.z0] = map.bounds;
    this.cols = Math.round((map.bounds[2] - this.x0) / FIELD_CELL) + 1;
    this.rows = Math.round((map.bounds[3] - this.z0) / FIELD_CELL) + 1;
    this.home = map.start;
    this.glows = map.molten === true;
    this.walls = this.outline(map.carve);
    this.air = this.walls;
    this.solid = this.walls.slice();
    if (map.ice?.length) this.ice = this.outline(map.ice);
    // Narrow streams need a calm edge, or a dash would not carry across everywhere.
    if (map.lava?.length) this.lava = this.outline(map.lava, 2, 0.2);
    if (map.bog?.length) this.bog = this.outline(map.bog, 2, 0.35);
    if (map.ponds?.length) this.pond = this.outline(map.ponds, 2, 0.35);
    // Whatever people have cut has straight edges. Everywhere else the rock has broken off.
    const hewn = (map.stone ?? map.look) === 5;
    if (map.chasm?.length)
      this.chasm = hewn ? this.outline(map.chasm, 2, 0.3) : this.outline(map.chasm, 2, 0.55, 0.14);
    for (const b of map.basins ?? []) if (b.rapid) this.rapids = this.outline(b.shape, 2, 0.35);
    for (const b of map.basins ?? [])
      this.basins.push({
        ...{ id: b.id, map: this.outline(b.shape, 2, 0.35), depth: b.depth, slope: b.slope, level: 1 },
        dives: b.dives?.length ? this.outline(b.dives, 1, 0) : null,
        rapid: b.rapid === true,
      });
    if (map.village) {
      this.clearing = this.outline(map.village.clearing);
      this.solid.forEach((d, i, all) => {
        all[i] = Math.min(d, this.clearing?.[i] ?? d);
      });
    }
    this.addProps(map.props);
  }

  addProps(props: readonly PropPlacement[]): void {
    for (const p of props) {
      const shape = PROP_COLLIDERS[p.kind];
      if (!shape || (p.y ?? 0) > 0.6 || p.tilt) continue;
      const scale = p.scale ?? 1;
      const round = 'r' in shape;
      const [w, d] = round ? [shape.r * scale, shape.r * scale] : [shape.w * scale, shape.d * scale];
      const box: Barrier = { x: p.x, z: p.z, turn: p.turn ?? 0, w, d };
      const reach = Math.hypot(w, d) + RANGE;
      const area = this.cells(p.x - reach, p.z - reach, p.x + reach, p.z + reach);
      this.placed.set(p, { box, round, area, gone: false });
      this.each(p.x - reach, p.z - reach, p.x + reach, p.z + reach, (i, x, z) => {
        const far = round ? Math.hypot(x - p.x, z - p.z) - w : boxDistance(box, x, z);
        if (far < this.solid[i]) this.solid[i] = far;
      });
      // Doors remember the ground around them.
      if (this.barriers.size > 0) this.refresh(...area);
    }
  }

  /** Takes a solid thing out of the way, or puts it back. The same object that `addProps` was given. */
  setGone(prop: PropPlacement, gone: boolean): void {
    const it = this.placed.get(prop);
    if (!it || it.gone === gone) return;
    it.gone = gone;
    this.refresh(...it.area);
  }

  /** Works out the map of collisions again for some cells. */
  private refresh(c0: number, r0: number, c1: number, r1: number): void {
    const near = [...this.placed.values()].filter(
      ({ gone, area: [a0, b0, a1, b1] }) => !gone && a0 <= c1 && a1 >= c0 && b0 <= r1 && b1 >= r0,
    );
    const doors = [...this.barriers.values()].filter(
      (o) => o.c0 <= c1 && o.c1 >= c0 && o.r0 <= r1 && o.r1 >= r0,
    );
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const i = r * this.cols + c;
        const x = this.x0 + c * FIELD_CELL;
        const z = this.z0 + r * FIELD_CELL;
        let far = Math.min(this.walls[i], this.clearing?.[i] ?? 1e9);
        for (const { area, round, box } of near) {
          // Exactly the cells that `addProps` has touched, or the map would change a little each time.
          if (c < area[0] || c > area[2] || r < area[1] || r > area[3]) continue;
          far = Math.min(far, round ? Math.hypot(x - box.x, z - box.z) - box.w : boxDistance(box, x, z));
        }
        for (const d of doors) {
          if (c < d.c0 || c > d.c1 || r < d.r0 || r > d.r1) continue;
          const k = (r - d.r0) * (d.c1 - d.c0 + 1) + c - d.c0;
          d.ground[k] = far;
          d.sky[k] = this.walls[i];
        }
        // Doors that are shut stay shut, even where their maps end.
        let shut = 1e9;
        for (const d of doors) if (d.closed) shut = Math.min(shut, boxDistance(d, x, z));
        this.solid[i] = Math.min(far, shut);
        if (this.air !== this.walls) this.air[i] = Math.min(this.walls[i], shut);
      }
  }

  /** Digs into a finished map. Everything that stands there stays where it is. */
  dig(shapes: readonly Carve[]): void {
    if (shapes.length === 0) return;
    const dug = this.outline(shapes);
    // Further away than this the outline knows nothing.
    for (let i = 0; i < dug.length; i++)
      if (dug[i] > -RANGE + 0.01 && dug[i] > this.walls[i]) this.walls[i] = dug[i];
    for (const { area, whole, open } of this.hollows.values()) {
      const w = area[2] - area[0] + 1;
      for (let k = 0; k < whole.length; k++) {
        const i = (area[1] + Math.floor(k / w)) * this.cols + area[0] + (k % w);
        if (dug[i] <= -RANGE + 0.01) continue;
        whole[k] = Math.max(whole[k], dug[i]);
        open[k] = Math.max(open[k], dug[i]);
      }
    }
    // Each shape by itself: they may lie at opposite ends of the map.
    for (const s of shapes) {
      const points = 'points' in s ? s.points : [[s.x, s.z] as const];
      const by = RANGE + 0.6 + ('half' in s ? s.half : 'w' in s ? Math.hypot(s.w, s.d) : 0);
      const xs = points.map((p) => p[0]);
      const zs = points.map((p) => p[1]);
      this.refresh(
        ...this.cells(Math.min(...xs) - by, Math.min(...zs) - by, Math.max(...xs) + by, Math.max(...zs) + by),
      );
    }
  }

  /** Announces a room behind whole rock. As long as it is buried, everybody meets only rock. */
  addHollow(id: string, shapes: readonly Carve[]): void {
    const dug = this.outline(shapes);
    let [c0, r0, c1, r1] = [this.cols, this.rows, 0, 0];
    for (let r = 0, i = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++, i++) {
        if (dug[i] <= -RANGE + 0.01) continue;
        c0 = Math.min(c0, c);
        r0 = Math.min(r0, r);
        c1 = Math.max(c1, c);
        r1 = Math.max(r1, r);
      }
    const w = c1 - c0 + 1;
    const whole = new Float32Array(w * (r1 - r0 + 1));
    const open = new Float32Array(whole.length);
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const i = r * this.cols + c;
        const k = (r - r0) * w + c - c0;
        whole[k] = this.walls[i];
        open[k] = Math.max(this.walls[i], dug[i]);
      }
    this.hollows.set(id, { area: [c0, r0, c1, r1], whole, open, buried: true });
  }

  isBuried(id: string): boolean {
    return this.hollows.get(id)?.buried ?? false;
  }

  /** The rock around a hidden room as it is now: first column and row, width in cells, and the distances. */
  hollowRock(id: string): { c0: number; r0: number; w: number; h: number; walls: Float32Array } | null {
    const v = this.hollows.get(id);
    if (!v) return null;
    const [c0, r0, c1, r1] = v.area;
    return { c0, r0, w: c1 - c0 + 1, h: r1 - r0 + 1, walls: v.buried ? v.whole : v.open };
  }

  /** Opens the way into a hidden room, or puts the rock back. */
  setBuried(id: string, buried: boolean): void {
    const v = this.hollows.get(id);
    if (!v || v.buried === buried) return;
    v.buried = buried;
    const [c0, r0, c1, r1] = v.area;
    const from = buried ? v.whole : v.open;
    const w = c1 - c0 + 1;
    for (let r = r0; r <= r1; r++)
      this.walls.set(from.subarray((r - r0) * w, (r - r0 + 1) * w), r * this.cols + c0);
    this.refresh(c0, r0, c1, r1);
  }

  /** Announces a door. It starts open. Call this after all props are in place. */
  addBarrier(id: string, b: Barrier): void {
    if (this.air === this.walls) this.air = this.walls.slice();
    const reach = Math.hypot(b.w, b.d) + RANGE;
    const [c0, r0, c1, r1] = this.cells(b.x - reach, b.z - reach, b.x + reach, b.z + reach);
    const w = c1 - c0 + 1;
    const ground = new Float32Array(w * (r1 - r0 + 1));
    const sky = new Float32Array(ground.length);
    for (let r = r0; r <= r1; r++) {
      const from = r * this.cols + c0;
      ground.set(this.solid.subarray(from, from + w), (r - r0) * w);
      sky.set(this.walls.subarray(from, from + w), (r - r0) * w);
    }
    this.barriers.set(id, { ...b, c0, c1, r0, r1, closed: false, ground, sky });
  }

  isClosed(id: string): boolean {
    return this.barriers.get(id)?.closed ?? false;
  }

  setClosed(id: string, closed: boolean): void {
    const b = this.barriers.get(id);
    if (!b || b.closed === closed) return;
    b.closed = closed;
    const near = [...this.barriers.values()].filter(
      (o) => o.closed && o.c0 <= b.c1 && o.c1 >= b.c0 && o.r0 <= b.r1 && o.r1 >= b.r0,
    );
    const w = b.c1 - b.c0 + 1;
    for (let r = b.r0; r <= b.r1; r++)
      for (let c = b.c0; c <= b.c1; c++) {
        const x = this.x0 + c * FIELD_CELL;
        const z = this.z0 + r * FIELD_CELL;
        let far = 1e9;
        for (const o of near) far = Math.min(far, boxDistance(o, x, z));
        const k = (r - b.r0) * w + c - b.c0;
        const i = r * this.cols + c;
        this.solid[i] = Math.min(b.ground[k], far);
        this.air[i] = Math.min(b.sky[k], far);
      }
  }

  private cells(x0: number, z0: number, x1: number, z1: number): [number, number, number, number] {
    const c = (x: number): number => clamp(x, 0, this.cols - 1);
    const r = (z: number): number => clamp(z, 0, this.rows - 1);
    return [
      c(Math.floor((x0 - this.x0) / FIELD_CELL)),
      r(Math.floor((z0 - this.z0) / FIELD_CELL)),
      c(Math.ceil((x1 - this.x0) / FIELD_CELL)),
      r(Math.ceil((z1 - this.z0) / FIELD_CELL)),
    ];
  }

  private each(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    fn: (i: number, x: number, z: number) => void,
  ): void {
    const [c0, r0, c1, r1] = this.cells(x0, z0, x1, z1);
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++)
        fn(r * this.cols + c, this.x0 + c * FIELD_CELL, this.z0 + r * FIELD_CELL);
  }

  private outline(shapes: readonly Carve[], soften = 3, rough = 0.75, less = 0.05): Float32Array {
    const raw = new Float32Array(this.cols * this.rows).fill(-RANGE);
    for (const s of shapes) {
      if (s.kind === 'room') {
        this.carveRoom(raw, s);
        continue;
      }
      if ('points' in s && s.points.length > 2) {
        this.carvePath(raw, s);
        continue;
      }
      let [x0, z0, x1, z1] = [1e9, 1e9, -1e9, -1e9];
      const grow = (x: number, z: number, by: number): void => {
        x0 = Math.min(x0, x - by);
        z0 = Math.min(z0, z - by);
        x1 = Math.max(x1, x + by);
        z1 = Math.max(z1, z + by);
      };
      if (s.kind === 'path' || s.kind === 'bridge') for (const [x, z] of s.points) grow(x, z, s.half + RANGE);
      else grow(s.x, s.z, Math.hypot(s.w, s.d) + RANGE);
      const pillar = s.kind === 'pillar' || s.kind === 'bridge';
      this.each(x0, z0, x1, z1, (i, x, z) => {
        const d = clamp(carved(s, x, z), -RANGE, RANGE);
        raw[i] = pillar ? Math.min(raw[i], -d) : Math.max(raw[i], d);
      });
    }
    // Two blur passes round the corners, then noise makes the line look dug by hand.
    const soft = this.blur(this.blur(raw, soften), soften);
    for (let r = 0, i = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++, i++) {
        // Deep inside the rock nobody can see or feel the noise.
        if (soft[i] <= -RANGE + 0.01) continue;
        const x = this.x0 + c * FIELD_CELL;
        const z = this.z0 + r * FIELD_CELL;
        soft[i] += fbm(x * 0.55, 3.7, z * 0.55, 3) * rough - less;
      }
    return soft;
  }

  /** Each part of a way on its own: far from it nothing changes, and long ways have a lot of far. */
  private carvePath(raw: Float32Array, s: Extract<Carve, { points: readonly Spot[] }>): void {
    const pillar = s.kind === 'bridge';
    const by = s.half + RANGE;
    for (let k = 0; k < s.points.length - 1; k++) {
      const [ax, az] = s.points[k];
      const [ex, ez] = s.points[k + 1];
      const [bx, bz] = [ex - ax, ez - az];
      const l = bx * bx + bz * bz || 1;
      this.each(
        Math.min(ax, ex) - by,
        Math.min(az, ez) - by,
        Math.max(ax, ex) + by,
        Math.max(az, ez) + by,
        (i, x, z) => {
          const t = clamp(((x - ax) * bx + (z - az) * bz) / l, 0, 1);
          const d = clamp(s.half - Math.hypot(x - ax - bx * t, z - az - bz * t), -RANGE, RANGE);
          raw[i] = pillar ? Math.min(raw[i], -d) : Math.max(raw[i], d);
        },
      );
    }
  }

  private carveRoom(raw: Float32Array, s: Extract<Carve, { kind: 'room' }>): void {
    const { map, reach } = s;
    const h = map.length;
    const w = map[0].length;
    const rockAt = (cx: number, cz: number): boolean => {
      if (cz < 0 || cz >= h || cx < -reach || cx >= w + reach) return true;
      return map[cz][clamp(cx, 0, w - 1)] !== '.';
    };
    const [hw, hd] = [w / 2 + reach + RANGE, h / 2 + RANGE];
    this.each(s.x - hw, s.z - hd, s.x + hw, s.z + hd, (i, x, z) => {
      const gx = x - s.x + w / 2;
      const gz = z - s.z + h / 2;
      const cx = Math.floor(gx);
      const cz = Math.floor(gz);
      const here = rockAt(cx, cz);
      let best = RANGE;
      for (let j = -RANGE; j <= RANGE; j++)
        for (let k = -RANGE; k <= RANGE; k++) {
          if (rockAt(cx + k, cz + j) === here) continue;
          const dx = Math.max(cx + k - gx, 0, gx - (cx + k + 1));
          const dz = Math.max(cz + j - gz, 0, gz - (cz + j + 1));
          best = Math.min(best, Math.hypot(dx, dz));
        }
      raw[i] = Math.max(raw[i], here ? -best : best);
    });
  }

  /** Mean over a square, as two passes of a running sum. */
  private blur(src: Float32Array, r: number): Float32Array {
    const { cols, rows } = this;
    const tmp = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    const n = r * 2 + 1;
    for (let z = 0; z < rows; z++) {
      const o = z * cols;
      let s = 0;
      for (let k = -r; k <= r; k++) s += src[o + clamp(k, 0, cols - 1)];
      for (let x = 0; x < cols; x++) {
        tmp[o + x] = s / n;
        s += src[o + Math.min(cols - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < cols; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[clamp(k, 0, rows - 1) * cols + x];
      for (let z = 0; z < rows; z++) {
        out[z * cols + x] = s / n;
        s += tmp[Math.min(rows - 1, z + r + 1) * cols + x] - tmp[Math.max(0, z - r) * cols + x];
      }
    }
    return out;
  }

  private sample(map: Float32Array, x: number, z: number): number {
    const gx = clamp((x - this.x0) / FIELD_CELL, 0, this.cols - 1.001);
    const gz = clamp((z - this.z0) / FIELD_CELL, 0, this.rows - 1.001);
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

  onIce(x: number, z: number): boolean {
    return this.ice !== null && this.sample(this.ice, x, z) > 0;
  }

  /** Metres to the edge of the ice, positive on it. */
  iceDistance(x: number, z: number): number {
    return this.ice ? this.sample(this.ice, x, z) : -RANGE;
  }

  /** Metres to the edge of the lava, positive in it. */
  lavaDistance(x: number, z: number): number {
    if (!this.lava) return -RANGE;
    const c = this.cooled;
    if (c && x > c[0] && x < c[2] && z > c[1] && z < c[3]) return -RANGE;
    return this.carried(this.sample(this.lava, x, z), x, z, 0);
  }

  /** Metres to the edge of the poison water and of the clear water, positive in it. */
  bogDistance(x: number, z: number): number {
    return this.bog ? this.sample(this.bog, x, z) : -RANGE;
  }

  pondDistance(x: number, z: number): number {
    return this.pond ? this.sample(this.pond, x, z) : -RANGE;
  }

  /** Metres to the edge of the void, positive over it. */
  chasmDistance(x: number, z: number): number {
    const over = this.gap(x, z);
    return over > -RANGE ? this.carried(over, x, z, 0) : over;
  }

  /** The void and wild water, as if nothing lay over them. */
  private gap(x: number, z: number): number {
    const over = this.chasm ? this.sample(this.chasm, x, z) : -RANGE;
    return this.rapids ? Math.max(over, this.sample(this.rapids, x, z) - BANK) : over;
  }

  /** What is left of a danger where something carries. `ahead`: in so many seconds. */
  private carried(over: number, x: number, z: number, ahead: number): number {
    if (over < -0.6 || this.supports.length === 0) return over;
    let far = over;
    for (const s of this.supports) if (s.firm) far = joined(far, supportGap(s, x, z, ahead));
    return far;
  }

  /** Metres over a gap or in the lava, negative on firm ground: how it is, or how it will be. */
  peril(x: number, z: number, ahead = 0): number {
    let over = -RANGE;
    if (this.chasm || this.rapids) over = this.carried(this.gap(x, z), x, z, ahead);
    if (this.lava)
      over = Math.max(
        over,
        ahead === 0 ? this.lavaDistance(x, z) : this.carried(this.sample(this.lava, x, z), x, z, ahead),
      );
    return over;
  }

  /** Metres that the ground lies below the floor. */
  sunken(x: number, z: number): number {
    let down = 0;
    for (const b of this.basins)
      down = Math.max(down, Math.min(b.depth, Math.max(0, this.sample(b.map, x, z)) * b.slope));
    return down;
  }

  /** Metres of water above the ground. */
  waterDepth(x: number, z: number): number {
    let deep = 0;
    for (const b of this.basins) {
      if (b.level <= 0) continue;
      const down = Math.min(b.depth, Math.max(0, this.sample(b.map, x, z)) * b.slope);
      deep = Math.max(deep, down - (1 - b.level) * b.depth);
    }
    return deep;
  }

  /** Is there rock right above the water? */
  submerged(x: number, z: number): boolean {
    for (const b of this.basins) if (b.dives && b.level > 0.55 && this.sample(b.dives, x, z) > 0) return true;
    return false;
  }

  /** Is there melted rock in the gaps of this map? */
  readonly glows: boolean;

  /** Is the gap of this map a river in which nobody can swim? */
  get wild(): boolean {
    return this.rapids !== null;
  }

  /** Is there something to fall into? */
  get hollow(): boolean {
    return this.chasm !== null || this.rapids !== null;
  }

  /** Is there ground that nobody walks on of their own free will? */
  get perilous(): boolean {
    return this.lava !== null || this.chasm !== null || this.basins.length > 0;
  }

  /** Metres to the nearest obstacle, to the lava or to the void. For everybody who wants to live. */
  dry(x: number, z: number): number {
    return this.safe(this.distance(x, z), x, z);
  }

  private safe(d: number, x: number, z: number): number {
    let far = d;
    if (this.lava) far = Math.min(far, -this.lavaDistance(x, z));
    if (this.chasm || this.rapids) far = Math.min(far, -this.chasmDistance(x, z));
    const wet = WATER.swims * 0.8;
    for (const b of this.basins)
      if (b.level * b.depth > wet)
        far = Math.min(far, (wet + (1 - b.level) * b.depth) / b.slope - this.sample(b.map, x, z));
    return far;
  }

  wallDistance(x: number, z: number): number {
    return this.sample(this.walls, x, z);
  }

  /** Outdoors: distance to the edge of the woods, positive in the open. */
  clearingDistance(x: number, z: number): number {
    return this.clearing ? this.sample(this.clearing, x, z) : this.wallDistance(x, z);
  }

  /** Direction away from the nearest wall. */
  away(x: number, z: number, out: { x: number; z: number }): void {
    const e = 0.5;
    out.x = this.sample(this.walls, x + e, z) - this.sample(this.walls, x - e, z);
    out.z = this.sample(this.walls, x, z + e) - this.sample(this.walls, x, z - e);
    const l = Math.hypot(out.x, out.z);
    if (l < 1e-5) {
      out.x = 0;
      out.z = 1;
      return;
    }
    out.x /= l;
    out.z /= l;
  }

  /**
   * Pushes a circle out of anything solid. Returns true if it touched something. Flying bodies only meet rock,
   * and with `dry` the lava and the void count as solid as well. `lean` is how far the body may be over that edge.
   */
  resolve(body: { x: number; z: number }, radius: number, flying = false, dry = false, lean = 0): boolean {
    const map = flying ? this.air : this.solid;
    const at = (x: number, z: number): number =>
      dry && this.perilous
        ? Math.min(this.sample(map, x, z), this.safe(RANGE, x, z) + lean)
        : this.sample(map, x, z);
    let touched = false;
    for (let i = 0; i < 4; i++) {
      const d = at(body.x, body.z);
      if (d >= radius) return touched;
      touched = true;
      const e = FIELD_CELL * 0.75;
      let nx = at(body.x + e, body.z) - at(body.x - e, body.z);
      let nz = at(body.x, body.z + e) - at(body.x, body.z - e);
      const len = Math.hypot(nx, nz);
      if (len < 1e-5) {
        // Flat spot in the middle of an obstacle.
        nx = this.home[0] - body.x;
        nz = this.home[1] - body.z;
      }
      const l = Math.hypot(nx, nz) || 1;
      body.x += (nx / l) * (radius - d + 0.001);
      body.z += (nz / l) * (radius - d + 0.001);
    }
    return touched;
  }

  /** Moves a circle in small steps, so fast bodies cannot pass through walls. */
  move(
    body: { x: number; z: number },
    dx: number,
    dz: number,
    radius: number,
    flying = false,
    dry = false,
    lean = 0,
  ): boolean {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
    let touched = false;
    for (let i = 0; i < steps; i++) {
      body.x += dx / steps;
      body.z += dz / steps;
      if (this.resolve(body, radius, flying, dry, lean)) touched = true;
    }
    return touched;
  }

  /** Can a circle travel in a straight line between two points? */
  lineClear(x0: number, z0: number, x1: number, z1: number, radius: number, dry = false): boolean {
    const len = Math.hypot(x1 - x0, z1 - z0);
    let t = 0;
    while (t < len) {
      const x = x0 + ((x1 - x0) * t) / len;
      const z = z0 + ((z1 - z0) * t) / len;
      const d = dry ? this.dry(x, z) : this.distance(x, z);
      if (d < radius * 0.9) return false;
      t += Math.max(0.1, d - radius * 0.5);
    }
    return true;
  }
}
