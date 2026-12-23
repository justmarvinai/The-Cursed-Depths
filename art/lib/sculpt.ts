import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { clamp, smoothstep } from '../../src/shared/math.ts';
import { DETAIL, GRAIN, type ModelData } from '../../src/shared/modelFormat.ts';
import { fbm } from '../../src/shared/noise.ts';
import type { Rig } from '../../src/shared/rigs.ts';
import { type Shape, smoothMax, smoothMin } from '../../src/shared/sdf.ts';
import { surfaceNets } from '../../src/shared/surfaceNets.ts';
import { blend, type Rgb } from './color.ts';
import type { Material } from './materials.ts';

export interface Part {
  shape: Shape;
  bone?: string;
  /** How softly this part melts into the ones before it. */
  k?: number;
}

/** Parts of one material. Different layers meet with a crisp edge. */
export interface Layer {
  material: Material;
  parts: Part[];
  cuts?: Shape[];
  /** Fine relief added to the surface, and its largest value. */
  relief?: (x: number, y: number, z: number) => number;
  reliefMax?: number;
  bone?: string;
  /** Stiff parts such as armour follow exactly one bone. */
  stiff?: boolean;
  /** Full control over the bones of soft parts, for example a skirt between two legs. */
  weights?: (x: number, y: number, z: number) => [string, number][];
  /** Width over which neighbouring bones share the surface. */
  soften?: number;
  /**
   * Layers with another number become a closed body of their own. Rock that moves against rock needs this:
   * one common skin would stretch between them.
   */
  piece?: number;
}

export interface Sculpt {
  name: string;
  layers: Layer[];
  min: [number, number, number];
  max: [number, number, number];
  /** Size of the smallest detail, in metres. */
  cell: number;
  vertices: number;
  /** Share of the triangles that is enough when many of them stand on the screen. */
  crowd?: number;
  rig?: Rig;
}

/** Collects layers with little typing. `s` is +1 for the left side and -1 for the right. */
export class Sculptor {
  readonly layers: Layer[] = [];
  layer(material: Material, options: Omit<Partial<Layer>, 'parts' | 'material'> = {}) {
    const layer: Layer = { material, parts: [], ...options };
    this.layers.push(layer);
    const api = {
      add: (shape: Shape, bone?: string, k?: number) => {
        layer.parts.push({ shape, bone, k });
        return api;
      },
      cut: (shape: Shape) => {
        layer.cuts ??= [];
        layer.cuts.push(shape);
        return api;
      },
    };
    return api;
  }
}

const BLOCK = 6;
const DEFAULT_K = 0.025;
/** Metres, for figures. Finer steps would only make the files bigger. Large things take larger steps. */
const PRECISION = 0.0002;
const STEPS_PER_CELL = 45;

interface Active {
  layer: Layer;
  parts: Part[];
}

function layerDistance(a: Active, x: number, y: number, z: number): number {
  let d = 1e3;
  for (const p of a.parts) d = smoothMin(d, p.shape.d(x, y, z), p.k ?? DEFAULT_K);
  const l = a.layer;
  if (d < 0.6 && l.cuts) for (const c of l.cuts) d = smoothMax(d, -c.d(x, y, z), 0.006);
  if (l.relief && d < 0.12) d += l.relief(x, y, z);
  return d;
}

const total = (active: Active[], x: number, y: number, z: number): number => {
  let d = 1e3;
  for (const a of active) d = Math.min(d, layerDistance(a, x, y, z));
  return d;
};

interface Net {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
  /** Layers near a point, for everything that is calculated later. */
  near: (x: number, y: number, z: number) => Active[];
}

/** The surface of some layers. Points are counted in cells. */
function netOf(s: Sculpt, layers: readonly Layer[]): Net {
  const h = s.cell;
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((s.max[i] - s.min[i]) / h) + 1);
  const field = new Float32Array(nx * ny * nz);
  const all: Active[] = layers.map((layer) => ({ layer, parts: layer.parts }));

  // Space is processed in blocks. Far from the surface one value is enough for the whole block.
  // Near it, only the parts that can matter there are looked at.
  const bx = Math.ceil(nx / BLOCK);
  const by = Math.ceil(ny / BLOCK);
  const bz = Math.ceil(nz / BLOCK);
  const blocks: (Active[] | null)[] = new Array(bx * by * bz).fill(null);
  const half = (BLOCK * h * Math.sqrt(3)) / 2;
  for (let K = 0; K < bz; K++)
    for (let J = 0; J < by; J++)
      for (let I = 0; I < bx; I++) {
        const cx = s.min[0] + (I + 0.5) * BLOCK * h;
        const cy = s.min[1] + (J + 0.5) * BLOCK * h;
        const cz = s.min[2] + (K + 0.5) * BLOCK * h;
        const near: Active[] = [];
        let best = 1e3;
        const distances: number[][] = [];
        for (const a of all) {
          const ds: number[] = [];
          let d = 1e3;
          for (const p of a.parts) {
            const v = p.shape;
            const lower = Math.hypot(cx - v.c[0], cy - v.c[1], cz - v.c[2]) - v.r;
            const pd = lower > half * 2.6 + 0.12 ? lower : v.d(cx, cy, cz);
            ds.push(pd);
            d = smoothMin(d, pd, p.k ?? DEFAULT_K);
          }
          if (a.layer.cuts) for (const c of a.layer.cuts) d = Math.max(d, -c.d(cx, cy, cz));
          distances.push(ds);
          best = Math.min(best, d + (a.layer.reliefMax ?? 0));
        }
        const far = Math.abs(best) > half * 1.7 + 0.03;
        if (!far) {
          for (let i = 0; i < all.length; i++) {
            const a = all[i];
            const reach = Math.max(best, 0) + half * 2.6 + 0.05 + (a.layer.reliefMax ?? 0) * 2;
            const parts = a.parts.filter((_, j) => distances[i][j] <= reach);
            if (parts.length > 0) near.push({ layer: a.layer, parts });
          }
          blocks[I + bx * (J + by * K)] = near;
        }
        for (let k = K * BLOCK; k < Math.min(nz, (K + 1) * BLOCK); k++)
          for (let j = J * BLOCK; j < Math.min(ny, (J + 1) * BLOCK); j++)
            for (let i = I * BLOCK; i < Math.min(nx, (I + 1) * BLOCK); i++)
              field[i + nx * (j + ny * k)] = far
                ? best
                : total(near, s.min[0] + i * h, s.min[1] + j * h, s.min[2] + k * h);
      }

  const raw = surfaceNets(field, nx, ny, nz);
  return {
    positions: raw.positions,
    indices: raw.indices,
    near: (x, y, z) => {
      const i = clamp(Math.floor((x - s.min[0]) / h / BLOCK), 0, bx - 1);
      const j = clamp(Math.floor((y - s.min[1]) / h / BLOCK), 0, by - 1);
      const k = clamp(Math.floor((z - s.min[2]) / h / BLOCK), 0, bz - 1);
      return blocks[i + bx * (j + by * k)] ?? all;
    },
  };
}

const pieceOf = (l: Layer): number => l.piece ?? 0;

export async function buildModel(s: Sculpt): Promise<ModelData> {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const h = s.cell;
  const all: Active[] = s.layers.map((layer) => ({ layer, parts: layer.parts }));
  const nets = new Map<number, Net>();
  const points: number[] = [];
  const triangles: number[] = [];
  const owner: number[] = [];
  for (const piece of new Set(s.layers.map(pieceOf))) {
    const net = netOf(
      s,
      s.layers.filter((l) => pieceOf(l) === piece),
    );
    nets.set(piece, net);
    const first = points.length / 3;
    for (let i = 0; i < net.positions.length; i++) points.push(net.positions[i]);
    for (let i = 0; i < net.indices.length; i++) triangles.push(net.indices[i] + first);
    for (let i = 0; i < net.positions.length / 3; i++) owner.push(piece);
  }
  const raw = { positions: points, indices: new Uint32Array(triangles) };
  let count = raw.positions.length / 3;
  if (count === 0) throw new Error(`${s.name}: the sculpt is empty`);
  let position = new Float32Array(count * 3);
  let layerOf = new Uint8Array(count);
  const attributes = new Float32Array(count * 7);
  const activeAt = (piece: number, x: number, y: number, z: number): Active[] =>
    nets.get(piece)?.near(x, y, z) ?? all;
  const n: [number, number, number] = [0, 0, 0];
  const gradient = (active: Active[], x: number, y: number, z: number, e: number): void => {
    n[0] = total(active, x + e, y, z) - total(active, x - e, y, z);
    n[1] = total(active, x, y + e, z) - total(active, x, y - e, z);
    n[2] = total(active, x, y, z + e) - total(active, x, y, z - e);
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    n[0] /= l;
    n[1] /= l;
    n[2] /= l;
  };
  for (let i = 0; i < count; i++) {
    let x = s.min[0] + raw.positions[i * 3] * h;
    let y = s.min[1] + raw.positions[i * 3 + 1] * h;
    let z = s.min[2] + raw.positions[i * 3 + 2] * h;
    const active = activeAt(owner[i], x, y, z);
    gradient(active, x, y, z, h * 0.5);
    // One step onto the true surface brings back details the grid rounded off.
    const d = clamp(total(active, x, y, z), -h * 0.6, h * 0.6);
    x -= n[0] * d;
    y -= n[1] * d;
    z -= n[2] * d;
    position.set([x, y, z], i * 3);
    let best = 1e3;
    for (const a of active) {
      const v = layerDistance(a, x, y, z);
      if (v < best) {
        best = v;
        layerOf[i] = s.layers.indexOf(a.layer);
      }
    }
    const c = s.layers[layerOf[i]].material.color;
    const rgb = typeof c === 'function' ? c(x, y, z) : c;
    attributes.set([n[0], n[1], n[2], rgb[0], rgb[1], rgb[2], layerOf[i]], i * 7);
  }

  let indices: Uint32Array = raw.indices;
  if (count > s.vertices) {
    const target = Math.floor((s.vertices / count) * indices.length);
    const [simple] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      position,
      3,
      attributes,
      7,
      [0.35, 0.35, 0.35, 0.5, 0.5, 0.5, 0.4],
      null,
      target - (target % 3),
      0.05,
      [],
    );
    indices = simple;
  }
  // Vertices that lost their last triangle must not be copied.
  const alive = new Uint8Array(count);
  for (const i of indices) alive[i] = 1;
  const [remap, used] = MeshoptEncoder.reorderMesh(indices, true, false);
  const packed = new Float32Array(used * 3);
  const looks = new Float32Array(used * 7);
  const packedLayer = new Uint8Array(used);
  for (let i = 0; i < count; i++) {
    if (alive[i] === 0) continue;
    const to = remap[i];
    packed.set(position.subarray(i * 3, i * 3 + 3), to * 3);
    packedLayer[to] = layerOf[i];
    looks.set(attributes.subarray(i * 7, i * 7 + 7), to * 7);
  }
  position = packed;
  layerOf = packedLayer;
  count = used;
  const rough = Math.max(36, Math.floor(indices.length * 0.16));
  const [shadow] = MeshoptSimplifier.simplify(indices, position, 3, rough - (rough % 3), 0.03);

  let crowd: Uint32Array = new Uint32Array(0);
  if (s.crowd) {
    const fewer = Math.floor(indices.length * s.crowd);
    [crowd] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      position,
      3,
      looks,
      7,
      [0.2, 0.2, 0.2, 0.4, 0.4, 0.4, 0.4],
      null,
      fewer - (fewer % 3),
      0.08,
      [],
    );
  }

  const size = Math.max(s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]);
  const steps = Math.min(32767, Math.ceil(size / Math.max(PRECISION, s.cell / STEPS_PER_CELL)));
  const bones = s.rig?.bones.map((b) => b.name) ?? [];
  const out: ModelData = {
    header: {
      name: s.name,
      vertices: count,
      indices: indices.length,
      crowd: crowd.length,
      shadow: shadow.length,
      min: s.min,
      size,
      steps,
      bones,
    },
    position: new Int16Array(count * 4),
    normal: new Int8Array(count * 4),
    color: new Uint8Array(count * 4),
    surface: new Uint8Array(count * 4),
    skinIndex: new Uint8Array(bones.length ? count * 4 : 0),
    skinWeight: new Uint8Array(bones.length ? count * 4 : 0),
    index: indices,
    crowd,
    shadow,
  };
  const q = (v: number): number => Math.round(clamp(v / size, 0, 1) * steps);
  for (let i = 0; i < count; i++) {
    const x = position[i * 3];
    const y = position[i * 3 + 1];
    const z = position[i * 3 + 2];
    const layer = s.layers[layerOf[i]];
    const active = activeAt(pieceOf(layer), x, y, z);
    gradient(active, x, y, z, h * 0.55);
    const [gx, gy, gz] = n;
    const m = layer.material;

    // Occlusion: walk away from the surface and see how soon something else is near.
    let ao = 0;
    let w = 1;
    let sum = 0;
    for (let k = 1; k <= 5; k++) {
      const t = 0.012 * k * k + 0.004;
      const free = nearDistance(all, x + gx * t, y + gy * t, z + gz * t, t);
      ao += (clamp(free / t, 0, 1) - 1) * w;
      sum += w;
      w *= 0.75;
    }
    ao = clamp(1 + (ao / sum) * 1.15, 0.05, 1);

    // Curvature: positive on edges, negative in creases.
    const e = Math.max(h * 1.4, 0.008);
    const around =
      total(active, x + e, y, z) +
      total(active, x - e, y, z) +
      total(active, x, y + e, z) +
      total(active, x, y - e, z) +
      total(active, x, y, z + e) +
      total(active, x, y, z - e);
    const curve = (around - 6 * total(active, x, y, z)) / e;

    let rgb: Rgb = typeof m.color === 'function' ? m.color(x, y, z) : m.color;
    const patch = fbm(x * 5 + 3, y * 5, z * 5, 3) * 1.6;
    rgb = blend(rgb, patch > 0 ? m.edge : [0, 0, 0], Math.min(0.6, Math.abs(patch) * m.vary));
    const scuff = 0.6 + fbm(x * 24, y * 24, z * 24, 2) * 1.4;
    rgb = blend(rgb, m.edge, clamp(smoothstep(0.25, 1.1, curve) * m.wear * scuff, 0, 0.9));
    rgb = blend(rgb, [0, 0, 0], clamp(smoothstep(0.1, 1.0, -curve) * m.crease * 0.8, 0, 0.85));
    const rough = clamp(m.rough - smoothstep(0.3, 1.2, curve) * m.wear * 0.18, 0.05, 1);

    const vi = i * 4;
    out.position.set([q(x - s.min[0]), q(y - s.min[1]), q(z - s.min[2]), GRAIN[m.grain]], vi);
    out.normal.set([Math.round(gx * 127), Math.round(gy * 127), Math.round(gz * 127), 0], vi);
    out.color.set([...rgb.map((v) => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255)), Math.round(ao * 255)], vi);
    out.surface.set(
      [Math.round(rough * 255), Math.round(m.metal * 255), Math.round((m.glow / 16) * 255), DETAIL[m.detail]],
      vi,
    );
    if (bones.length) writeWeights(out, vi, bones, layer, active, x, y, z);
  }
  return out;
}

/** Like `total`, but ignores everything further away than `limit`. */
function nearDistance(all: Active[], x: number, y: number, z: number, limit: number): number {
  let best = limit;
  for (const a of all) {
    let d = 1e3;
    for (const p of a.parts) {
      const v = p.shape;
      const dx = x - v.c[0];
      const dy = y - v.c[1];
      const dz = z - v.c[2];
      const reach = v.r + best + 0.03;
      if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
      d = smoothMin(d, v.d(x, y, z), p.k ?? DEFAULT_K);
    }
    if (d >= best) continue;
    if (a.layer.cuts) for (const c of a.layer.cuts) d = Math.max(d, -c.d(x, y, z));
    best = Math.min(best, d);
  }
  return best;
}

function writeWeights(
  out: ModelData,
  vi: number,
  bones: string[],
  layer: Layer,
  active: Active[],
  x: number,
  y: number,
  z: number,
): void {
  const byBone = new Map<string, number>();
  if (layer.weights) for (const [b, w] of layer.weights(x, y, z)) byBone.set(b, (byBone.get(b) ?? 0) + w);
  else {
    const parts = active.find((a) => a.layer === layer)?.parts ?? layer.parts;
    let near = 1e3;
    let nearest = parts[0];
    for (const p of parts) {
      const d = p.shape.d(x, y, z);
      if (d < near) {
        near = d;
        nearest = p;
      }
    }
    if (layer.stiff) byBone.set(nearest.bone ?? layer.bone ?? bones[0], 1);
    else {
      const soft = layer.soften ?? 0.022;
      for (const p of parts) {
        const b = p.bone ?? layer.bone ?? bones[0];
        const w = Math.exp(-(p.shape.d(x, y, z) - near) / soft);
        byBone.set(b, Math.max(byBone.get(b) ?? 0, w));
      }
    }
  }
  const top = [...byBone.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((t, [, w]) => t + w, 0) || 1;
  let left = 255;
  top.forEach(([bone, w], i) => {
    const id = bones.indexOf(bone);
    if (id < 0) throw new Error(`Unknown bone "${bone}"`);
    const v = i === top.length - 1 ? left : Math.min(left, Math.round((w / sum) * 255));
    left -= v;
    out.skinIndex[vi + i] = id;
    out.skinWeight[vi + i] = v;
  });
}
