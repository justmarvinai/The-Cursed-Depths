import { add, cross, dot, type Piece, type Stuff, unit, type V2, type V3 } from './metal.ts';

/** A rod along a path. With four sides an edge points at the player: a light face above, a red one below. */
export function rod(
  p: Piece,
  path: readonly V3[],
  radii: readonly number[],
  stuff: Stuff,
  sides = 4,
  flat = 1,
): void {
  const rings = path.map((at, i) => {
    const along = unit(add(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)], -1));
    const side = unit(cross([0, 0, 1], along));
    const front = cross(along, side);
    return Array.from({ length: sides }, (_, k): V3 => {
      const a = ((k + 0.5) / sides) * Math.PI * 2 + (sides % 4 === 0 ? Math.PI / sides : 0);
      return add(add(at, side, Math.cos(a) * radii[i]), front, Math.sin(a) * radii[i] * flat);
    });
  });
  for (let i = 0; i + 1 < rings.length; i++) {
    const middle = add(path[i], add(path[i + 1], path[i], -1), 0.5);
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      const quad = [rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]];
      // Tips and starts are points: drop the double corner so that the face keeps a direction.
      const pts = quad.filter((q, j) => Math.hypot(...add(q, quad[(j + 1) % quad.length], -1)) > 0.05);
      if (pts.length < 3) continue;
      const out = cross(add(pts[1], pts[0], -1), add(pts[2], pts[0], -1));
      const away = dot(out, add(pts[0], middle, -1)) >= 0;
      p.face(away ? pts : [...pts].reverse(), stuff);
    }
  }
}

/** A thorn, tooth or spike that may bend sideways. */
export function thorn(p: Piece, from: V2, to: V2, width: number, stuff: Stuff, bend = 0): void {
  const d: V2 = [to[0] - from[0], to[1] - from[1]];
  const middle: V3 = [from[0] + d[0] * 0.5 - d[1] * bend, from[1] + d[1] * 0.5 + d[0] * bend, 0];
  rod(p, [[...from, 0], middle, [...to, 0]], [width / 2, width * 0.36, 0], stuff);
}

/** Points on a smooth line through the given ones. */
export function curve(pts: readonly V3[], steps: number): V3[] {
  const out: V3[] = [];
  const at = (i: number): V3 => pts[Math.min(pts.length - 1, Math.max(0, i))];
  for (let i = 0; i + 1 < pts.length; i++)
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push(
        [0, 1, 2].map(
          (k) =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3),
        ) as unknown as V3,
      );
    }
  out.push(at(pts.length - 1));
  return out;
}

/** A horn with ridges, thick at the first point. */
export function horn(p: Piece, pts: readonly V3[], radius: number, stuff: Stuff, ridges = 5): void {
  const line = curve(pts, 6);
  const last = line.length - 1;
  const every = Math.max(2, Math.round((last * 0.72) / ridges));
  const path: V3[] = [];
  const radii: number[] = [];
  line.forEach((at, i) => {
    const r = radius * (1 - i / last) ** 0.8;
    path.push(at);
    radii.push(r);
    if (i > 0 && i % every === 0 && i < last * 0.78) {
      // A step inwards: the next ring seems to grow out of this one.
      path.push(add(at, add(line[i + 1], at, -1), 0.18));
      radii.push(r * 0.82);
    }
  });
  rod(p, path, radii, stuff, 6);
}

/** The same outline, moved inwards. The outline runs clockwise on the screen. */
export function inset(outline: readonly V2[], by: number): V2[] {
  return outline.map((b, i) => {
    const a = outline[(i + outline.length - 1) % outline.length];
    const c = outline[(i + 1) % outline.length];
    const u = unit([b[0] - a[0], b[1] - a[1], 0]);
    const v = unit([c[0] - b[0], c[1] - b[1], 0]);
    const n: V2 = [-u[1] - v[1], u[0] + v[0]];
    const k = by / Math.max(0.25, 1 + u[0] * v[0] + u[1] * v[1]);
    return [b[0] + n[0] * k, b[1] + n[1] * k];
  });
}

const lift = (pts: readonly V2[], z: number): V3[] => pts.map(([x, y]) => [x, y, z]);

function band(p: Piece, outer: readonly V3[], inner: readonly V3[], stuff: Stuff): void {
  outer.forEach((a, i) => {
    const n = (i + 1) % outer.length;
    p.face([a, outer[n], inner[n], inner[i]], stuff, true);
  });
}

/** A frame around a hole: a slope up, a flat part and a slope down. */
export function rim(
  p: Piece,
  outline: readonly V2[],
  up: number,
  flat: number,
  down: number,
  stuff: Stuff,
  height = up,
): V2[] {
  const a = inset(outline, up);
  const b = inset(outline, up + flat);
  const c = inset(outline, up + flat + down);
  band(p, lift(outline, 0), lift(a, height), stuff);
  if (flat > 0) band(p, lift(a, height), lift(b, height), stuff);
  band(p, lift(b, height), lift(c, 0), stuff);
  return c;
}

/** A solid plate with sloped edges. */
export function plate(
  p: Piece,
  outline: readonly V2[],
  slope: number,
  stuff: Stuff,
  height = slope,
  top: Stuff | null = stuff,
): V2[] {
  const a = inset(outline, slope);
  band(p, lift(outline, 0), lift(a, height), stuff);
  if (top) p.face(lift(a, height), top, true);
  return a;
}

/** Corners of a diamond, a regular polygon or a box, clockwise from the top left. */
export const diamond = (x: number, y: number, rx: number, up = rx, down = up): V2[] => [
  [x, y - up],
  [x + rx, y],
  [x, y + down],
  [x - rx, y],
];
export const ngon = (x: number, y: number, r: number, n: number, turn = 0.5): V2[] =>
  Array.from({ length: n }, (_, i): V2 => {
    const a = ((i + turn) / n) * Math.PI * 2 - Math.PI / 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
export const box = (x: number, y: number, w: number, h: number, cut = 0): V2[] =>
  cut > 0
    ? [
        [x + cut, y],
        [x + w - cut, y],
        [x + w, y + cut],
        [x + w, y + h - cut],
        [x + w - cut, y + h],
        [x + cut, y + h],
        [x, y + h - cut],
        [x, y + cut],
      ]
    : [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];

/** A cut stone: four slopes and four inner facets around a small table. */
export function gem(p: Piece, x: number, y: number, r: number, stuff: Stuff, down = r): void {
  plate(p, plate(p, diamond(x, y, r, r, down), r * 0.34, stuff, r * 0.3, null), r * 0.3, stuff, r * 0.1);
}
