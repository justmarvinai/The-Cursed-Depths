import { color, GOLD, Piece, type Stuff, type V3 } from './metal.ts';
import { horn, rod, thorn } from './solids.ts';

/** Six edges of the body, seen from the front: x and depth. Three glass faces look at the player. */
const EDGES: readonly (readonly [number, number])[] = [
  [-1, 0],
  [-0.5, 0.87],
  [0.5, 0.87],
  [1, 0],
];

const EMPTY_GOLD: Stuff = { ...GOLD, color: [122, 106, 88], gloss: 0.1 };

/** The healing flask: a six-sided glass in a golden cage with a horned stopper. 100 wide, 150 high. */
export function flask(full: boolean): string {
  const p = new Piece(-50, -75, 100, 150);
  const gold = full ? GOLD : EMPTY_GOLD;
  const neck = 12;
  const foot = 36;
  const [top, shoulder, base] = [-24, 26, 56];
  const at = (e: number, r: number, y: number): V3 => [EDGES[e][0] * r, y, EDGES[e][1] * r];
  // Glass: upper cone and lower basin
  const glass: readonly [V3, V3, V3] = full
    ? [
        [236, 48, 40],
        [196, 18, 20],
        [122, 8, 12],
      ]
    : [
        [64, 56, 60],
        [44, 37, 41],
        [28, 22, 26],
      ];
  for (let f = 0; f < 3; f++) {
    const ink = glass[f];
    p.flat(
      [at(f, neck, top), at(f + 1, neck, top), at(f + 1, foot, shoulder), at(f, foot, shoulder)],
      color(ink),
    );
    p.flat(
      [
        at(f, foot, shoulder),
        at(f + 1, foot, shoulder),
        at(f + 1, foot * 0.7, base),
        at(f, foot * 0.7, base),
      ],
      color([ink[0] * 0.62, ink[1] * 0.62, ink[2] * 0.62]),
    );
  }
  if (full) {
    p.flat([at(1, neck, top + 8), [1, top + 10, 0], [-1, 6, 0]], '#ff8f7a', 0.75);
    p.flat(
      [
        [-14, 6, 0],
        [-3, 8, 0],
        [-8, 22, 0],
      ] as V3[],
      '#ff6a58',
      0.7,
    );
    p.flat(
      [
        [8, 30, 0],
        [15, 30, 0],
        [10, 46, 0],
      ] as V3[],
      '#ff5a48',
      0.5,
    );
  } else p.flat([at(1, neck, top + 8), [0, top + 10, 0], [-6, 18, 0]], '#a59a9c', 0.35);
  // The cage
  for (const e of [0, 3, 1, 2]) {
    rod(p, [at(e, neck, top), at(e, foot, shoulder)], [2.6, 3.2], gold);
    rod(p, [at(e, foot, shoulder), at(e, foot * 0.7, base)], [3.2, 2.8], gold);
  }
  for (const [r, y, w] of [
    [neck, top, 3],
    [foot, shoulder, 3.4],
    [foot * 0.72, base, 4.4],
  ])
    rod(
      p,
      [0, 1, 2, 3].map((e) => at(e, r, y)),
      [w, w, w, w],
      gold,
    );
  thorn(p, [0, shoulder + 3], [0, shoulder - 14], 8, gold);
  thorn(p, [0, shoulder - 3], [0, shoulder + 13], 8, gold);
  // Neck with rings, stopper with two horns
  rod(
    p,
    [
      [0, top, 0],
      [0, top - 22, 0],
    ],
    [9, 7.5],
    gold,
    6,
  );
  for (const y of [-29, -36, -43])
    rod(
      p,
      [
        [-10, y, 0],
        [10, y, 0],
      ],
      [2.6, 2.6],
      gold,
    );
  rod(
    p,
    [
      [0, -46, 0],
      [0, -54, 0],
      [0, -61, 0],
    ],
    [8, 13, 8],
    gold,
    6,
  );
  for (const side of [-1, 1])
    horn(
      p,
      [
        [side * 7, -56, 2],
        [side * 20, -58, 4],
        [side * 19, -72, 2],
      ] as V3[],
      6.5,
      gold,
      0.5,
    );
  p.flat(
    [
      [-4, -56, 0],
      [0, -61, 0],
      [4, -56, 0],
      [0, -50, 0],
    ] as V3[],
    full ? '#e8332a' : '#3a2f31',
  );
  p.flat(
    [
      [-4, -56, 0],
      [0, -61, 0],
      [0, -56, 0],
    ] as V3[],
    full ? '#ff9a86' : '#5a4d4f',
  );
  return p.svg(2);
}
