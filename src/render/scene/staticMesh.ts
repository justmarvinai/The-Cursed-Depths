import * as THREE from 'three';
import { fullCount, markShadowRange } from '../models/shadowRange.ts';

const ATTRIBUTES = [
  ['position', 3],
  ['normal', 3],
  ['aDetail', 3],
  ['aColor', 4],
  ['aSurface', 4],
] as const;

export interface StaticPiece {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  /** Multiplies the size of the surface detail, normally the scale of the piece. */
  detailScale?: number;
  shade?: number;
}

/** Joins everything that never moves into one mesh, so the whole room costs one draw call. */
export function mergeStatic(pieces: readonly StaticPiece[]): THREE.BufferGeometry {
  let vertices = 0;
  let indices = 0;
  let full = 0;
  for (const p of pieces) {
    vertices += p.geometry.getAttribute('position').count;
    const count = p.geometry.getIndex()?.count ?? 0;
    const main = fullCount(p.geometry);
    full += main;
    // Pieces without a simple version use their normal triangles for the shadow.
    indices += main + (count > main ? count - main : main);
  }
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const detail = new Float32Array(vertices * 3);
  const color = new Uint8Array(vertices * 4);
  const surface = new Uint8Array(vertices * 4);
  const index = new Uint32Array(indices);
  const v = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let base = 0;
  let at = 0;
  let shadowAt = full;
  for (const p of pieces) {
    const [pos, nor, det, col, sur] = ATTRIBUTES.map(([name]) => p.geometry.getAttribute(name));
    normalMatrix.getNormalMatrix(p.matrix);
    const k = p.detailScale ?? 1;
    const shade = p.shade ?? 1;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
        .applyMatrix4(p.matrix)
        .toArray(position, (base + i) * 3);
      v.fromBufferAttribute(nor, i)
        .applyMatrix3(normalMatrix)
        .normalize()
        .toArray(normal, (base + i) * 3);
      v.fromBufferAttribute(det, i)
        .multiplyScalar(k)
        .toArray(detail, (base + i) * 3);
    }
    color.set(col.array as Uint8Array, base * 4);
    if (shade !== 1)
      for (let i = 0; i < pos.count; i++)
        for (let c = 0; c < 3; c++)
          color[(base + i) * 4 + c] = Math.min(255, color[(base + i) * 4 + c] * shade);
    surface.set(sur.array as Uint8Array, base * 4);
    const idx = p.geometry.getIndex();
    if (idx) {
      const main = fullCount(p.geometry);
      for (let i = 0; i < main; i++) index[at++] = idx.getX(i) + base;
      const from = idx.count > main ? main : 0;
      const to = Math.max(idx.count, main);
      for (let i = from; i < to; i++) index[shadowAt++] = idx.getX(i) + base;
    }
    base += pos.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('aDetail', new THREE.BufferAttribute(detail, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(color, 4, true));
  g.setAttribute('aSurface', new THREE.BufferAttribute(surface, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  markShadowRange(g, full);
  return g;
}

/** A steel rail following a curve. Same attributes as a baked model. */
export function railGeometry(points: readonly THREE.Vector3[], offset: number): THREE.BufferGeometry {
  // Outline of the rail: foot, web and head.
  const outline: [number, number][] = [
    [-0.055, 0],
    [0.055, 0],
    [0.05, 0.016],
    [0.014, 0.03],
    [0.014, 0.07],
    [0.034, 0.082],
    [0.034, 0.104],
    [0.022, 0.113],
    [-0.022, 0.113],
    [-0.034, 0.104],
    [-0.034, 0.082],
    [-0.014, 0.07],
    [-0.014, 0.03],
    [-0.05, 0.016],
  ];
  const n = outline.length;
  const position: number[] = [];
  const normal: number[] = [];
  const detail: number[] = [];
  const color: number[] = [];
  const surface: number[] = [];
  const index: number[] = [];
  let run = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const sx = -(b.z - a.z) / len;
    const sz = (b.x - a.x) / len;
    if (i > 0) run += p.distanceTo(points[i - 1]);
    for (let j = 0; j < n; j++) {
      const [u, y] = outline[j];
      const [pu, py] = outline[(j + n - 1) % n];
      const [nu, ny] = outline[(j + 1) % n];
      const ex = nu - pu;
      const ey = ny - py;
      const l = Math.hypot(ex, ey) || 1;
      position.push(p.x + sx * (offset + u), p.y + y, p.z + sz * (offset + u));
      normal.push((sx * ey) / l, -ex / l, (sz * ey) / l);
      detail.push(u + 2, run, y);
      // The top is polished by cart wheels, the rest rusts.
      const top = y > 0.1;
      color.push(...(top ? [165, 160, 155, 255] : [92, 66, 50, y < 0.05 ? 120 : 190]));
      surface.push(top ? 70 : 170, top ? 190 : 110, 0, 4);
      if (i > 0) {
        const o = i * n + j;
        const q = i * n + ((j + 1) % n);
        index.push(o - n, q - n, o, o, q - n, q);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('aDetail', new THREE.Float32BufferAttribute(detail, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(new Uint8Array(color), 4, true));
  g.setAttribute('aSurface', new THREE.BufferAttribute(new Uint8Array(surface), 4, true));
  g.setIndex(index);
  return g;
}
