import {
  BONE,
  COAL,
  DARK_IRON,
  HORN,
  IRON,
  noise,
  Piece,
  RUBY,
  type Stuff,
  type V2,
  type V3,
} from './metal.ts';
import { skull } from './skull.ts';
import { box, curve, diamond, gem, inset, plate, rim, rod, thorn } from './solids.ts';

const mirror = [-1, 1] as const;

/** The plate between the two orbs, with bones growing out of both edges. */
export function barPlate(): string {
  const w = 330;
  const p = new Piece(-w / 2, -96, w, 160);
  const [left, top, wide, high] = [-w / 2 + 4, -44, w - 8, 88];
  // Teeth first, so that the frame holds them.
  for (const side of mirror) {
    for (let i = 0; i < 6; i++) {
      const x = side * (22 + i * 21);
      const long = [34, 17, 21, 16, 20, 14][i];
      thorn(
        p,
        [x, top + 5],
        [x + side * (i === 0 ? -5 : 4 + noise(i) * 4), top - long],
        11 - i * 0.6,
        BONE,
        side * -0.12,
      );
      const under = [15, 10, 14, 9, 12, 8][i];
      thorn(
        p,
        [x + side * 6, top + high - 5],
        [x + side * (4 + noise(i + 9) * 4), top + high + under],
        9,
        HORN,
        side * 0.12,
      );
    }
    thorn(p, [side * 10, top + 5], [side * 9, top - 13], 7, BONE, side * -0.1);
  }
  const back = p.gradient('back', [
    [0, '#2a1c22'],
    [0.45, '#1d1519'],
    [1, '#120c0f'],
  ]);
  const outline = box(left, top, wide, high, 9);
  p.path(
    `M${inset(outline, 4)
      .map((q) => q.join(' '))
      .join('L')}Z`,
    back,
  );
  rim(p, outline, 4, 2.5, 3.5, IRON, 4);
  // Old scratches in the metal
  for (let i = 0; i < 7; i++) {
    const x = left + 20 + noise(i + 3) * (wide - 40);
    const y = i % 2 ? top + 1 : top + high - 7;
    p.flat(
      [
        [x, y],
        [x + 5, y],
        [x + 2 + noise(i) * 3, y + 5],
      ],
      '#1b1518',
    );
  }
  return p.svg(2.4);
}

/** A square opening for one item. */
export function slot(): string {
  const p = new Piece(-50, -50, 100, 100);
  const well = p.gradient(
    'well',
    [
      [0, '#1f4a50'],
      [0.75, '#0c1d22'],
      [1, '#081013'],
    ],
    true,
  );
  p.raw(`<rect x="-32" y="-32" width="64" height="64" fill="${well}"/>`);
  for (const [x, y] of [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ] as V2[]) {
    const tip: V2[] = diamond(x * 35, y * 35, 11);
    plate(p, tip, 5, DARK_IRON, 5);
  }
  const o = 38;
  const s = 34;
  const outline: V2[] = [
    [-o, -o],
    [-s + 8, -s - 1],
    [s - 8, -s - 1],
    [o, -o],
    [s + 1, -s + 8],
    [s + 1, s - 8],
    [o, o],
    [s - 8, s + 1],
    [-s + 8, s + 1],
    [-o, o],
    [-s - 1, s - 8],
    [-s - 1, -s + 8],
  ];
  const hole = rim(p, outline, 3.4, 1.5, 3, IRON, 4);
  p.stroke([...hole, hole[0]], '#c0353a', 1, 0.9);
  return p.svg(1.8);
}

/** A twisted thorn branch from the first to the last point. */
export function branch(p: Piece, pts: readonly V3[], width: number, stuff: Stuff, seed = 1, every = 3): void {
  const path = curve(pts, 5);
  for (let i = every; i < path.length - 1; i += every) {
    const [a, b] = [path[i - 1], path[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const side = (i / every) % 2 === 0 ? 1 : -1;
    const [dx, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const long = width * (2.1 + noise(seed + i) * 1.3);
    thorn(
      p,
      [path[i][0], path[i][1]],
      [path[i][0] + dx * long * 0.55 - dy * long * side, path[i][1] + dy * long * 0.55 + dx * long * side],
      width * 0.95,
      stuff,
    );
  }
  rod(
    p,
    path,
    path.map((_, i) => (width / 2) * (1 - (i / path.length) ** 3 * 0.8)),
    stuff,
  );
}

/** The wave number sits in the red diamond of this emblem. */
export function emblem(): string {
  const p = new Piece(-110, -102, 220, 202);
  for (const side of mirror) {
    branch(
      p,
      [
        [side * 20, 34, 0],
        [side * 56, 30, 0],
        [side * 84, 6, 0],
        [side * 100, -30, 0],
      ] as V3[],
      6,
      HORN,
      side * 4 + 9,
    );
    branch(
      p,
      [
        [side * 16, 48, 0],
        [side * 48, 56, 0],
        [side * 80, 42, 0],
        [side * 104, 18, 0],
      ] as V3[],
      5,
      DARK_IRON,
      side * 7 + 20,
    );
  }
  const outline = diamond(0, 26, 48, 48, 66);
  const hole = rim(p, outline, 4, 3, 4, IRON, 4);
  plate(p, hole, 9, { ...RUBY, color: [176, 24, 26], gloss: 0.2 }, 3, {
    ...RUBY,
    color: [196, 28, 30],
    gloss: 0,
  });
  skull(p, 0, -28, 62, { eyes: 'empty', horns: 'up' });
  return p.svg(2.2);
}

/** Skull that holds an orb from below. */
export function orbSkull(eyes: 'empty' | 'red'): string {
  const p = new Piece(-78, -100, 156, 156);
  skull(p, 0, 0, 86, { eyes, horns: 'up' });
  return p.svg(2.4);
}

/** End of the long spear above a banner: a split point and thorns. The other end is its mirror image. */
export function spearEnd(): string {
  const p = new Piece(0, -32, 250, 64);
  rod(
    p,
    [
      [60, 0, 0],
      [251, 0, 0],
    ],
    [4.6, 4.6],
    IRON,
  );
  // Point
  p.face(
    [
      [4, -3, 0],
      [50, -20, 4],
      [46, -8, 8],
    ],
    IRON,
    true,
  );
  p.face(
    [
      [4, -3, 0],
      [46, -8, 8],
      [40, -3, 0],
    ],
    IRON,
    true,
  );
  p.face(
    [
      [4, 3, 0],
      [40, 3, 0],
      [46, 8, 6],
    ],
    IRON,
    true,
  );
  p.face(
    [
      [4, 3, 0],
      [46, 8, 6],
      [50, 18, 0],
    ],
    IRON,
    true,
  );
  for (const s of mirror) thorn(p, [66, 0], [44, s * 9], 7, IRON);
  for (const [x, long] of [
    [112, 1],
    [176, 0.92],
    [232, 0.8],
  ]) {
    thorn(p, [x + 8, 1], [x - 22 * long, -18 * long], 8, IRON, 0.06);
    thorn(p, [x - 4, 0], [x + 24 * long, 17 * long], 7, IRON, 0.06);
  }
  return p.svg(1.6);
}

/** Middle of the long spear: a red stone between two crescents. */
export function spearMiddle(): string {
  const p = new Piece(-60, -50, 120, 82);
  rod(
    p,
    [
      [-61, 0, 0],
      [61, 0, 0],
    ],
    [4.6, 4.6],
    IRON,
  );
  for (const side of mirror) {
    const moon = curve(
      [
        [side * 8, -10, 0],
        [side * 26, -13, 3],
        [side * 34, -28, 4],
        [side * 21, -46, 0],
      ] as V3[],
      5,
    );
    rod(
      p,
      moon,
      moon.map((_, i) => 6.5 * Math.sin(Math.PI * (0.16 + (i / (moon.length - 1)) * 0.84))),
      IRON,
    );
  }
  rim(p, diamond(0, 0, 21), 4, 2, 3, IRON, 4);
  gem(p, 0, 0, 12.5, RUBY);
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
