import type { Rng } from '../../shared/rng.ts';
import type { Spot } from '../map.ts';
import { mouthOf, OPPOSITE, SIDES, type Side } from './arms.ts';
import type { Arms } from './mirror.ts';

/** Middle of the cells: metres between two of them, and rock around all of them. */
export const CELL = { w: 60, d: 44, edge: 6 } as const;

/**
 * What a cell is for. `home` is the handmade place that gives the level its name, `guest` another one that
 * looks different here, `cave` is dug anew for every game.
 */
export type Role = 'start' | 'end' | 'home' | 'guest' | 'cave';

export interface Link {
  side: Side;
  /** Where the tunnel leaves this cell, counted from its middle. */
  mouth: Spot;
  to: Cell;
}

export interface Cell {
  role: Role;
  c: number;
  r: number;
  x: number;
  z: number;
  /** Handmade places can only be entered where they have an opening. */
  arms: Arms | null;
  links: Link[];
}

export interface Wish {
  role: Role;
  arms?: Arms;
  /** A door stands in the north of it, so nobody can come from there. */
  door?: boolean;
}

const STEP: Record<Side, readonly [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const TRIES = 400;

/** Steps from one cell to all others. */
export function walk(from: Cell): Map<Cell, number> {
  const far = new Map([[from, 0]]);
  const queue = [from];
  for (const cell of queue)
    for (const { to } of cell.links) {
      if (far.has(to)) continue;
      far.set(to, (far.get(cell) ?? 0) + 1);
      queue.push(to);
    }
  return far;
}

function attempt(rng: Rng, wishes: readonly Wish[]): Cell[] | null {
  const wide = rng.chance(0.6);
  const [cols, rows] = wishes.length <= 2 ? [2, 1] : wide ? [3, 2] : [2, 3];
  const free: [number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) free.push([c, r]);
  rng.shuffle(free);
  // What is left out lies in a corner, so nobody walks around a hole.
  for (let i = free.length - 1; free.length > wishes.length && i >= 0; i--)
    if ((wide ? free[i][0] : free[i][1]) !== 1) free.splice(i, 1);
  if (free.length !== wishes.length) return null;
  const cells: Cell[] = wishes.map(({ role, arms }, i) => ({
    role,
    c: free[i][0],
    r: free[i][1],
    x: CELL.edge + CELL.w * (free[i][0] + 0.5),
    z: CELL.edge + CELL.d * (free[i][1] + 0.5),
    arms: arms ?? null,
    links: [],
  }));
  const at = (c: number, r: number): Cell | undefined => cells.find((o) => o.c === c && o.r === r);
  /** Can a tunnel leave this cell here? */
  const opens = (cell: Cell, side: Side): boolean =>
    cell.arms ? side in cell.arms : !(side === 'n' && wishes[cells.indexOf(cell)].door);
  const join = (a: Cell, b: Cell, side: Side): void => {
    const other = OPPOSITE[side];
    const along = side === 'n' || side === 's' ? rng.range(-13, 13) : rng.range(-8, 8);
    const from = a.arms?.[side] ?? null;
    const to = b.arms?.[other] ?? null;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    // A handmade opening decides where both sides meet.
    const mouth = from ?? (to ? ([to[0] + dx, to[1] + dz] as const) : mouthOf(side, along));
    const back = to ?? ([mouth[0] - dx, mouth[1] - dz] as const);
    a.links.push({ side, mouth, to: b });
    b.links.push({ side: other, mouth: back, to: a });
  };

  const maybe: [Cell, Cell, Side][] = [];
  for (const a of cells)
    for (const side of ['e', 's'] as const) {
      const b = at(a.c + STEP[side][0], a.r + STEP[side][1]);
      if (!b) continue;
      const [here, there] = [opens(a, side), opens(b, OPPOSITE[side])];
      if (here && there && (a.arms || b.arms)) join(a, b, side);
      else if (here && there) maybe.push([a, b, side]);
    }
  rng.shuffle(maybe);
  let loops = cells.reduce((n, c) => n + c.links.length, 0) / 2;
  for (const [a, b, side] of maybe)
    if (!walk(a).has(b)) {
      join(a, b, side);
      loops++;
    }
  if (walk(cells[0]).size < cells.length) return null;
  // An opening that is not used is walled up. That needs rock behind it.
  for (const cell of cells)
    for (const side of closedArms(cell)) if (at(cell.c + STEP[side][0], cell.r + STEP[side][1])) return null;
  // One way round makes a level more interesting than a tree. More of them make it a net.
  loops -= cells.length - 1;
  for (const [a, b, side] of maybe) {
    if (loops > 0) break;
    if (a.links.some((l) => l.to === b)) continue;
    join(a, b, side);
    loops++;
  }
  return cells;
}

/**
 * Lays out the cells of one level. The first wish is the beginning and the last one the end. They lie as far
 * apart as this many tunnels.
 */
export function layout(rng: Rng, wishes: readonly Wish[], apart: number): Cell[] | null {
  for (let i = 0; i < TRIES; i++) {
    const cells = attempt(rng, wishes);
    if (cells && (walk(cells[0]).get(cells[cells.length - 1]) ?? 0) >= apart) return cells;
  }
  return null;
}

/** Sides of a handmade place where nobody comes from. */
export const closedArms = (cell: Cell): Side[] =>
  SIDES.filter((s) => cell.arms?.[s] && !cell.links.some((l) => l.side === s));
