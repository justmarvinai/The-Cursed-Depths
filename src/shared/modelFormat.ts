/**
 * How baked models are stored: a small JSON header, then the packed vertex data.
 * Neighbours are much alike, so every number is stored as the difference to a guess from vertices
 * that are already known. The rest is left to gzip. Nothing is lost on the way.
 */

export const DETAIL = {
  stone: 0,
  cloth: 1,
  leather: 2,
  wood: 3,
  metal: 4,
  skin: 5,
  none: 6,
  mail: 7,
} as const;
export type DetailKind = keyof typeof DETAIL;

export interface ModelHeader {
  name: string;
  vertices: number;
  indices: number;
  /** Second, much simpler set of triangles over the same vertices, only for casting shadows. */
  shadow: number;
  /** Positions are stored as whole numbers from 0 to `steps` inside this box. */
  min: [number, number, number];
  size: number;
  steps: number;
  bones: string[];
}

/** Along which axis the grain of wood and the lines of a surface run. */
export const GRAIN = { x: 0, y: 1, z: 2 } as const;

export interface ModelData {
  header: ModelHeader;
  /** Three positions and the grain. */
  position: Int16Array;
  normal: Int8Array;
  /** Red, green, blue (square root of linear light) and baked occlusion. */
  color: Uint8Array;
  /** Roughness, metalness, glow, detail kind. */
  surface: Uint8Array;
  skinIndex: Uint8Array;
  skinWeight: Uint8Array;
  /** Must name the vertices in the order in which they are stored. */
  index: Uint32Array;
  shadow: Uint32Array;
}

type Numbers = Int16Array | Int8Array | Uint8Array;

/** For every vertex up to two older corners of the triangle that brings it in. */
class Neighbours {
  private readonly a: Int32Array;
  private readonly b: Int32Array;

  constructor(vertices: number, index: Uint32Array) {
    this.a = new Int32Array(vertices);
    this.b = new Int32Array(vertices);
    let v = 0;
    for (let i = 0; i < index.length; i++) {
      if (index[i] !== v) continue;
      const t = i - (i % 3);
      const one = index[t + ((i + 1) % 3)];
      const two = index[t + ((i + 2) % 3)];
      this.a[v] = two < v ? two : one < v ? one : Math.max(0, v - 1);
      this.b[v] = one < v ? one : this.a[v];
      v++;
    }
  }

  /** What the number of a vertex probably is: the middle of its neighbours, or the same as the first one. */
  guess(list: Numbers, v: number, k: number, blend: boolean): number {
    if (v === 0) return 0;
    const first = list[this.a[v] * 4 + k];
    return blend ? (first + list[this.b[v] * 4 + k]) >> 1 : first;
  }
}

/** Small numbers of either sign become small positive ones. */
const fold = (d: number): number => (d << 1) ^ (d >> 31);
const unfold = (n: number): number => (n >>> 1) ^ -(n & 1);

const pad4 = (n: number): number => (n + 3) & ~3;

/** Bytes for a list of numbers: all low bytes, then the middle ones, then the high ones. */
const WIDE = 3;

function* tracks(m: Omit<ModelData, 'header' | 'index' | 'shadow'>, skinned: boolean) {
  for (const k of [0, 1, 2]) yield { list: m.position as Numbers, k, bits: 16, blend: true };
  yield { list: m.position as Numbers, k: 3, bits: 8, blend: false };
  for (const k of [0, 1, 2]) yield { list: m.normal as Numbers, k, bits: 8, blend: true };
  for (const k of [0, 1, 2, 3]) yield { list: m.color as Numbers, k, bits: 8, blend: true };
  for (const k of [0, 1, 2, 3]) yield { list: m.surface as Numbers, k, bits: 8, blend: k < 3 };
  if (!skinned) return;
  for (const k of [0, 1, 2, 3]) yield { list: m.skinIndex as Numbers, k, bits: 8, blend: false };
  for (const k of [0, 1, 2, 3]) yield { list: m.skinWeight as Numbers, k, bits: 8, blend: false };
}

const packedSize = (h: ModelHeader): number =>
  h.vertices * (3 * 2 + 1 + 3 + 4 + 4 + (h.bones.length > 0 ? 8 : 0)) + (h.indices + h.shadow) * WIDE;

export function encodeModel(m: ModelData): Uint8Array {
  const { vertices: n, indices, shadow, bones } = m.header;
  const head = new TextEncoder().encode(JSON.stringify(m.header));
  let at = pad4(4 + head.length);
  const out = new Uint8Array(at + packedSize(m.header));
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  const wide = (i: number, count: number, value: number): void => {
    for (let b = 0; b < WIDE; b++) out[at + b * count + i] = (value >> (b * 8)) & 255;
  };

  // The next new vertex is always 0, one that was just used is a small number.
  let known = 0;
  for (let i = 0; i < indices; i++) {
    const back = known - m.index[i];
    if (back < 0) throw new Error(`${m.header.name}: vertices are not stored in the order of their use`);
    wide(i, indices, back);
    if (back === 0) known++;
  }
  at += indices * WIDE;
  for (let i = 0; i < shadow; i++) wide(i, shadow, fold(m.shadow[i] - (i > 0 ? m.shadow[i - 1] : 0)));
  at += shadow * WIDE;

  const near = new Neighbours(n, m.index);
  for (const { list, k, bits, blend } of tracks(m, bones.length > 0)) {
    for (let v = 0; v < n; v++) {
      const off = list[v * 4 + k] - near.guess(list, v, k, blend);
      const d = fold((off << (32 - bits)) >> (32 - bits));
      out[at + v] = d & 255;
      if (bits === 16) out[at + n + v] = (d >> 8) & 255;
    }
    at += (n * bits) / 8;
  }
  return out;
}

export function decodeModel(buffer: ArrayBuffer): ModelData {
  const bytes = new Uint8Array(buffer);
  const headLength = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + headLength))) as ModelHeader;
  const { vertices: n, indices, shadow, bones } = header;
  let at = pad4(4 + headLength);
  const wide = (i: number, count: number): number =>
    bytes[at + i] | (bytes[at + count + i] << 8) | (bytes[at + 2 * count + i] << 16);

  const skin = bones.length > 0 ? n * 4 : 0;
  const m: ModelData = {
    header,
    position: new Int16Array(n * 4),
    normal: new Int8Array(n * 4),
    color: new Uint8Array(n * 4),
    surface: new Uint8Array(n * 4),
    skinIndex: new Uint8Array(skin),
    skinWeight: new Uint8Array(skin),
    index: new Uint32Array(indices),
    shadow: new Uint32Array(shadow),
  };
  let known = 0;
  for (let i = 0; i < indices; i++) {
    const back = wide(i, indices);
    m.index[i] = known - back;
    if (back === 0) known++;
  }
  at += indices * WIDE;
  for (let i = 0; i < shadow; i++) m.shadow[i] = unfold(wide(i, shadow)) + (i > 0 ? m.shadow[i - 1] : 0);
  at += shadow * WIDE;

  const near = new Neighbours(n, m.index);
  for (const { list, k, bits, blend } of tracks(m, skin > 0)) {
    for (let v = 0; v < n; v++) {
      const d = unfold(bytes[at + v] | (bits === 16 ? bytes[at + n + v] << 8 : 0));
      // The list itself cuts the number back to its size.
      list[v * 4 + k] = near.guess(list, v, k, blend) + d;
    }
    at += (n * bits) / 8;
  }
  return m;
}
