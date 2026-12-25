import { AMBER, COAL, color, DARK_IRON, GOLD, IRON, noise, Piece, type V2, type V3 } from './metal.ts';
import { skull } from './skull.ts';
import { box, diamond, gem, inset, ngon, plate, rim, rod, thorn } from './solids.ts';

const mirror = [-1, 1] as const;
const outlineOf = (pts: readonly V2[]): string => `M${pts.map((q) => q.join(' ')).join('L')}Z`;

/** Slim window frame without its background. Cut into nine parts, 60 units from each edge. */
export function panel(): string {
  const p = new Piece(0, 0, 200, 200);
  const outer = box(8, 8, 184, 184, 9);
  rim(p, inset(outer, 9), 1.6, 0, 1.8, DARK_IRON, 1.8);
  rim(p, outer, 2.6, 1.6, 2.4, IRON, 2.8);
  for (const [cx, cy] of [
    [16, 16],
    [184, 16],
    [184, 184],
    [16, 184],
  ] as V2[]) {
    const [sx, sy] = [cx < 100 ? 1 : -1, cy < 100 ? 1 : -1];
    // A forged corner: a brace and one rivet
    rod(
      p,
      [
        [cx + sx * 24, cy - sy * 3, 3],
        [cx - sx * 3, cy + sy * 24, 3],
      ] as V3[],
      [2.8, 2.8],
      IRON,
    );
    gem(p, cx + sx * 5, cy + sy * 5, 4.6, AMBER);
  }
  return p.svg(2);
}

/** The horned skull of the death screen on its spear. */
export function crest(): string {
  const p = new Piece(-210, -84, 420, 150);
  for (const side of mirror) {
    rod(
      p,
      [
        [side * 40, 38, 0],
        [side * 188, 38, 0],
      ] as V3[],
      [4.4, 3.4],
      IRON,
    );
    thorn(p, [side * 184, 38], [side * 208, 38], 9, IRON);
    gem(p, side * 128, 38, 6, AMBER);
  }
  skull(p, 0, 0, 112, { eyes: 'ember', horns: 'ram' });
  return p.svg(3);
}

/** Frame of buttons, tabs and switches. Nine parts, 16 units from each edge. */
export function button(look: 'cold' | 'warm' | 'hot'): string {
  const p = new Piece(0, 0, 96, 56);
  const outer = box(3, 3, 90, 50, 3);
  const ink = p.gradient(
    'ink',
    (
      {
        hot: [
          [0, '#eab56b'],
          [0.5, '#d89a4c'],
          [1, '#b97c36'],
        ],
        warm: [
          [0, '#4a3627'],
          [1, '#2b1f18'],
        ],
        cold: [
          [0, '#251d1a'],
          [1, '#16110f'],
        ],
      } as const
    )[look],
  );
  p.path(outlineOf(inset(outer, 2)), ink, look === 'cold' ? 'opacity=".94"' : '');
  rim(p, outer, 1.8, 0.6, 1.8, look === 'cold' ? DARK_IRON : IRON, 1.8);
  return p.svg(0.8);
}

/** Worn leather below keys. Nine parts, 14 units from each edge. */
export function tag(): string {
  const p = new Piece(0, 0, 56, 52);
  const pts: V2[] = [];
  const push = (x: number, y: number, i: number, horizontal: boolean): void => {
    const deep = noise(i * 3.7 + 1) * 1.8 * (i % 2 ? 1 : 0.25);
    pts.push(horizontal ? [x, y < 26 ? y + deep : y - deep] : [x < 28 ? x + deep : x - deep, y]);
  };
  for (let i = 0; i < 12; i++) push(4 + i * 4, 3, i, true);
  for (let i = 0; i < 11; i++) push(53, 4 + i * 4, i + 20, false);
  for (let i = 0; i < 12; i++) push(52 - i * 4, 49, i + 40, true);
  for (let i = 0; i < 11; i++) push(3, 48 - i * 4, i + 60, false);
  p.path(outlineOf(pts), '#0f0b0a');
  p.path(
    'M5 5H51V44H5Z',
    p.gradient('leather', [
      [0, '#57493f'],
      [1, '#352b26'],
    ]),
  );
  return p.svg(0.6);
}

/** Line with arrowheads. Three parts, 44 units from the sides. */
export function divider(): string {
  const p = new Piece(0, -14, 200, 28);
  rod(
    p,
    [
      [20, 0, 0],
      [180, 0, 0],
    ],
    [2.6, 2.6],
    IRON,
  );
  for (const side of mirror) {
    const x = (v: number): number => (side < 0 ? v : 200 - v);
    rod(
      p,
      [
        [x(24), 0, 0],
        [x(20), 0, 0],
        [x(3), 0, 0],
      ],
      [2, 7.5, 0],
      IRON,
    );
    gem(p, x(34), 0, 5.5, AMBER);
  }
  return p.svg(1);
}

/** Long bar with points at both ends: loading and elites. Three parts, 40 units from the sides. */
export function barFrame(): string {
  const p = new Piece(0, 0, 240, 44);
  const outer: V2[] = [
    [2, 22],
    [24, 7],
    [216, 7],
    [238, 22],
    [216, 37],
    [24, 37],
  ];
  for (const x of [34, 206])
    for (const s of mirror) thorn(p, [x, 22 + s * 12], [x + (x < 100 ? -4 : 4), 22 + s * 18], 6, IRON);
  p.path(outlineOf(inset(outer, 4)), '#0b0708');
  rim(p, outer, 2.6, 1.6, 2.4, IRON, 3);
  return p.svg(1.4);
}

/** Round button that closes a window. */
export function closer(): string {
  const p = new Piece(-34, -34, 68, 68);
  const hole = rim(p, ngon(0, 0, 28, 12), 3, 2, 2.5, IRON, 3);
  plate(p, hole, 4, COAL, 2);
  for (const s of mirror) {
    p.stroke(
      [
        [-8.5, -8.5 * s],
        [8.5, 8.5 * s],
      ],
      '#0c0908',
      7,
    );
    p.stroke(
      [
        [-8.5, -8.5 * s],
        [8.5, 8.5 * s],
      ],
      '#f1e9dd',
      4,
    );
  }
  return p.svg(1.6);
}

/** Handle of a slider. */
export function knob(): string {
  const p = new Piece(-18, -18, 36, 36);
  rim(p, diamond(0, 0, 16), 3, 1.5, 2, IRON, 3);
  gem(p, 0, 0, 10, AMBER);
  return p.svg(1);
}

/** Flat signs in one colour. */
const GLYPHS = {
  blow: 'M18-19L19-18L4 3L-3-4ZM-8-3L3 8L1 11L-3 8L-6 11L-11 6L-8 3L-11-1ZM-13 7L-9 11L-6 13L-12 15L-13 20L-15 14L-20 12L-15 11Z',
  wing: 'M-6 17L-15 4C-19-3-16-9-9-10L18-18C17-12 13-8 8-6L14-6C12-1 8 1 4 2L9 3C6 7 2 9-2 9Z',
  // The gifts of the altars
  hammer: 'M-13-15H9L14-10V-3H3.500V17H-3.500V-3H-13Z',
  gust: 'M-17-8H4C8-8 9-13 5-14 3-14 2-13 2-11H-1C-1-16 4-18 8-16 13-13 11-5 4-5H-17ZM-18-1.5H9C17-1.5 17 10 9 9 5 8.500 5 4 8 4 9 4 9.500 4.500 9.500 5.500 12 4 11 1.500 8 1.500H-18ZM-13 5H0C6 5 7 14 1 15-3 15-5 12-4 10H-1C-1 12 1 12 1 10 1 8.500 0 8-1 8H-13Z',
  shield:
    'M0-17C5-13 9-12 14-12 14 2 10 12 0 18-10 12-14 2-14-12-9-12-5-13 0-17ZM0-11C-3-9-6-8-9-7.500-8.500 2-6 8 0 12Z',
  gem: 'M-9-13H9L17-3 0 16-17-3ZM-7-10L-11-4.500H-3.500L-1-10ZM2-10L-1-4.500H11L7-10ZM-11-2L-2 9-4.500-2Z',
  heart:
    'M0 16C-15 5-17-2-16-8-14-15-4-16 0-8 4-16 14-15 16-8 17-2 15 5 0 16ZM-9-10C-12-9-13-5-11-1-10-5-8-7-5-8-6-10-7-11-9-10Z',
  // The kinds of sidequests. Whoever defends something has the shield from above.
  pickaxe: 'M-16-9C-7-17 6-17 14-10 18-6 19 0 17 7 15 0 11-5 5-8L3-6-12 15-16 11-1-10C-6-12-11-11-16-9Z',
  mask: 'M-18-8C-10-12-4-9 0-5 4-9 10-12 18-8 18 2 13 8 7 8 3 8 1 6 0 4-1 6-3 8-7 8-13 8-18 2-18-8ZM-13-3C-11 2-7 3-3 1-5-3-9-5-13-3ZM13-3C11 2 7 3 3 1 5-3 9-5 13-3Z',
  flame:
    'M1-18C4-10 13-6 13 5 13 13 7 18 0 18-7 18-13 13-13 5-13 0-10-4-7-7-7-3-6-1-4 0-5-7-2-13 1-18ZM1 1C-1 5-5 6-5 10-5 14-3 16 0 16 3 16 5 14 5 10 5 7 3 5 1 1Z',
  eye: 'M-19 0C-12-10-6-12 0-12 6-12 12-10 19 0 12 10 6 12 0 12-6 12-12 10-19 0ZM0-8A8 8 0 1 0 0 8 8 8 0 1 0 0-8ZM0-4A4 4 0 1 1 0 4 4 4 0 1 1 0-4Z',
  lantern:
    'M-4-18H4L6-13H9V-9H-9V-13H-6ZM-9-7H9L11 12H-11ZM0-4C-3 0-5 2-5 5-5 8-3 10 0 10 3 10 5 8 5 5 5 2 3 0 0-4ZM-12 14H12V18H-12Z',
  note: 'M-7-14L14-18V8C14 12 10 15 6 15 2 15 0 13 0 10 0 7 4 4 9 5V-9L-2-7V12C-2 16-6 19-10 19-14 19-16 17-16 14-16 11-12 8-7 9Z',
  glass:
    'M-12-18H12V-14H10C10-6 4-4 3 0 4 4 10 6 10 14H12V18H-12V14H-10C-10 6-4 4-3 0-4-4-10-6-10-14H-12ZM-7-14C-7-10-5-8-3-6H3C5-8 7-10 7-14ZM0 4C-2 8-7 10-7 14H7C7 10 2 8 0 4Z',
  letter: 'M-18-12H18V13H-18ZM-14-9L0 3 14-9ZM-15-6V10H15V-6L4 3.500C4 8 2 9 0 9-2 9-4 8-4 3.500Z',
  shards:
    'M-3-17C-12-16-18-8-17 1L-9-1-5-6-6-11ZM2-17L0-10 2-5 9-2 17-4C16-11 10-17 2-17ZM17 1L8 3 3 0-3 1-6 7-2 11-3 17C9 19 18 11 17 1ZM-17 6L-10 4-7 12-8 16C-12 14-16 11-17 6Z',
} as const;

export type Glyph = keyof typeof GLYPHS;

export function glyph(name: Glyph, ink: 'gold' | 'pale' | 'warm' | 'dim'): string {
  const p = new Piece(-20, -20, 40, 40);
  const [a, b] = {
    gold: [color(GOLD.color), '#c08a3c'],
    pale: ['#f4fdff', '#a9e6ec'],
    warm: ['#fff3dc', '#f0b266'],
    dim: ['#8d9496', '#5e6668'],
  }[ink];
  p.path(
    GLYPHS[name],
    p.gradient('ink', [
      [0, a],
      [1, b],
    ]),
    'fill-rule="evenodd"',
  );
  return p.svg(1.4);
}

/** The mouse pointer in a fight: a thin golden mark with an open middle. */
export function reticle(): string {
  const ring = 'M18 5L31 18 18 31 5 18Z';
  const dots =
    'M18 1.5L21 4.5 18 7.5 15 4.5ZM18 28.5L21 31.5 18 34.5 15 31.5ZM1.5 18L4.5 15 7.5 18 4.5 21ZM28.5 18L31.5 15 34.5 18 31.5 21Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><g fill="none" stroke="#120a04" stroke-opacity=".85" stroke-width="5"><path d="${ring}"/><path d="${dots}"/></g><path d="${ring}" fill="none" stroke="#ffc233" stroke-width="1.8"/><path d="${dots}" fill="#ffd766"/><circle cx="18" cy="18" r="2.6" fill="#fff3cf" stroke="#120a04" stroke-opacity=".85" stroke-width="1.6"/></svg>`;
}
