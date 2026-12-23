import { branch } from './hudArt.ts';
import { color, DARK_IRON, GOLD, HORN, IRON, noise, Piece, RUBY, type V2, type V3 } from './metal.ts';
import { skull } from './skull.ts';
import { box, diamond, gem, inset, ngon, plate, rim, rod, thorn } from './solids.ts';

const mirror = [-1, 1] as const;
const outlineOf = (pts: readonly V2[]): string => `M${pts.map((q) => q.join(' ')).join('L')}Z`;

/** Window frame without its background. Cut into nine parts, 80 units from each edge. */
export function panel(): string {
  const p = new Piece(0, 0, 260, 260);
  const outer = box(24, 24, 212, 212, 12);
  // Thorns at the corners, below the rails
  for (const [cx, cy] of [
    [30, 30],
    [230, 30],
    [230, 230],
    [30, 230],
  ] as V2[]) {
    const [sx, sy] = [cx < 130 ? -1 : 1, cy < 130 ? -1 : 1];
    thorn(p, [cx - sx * 10, cy - sy * 1], [cx + sx * 24, cy - sy * 5], 9, IRON, sx * sy * 0.06);
    thorn(p, [cx - sx * 1, cy - sy * 10], [cx - sx * 5, cy + sy * 24], 9, IRON, -sx * sy * 0.06);
    thorn(p, [cx - sx * 6, cy - sy * 6], [cx + sx * 14, cy + sy * 14], 8, DARK_IRON);
  }
  rim(p, outer, 4, 2.5, 3.5, IRON, 4);
  rim(p, inset(outer, 15), 2, 0, 2.4, DARK_IRON, 2.4);
  for (const [cx, cy] of [
    [30, 30],
    [230, 30],
    [230, 230],
    [30, 230],
  ] as V2[]) {
    const [sx, sy] = [cx < 130 ? -1 : 1, cy < 130 ? -1 : 1];
    // A brace across each corner
    rod(
      p,
      [
        [cx - sx * 26, cy + sy * 2, 3],
        [cx + sx * 2, cy - sy * 26, 3],
      ] as V3[],
      [3.4, 3.4],
      IRON,
    );
    gem(p, cx - sx * 12, cy - sy * 12, 6.5, RUBY);
  }
  return p.svg(2.5);
}

/** Skull and ribs on top of a window. */
export function crest(): string {
  const p = new Piece(-210, -84, 420, 150);
  for (const side of mirror) {
    const heights = [58, 46, 38, 27, 21, 14, 10];
    heights.forEach((h, i) => {
      const x = side * (66 + i * 21);
      thorn(p, [x, 40], [x + side * (9 + i), 40 - h], 15 - i * 1.2, i < 3 ? HORN : IRON, side * -0.2);
    });
    rod(
      p,
      [
        [side * 40, 38, 0],
        [side * 188, 38, 0],
      ] as V3[],
      [5, 4],
      IRON,
    );
    thorn(p, [side * 184, 38], [side * 208, 30], 9, IRON, side * -0.1);
    thorn(p, [side * 176, 38], [side * 196, 52], 7, DARK_IRON, side * 0.1);
  }
  skull(p, 0, 0, 112, { eyes: 'ember', horns: 'ram' });
  return p.svg(3);
}

/** Frame of buttons, tabs and switches. Nine parts, 24 units from each edge. */
export function button(look: 'cold' | 'warm' | 'hot', thorns = true): string {
  const p = new Piece(0, 0, 120, 64);
  const outer = box(3, 3, 114, 58);
  const ink = p.gradient(
    'ink',
    look === 'hot'
      ? [
          [0, '#d23a37'],
          [0.55, '#b01f22'],
          [1, '#7d1114'],
        ]
      : look === 'warm'
        ? [
            [0, '#5a1417'],
            [0.55, '#3a0c0f'],
            [1, '#240709'],
          ]
        : [
            [0, '#15100f'],
            [1, '#080606'],
          ],
  );
  p.path(outlineOf(inset(outer, 3)), ink, look === 'cold' ? 'opacity=".96"' : '');
  for (const [cx, cy] of !thorns
    ? []
    : ([
        [10, 10],
        [110, 10],
        [110, 54],
        [10, 54],
      ] as V2[])) {
    const [sx, sy] = [cx < 60 ? 1 : -1, cy < 32 ? 1 : -1];
    thorn(p, [cx - sx * 2, cy + sy * 8], [cx + sx * 13, cy - sy * 2], 4.6, IRON, sx * sy * 0.3);
    thorn(p, [cx + sx * 1, cy + sy * 9], [cx + sx * 6, cy + sy * 12], 3, IRON);
  }
  rim(p, outer, 2.6, 0.8, 2.4, look === 'cold' ? DARK_IRON : IRON, 2.6);
  return p.svg(1);
}

/** Torn cloth below keys and numbers. Nine parts, 14 units from each edge. */
export function tag(ink: 'red' | 'grey'): string {
  const p = new Piece(0, 0, 56, 52);
  const pts: V2[] = [];
  const push = (x: number, y: number, i: number, horizontal: boolean): void => {
    const deep = noise(i * 3.7 + 1) * 3.4 * (i % 2 ? 1 : 0.25);
    pts.push(horizontal ? [x, y < 26 ? y + deep : y - deep] : [x < 28 ? x + deep : x - deep, y]);
  };
  for (let i = 0; i < 12; i++) push(4 + i * 4, 3, i, true);
  for (let i = 0; i < 11; i++) push(53, 4 + i * 4, i + 20, false);
  for (let i = 0; i < 12; i++) push(52 - i * 4, 49, i + 40, true);
  for (let i = 0; i < 11; i++) push(3, 48 - i * 4, i + 60, false);
  const [a, b] = { red: ['#c42a2c', '#8d1518'], grey: ['#4d494c', '#2b282a'] }[ink];
  p.path(
    outlineOf(pts),
    p.gradient('cloth', [
      [0, a],
      [1, b],
    ]),
  );
  return p.svg(0.8);
}

/** Red line around key prompts. Nine parts, 16 units from each edge. */
export function strip(): string {
  const p = new Piece(0, 0, 80, 56);
  p.path('M8 8H72V48H8Z', '#0d0809', 'opacity=".82"');
  p.path('M4 7L10 7H70L76 3 73 10V46L76 53 70 49H10L4 49V46.6H70.6V9.4H4Z', '#c4282e');
  p.path('M4 7H10V9.4H4ZM4 46.6H10V49H4Z', '#c4282e');
  return p.svg(0.8);
}

/** Round sign at the start of a prompt. */
export function sign(): string {
  const p = new Piece(-50, -50, 100, 100);
  p.path('M0-47L5-31-5-31ZM0 47L5 31-5 31ZM-47 0L-31-5-31 5ZM47 0L31-5 31 5Z', '#c4282e');
  const rough = Array.from({ length: 30 }, (_, i): V2 => {
    const a = (i / 30) * Math.PI * 2;
    const r = 32 + noise(i + 2) * 3;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  p.path(outlineOf(rough), '#c4282e');
  p.raw('<circle r="29.5" fill="#120c0d"/>');
  p.path('M-6-19L6-19 3.6 5-3.6 5Z', '#e9e2d6');
  p.raw('<circle cy="13.5" r="5" fill="#e9e2d6"/>');
  return p.svg(0.8);
}

/** Title plate of a window with thorn branches at both ends. Three parts, 200 units from the sides. */
export function plaque(): string {
  const p = new Piece(0, 0, 480, 84);
  const outer = box(4, 6, 472, 72, 6);
  const back = p.gradient('back', [
    [0, '#15282d'],
    [0.5, '#1b343a'],
    [1, '#10191d'],
  ]);
  p.path(outlineOf(inset(outer, 3)), back);
  for (const flip of [false, true]) {
    const x = (v: number): number => (flip ? 480 - v : v);
    branch(
      p,
      [
        [x(10), 16, 0],
        [x(60), 34, 0],
        [x(120), 36, 0],
        [x(186), 24, 0],
      ],
      4.6,
      DARK_IRON,
      3,
      3,
    );
    branch(
      p,
      [
        [x(10), 68, 0],
        [x(56), 52, 0],
        [x(110), 34, 0],
        [x(168), 58, 0],
      ],
      4.2,
      DARK_IRON,
      11,
      3,
    );
    branch(
      p,
      [
        [x(12), 42, 0],
        [x(44), 40, 0],
        [x(84), 58, 0],
        [x(126), 62, 0],
      ],
      3.6,
      DARK_IRON,
      17,
      4,
    );
  }
  rim(p, outer, 3, 1.5, 3, IRON, 3);
  return p.svg(1.6);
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
    gem(p, x(34), 0, 5.5, RUBY);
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
    for (const s of mirror) thorn(p, [x, 22 + s * 12], [x + (x < 100 ? -5 : 5), 22 + s * 21], 7, IRON);
  p.path(outlineOf(inset(outer, 4)), '#0b0708');
  rim(p, outer, 2.6, 1.6, 2.4, IRON, 3);
  return p.svg(1.4);
}

/** Round button that closes a window. */
export function closer(): string {
  const p = new Piece(-34, -34, 68, 68);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    thorn(
      p,
      [Math.cos(a) * 24, Math.sin(a) * 24],
      [Math.cos(a + 0.12) * 33, Math.sin(a + 0.12) * 33],
      9,
      IRON,
    );
  }
  const hole = rim(p, ngon(0, 0, 28, 12), 3, 2, 2.5, IRON, 3);
  plate(p, hole, 4, { ...RUBY, color: [132, 18, 22], gloss: 0.1 }, 2);
  for (const s of mirror) {
    p.stroke(
      [
        [-8.5, -8.5 * s],
        [8.5, 8.5 * s],
      ],
      '#2b0608',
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
  gem(p, 0, 0, 10, RUBY);
  return p.svg(1);
}

/** Small mark in front of a line of text. */
export function bullet(): string {
  const p = new Piece(-14, -14, 28, 28);
  p.path(
    'M0-11L11 0 0 11-11 0ZM-8-8H-3.5L-8-3.5ZM8-8V-3.5L3.5-8ZM8 8H3.5L8 3.5ZM-8 8V3.5L-3.5 8Z',
    '#d9d2c6',
  );
  p.path('M0-8.6L8.6 0 0 8.6-8.6 0Z', '#171011');
  p.path('M0-6.2L6.2 0 0 6.2-6.2 0Z', '#c4282e');
  return p.svg(0);
}

/** Flat signs in one colour. */
const GLYPHS = {
  skull:
    'M0-18C-11-18-16-11-16-3-16 2-14 5-11 7L-10 12-6 13-5 17-2 14 0 18 2 14 5 17 6 13 10 12 11 7C14 5 16 2 16-3 16-11 11-18 0-18ZM-11-2L-3 1-5 6-10 5ZM11-2L10 5 5 6 3 1ZM0 5L2.4 10-2.4 10Z',
  time: 'M-12-18H12V-14H9.6C9.6-7 6-3.4 2.4 0 6 3.4 9.6 7 9.6 14H12V18H-12V14H-9.6C-9.6 7-6 3.4-2.4 0-6-3.4-9.6-7-9.6-14H-12ZM-5.4-9H5.4C4.4-6 2.4-4 0-1.8-2.4-4-4.4-6-5.4-9ZM0 5.4L6.2 14H-6.2Z',
  wave: 'M-18-18L-11-17 1-4 8-12 7-15 12-16 18-18 17-11 5 0 14 10 17 9 18 13 13 18 9 17 10 14 0 5-10 14-9 17-13 18-18 13-17 9-14 10-5 0-17-11Z',
  wing: 'M-6 17L-15 4C-19-3-16-9-9-10L18-18C17-12 13-8 8-6L14-6C12-1 8 1 4 2L9 3C6 7 2 9-2 9Z',
} as const;

export type Glyph = keyof typeof GLYPHS;

export function glyph(name: Glyph, ink: 'gold' | 'pale' | 'dim'): string {
  const p = new Piece(-20, -20, 40, 40);
  const [a, b] = {
    gold: [color(GOLD.color), '#c08a3c'],
    pale: ['#f4fdff', '#a9e6ec'],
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
