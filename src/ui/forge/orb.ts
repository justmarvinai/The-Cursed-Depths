import { color, DARK_IRON, dot, IRON, noise, Piece, type Stuff, unit, type V2, type V3 } from './metal.ts';
import { ngon, rim } from './solids.ts';

/** Radius of the glass. The picture is 200 units wide, with the ring around it. */
const GLASS = 80;
const SIZE = 200;
const LIGHT = unit([0.3, -0.55, 0.78]);

/** The glass ball as triangles: a low-poly half sphere that looks at the player. */
function facets(): V3[][] {
  const rows: V3[][] = [[[0, 0, 1]]];
  const count = [1, 6, 11, 16];
  const tilt = [0, 0.42, 0.86, Math.PI / 2];
  for (let r = 1; r < 4; r++)
    rows.push(
      Array.from({ length: count[r] }, (_, i): V3 => {
        const a = ((i + r * 0.37) / count[r]) * Math.PI * 2;
        const t = tilt[r] + (r < 3 ? (noise(r * 31 + i) - 0.5) * 0.2 : 0);
        return [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)];
      }),
    );
  const out: V3[][] = [];
  for (let r = 0; r < 3; r++) {
    const [a, b] = [rows[r], rows[r + 1]];
    let [i, k] = [0, 0];
    const angle = (row: V3[], n: number): number => {
      const q = row[n % row.length];
      const base = Math.atan2(q[1], q[0]);
      return (base < -1e-9 ? base + Math.PI * 2 : base) + Math.floor(n / row.length) * Math.PI * 2;
    };
    // Walk around both circles together and always close the shorter gap.
    while (k < b.length || (a.length > 1 && i < a.length)) {
      const inner = a.length > 1 && i < a.length && (k >= b.length || angle(a, i + 1) < angle(b, k + 1));
      if (inner) out.push([a[i % a.length], b[k % b.length], a[(i + 1) % a.length]]);
      else out.push([a[i % a.length], b[k % b.length], b[(k + 1) % b.length]]);
      if (inner) i++;
      else k++;
    }
  }
  return out;
}

const FACETS = facets();
const picture = (): Piece => new Piece(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
const onGlass = (t: readonly V3[]): V2[] => t.map((q): V2 => [q[0] * GLASS, q[1] * GLASS]);
const middle = (t: readonly V3[]): V3 =>
  unit([0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3) as unknown as V3);

/** The empty glass behind the liquid. */
export function orbBack(): string {
  const p = picture();
  for (const t of FACETS) {
    const n = middle(t);
    const l = 0.15 + Math.max(0, dot(n, LIGHT)) ** 2.2 * 0.95;
    p.flat(onGlass(t), color([118 * l, 110 * l, 116 * l]));
  }
  return p.svg(0);
}

/** The full glass. The interface cuts it off at the level of the liquid. */
export function orbLiquid(ink: V3, deep: V3): string {
  const p = picture();
  FACETS.forEach((t, i) => {
    const n = middle(t);
    const l = Math.max(0, dot(n, LIGHT));
    const k = Math.min(1, 0.12 + l * 0.95 + (noise(i + 5) - 0.5) * 0.14);
    p.flat(
      onGlass(t),
      color([0, 1, 2].map((c) => deep[c] + (ink[c] - deep[c]) * k + 255 * 0.16 * l ** 7) as unknown as V3),
    );
  });
  return p.svg(0);
}

/** Shine on the glass and the iron ring in front of everything. */
export function orbRing(): string {
  const p = picture();
  const shine = p.gradient(
    'shine',
    [
      [0, '#ffffff', 0.95],
      [0.3, '#ffffff', 0.35],
      [1, '#ffffff', 0],
    ],
    true,
  );
  p.raw(`<ellipse cx="26" cy="-38" rx="26" ry="21" fill="${shine}"/>`);
  const shadow = p.gradient(
    'depth',
    [
      [0.72, '#050203', 0],
      [1, '#050203', 0.75],
    ],
    true,
  );
  p.raw(`<circle r="${GLASS}" fill="${shadow}"/>`);
  const inner = rim(p, ngon(0, 0, 97, 14), 5, 4, 4, IRON, 5);
  rim(p, inner, 2, 0, 3, DARK_IRON as Stuff, 2);
  // Rivets, and a few bites out of the edge
  for (let i = 0; i < 14; i += 2) {
    const a = ((i + 0.98) / 14) * Math.PI * 2 - Math.PI / 2;
    const [x, y] = [Math.cos(a) * 88.4, Math.sin(a) * 88.4];
    p.raw(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1" fill="#2a2529"/>`);
    p.raw(`<circle cx="${(x - 0.4).toFixed(1)}" cy="${(y - 0.6).toFixed(1)}" r="1.2" fill="#b7adb1"/>`);
  }
  return p.svg(2);
}
