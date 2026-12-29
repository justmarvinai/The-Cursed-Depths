import { AMBER, BONE, COAL, DARK_IRON, GOLD, IRON, Piece, type Stuff, type V2 } from './metal.ts';
import { skull } from './skull.ts';
import { diamond, gem, inset, ngon, plate, rim, rod, thorn } from './solids.ts';

const mirror = [-1, 1] as const;

/** Round iron frame for the dash. The middle stays open: the interface fills it. */
export function medallion(): string {
  const p = new Piece(-50, -50, 100, 100);
  for (const side of mirror) gem(p, 0, side * 44, 5, AMBER);
  const hole = rim(p, ngon(0, 0, 43, 16), 3.4, 2, 3, IRON, 4);
  rim(p, hole, 1.4, 0, 1.4, DARK_IRON, 1.6);
  return p.svg(1.8);
}

/** Thin iron ring around the small map. */
export function mapRing(): string {
  const p = new Piece(-100, -100, 200, 200);
  for (const [x, y] of [
    [0, -94],
    [0, 94],
    [-94, 0],
    [94, 0],
  ])
    gem(p, x, y, 5, AMBER);
  const hole = rim(p, ngon(0, 0, 94, 32), 3, 1.6, 2.4, IRON, 3);
  rim(p, hole, 1.2, 0, 1.2, DARK_IRON, 1.4);
  return p.svg(1.6);
}

/** A worn gold coin with a small pick on it. */
export function coin(): string {
  const p = new Piece(-20, -20, 40, 40);
  plate(p, ngon(0, 0, 17, 14), 3, GOLD);
  p.path('M-9-4C-5-9 5-9 9-4 4-6 2-6 1-5.6V10H-1V-5.6C-2-6-4-6-9-4Z', '#6e4412');
  return p.svg(1.2);
}

const ROSE: Stuff = { color: [232, 96, 168], dark: 0.4, under: 0.5, gloss: 0.6 };
const TEAL: Stuff = { color: [70, 196, 178], dark: 0.4, under: 0.4, gloss: 0.6 };
const VIOLET: Stuff = { color: [140, 110, 236], dark: 0.4, under: 0.4, gloss: 0.6 };

/** Three splinters of different gems: what the pouch is filled with. */
export function shards(): string {
  const p = new Piece(-20, -20, 40, 40);
  gem(p, -8, 4, 8.5, TEAL, 13);
  gem(p, 9, 5, 8, VIOLET, 12);
  gem(p, 0, -3, 10, ROSE, 19);
  return p.svg(1.2);
}

const PLATE: Stuff = { color: [150, 156, 166], dark: 0.34, under: 0.4, gloss: 0.4 };
const RUST: Stuff = { color: [172, 112, 70], dark: 0.3, under: 0.4, gloss: 0.2 };

/** A bent piece of iron, a nut and a nail. */
export function scrap(): string {
  const p = new Piece(-20, -20, 40, 40);
  const bent: V2[] = [
    [-16, 3],
    [-9, -13],
    [2, -9],
    [15, -15],
    [17, -5],
    [4, 2],
    [-6, -1],
    [-9, 10],
  ];
  plate(p, bent, 2.4, PLATE);
  plate(p, ngon(6, 8, 9, 6), 2.6, RUST);
  p.path('M6 4.4A3.6 3.6 0 1 1 5.9 4.4Z', '#120c0a');
  return p.svg(1.2);
}

/** A round heart of iron with a light in it that does not go out. */
export function core(): string {
  const p = new Piece(-20, -20, 40, 40);
  plate(p, ngon(0, 0, 17, 8), 3.4, PLATE);
  gem(p, 0, 0, 9.5, TEAL, 11);
  return p.svg(1.2);
}

const LEATHER: Stuff = { color: [134, 88, 54], dark: 0.3, under: 0.45, gloss: 0.12 };

/** The leather pouch at the belt. When there is something in it, the gems look out at the top. */
export function pouch(full: boolean): string {
  const p = new Piece(-50, -50, 100, 100);
  p.path('M-15-19C-20-27-21-31-17-35-6-29 6-29 17-35 21-31 20-27 15-19Z', '#2a1810');
  if (full) {
    gem(p, -9, -26, 8, TEAL, 13);
    gem(p, 10, -25, 8, VIOLET, 12);
    gem(p, 1, -30, 9, ROSE, 15);
  }
  // Round and heavy below, tight where the cord goes around
  const body: V2[] = [
    ...([
      [-13, -17],
      [13, -17],
      [20, -8],
      [30, 8],
      [33, 24],
      [25, 37],
      [10, 42],
    ] as V2[]),
    ...([
      [-10, 42],
      [-25, 37],
      [-33, 24],
      [-30, 8],
      [-20, -8],
    ] as V2[]),
  ];
  plate(p, body, 15, LEATHER);
  for (const [x, bend] of [
    [-13, -7],
    [-3, -2],
    [9, 5],
  ])
    p.stroke(
      [
        [x * 0.7, -13],
        [x + bend * 0.5, 0],
        [x + bend * 1.2, 16],
      ],
      '#3a2214',
      1.8,
      0.6,
    );
  // The collar opens like a flower above the cord
  plate(
    p,
    [
      [-14, -14],
      [-22, -26],
      [-9, -22],
      [0, -25],
      [9, -22],
      [22, -26],
      [14, -14],
    ],
    4,
    LEATHER,
  );
  rod(
    p,
    [
      [-16, -15, 6],
      [16, -15, 6],
    ],
    [2.6, 2.6],
    GOLD,
  );
  rod(
    p,
    [
      [9, -14, 8],
      [18, 4, 16],
    ],
    [1.5, 1.2],
    GOLD,
  );
  gem(p, 19, 8, 4.4, AMBER);
  return p.svg(1.8);
}

/** Long iron frame of the health bar. Three parts: 30 units left, 44 units right. */
export function healthFrame(): string {
  const p = new Piece(0, 0, 200, 44);
  const outer: V2[] = [
    [2, 6],
    [176, 6],
    [197, 22],
    [176, 38],
    [2, 38],
  ];
  p.path(`M${inset(outer, 3).join('L')}Z`, '#0c0807');
  rim(p, outer, 2.6, 1.6, 2.4, IRON, 3);
  gem(p, 184, 22, 4.4, AMBER);
  return p.svg(1.6);
}

/** Frame around the life of a boss, a spear point at both ends. Three parts: 60 units left and right. */
export function bossFrame(): string {
  const p = new Piece(0, 0, 240, 56);
  const outer: V2[] = [
    [4, 28],
    [30, 13],
    [210, 13],
    [236, 28],
    [210, 43],
    [30, 43],
  ];
  p.path(`M${inset(outer, 3).join('L')}Z`, '#0c0807');
  for (const side of mirror)
    for (const up of mirror)
      thorn(p, [120 + side * 86, 28 + up * 13], [120 + side * 102, 28 + up * 25], 8, IRON, 0.05);
  rim(p, outer, 2.8, 1.7, 2.6, IRON, 3);
  for (const side of mirror) gem(p, 120 + side * 101, 28, 5, AMBER);
  return p.svg(1.6);
}

/** End of the short spear below a banner. */
export function twigEnd(): string {
  const p = new Piece(0, -26, 130, 52);
  rod(
    p,
    [
      [26, 0, 0],
      [131, 0, 0],
    ],
    [3.6, 3.6],
    IRON,
  );
  for (const x of [26, 66]) {
    thorn(p, [x + 5, 0], [x - 19, -17], 7, IRON, 0.05);
    thorn(p, [x - 2, 0], [x + 21, 14], 6.5, IRON, 0.05);
  }
  return p.svg(1.6);
}

/** A piece of shaft that can be pulled to any length. */
export function shaft(radius: number): string {
  const p = new Piece(0, -8, 20, 16);
  rod(
    p,
    [
      [-9, 0, 0],
      [40, 0, 0],
    ],
    [radius, radius],
    IRON,
  );
  return p.svg(0);
}

/** Skull mark at the bar of an elite. */
export function eliteMark(): string {
  const p = new Piece(-22, -22, 44, 44);
  const hole = rim(p, diamond(0, 0, 20), 3, 1.5, 2, IRON, 3);
  plate(p, hole, 3, COAL, 2, { ...COAL, color: [120, 16, 20] });
  skull(p, 0, 0.5, 17, { eyes: 'empty', stuff: { ...BONE, dark: 0.45 } });
  return p.svg(1.2);
}
