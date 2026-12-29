import * as THREE from 'three';
import { angleDelta, clamp } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';

const COLS = 9;
const ROWS = 11;
const FINE_X = 24;
const FINE_Y = 32;
const LENGTH = 1.22;
const TOP = 0.2;
const BOTTOM = 0.42;

export interface CapeBody {
  /** World positions. Spheres and capsules that push the cloth away. */
  capsules: { a: THREE.Vector3; b: THREE.Vector3; r: number }[];
}

/** Water around the hero. Cloth floats on it instead of falling, and trails behind whoever swims. */
export interface CapeWater {
  /** Height of the surface. */
  y: number;
  /** 0 above the water, 1 in it. */
  share: number;
  /** The hero is below the surface: the cloth floats freely then. */
  under: boolean;
  /** Away from where the hero looks, one unit long. */
  backX: number;
  backZ: number;
}
/** In the water: how much speed is left after one step, how hard it lifts cloth, how hard it pulls it back, and its waves. */
const WATER = { drag: 0.93, lift: 46, most: 7, back: 5.5, wave: 1.9 } as const;

/** The hero's torn cape. The material dyes it. It is made of points joined by threads, pulled by gravity, wind and movement. */
export class Cape {
  readonly mesh: THREE.Mesh;
  private readonly now: Float32Array;
  private readonly old: Float32Array;
  private readonly links: { a: number; b: number; length: number; stiff: number }[] = [];
  private readonly anchors: THREE.Vector3[] = [];
  private readonly lastAnchors: THREE.Vector3[] = [];
  private readonly scale: number;
  private ready = false;
  private time = 0;
  private carry = 0;
  private floor = 0.05;
  private water: CapeWater | null = null;

  constructor(material: THREE.Material, scale: number) {
    this.scale = scale;
    this.now = new Float32Array(COLS * ROWS * 3);
    this.old = new Float32Array(COLS * ROWS * 3);
    const at = (c: number, r: number): THREE.Vector3 => {
      const t = r / (ROWS - 1);
      return new THREE.Vector3(
        ((c / (COLS - 1)) * 2 - 1) * (TOP + (BOTTOM - TOP) * t) * scale,
        -t * LENGTH * scale,
        0,
      );
    };
    const link = (c0: number, r0: number, c1: number, r1: number, stiff: number): void => {
      if (c1 < 0 || c1 >= COLS || r1 >= ROWS) return;
      this.links.push({
        a: r0 * COLS + c0,
        b: r1 * COLS + c1,
        length: at(c0, r0).distanceTo(at(c1, r1)),
        stiff,
      });
    };
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        link(c, r, c, r + 1, 1);
        link(c, r, c + 1, r, 0.8);
        link(c, r, c + 1, r + 1, 0.3);
        link(c, r, c - 1, r + 1, 0.3);
        link(c, r, c, r + 2, 0.12);
        link(c, r, c + 2, r, 0.08);
      }
    for (let c = 0; c < COLS; c++) {
      this.anchors.push(new THREE.Vector3());
      this.lastAnchors.push(new THREE.Vector3());
    }
    this.mesh = new THREE.Mesh(this.geometry(), material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    // All shadows share one material, and which shader it takes depends on what was drawn right before. With one of
    // its own the cape has the right one from the start, whatever somebody wears.
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial();
  }

  private geometry(): THREE.BufferGeometry {
    const n = FINE_X * FINE_Y;
    const g = new THREE.BufferGeometry();
    const detail = new Float32Array(n * 3);
    const color = new Uint8Array(n * 4);
    const surface = new Uint8Array(n * 4);
    const index: number[] = [];
    for (let j = 0; j < FINE_Y; j++)
      for (let i = 0; i < FINE_X; i++) {
        const o = j * FINE_X + i;
        const u = i / (FINE_X - 1);
        const v = j / (FINE_Y - 1);
        detail.set([u * 0.9 + 3, v * 1.3 + 3, 0.5], o * 3);
        const edge = v > 0.955 || u < 0.035 || u > 0.965;
        const dirt = clamp((v - 0.6) * 1.6 + noise3(u * 6, v * 6, 1) * 0.5, 0, 1) * 0.55;
        const shade = 1 - dirt * 0.6;
        const rgb = edge ? [172, 118, 52] : [176 * shade + dirt * 20, 173 * shade + dirt * 14, 168 * shade];
        color.set([rgb[0], rgb[1], rgb[2], 235], o * 4);
        surface.set([235, edge ? 60 : 0, 0, 1], o * 4);
        if (i < FINE_X - 1 && j < FINE_Y - 1)
          index.push(o, o + FINE_X, o + 1, o + 1, o + FINE_X, o + FINE_X + 1);
      }
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage),
    );
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage),
    );
    g.setAttribute('aDetail', new THREE.BufferAttribute(detail, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 4, true));
    g.setAttribute('aSurface', new THREE.BufferAttribute(surface, 4, true));
    g.setIndex(index);
    return g;
  }

  reset(): void {
    this.ready = false;
  }

  /** `chest` maps the hero's rest pose to the world. `ground`: height of what lies below the hero, deep down in a pool. */
  update(chest: THREE.Matrix4, body: CapeBody, dt: number, ground = 0, water?: CapeWater): void {
    this.time += dt;
    this.floor = ground + 0.05;
    this.water = water && water.share > 0.01 ? water : null;
    for (let c = 0; c < COLS; c++) {
      const u = (c / (COLS - 1)) * 2 - 1;
      this.lastAnchors[c].copy(this.anchors[c]);
      this.anchors[c]
        .set(u * TOP, 1.525 - Math.abs(u) * 0.02, -0.135 + Math.abs(u) ** 3 * 0.07)
        .applyMatrix4(chest);
    }
    const first = this.anchors[4];
    if (!this.ready || first.distanceTo(this.lastAnchors[4]) > 2.5) this.drop();
    this.follow();
    this.carry = Math.min(this.carry + dt, 1 / 20);
    const h = 1 / 120;
    const count = Math.floor(this.carry / h);
    this.carry -= count * h;
    for (let s = 1; s <= count; s++) this.substep(h, s / count, body);
    this.refine();
  }

  /**
   * The cloth takes part in the body's movement. Without this, a sudden stop would throw it over
   * the head, and a turn on the heel would wrap it around the face.
   */
  private follow(): void {
    const { now, old } = this;
    const a = this.lastAnchors[4];
    const b = this.anchors[4];
    // Water holds cloth back, so it stays behind.
    const along = 0.5 - 0.3 * (this.water?.share ?? 0);
    const mx = (b.x - a.x) * along;
    const my = (b.y - a.y) * 0.75;
    const mz = (b.z - a.z) * along;
    if (Math.hypot(mx, mz) > 1) return;
    const [l0, r0] = [this.lastAnchors[0], this.lastAnchors[COLS - 1]];
    const [l1, r1] = [this.anchors[0], this.anchors[COLS - 1]];
    const turn = angleDelta(Math.atan2(r0.x - l0.x, r0.z - l0.z), Math.atan2(r1.x - l1.x, r1.z - l1.z));
    // Small turns stay soft, quick ones carry the cloth along.
    const k = turn * clamp(Math.abs(turn) * 9 - 0.35, 0, 0.86);
    const sin = Math.sin(k);
    const cos = Math.cos(k);
    for (let i = COLS; i < COLS * ROWS; i++) {
      const o = i * 3;
      for (const p of [now, old]) {
        const x = p[o] - a.x;
        const z = p[o + 2] - a.z;
        p[o] = a.x + x * cos + z * sin + mx;
        p[o + 1] += my;
        p[o + 2] = a.z - x * sin + z * cos + mz;
      }
    }
  }

  private drop(): void {
    this.ready = true;
    const { now, old } = this;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const a = this.anchors[c];
        this.lastAnchors[c].copy(a);
        const o = (r * COLS + c) * 3;
        const t = r / (ROWS - 1);
        const m = this.anchors[4];
        now[o] = a.x + (a.x - m.x) * t * 1.1;
        now[o + 1] = a.y - t * LENGTH * this.scale;
        now[o + 2] = a.z + (a.z - m.z) * t * 1.1;
      }
    old.set(now);
  }

  private substep(h: number, share: number, body: CapeBody): void {
    const { now, old } = this;
    const gravity = -13 * h * h;
    const t = this.time;
    for (let i = COLS; i < COLS * ROWS; i++) {
      const o = i * 3;
      const gustX = noise3(now[o] * 0.9, t * 1.1, now[o + 2] * 0.9) * 5.5;
      const gustZ = noise3(now[o] * 0.9 + 20, t * 1.1, now[o + 2] * 0.9) * 5.5;
      for (let k = 0; k < 3; k++) {
        const p = now[o + k];
        const v = clamp((p - old[o + k]) * 0.972, -0.06, 0.06);
        old[o + k] = p;
        now[o + k] = p + v + (k === 1 ? gravity : (k === 0 ? gustX : gustZ) * h * h);
      }
      if (this.water) this.float(o, h, this.water, Math.floor(i / COLS) / (ROWS - 1));
    }
    for (let c = 0; c < COLS; c++) {
      const a = this.lastAnchors[c];
      const b = this.anchors[c];
      const o = c * 3;
      now[o] = a.x + (b.x - a.x) * share;
      now[o + 1] = a.y + (b.y - a.y) * share;
      now[o + 2] = a.z + (b.z - a.z) * share;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (const l of this.links) {
        const a = l.a * 3;
        const b = l.b * 3;
        const dx = now[b] - now[a];
        const dy = now[b + 1] - now[a + 1];
        const dz = now[b + 2] - now[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const f = ((d - l.length) / d) * l.stiff * 0.5;
        const wa = l.a < COLS ? 0 : l.b < COLS ? 2 : 1;
        const wb = l.b < COLS ? 0 : l.a < COLS ? 2 : 1;
        now[a] += dx * f * wa;
        now[a + 1] += dy * f * wa;
        now[a + 2] += dz * f * wa;
        now[b] -= dx * f * wb;
        now[b + 1] -= dy * f * wb;
        now[b + 2] -= dz * f * wb;
      }
      for (let i = COLS; i < COLS * ROWS; i++) this.pushOut(i * 3, body);
    }
  }

  /** Takes back most of the fall and the wind, and lets the water carry the cloth. `far`: 0 at the neck, 1 at the hem. */
  private float(o: number, h: number, water: CapeWater, far: number): void {
    const { now, old, time: t } = this;
    const { y, under, backX, backZ, share } = water;
    const h2 = h * h * share;
    const wet = under ? 1 : clamp((y - old[o + 1]) * 9 + 0.6, 0, 1);
    const wave = Math.sin(t * 2.3 - far * 4.4 + old[o] * 1.7) * WATER.wave * far;
    const up = under ? -0.5 + wave : clamp((y + wave * 0.03 - old[o + 1]) * WATER.lift, -13, WATER.most);
    const slow = WATER.drag + (1 - WATER.drag) * (1 - share * wet);
    const side = Math.sin(t * 1.4 + far * 3.1) * WATER.wave * 0.5 * far;
    const push = WATER.back * wet;
    const move = [backX * push + backZ * side, up + 13 * wet, backZ * push - backX * side];
    for (let k = 0; k < 3; k++) {
      const v = now[o + k] - old[o + k];
      now[o + k] = old[o + k] + v * slow + move[k] * h2;
    }
  }

  private pushOut(o: number, body: CapeBody): void {
    const { now, old } = this;
    if (now[o + 1] < this.floor) {
      now[o + 1] = this.floor;
      old[o] += (now[o] - old[o]) * 0.35;
      old[o + 2] += (now[o + 2] - old[o + 2]) * 0.35;
    }
    for (const c of body.capsules) {
      const bx = c.b.x - c.a.x;
      const by = c.b.y - c.a.y;
      const bz = c.b.z - c.a.z;
      const px = now[o] - c.a.x;
      const py = now[o + 1] - c.a.y;
      const pz = now[o + 2] - c.a.z;
      const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1), 0, 1);
      const dx = px - bx * t;
      const dy = py - by * t;
      const dz = pz - bz * t;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= c.r * c.r) continue;
      const d = Math.sqrt(d2) || 1e-5;
      const f = (c.r - d) / d;
      now[o] += dx * f;
      now[o + 1] += dy * f;
      now[o + 2] += dz * f;
    }
  }

  /** Draws a finer, smooth surface through the coarse points. */
  private refine(): void {
    const position = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const normal = this.mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const p = position.array as Float32Array;
    const n = normal.array as Float32Array;
    const { now } = this;
    const w = (t: number): [number, number, number, number] => {
      const t2 = t * t;
      const t3 = t2 * t;
      return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2];
    };
    for (let j = 0; j < FINE_Y; j++)
      for (let i = 0; i < FINE_X; i++) {
        const u = i / (FINE_X - 1);
        // The hem is torn: every column ends at its own height.
        const tear = 0.9 + noise3(u * 7.5, 2.5, 0) * 0.12 + noise3(u * 19, 6, 0) * 0.07;
        const v = (j / (FINE_Y - 1)) * Math.min(1, tear + 0.02);
        const gx = u * (COLS - 1);
        const gy = v * (ROWS - 1);
        const cx = Math.min(COLS - 2, Math.floor(gx));
        const cy = Math.min(ROWS - 2, Math.floor(gy));
        const wx = w(gx - cx);
        const wy = w(gy - cy);
        const o = (j * FINE_X + i) * 3;
        p[o] = p[o + 1] = p[o + 2] = 0;
        for (let b = 0; b < 4; b++) {
          const r = clamp(cy - 1 + b, 0, ROWS - 1);
          for (let a = 0; a < 4; a++) {
            const c = clamp(cx - 1 + a, 0, COLS - 1);
            const k = wx[a] * wy[b];
            const q = (r * COLS + c) * 3;
            p[o] += now[q] * k;
            p[o + 1] += now[q + 1] * k;
            p[o + 2] += now[q + 2] * k;
          }
        }
      }
    for (let j = 0; j < FINE_Y; j++)
      for (let i = 0; i < FINE_X; i++) {
        const l = (j * FINE_X + Math.max(0, i - 1)) * 3;
        const r = (j * FINE_X + Math.min(FINE_X - 1, i + 1)) * 3;
        const t = (Math.max(0, j - 1) * FINE_X + i) * 3;
        const b = (Math.min(FINE_Y - 1, j + 1) * FINE_X + i) * 3;
        const ux = p[r] - p[l];
        const uy = p[r + 1] - p[l + 1];
        const uz = p[r + 2] - p[l + 2];
        const vx = p[b] - p[t];
        const vy = p[b + 1] - p[t + 1];
        const vz = p[b + 2] - p[t + 2];
        const nx = vy * uz - vz * uy;
        const ny = vz * ux - vx * uz;
        const nz = vx * uy - vy * ux;
        const d = Math.hypot(nx, ny, nz) || 1;
        n.set([nx / d, ny / d, nz / d], (j * FINE_X + i) * 3);
      }
    position.needsUpdate = normal.needsUpdate = true;
  }
}
