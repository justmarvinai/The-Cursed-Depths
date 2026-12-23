/**
 * The forge draws every ornament of the interface. Pieces are real low-poly solids: each face gets one flat
 * colour from two lights, a pale one from above and a candle from below. The result is a vector picture.
 *
 * x points right, y points down, z points at the player.
 */

export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];

export interface Stuff {
  color: V3;
  /** Brightness in full shadow, 0 to 1. */
  dark: number;
  /** How strongly the candle light from below shows. */
  under: number;
  gloss: number;
}

export const IRON: Stuff = { color: [132, 121, 110], dark: 0.2, under: 0.62, gloss: 0.2 };
export const DARK_IRON: Stuff = { color: [80, 72, 66], dark: 0.22, under: 0.5, gloss: 0.1 };
export const BONE: Stuff = { color: [204, 190, 166], dark: 0.22, under: 0.4, gloss: 0.1 };
export const HORN: Stuff = { color: [104, 90, 78], dark: 0.24, under: 0.6, gloss: 0.1 };
export const GOLD: Stuff = { color: [222, 172, 88], dark: 0.3, under: 0.55, gloss: 0.4 };
export const AMBER: Stuff = { color: [226, 146, 58], dark: 0.4, under: 0.6, gloss: 0.5 };
export const COAL: Stuff = { color: [44, 38, 36], dark: 0.3, under: 0.4, gloss: 0.05 };

const CANDLE: V3 = [158, 92, 34];

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

const KEY = unit([-0.36, -0.74, 0.56]);
const UNDER = unit([0.1, 0.95, 0.28]);

/** The same number for the same input. Gives neighbouring faces slightly different tones. */
export const noise = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const hex = (v: number): string =>
  Math.round(Math.min(255, Math.max(0, v)))
    .toString(16)
    .padStart(2, '0');
export const color = (c: V3): string => `#${hex(c[0])}${hex(c[1])}${hex(c[2])}`;

function shade(n: V3, s: Stuff, tone: number): string {
  const key = Math.max(0, dot(n, KEY));
  const hot = Math.max(0, dot(n, UNDER)) ** 2 * s.under;
  const light = (s.dark + key * (1 - s.dark) * 1.08) * tone;
  const shine = 255 * s.gloss * key ** 14;
  return color([0, 1, 2].map((i) => s.color[i] * light + CANDLE[i] * hot + shine) as unknown as V3);
}

const r1 = (n: number): number => Math.round(n * 10) / 10;
const line = (pts: readonly (V2 | V3)[]): string => `M${pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L')}`;

/** One picture under construction. Later parts cover earlier ones. */
export class Piece {
  private readonly out: string[] = [];
  private readonly defs: string[] = [];
  private faces = 0;
  private readonly box: readonly [number, number, number, number];

  /** Left, top, width and height of the picture. */
  constructor(x: number, y: number, w: number, h: number) {
    this.box = [x, y, w, h];
  }

  get width(): number {
    return this.box[2];
  }

  get height(): number {
    return this.box[3];
  }

  /** A lit face. Faces that look away from the player are left out. */
  face(pts: readonly V3[], stuff: Stuff, turn = false): void {
    let n = cross(add(pts[1], pts[0], -1), add(pts[2], pts[0], -1));
    if (n[2] < 0) {
      if (!turn) return;
      n = [-n[0], -n[1], -n[2]];
    }
    if (n[2] < 1e-6 && !turn) return;
    this.flat(pts, shade(unit(n), stuff, 0.94 + noise(++this.faces) * 0.12));
  }

  /** A face with a fixed colour. */
  flat(pts: readonly (V2 | V3)[], fill: string, opacity = 1): void {
    const see = opacity < 1 ? ` opacity="${opacity}"` : ` stroke="${fill}"`;
    this.out.push(`<path d="${line(pts)}Z" fill="${fill}"${see}/>`);
  }

  /** Any outline in the notation of SVG paths. */
  path(d: string, fill: string, extra = ''): void {
    this.out.push(`<path d="${d}" fill="${fill}" ${extra}/>`);
  }

  stroke(pts: readonly (V2 | V3)[], ink: string, width: number, opacity = 1): void {
    this.out.push(
      `<path d="${line(pts)}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`,
    );
  }

  /** Defines a colour gradient and returns its name for `fill`. */
  gradient(id: string, stops: readonly (readonly [number, string, number?])[], round = false): string {
    const inner = stops
      .map(([at, c, a = 1]) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${a}"/>`)
      .join('');
    this.defs.push(
      round
        ? `<radialGradient id="${id}">${inner}</radialGradient>`
        : `<linearGradient id="${id}" x2="0" y2="1">${inner}</linearGradient>`,
    );
    return `url(#${id})`;
  }

  raw(code: string): void {
    this.out.push(code);
  }

  /** The finished picture. `shadow` puts a dark edge and a soft shadow behind everything. */
  svg(shadow = 1.6): string {
    const [x, y, w, h] = this.box;
    const drop =
      shadow > 0
        ? `<filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="${shadow * 0.7}" stdDeviation="${shadow}" flood-color="#070405" flood-opacity=".95"/></filter>`
        : '';
    const on = shadow > 0 ? ' filter="url(#drop)"' : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none"><defs>${drop}${this.defs.join('')}</defs><g stroke-width=".5" stroke-linejoin="round"${on}>${this.out.join('')}</g></svg>`;
  }
}
