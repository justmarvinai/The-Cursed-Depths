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
  /** A simpler set of triangles over the same vertices, for figures in a crowd. Most models have none. */
  crowd: number;
  /** And a much simpler one, only for casting shadows. */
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
  crowd: Uint32Array;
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

  /** What the number of a vertex probably is: the same as at its neighbour. */
  same(list: Numbers, v: number, k: number): number {
    return v === 0 ? 0 : list[this.a[v] * 4 + k];
  }

  /** Or the middle between two neighbours. */
  middle(list: Numbers, v: number, k: number): number {
    return v === 0 ? 0 : (list[this.a[v] * 4 + k] + list[this.b[v] * 4 + k]) >> 1;
  }

  /** Light and shadow change all three colours alike, so green follows red, and blue follows green. */
  tinted(list: Numbers, v: number, k: number): number {
    return this.middle(list, v, k) + list[v * 4 + k - 1] - this.middle(list, v, k - 1);
  }

  /** A normal is one long, so two of its numbers give the third. Only its side comes from the neighbours. */
  third(list: Numbers, v: number, k: number): number {
    const [x, y] = [list[v * 4], list[v * 4 + 1]];
    const size = Math.round(Math.sqrt(Math.max(0, 127 * 127 - x * x - y * y)));
    return this.middle(list, v, k) < 0 ? -size : size;
  }
}

/** Small numbers of either sign become small positive ones. */
const fold = (d: number): number => (d << 1) ^ (d >> 31);
const unfold = (n: number): number => (n >>> 1) ^ -(n & 1);

const pad4 = (n: number): number => (n + 3) & ~3;

/** Bytes for a list of numbers: all low bytes, then the middle ones, then the high ones. */
const WIDE = 3;

interface Track {
  list: Numbers;
  k: number;
  bits: number;
  guess: 'same' | 'middle' | 'tinted' | 'third';
}

/** All numbers of a vertex in the order in which they are stored. A guess may only use earlier ones. */
function* tracks(
  m: Omit<ModelData, 'header' | 'index' | 'crowd' | 'shadow'>,
  skinned: boolean,
): Generator<Track> {
  const { position, normal, color, surface, skinIndex, skinWeight } = m;
  for (const k of [0, 1, 2]) yield { list: position, k, bits: 16, guess: 'middle' };
  yield { list: position, k: 3, bits: 8, guess: 'same' };
  for (const k of [0, 1, 2]) yield { list: normal, k, bits: 8, guess: k === 2 ? 'third' : 'middle' };
  for (const k of [0, 1, 2, 3]) yield { list: color, k, bits: 8, guess: k % 3 === 0 ? 'middle' : 'tinted' };
  for (const k of [0, 1, 2, 3]) yield { list: surface, k, bits: 8, guess: k < 3 ? 'middle' : 'same' };
  if (!skinned) return;
  for (const k of [0, 1, 2, 3]) yield { list: skinIndex, k, bits: 8, guess: 'same' };
  for (const k of [0, 1, 2, 3]) yield { list: skinWeight, k, bits: 8, guess: 'same' };
}

const packedSize = (h: ModelHeader): number =>
  h.vertices * (3 * 2 + 1 + 3 + 4 + 4 + (h.bones.length > 0 ? 8 : 0)) +
  (h.indices + h.crowd + h.shadow) * WIDE;

export function encodeModel(m: ModelData): Uint8Array {
  const { vertices: n, indices, bones } = m.header;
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
  for (const list of [m.crowd, m.shadow]) {
    list.forEach((v, i) => {
      wide(i, list.length, fold(v - (i > 0 ? list[i - 1] : 0)));
    });
    at += list.length * WIDE;
  }

  const near = new Neighbours(n, m.index);
  for (const { list, k, bits, guess } of tracks(m, bones.length > 0)) {
    for (let v = 0; v < n; v++) {
      const off = list[v * 4 + k] - near[guess](list, v, k);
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
  const { vertices: n, indices, bones } = header;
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
    crowd: new Uint32Array(header.crowd),
    shadow: new Uint32Array(header.shadow),
  };
  let known = 0;
  for (let i = 0; i < indices; i++) {
    const back = wide(i, indices);
    m.index[i] = known - back;
    if (back === 0) known++;
  }
  at += indices * WIDE;
  for (const list of [m.crowd, m.shadow]) {
    for (let i = 0; i < list.length; i++) list[i] = unfold(wide(i, list.length)) + (i > 0 ? list[i - 1] : 0);
    at += list.length * WIDE;
  }

  const near = new Neighbours(n, m.index);
  for (const { list, k, bits, guess } of tracks(m, skin > 0)) {
    for (let v = 0; v < n; v++) {
      const d = unfold(bytes[at + v] | (bits === 16 ? bytes[at + n + v] << 8 : 0));
      // The list itself cuts the number back to its size.
      list[v * 4 + k] = near[guess](list, v, k) + d;
    }
    at += (n * bits) / 8;
  }
  return m;
}
