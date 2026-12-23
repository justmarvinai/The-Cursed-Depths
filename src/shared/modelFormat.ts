/** How baked models are stored: a small JSON header followed by the raw vertex data. */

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
  /** Positions are stored as 16-bit numbers inside this box. */
  min: [number, number, number];
  size: number;
  bones: string[];
}

export interface ModelData {
  header: ModelHeader;
  position: Int16Array;
  /** Position used by the surface detail, with wood grain and similar always along y. */
  detail: Int16Array;
  normal: Int8Array;
  /** Red, green, blue (square root of linear light) and baked occlusion. */
  color: Uint8Array;
  /** Roughness, metalness, glow, detail kind. */
  surface: Uint8Array;
  skinIndex: Uint8Array;
  skinWeight: Uint8Array;
  index: Uint32Array;
  shadow: Uint32Array;
}

const pad4 = (n: number): number => (n + 3) & ~3;

const layout = (v: number, i: number, shadow: number, skinned: boolean) =>
  [
    ['position', v * 4 * 2],
    ['detail', v * 4 * 2],
    ['normal', v * 4],
    ['color', v * 4],
    ['surface', v * 4],
    ['skinIndex', skinned ? v * 4 : 0],
    ['skinWeight', skinned ? v * 4 : 0],
    ['index', i * 4],
    ['shadow', shadow * 4],
  ] as const;

export function encodeModel(m: ModelData): Uint8Array {
  const head = new TextEncoder().encode(JSON.stringify(m.header));
  const parts = layout(m.header.vertices, m.header.indices, m.header.shadow, m.header.bones.length > 0);
  const start = pad4(4 + head.length);
  const out = new Uint8Array(start + parts.reduce((s, [, n]) => s + n, 0));
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  let at = start;
  for (const [key, bytes] of parts) {
    const src = m[key];
    out.set(new Uint8Array(src.buffer, src.byteOffset, bytes), at);
    at += bytes;
  }
  return out;
}

export function decodeModel(buffer: ArrayBuffer): ModelData {
  const headLength = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headLength))) as ModelHeader;
  let at = pad4(4 + headLength);
  const take = new Map<string, [number, number]>();
  for (const [key, bytes] of layout(
    header.vertices,
    header.indices,
    header.shadow,
    header.bones.length > 0,
  )) {
    take.set(key, [at, bytes]);
    at += bytes;
  }
  const range = (key: string): [number, number] => take.get(key) ?? [0, 0];
  const i16 = (key: string) => new Int16Array(buffer, range(key)[0], range(key)[1] / 2);
  const u8 = (key: string) => new Uint8Array(buffer, range(key)[0], range(key)[1]);
  return {
    header,
    position: i16('position'),
    detail: i16('detail'),
    normal: new Int8Array(buffer, range('normal')[0], range('normal')[1]),
    color: u8('color'),
    surface: u8('surface'),
    skinIndex: u8('skinIndex'),
    skinWeight: u8('skinWeight'),
    index: new Uint32Array(buffer, range('index')[0], range('index')[1] / 4),
    shadow: new Uint32Array(buffer, range('shadow')[0], range('shadow')[1] / 4),
  };
}
