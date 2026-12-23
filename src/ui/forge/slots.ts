import type { Rarity } from '../../content/items/types.ts';
import { AMBER, COAL, DARK_IRON, GOLD, IRON, Piece, type Stuff, type V2 } from './metal.ts';
import { box, diamond, gem, inset, rim, thorn } from './solids.ts';

const outlineOf = (pts: readonly V2[]): string => `M${pts.map((q) => q.join(' ')).join('L')}Z`;
const metal = (r: number, g: number, b: number, gloss = 0.25): Stuff => ({
  color: [r, g, b],
  dark: 0.26,
  under: 0.3,
  gloss,
});
const GREEN = metal(94, 168, 98);
const BLUE = metal(84, 142, 222);
const VIOLET = metal(166, 104, 226);
const FLAME = metal(255, 158, 58, 0.45);

/** Glow in the middle of the frame, in the colour of the rarity. */
const GLOW: Readonly<Record<Rarity, string>> = {
  common: '#3a332e',
  uncommon: '#2c5230',
  rare: '#25447c',
  epic: '#4f2b7c',
  legendary: '#8a4a12',
};

function floor(p: Piece, outline: readonly V2[], glow: string): void {
  p.path(outlineOf(outline), '#0d0908');
  p.path(
    outlineOf(outline),
    p.gradient(
      'glow',
      [
        [0, glow, 1],
        [0.62, glow, 0.5],
        [1, glow, 0.12],
      ],
      true,
    ),
  );
}

/** An empty place: only a groove in the leather. */
export function slotEmpty(): string {
  const p = new Piece(0, 0, 100, 100);
  const outer = box(8, 8, 84, 84, 3);
  p.path(outlineOf(outer), '#0c0908');
  rim(p, outer, 1.4, 0, 1.6, COAL, 1.2);
  return p.svg(0.5);
}

/**
 * The frame around a piece of equipment. Every rarity has its own shape, not only its own colour:
 * a plain square, cut corners, small diamonds, thorns, and at last a crown with fire stones.
 */
export function slot(rarity: Rarity): string {
  const p = new Piece(0, 0, 100, 100);
  const glow = GLOW[rarity];
  if (rarity === 'common') {
    const outer = box(8, 8, 84, 84, 0);
    floor(p, inset(outer, 2), glow);
    rim(p, outer, 1.8, 0.8, 1.8, metal(128, 119, 110, 0.1), 2);
    return p.svg(0.8);
  }
  if (rarity === 'uncommon') {
    const outer = box(7, 7, 86, 86, 13);
    floor(p, inset(outer, 2), glow);
    const hole = rim(p, outer, 2, 1, 2, GREEN, 2.2);
    rim(p, hole, 0.8, 0, 0.8, DARK_IRON, 1);
    return p.svg(0.8);
  }
  if (rarity === 'rare') {
    const outer = box(7, 7, 86, 86, 5);
    floor(p, inset(outer, 2), glow);
    const hole = rim(p, outer, 1.8, 0.8, 1.8, DARK_IRON, 2.2);
    rim(p, hole, 1.4, 0.6, 1.4, BLUE, 2);
    for (const [x, y] of [
      [50, 8],
      [50, 92],
      [8, 50],
      [92, 50],
    ])
      gem(p, x, y, 6.4, BLUE);
    return p.svg(0.8);
  }
  const corners: V2[] = [
    [9, 9],
    [91, 9],
    [91, 91],
    [9, 91],
  ];
  if (rarity === 'epic') {
    const outer = box(8, 8, 84, 84, 9);
    floor(p, inset(outer, 2), glow);
    for (const [x, y] of corners) {
      const [sx, sy] = [x < 50 ? 1 : -1, y < 50 ? 1 : -1];
      thorn(p, [x + sx * 13, y + sy * 1], [x + sx * 30, y - sy * 6], 6, VIOLET);
      thorn(p, [x + sx * 1, y + sy * 13], [x - sx * 6, y + sy * 30], 6, VIOLET);
      thorn(p, [x + sx * 7, y + sy * 7], [x - sx * 7, y - sy * 7], 10, VIOLET);
    }
    const hole = rim(p, outer, 2.2, 1.2, 2.2, VIOLET, 2.6);
    rim(p, hole, 0.9, 0, 0.9, DARK_IRON, 1);
    for (const [x, y] of corners) gem(p, x + (x < 50 ? 4 : -4), y + (y < 50 ? 4 : -4), 4.6, VIOLET);
    return p.svg(1);
  }
  const outer = box(8, 9, 84, 83, 7);
  floor(p, inset(outer, 2), glow);
  for (const side of [-1, 1]) {
    const x = (v: number): number => 50 + side * v;
    thorn(p, [x(12), 11], [x(17), -1], 8, GOLD);
    thorn(p, [x(26), 11], [x(37), 0], 8, GOLD);
    thorn(p, [x(40), 14], [x(50), 2], 11, GOLD);
    thorn(p, [x(40), 86], [x(50), 98], 11, GOLD);
    thorn(p, [x(20), 90], [x(26), 99], 7, GOLD);
  }
  const hole = rim(p, outer, 2.6, 1.6, 2.4, GOLD, 3.2);
  rim(p, hole, 1.1, 0.4, 1.1, FLAME, 1.6);
  rim(p, diamond(50, 9, 10.5), 2.4, 0.6, 1.6, IRON, 3);
  gem(p, 50, 9, 6.6, FLAME);
  gem(p, 50, 92, 6.2, AMBER);
  gem(p, 8.5, 50, 4.6, FLAME);
  gem(p, 91.5, 50, 4.6, FLAME);
  return p.svg(1);
}

/** The thin iron bar that fills with experience. Three parts, 14 units from the sides. */
export function xpFrame(): string {
  const p = new Piece(0, 0, 120, 22);
  const outer: V2[] = [
    [3, 5],
    [109, 5],
    [117, 11],
    [109, 17],
    [3, 17],
  ];
  p.path(outlineOf(inset(outer, 1.6)), '#0c0807');
  rim(p, outer, 1.5, 0.5, 1.5, DARK_IRON, 1.6);
  return p.svg(0.8);
}
