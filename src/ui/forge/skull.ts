import { BONE, HORN, IRON, type Piece, type Stuff, type V3 } from './metal.ts';
import { horn } from './solids.ts';

/** Half a skull, seen from the front. The other half is its mirror image. */
const POINTS: Record<string, V3> = {
  top: [0, -45, 4],
  top1: [16, -47, 0],
  top2: [31, -39, -8],
  side1: [39, -25, -16],
  side2: [35, -8, -18],
  fore: [0, -33, 30],
  fore1: [14, -33, 29],
  fore2: [28, -28, 16],
  mid: [0, -17, 43],
  brow1: [9, -11, 47],
  brow2: [25, -22, 43],
  brow3: [38, -21, 12],
  lid0: [4, -3, 38],
  lid1: [8, -2, 38],
  lid2: [25, -13, 32],
  lid3: [34, -13, 8],
  root: [0, -5, 47],
  bridge: [0, 5, 47],
  eye1: [8, 5, 30],
  eye2: [19, 9, 26],
  eye3: [31, 2, 14],
  cheek1: [21, 14, 36],
  cheek2: [41, 4, 14],
  cheek3: [39, 15, 0],
  cheek4: [27, 25, 14],
  nose1: [7, 17, 40],
  nose2: [4, 21, 36],
  jaw0: [0, 23, 42],
  jaw1: [12, 23, 37],
  jaw2: [22, 30, 16],
  gum0: [0, 29, 41],
  gum1: [8, 29, 38],
  gum2: [15, 30, 30],
  gum3: [21, 32, 18],
};

const FACES = [
  'top top1 fore1 fore',
  'top1 top2 fore2 fore1',
  'top2 side1 fore2',
  'fore fore1 mid',
  'fore1 brow1 mid',
  'fore1 fore2 brow2',
  'fore1 brow2 brow1',
  'fore2 brow3 brow2',
  'fore2 side1 brow3',
  'side1 side2 brow3',
  'mid brow1 root',
  'brow1 lid1 root',
  'brow1 brow2 lid2 lid1',
  'brow2 brow3 lid3 lid2',
  'brow3 side2 lid3',
  'side2 cheek2 eye3 lid3',
  'root lid1 eye1 bridge',
  'eye1 nose1 bridge',
  'eye1 eye2 cheek1 nose1',
  'eye2 eye3 cheek1',
  'eye3 cheek2 cheek1',
  'cheek2 cheek3 cheek4 cheek1',
  'side2 cheek3 cheek2',
  'nose1 cheek1 jaw1',
  'cheek1 cheek4 jaw2 jaw1',
  'nose1 jaw1 jaw0 nose2',
  'jaw0 jaw1 gum1 gum0',
  'jaw1 gum2 gum1',
  'jaw1 jaw2 gum3 gum2',
];

/** Left edge, right edge and length of each tooth of the right half. */
const TEETH: readonly (readonly [number, number, number])[] = [
  [0.3, 6.2, 11],
  [6.6, 11.4, 10],
  [11.4, 18.8, 18],
  [19, 22, 7],
];

export interface SkullLook {
  eyes: 'empty' | 'ember' | 'red';
  horns?: 'up' | 'ram' | 'moon' | 'none';
  stuff?: Stuff;
  hornStuff?: Stuff;
}

/** Curves of the right horn. The skull is about 100 units high. */
const HORNS = {
  up: {
    line: [
      [30, -34, 0],
      [52, -48, 4],
      [66, -74, 6],
      [58, -108, 0],
    ] as V3[],
    r: 14,
    ridges: 6,
  },
  ram: {
    line: [
      [28, -36, 0],
      [58, -46, 0],
      [76, -22, 8],
      [70, 14, 12],
      [46, 24, 14],
      [36, 8, 16],
    ] as V3[],
    r: 15,
    ridges: 8,
  },
  moon: {
    line: [
      [24, -42, 0],
      [48, -52, 4],
      [60, -74, 6],
      [44, -96, 4],
    ] as V3[],
    r: 11,
    ridges: 0.5,
  },
};

export function skull(p: Piece, x: number, y: number, size: number, look: SkullLook): void {
  const k = size / 100;
  const stuff = look.stuff ?? BONE;
  const place = ([a, b, c]: V3, side: 1 | -1): V3 => [x + a * k * side, y + b * k, c * k];
  const kind = look.horns ?? 'none';
  if (kind !== 'none')
    for (const side of [-1, 1] as const) {
      const h = HORNS[kind];
      horn(
        p,
        h.line.map((q) => place(q, side)),
        h.r * k,
        look.hornStuff ?? (kind === 'moon' ? IRON : HORN),
        h.ridges,
      );
    }
  for (const side of [-1, 1] as const) {
    // What shows through the holes
    for (const hole of ['lid1 lid2 lid3 eye3 eye2 eye1', 'bridge nose1 nose2 jaw0'])
      p.flat(
        hole.split(' ').map((n) => place(POINTS[n], side)),
        '#0d0709',
      );
    if (look.eyes !== 'empty') eye(p, side, place, look.eyes);
    for (const f of FACES)
      p.face(
        f.split(' ').map((n) => place(POINTS[n], side)),
        stuff,
        true,
      );
    p.stroke(
      [[9, -11, 0] as V3, [25, -22, 0] as V3, [38, -21, 0] as V3].map((q) => place(q, side)),
      '#f3ece2',
      0.9 * k,
      0.55,
    );
    if (side === 1)
      p.flat(
        (
          [
            [2, -46, 0],
            [6, -46, 0],
            [5, -38, 0],
            [9, -33, 0],
            [6, -26, 0],
            [6, -33, 0],
            [2, -38, 0],
          ] as V3[]
        ).map((q) => place(q, 1)),
        '#2a1d1f',
      );
    for (const [a, b, long] of TEETH) {
      const top = (v: number): number => 27 + v * 0.18;
      const m = (a + b) / 2;
      const z = 40 - m * 1.1;
      const foot = place([m + (long > 12 ? 0.8 : 0), top(m) + long, z - 6], side);
      p.face([place([a, top(a), z - 5], side), place([m, top(m), z], side), foot], stuff, true);
      p.face([place([m, top(m), z], side), place([b, top(b), z - 7], side), foot], stuff, true);
    }
  }
}

function eye(p: Piece, side: 1 | -1, place: (q: V3, side: 1 | -1) => V3, kind: 'ember' | 'red'): void {
  const [glow, middle, core] =
    kind === 'ember' ? ['#c2320c', '#ff7a1c', '#ffd27a'] : ['#7d0e10', '#f0302a', '#ffb09a'];
  const at = (pts: readonly V3[], ink: string): void =>
    p.flat(
      pts.map((q) => place(q, side)),
      ink,
    );
  at(
    [
      [9, 0, 0],
      [25, -11, 0],
      [33, -10, 0],
      [30, 2, 0],
      [19, 8, 0],
      [9, 5, 0],
    ],
    glow,
  );
  at(
    [
      [13, 0, 0],
      [25, -7, 0],
      [29, -5, 0],
      [26, 1, 0],
      [18, 5, 0],
      [12, 3, 0],
    ],
    middle,
  );
  at(
    [
      [17, 1, 0],
      [24, -4, 0],
      [24, 0, 0],
      [18, 3, 0],
    ],
    core,
  );
}
