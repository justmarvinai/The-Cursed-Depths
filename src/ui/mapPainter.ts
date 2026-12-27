import { POWERS } from '../content/items/uniques.ts';
import type { GameMap, Realm as RealmData } from '../content/map.ts';
import { FOG } from '../content/realm.ts';
import type { PartKind } from '../content/works/types.ts';
import { fbm, noise3 } from '../shared/noise.ts';
import type { Player } from '../sim/entities/player.ts';
import type { Realm } from '../sim/realm/realm.ts';
import { FIELD_CELL, type RoomField } from '../sim/room/field.ts';
import type { World } from '../sim/world.ts';

/** Pixels of the drawing for each metre of the world. */
const DETAIL = 5;

export type MapMark =
  | 'camp'
  | 'coldCamp'
  | 'trader'
  | 'forge'
  | 'chest'
  | 'gate'
  | 'crack'
  | 'boss'
  | 'strong'
  | 'keepsake'
  | 'candle'
  | 'flame'
  | 'door'
  | 'back'
  | 'exit'
  | 'soul'
  | 'errand'
  | 'ore'
  | 'cart'
  | 'shrine'
  | 'well'
  | 'gas'
  | 'bud'
  | 'ice'
  | 'basin'
  | 'mirror'
  | 'lever'
  | 'works'
  | 'buried'
  | 'relic'
  | 'riddle'
  | 'horn';
/** `pinned` ones show their direction on the rim of the small map. */
export interface Sign {
  kind: MapMark;
  x: number;
  z: number;
  pinned?: boolean;
}
/** Ink on paper, light on dark for the corner, and clear lines for the map that lies over the game. */
type Look = 'paper' | 'dark' | 'glass';
const LOOKS: readonly Look[] = ['paper', 'dark', 'glass'];

/** The lamp of the world with everything it reveals, or null. */
export const lampOf = (player: Player): Player | null =>
  player.stats.powers.has('miners-last-lamp') ? player : null;

const canvas = (w: number, h: number): HTMLCanvasElement =>
  Object.assign(document.createElement('canvas'), { width: w, height: h });
const pen = (c: HTMLCanvasElement): CanvasRenderingContext2D => {
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  return ctx;
};

const SHAPES: Readonly<Record<MapMark, string>> = {
  camp: 'M0-10C5-5 7-1 6 3 5 8 2 10 0 10S-5 8-6 3C-6 0-4-2-3-4-2-2-1-1 0 0 1-3 1-7 0-10Z',
  coldCamp: 'M0-10C5-5 7-1 6 3 5 8 2 10 0 10S-5 8-6 3C-6 0-4-2-3-4-2-2-1-1 0 0 1-3 1-7 0-10Z',
  trader:
    'M-10-3L-7-9H7L10-3H7V5H-7V-3ZM-6 6A2.6 2.6 0 1 1-6 11.2 2.6 2.6 0 1 1-6 6ZM6 6A2.6 2.6 0 1 1 6 11.2 2.6 2.6 0 1 1 6 6Z',
  forge: 'M-11-6H-4V-8H9V-3C6-3 4-1 4 2H7V5H-6V2H-3C-3-1-5-3-7-3ZM-7 7H8V10H-7Z',
  chest: 'M-9-1V8H9V-1ZM-9-3C-9-7-7-8-5-8H5C7-8 9-7 9-3ZM-2-2H2V3H-2Z',
  gate: 'M-9-9H9V-6H7V9H4V-6H1.5V9H-1.5V-6H-4V9H-7V-6H-9Z',
  crack: 'M-9 7L-5-4 0 1 3-9 9 7 4 3 0 8-4 3Z',
  boss: 'M-10-10H10V-1H3V11H-3V-1H-10ZM-6-7V-4H-2V-7ZM2-7V-4H6V-7Z',
  strong:
    'M-11-11C-11-6-9-4-7-3-8 1-7 4-4 5V10H4V5C7 4 8 1 7-3 9-4 11-6 11-11 9-8 7-7 5-7-2-9 2-9-5-7-7-7-9-8-11-11ZM-5-2L-1 0-2 2.5-5 1.5ZM5-2L1 0 2 2.5 5 1.5Z',
  keepsake: 'M-2-3H2V9H-2ZM0-11C3-8 3-5 0-4-3-5-3-8 0-11Z',
  candle: 'M-3-2H3V10H-3ZM-.8-6H.8V-2H-.8Z',
  flame: 'M-3 0H3V10H-3ZM0-13C4-8 5-5 0-2-5-5-4-8 0-13Z',
  door: 'M-9 10V-3C-9-9-4-12 0-12S9-9 9-3V10H5V-2C5-5 3-7 0-7S-5-5-5-2V10ZM-2-4H2V2H5L0 9-5 2H-2Z',
  back: 'M-9 10V-3C-9-9-4-12 0-12S9-9 9-3V10H5V-2C5-5 3-7 0-7S-5-5-5-2V10ZM-2 9V3H-5L0-4 5 3H2V9Z',
  soul: 'M0-11C6-11 8-7 8-2V10L5 7 2.5 10 0 7-2.5 10-5 7-8 10V-2C-8-7-6-11 0-11ZM-4-4V0H-1.5V-4ZM1.5-4V0H4V-4Z',
  errand: 'M0-12L3-3 12 0 3 3 0 12-3 3-12 0-3-3Z',
  shrine: 'M-10-5H10C10 0 6 3 3 3V7H7V11H-7V7H-3V3C-6 3-10 0-10-5ZM0-14L2.500-10 0-7-2.500-10Z',
  well: 'M-10-2C-10-6 10-6 10-2V8C10 12-10 12-10 8ZM-7-2C-7 .5 7 .5 7-2 7-4-7-4-7-2ZM-1-13H1V-6H-1Z',
  // A cloud, a flower, a crack in the ice, a bowl with fire, a mirror on its foot
  gas: 'M-7 7C-13 7-13-1-7-1-7-9 3-10 4-4 11-6 14 3 8 5 6 9-2 9-7 7ZM-3-13H-1V-10H-3ZM3-12H5V-9H3Z',
  bud: 'M0 11C-2 5-10 5-11-3-6-3-3-1-1 2-5-4-3-9 0-13 3-9 5-4 1 2 3-1 6-3 11-3 10 5 2 5 0 11Z',
  ice: 'M-12 0L-3-2-6-11 1-4 8-12 5-2 12 1 4 3 7 11 0 5-7 11-4 3Z',
  basin: 'M-11 0H11C11 6 6 9 3 9V12H-3V9C-6 9-11 6-11 0ZM0-13C5-8 5-5 2-2H-2C-5-5-4-8 0-13Z',
  mirror:
    'M0-13C6-13 7-7 7-2 7 4 4 7 2 8V10H6V12H-6V10H-2V8C-4 7-7 4-7-2-7-7-6-13 0-13ZM0-10C-3-10-4-6-4-2-4 2-2 5 0 5S4 2 4-2 3-10 0-10Z',
  ore: 'M-5-9H5L11-2 0 11-11-2ZM-4-6L-6-3H-1L-2-6ZM2-6L1-3H6L4-6Z',
  cart: 'M-11-7H11L7 4H-7ZM-4.500 5.500A2.700 2.700 0 1 1-4.500 10.900 2.700 2.700 0 1 1-4.500 5.500ZM4.500 5.500A2.700 2.700 0 1 1 4.500 10.900 2.700 2.700 0 1 1 4.500 5.500Z',
  lever: 'M-10 5H10V10H-10ZM-3 5L4-8 7-6.500 1 5ZM6-13A4 4 0 1 1 6-5 4 4 0 1 1 6-13Z',
  works:
    'M-2.500-12H2.500L3-8.500 6-7 9-9.500 12-5 9-2.500V2.500L12 5 9 9.500 6 7 3 8.500 2.500 12H-2.500L-3 8.500-6 7-9 9.500-12 5-9 2.500V-2.500L-12-5-9-9.500-6-7-3-8.500ZM0-4A4 4 0 1 0 0 4 4 4 0 1 0 0-4Z',
  buried: 'M-12 10L-9 3-4 1-1-3 5-2 8 3 12 10ZM-2-13H2V-6H-2ZM-8-9L-5-11-2-6-4-5ZM8-9L5-11 2-6 4-5Z',
  relic: 'M0-12L9-3 0 12-9-3ZM0-7L-4-2.500H4Z',
  riddle:
    'M-11-11H-2V-2H-11ZM2-11H11V-2H2ZM-11 2H-2V11H-11ZM2 2H11V11H2ZM-8.500-8.500V-4.500H-4.500V-8.500ZM4.500 4.500V8.500H8.500V4.500Z',
  horn: 'M-12-7C-9 1-3 4 6-2L12-9V8L5 4C-4 10-13 6-14-5Z',
  exit: 'M-9-8H9V8H-9ZM-4-3V3H4V-3ZM-1.5 3V13L-5 9M1.5 3V13L5 9',
};
const INK: Readonly<Record<MapMark, readonly [string, string]>> = {
  camp: ['#c9441a', '#ffa54e'],
  coldCamp: ['#5b4632', '#8f8375'],
  trader: ['#1f6b57', '#7fe0bd'],
  forge: ['#8a3512', '#ffb27a'],
  chest: ['#8a5a14', '#e8b45c'],
  gate: ['#3a2a1e', '#b9aea2'],
  crack: ['#4d3a29', '#a89a86'],
  boss: ['#8d1420', '#ff6a5e'],
  strong: ['#7a1c3a', '#ff8a78'],
  keepsake: ['#385a78', '#a9cdf0'],
  candle: ['#4a4258', '#a79cc4'],
  flame: ['#b4690e', '#ffd06a'],
  door: ['#6b4a12', '#ffd27a'],
  back: ['#5b4632', '#a89a86'],
  exit: ['#3c1a66', '#b777ff'],
  soul: ['#4d5a4a', '#f3ead2'],
  errand: ['#6a5a1e', '#fff3c4'],
  ore: ['#7a2f6b', '#ff9bd8'],
  cart: ['#5a4a3e', '#c4b09a'],
  shrine: ['#8a4a14', '#ffd08a'],
  well: ['#1d5a6b', '#8fe6f0'],
  gas: ['#5d6a1c', '#d2e07a'],
  bud: ['#8a1c4a', '#ff8ab8'],
  ice: ['#1d4f7a', '#a4dcff'],
  basin: ['#8a4a14', '#ffe2a0'],
  mirror: ['#3a3a6b', '#b9b4ff'],
  lever: ['#5a4632', '#d6b98e'],
  works: ['#7a4a1c', '#f0b878'],
  buried: ['#1f5a4a', '#8ff0cc'],
  relic: ['#1d5a6b', '#9fe8f4'],
  riddle: ['#6a5a1e', '#ffe28a'],
  horn: ['#8d1420', '#ff8a5e'],
};

type Rgb = readonly [number, number, number];
/** What covers the ground, as colours on paper and in the corner. The same colours as in the world. */
const COVERS: readonly {
  at: (field: RoomField, x: number, z: number) => number;
  paper: Rgb;
  dark: Rgb;
}[] = [
  { at: (f, x, z) => f.iceDistance(x, z), paper: [168, 190, 196], dark: [150, 196, 226] },
  { at: (f, x, z) => f.lavaDistance(x, z), paper: [201, 92, 48], dark: [255, 112, 40] },
  { at: (f, x, z) => f.bogDistance(x, z), paper: [132, 140, 58], dark: [158, 184, 44] },
  { at: (f, x, z) => f.pondDistance(x, z), paper: [104, 146, 148], dark: [84, 176, 190] },
  { at: (f, x, z) => f.waterDepth(x, z) * 1.4 - 0.31, paper: [92, 134, 146], dark: [64, 150, 186] },
  // There is nothing there, and that has to be seen. Unless it is a river, or melted rock.
  {
    at: (f, x, z) => (f.wild || f.glows ? -9 : f.chasmDistance(x, z)),
    paper: [74, 58, 92],
    dark: [96, 44, 178],
  },
  { at: (f, x, z) => (f.wild ? f.chasmDistance(x, z) : -9), paper: [78, 128, 150], dark: [58, 138, 190] },
  { at: (f, x, z) => (f.glows ? f.chasmDistance(x, z) : -9), paper: [201, 92, 48], dark: [255, 112, 40] },
];

/** Draws the mine like an old map: ink on paper for the map screen, light on dark for the corner. */
const MARK_OF: Readonly<Partial<Record<PartKind, MapMark>>> = {
  lever: 'lever',
  valve: 'works',
  box: 'works',
  captive: 'buried',
  relic: 'relic',
  altar: 'shrine',
  latch: 'riddle',
  order: 'riddle',
};

export class MapPainter {
  readonly width: number;
  readonly height: number;
  private readonly bounds: GameMap['bounds'];
  private readonly data: RealmData;
  private readonly full: Record<Look, HTMLCanvasElement>;
  private readonly known: Record<Look, HTMLCanvasElement>;
  private readonly fog: HTMLCanvasElement;
  readonly paper: HTMLCanvasElement;
  /** Where every drawing has got to, and what the fog of it has looked like then. */
  private readonly versions: Record<Look, number> = { paper: -1, dark: -1, glass: -1 };
  private readonly shown: Record<Look, Uint8Array | null> = { paper: null, dark: null, glass: null };
  private fogged = -1;
  private realm: Realm | null = null;
  private readonly paths = new Map<MapMark, Path2D>();

  private readonly map: GameMap;
  private readonly field: RoomField;
  /** Hidden rooms that are drawn as rock. */
  private readonly buried = new Map<string, boolean>();
  private readonly dry = new Map<string, boolean>();

  constructor(map: GameMap, data: RealmData, field: RoomField) {
    this.map = map;
    this.field = field;
    this.bounds = map.bounds;
    this.data = data;
    for (const { id } of data.hollows) this.buried.set(id, field.isBuried(id));
    const [x0, z0, x1, z1] = map.bounds;
    // Whole pixels only: most levels are not a round number of metres wide, and half a pixel empties the whole map.
    this.width = Math.ceil((x1 - x0) * DETAIL);
    this.height = Math.ceil((z1 - z0) * DETAIL);
    const { width: w, height: h } = this;
    const make = (): Record<Look, HTMLCanvasElement> => ({
      paper: canvas(w, h),
      dark: canvas(w, h),
      glass: canvas(w, h),
    });
    this.full = make();
    this.known = make();
    this.fog = canvas(1, 1);
    this.paper = canvas(w, h);
    this.drawRock(0, 0, w, h);
    for (const look of LOOKS) {
      this.drawRails(map, look);
      this.drawPillars(look);
    }
  }

  /** Everything has to be drawn anew the next time somebody looks. */
  private forget(): void {
    for (const look of LOOKS) this.shown[look] = null;
  }

  /** The part of the drawing that a sheet of water covers: from the left, from above, width, height. */
  private pool(water: Float32Array): [number, number, number, number] {
    const { cols } = this.field;
    let [c0, r0, c1, r1] = [cols, this.field.rows, 0, 0];
    for (let i = 0; i < water.length; i++) {
      if (water[i] < -1) continue;
      const [c, r] = [i % cols, Math.floor(i / cols)];
      [c0, r0, c1, r1] = [Math.min(c0, c), Math.min(r0, r), Math.max(c1, c), Math.max(r1, r)];
    }
    const px = (cells: number): number => Math.floor(cells * FIELD_CELL * DETAIL);
    const [left, top] = [px(c0), px(r0)];
    return [
      left,
      top,
      Math.min(this.width, px(c1 + 1) + 1) - left,
      Math.min(this.height, px(r1 + 1) + 1) - top,
    ];
  }

  /** Draws a part of the rock anew, with the rails that lie on it. */
  private repaint(left: number, top: number, w: number, h: number): void {
    if (w <= 0 || h <= 0) return;
    this.drawRock(left, top, w, h);
    for (const look of LOOKS) {
      const ctx = pen(this.full[look]);
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, w, h);
      ctx.clip();
      this.drawRails(this.map, look);
      ctx.restore();
    }
    this.forget();
  }

  /** The water of a hall has run off, or this game never knew it. */
  private drain(): void {
    for (const b of this.field.basins) {
      const dry = b.level < 0.5;
      if ((this.dry.get(b.id) ?? false) === dry) continue;
      this.dry.set(b.id, dry);
      this.repaint(...this.pool(b.map));
    }
  }

  /** A hidden room was found, or this game does not know it yet. */
  private dig(): void {
    const { field } = this;
    for (const [id, was] of this.buried) {
      const buried = field.isBuried(id);
      const rock = buried === was ? null : field.hollowRock(id);
      if (!rock) continue;
      this.buried.set(id, buried);
      const px = (cells: number): number => Math.floor(cells * FIELD_CELL * DETAIL);
      this.repaint(px(rock.c0), px(rock.r0), px(rock.w) + 1, px(rock.h) + 1);
    }
  }

  private drawRock(left: number, top: number, w: number, h: number): void {
    const { field } = this;
    const [x0, z0] = this.bounds;
    const sheets = [this.full.paper, this.full.dark, this.paper, this.full.glass];
    const images = sheets.map((c) => pen(c).createImageData(w, h));
    const [ink, dark, paper, glass] = images.map((i) => i.data);
    for (let py = top; py < top + h; py++)
      for (let px = left; px < left + w; px++) {
        const i = ((py - top) * w + px - left) * 4;
        const x = x0 + (px + 0.5) / DETAIL;
        const z = z0 + (py + 0.5) / DETAIL;
        const d = field.wallDistance(x, z) + noise3(x * 1.3, z * 1.3, 4) * 0.14;
        const fibre = fbm(px * 0.02, py * 0.02, 3, 3) * 26 + noise3(px * 0.5, py * 0.5, 1) * 7;
        paper[i] = 158 + fibre;
        paper[i + 1] = 131 + fibre * 0.95;
        paper[i + 2] = 92 + fibre * 0.8;
        paper[i + 3] = 255;
        const line = Math.max(0, 1 - Math.abs(d) / 0.3);
        if (d > 0) {
          const edge = Math.max(0, 1 - d / 1.7) ** 2;
          const light = 1 - edge * 0.32;
          let [r, g, b] = [
            (211 + fibre * 0.6) * light,
            (188 + fibre * 0.6) * light,
            (145 + fibre * 0.5) * light,
          ];
          let [dr, dg, db, glow] = [168, 148, 122, 0];
          for (const { at, paper: c, dark: q } of COVERS) {
            const wet = at(field, x, z);
            if (wet < -0.3) continue;
            // A clear shore, and short waves in rows
            const wave = Math.sin(
              py * 1.05 + Math.sin(px * 0.42 + Math.floor((py * 1.05) / 6.283) * 1.9) * 0.9,
            );
            const share = wet < 0.12 ? 0.95 : 0.5 + (wave > 0.72 ? 0.32 : 0);
            const shade = (wet < 0.12 ? 0.62 : 1) * (1 + fibre * 0.004);
            r += (c[0] * shade - r) * share;
            g += (c[1] * shade - g) * share;
            b += (c[2] * shade - b) * share;
            [dr, dg, db] = q;
            glow = wet < 0.12 ? 90 : 44;
          }
          ink[i] = r + (46 - r) * line;
          ink[i + 1] = g + (28 - g) * line;
          ink[i + 2] = b + (18 - b) * line;
          ink[i + 3] = 255;
          dark[i] = dr + (238 - dr) * line;
          dark[i + 1] = dg + (214 - dg) * line;
          dark[i + 2] = db + (178 - db) * line;
          dark[i + 3] = Math.min(255, 74 + glow + edge * 40 + line * 150);
          // A little darkness between the lines, so they can be read on bright ground as well.
          const wet = glow > 0;
          glass[i] = (wet ? dr : 16) + (255 - (wet ? dr : 16)) * line;
          glass[i + 1] = (wet ? dg : 12) + (228 - (wet ? dg : 12)) * line;
          glass[i + 2] = (wet ? db : 11) + (184 - (wet ? db : 11)) * line;
          glass[i + 3] = Math.min(255, (wet ? 60 + glow : 88) + line * 190);
        } else {
          // Short strokes outside the walls, the way maps of caves are drawn.
          const far = Math.max(0, 1 + d / 2.1);
          const stroke = ((px * 0.7 + py + noise3(px * 0.06, py * 0.06, 9) * 9) % 5.4) / 5.4;
          const hatch = (stroke < 0.3 ? 1 : 0) * far * 0.62;
          ink[i] = 50;
          ink[i + 1] = 32;
          ink[i + 2] = 20;
          ink[i + 3] = Math.max(line, hatch) * 235;
          dark[i] = 235;
          dark[i + 1] = 210;
          dark[i + 2] = 172;
          dark[i + 3] = line * 230;
          const soft = Math.max(0, 1 + d / 1.5);
          glass[i] = 255 * line;
          glass[i + 1] = 228 * line;
          glass[i + 2] = 184 * line;
          glass[i + 3] = Math.max(line * 250, soft * 105);
        }
      }
    sheets.forEach((c, n) => {
      pen(c).putImageData(images[n], left, top);
    });
  }

  private drawRails(map: GameMap, look: Look): void {
    const ctx = pen(this.full[look]);
    ctx.lineJoin = 'round';
    for (const t of map.tracks) {
      const line = new Path2D();
      t.points.forEach(([x, z], i) => {
        const [px, py] = this.at(x, z);
        if (i === 0) line.moveTo(px, py);
        else line.lineTo(px, py);
      });
      ctx.strokeStyle = look === 'paper' ? 'rgba(74,48,30,.75)' : 'rgba(214,190,156,.42)';
      ctx.lineWidth = DETAIL * 1.15;
      ctx.setLineDash([DETAIL * 0.32, DETAIL * 0.8]);
      ctx.stroke(line);
      ctx.setLineDash([]);
      ctx.lineWidth = DETAIL * 0.26;
      ctx.stroke(line);
    }
  }

  private drawPillars(look: Look): void {
    const ctx = pen(this.full[look]);
    ctx.fillStyle = look === 'paper' ? '#2e1c12' : 'rgba(238,214,178,.85)';
    const half = DETAIL * 0.55;
    for (const { pillars } of this.data.bosses)
      for (const [x, z] of pillars) {
        const [px, py] = this.at(x, z);
        ctx.fillRect(px - half, py - half, half * 2, half * 2);
      }
  }

  /** Pixel of the drawing for a point of the world. */
  at(x: number, z: number): [number, number] {
    return [(x - this.bounds[0]) * DETAIL, (z - this.bounds[1]) * DETAIL];
  }

  /** The drawing, limited to what the player has seen. */
  view(realm: Realm, look: Look): HTMLCanvasElement {
    const { fog } = realm;
    this.dig();
    this.drain();
    if (this.realm !== realm) {
      this.realm = realm;
      this.fogged = -1;
      this.forget();
    }
    const before = this.shown[look];
    if (before && this.versions[look] === fog.version) return this.known[look];
    this.versions[look] = fog.version;
    if (this.fogged !== fog.version) {
      this.fogged = fog.version;
      this.fog.width = fog.cols;
      this.fog.height = fog.rows;
      const f = pen(this.fog);
      const image = f.createImageData(fog.cols, fog.rows);
      for (let i = 0; i < fog.seen.length; i++) image.data[i * 4 + 3] = fog.seen[i] * 255;
      f.putImageData(image, 0, 0);
    }
    const ctx = pen(this.known[look]);
    ctx.save();
    if (before) {
      // Only what is new. Somebody on a ride uncovers something in every picture, and the whole sheet is large.
      let [c0, r0, c1, r1] = [fog.cols, fog.rows, -1, -1];
      for (let i = 0; i < before.length; i++) {
        if (before[i] === fog.seen[i]) continue;
        const [c, r] = [i % fog.cols, Math.floor(i / fog.cols)];
        [c0, r0, c1, r1] = [Math.min(c0, c), Math.min(r0, r), Math.max(c1, c), Math.max(r1, r)];
      }
      // The edge of the fog is soft and reaches a little further.
      const at = (cells: number): number => cells * FOG.cell * DETAIL;
      ctx.beginPath();
      ctx.rect(at(c0 - 2), at(r0 - 2), at(c1 - c0 + 5), at(r1 - r0 + 5));
      ctx.clip();
      before.set(fog.seen);
    } else this.shown[look] = fog.seen.slice();
    ctx.globalCompositeOperation = 'copy';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.fog, 0, 0, fog.cols * FOG.cell * DETAIL, fog.rows * FOG.cell * DETAIL);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(this.full[look], 0, 0);
    ctx.restore();
    return this.known[look];
  }

  /**
   * Everything worth marking that the player has seen. `lamp` is a point from where hidden things nearby
   * show up as well: the gift of the Miner's Last Lamp.
   */
  marks(world: World, lamp: { x: number; z: number } | null): Sign[] {
    const { realm, gloom, player } = world;
    if (!realm) return [];
    const out: Sign[] = [];
    const put = (kind: MapMark, x: number, z: number, hidden = false, wanted = false): void => {
      const near = hidden && lamp !== null && Math.hypot(x - lamp.x, z - lamp.z) < POWERS.lamp.reach;
      if (near || (wanted && realm.wanting) || realm.fog.at(x, z)) out.push({ kind, x, z });
    };
    for (const g of realm.gates) if (!g.done) put('gate', g.spot.x, g.spot.z);
    for (const c of realm.cracks) if (!c.done) put('crack', c.spot.x, c.spot.z, true);
    for (const c of realm.chests)
      if (!c.done && !world.field.isBuried(c.spot.hollow ?? '')) put('chest', c.spot.x, c.spot.z, true);
    // Only the lamp of the world knows them.
    for (const h of realm.hollows)
      if (!h.found && lamp && Math.hypot(h.spot.x - lamp.x, h.spot.z - lamp.z) < POWERS.lamp.reach)
        out.push({ kind: 'crack', x: h.spot.x, z: h.spot.z });
    for (const k of realm.keepsakes) if (!k.done) put('keepsake', k.spot.x, k.spot.z, true, true);
    for (const b of realm.bosses)
      if (b.phase !== 'won')
        put('boss', (b.spot.hall[0] + b.spot.hall[2]) / 2, (b.spot.hall[1] + b.spot.hall[3]) / 2);
    for (const p of realm.packs) if (p.strong) put('strong', p.spot.x, p.spot.z, false, true);
    // Whoever stands in the shadow sees where its candles are.
    const around = gloom.hallAt(player.x, player.z);
    for (const c of gloom.candles)
      if (c.hall && c.hall.free === null && (c.hall === around || realm.fog.at(c.x, c.z)))
        out.push({ kind: c.lit ? 'flame' : 'candle', x: c.x, z: c.z });
    const { back } = this.data;
    if (back) put('back', back.x, back.z);
    // Once nothing is missing any more, everybody knows where to go.
    if (realm.door && (realm.goals.ready || realm.fog.at(realm.door.spot.x, realm.door.spot.z + 1)))
      out.push({ kind: 'door', x: realm.door.spot.x, z: realm.door.spot.z });
    realm.errands.marks((kind, x, z, pinned) => {
      if (pinned) out.push({ kind, x, z, pinned });
      else put(kind, x, z);
    });
    this.machines(world, put);
    for (const v of realm.veins.list) if (v.left > 0) put('ore', v.spot.x, v.spot.z, true);
    for (const { spot, used, most } of realm.wonders.list)
      if (spot.kind !== 'gong' && used < most) put(spot.kind, spot.x, spot.z);
    for (const { spot, spent } of realm.marvels.list)
      if (!spent || spot.kind !== 'bud') put(spot.kind, spot.x, spot.z);
    for (const c of world.carts.list) if (c.state === 'stands' && !c.stuck) put('cart', c.x, c.z);
    const { trader } = realm;
    if (trader?.met) put('trader', trader.spot.x, trader.spot.z);
    const { forge } = realm;
    if (forge) put('forge', forge.x, forge.z);
    if (this.data.exit) put('exit', this.data.exit[0], this.data.exit[1]);
    for (const c of realm.camps) put(c.done ? 'camp' : 'coldCamp', c.spot.x, c.spot.z);
    return out;
  }

  /** What can be pulled, turned or dug out. Everything the door asks for is known as soon as it has said so. */
  private machines(
    { works }: World,
    put: (kind: MapMark, x: number, z: number, hidden?: boolean, wanted?: boolean) => void,
  ): void {
    if (!works.plan) return;
    const asked = works.tasks
      .filter((t) => t.done < t.of)
      .flatMap(({ spot }) => [spot.when, ...(spot.of ?? [])])
      .join(' ')
      .split(/[^\w.-]+/);
    for (const { spot, x, z, on } of works.parts) {
      if (spot.kind === 'brazier') put(on ? 'flame' : 'candle', x, z);
      const kind = MARK_OF[spot.kind];
      const wanted = asked.includes(spot.id);
      const small = spot.kind === 'latch' || spot.kind === 'order' || (spot.kind === 'lever' && spot.resets);
      if (kind && !on && (wanted || !small)) put(kind, x, z, false, wanted);
    }
    const { siege } = works;
    if (siege?.phase === 'wait') put('horn', siege.spot.x, siege.spot.z, false, true);
  }

  /** One sign. `size` is half of its height in pixels. */
  sign(ctx: CanvasRenderingContext2D, kind: MapMark, x: number, y: number, size: number, look: Look): void {
    let path = this.paths.get(kind);
    if (!path) {
      path = new Path2D(SHAPES[kind]);
      this.paths.set(kind, path);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 10, size / 10);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = look === 'paper' ? 'rgba(226,205,162,.95)' : 'rgba(10,6,5,.9)';
    ctx.stroke(path);
    ctx.fillStyle = INK[kind][look === 'paper' ? 0 : 1];
    ctx.fill(path, 'evenodd');
    ctx.restore();
  }

  /** The player: an arrow that points where they look. */
  arrow(ctx: CanvasRenderingContext2D, x: number, y: number, facing: number, size: number, look: Look): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI - facing);
    ctx.scale(size / 10, size / 10);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = look === 'paper' ? '#f3e2b8' : '#120a06';
    ctx.stroke();
    ctx.fillStyle = look === 'paper' ? '#b3261e' : '#ffd37c';
    ctx.fill();
    ctx.restore();
  }
}
