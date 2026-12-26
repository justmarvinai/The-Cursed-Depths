import type { Rng } from '../../shared/rng.ts';

/**
 * Riddles with heavy blocks on a small board. They are made backwards: every block begins on its plate and is
 * pulled away from it. So there is always an answer, and the shortest one is known.
 */
export interface Board {
  cols: number;
  rows: number;
  /** Squares that nothing can enter. */
  walls: ReadonlySet<number>;
  blocks: readonly number[];
  goals: readonly number[];
  /** Where the hero begins. */
  start: number;
  /** Ice: a block only stops in front of something. */
  slides: boolean;
}

export interface Push {
  /** Which block, and in which direction. */
  block: number;
  dx: number;
  dz: number;
}

const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** All squares the hero can walk to. */
function walkable(b: Board, blocks: readonly number[], from: number): Uint8Array {
  const seen = new Uint8Array(b.cols * b.rows);
  if (b.walls.has(from) || blocks.includes(from)) return seen;
  const queue = [from];
  seen[from] = 1;
  for (const i of queue)
    for (const [dx, dz] of WAYS) {
      const [c, r] = [(i % b.cols) + dx, Math.floor(i / b.cols) + dz];
      if (c < 0 || r < 0 || c >= b.cols || r >= b.rows) continue;
      const j = r * b.cols + c;
      if (seen[j] || b.walls.has(j) || blocks.includes(j)) continue;
      seen[j] = 1;
      queue.push(j);
    }
  return seen;
}

/** Where a block ends when it is pushed, or -1. */
function pushed(b: Board, blocks: readonly number[], at: number, dx: number, dz: number): number {
  let [c, r] = [at % b.cols, Math.floor(at / b.cols)];
  let end = -1;
  for (;;) {
    c += dx;
    r += dz;
    if (c < 0 || r < 0 || c >= b.cols || r >= b.rows) break;
    const i = r * b.cols + c;
    if (b.walls.has(i) || blocks.includes(i)) break;
    end = i;
    if (!b.slides) break;
  }
  return end;
}

/** The shortest answer, counted in pushes. Nothing if there is none, or if it is too long to look for. */
export function solve(b: Board, most = 40_000): Push[] | null {
  const n = b.cols * b.rows;
  const goal = (blocks: readonly number[]): boolean => b.goals.every((g) => blocks.includes(g));
  // One entry for each position: the blocks, where the hero is, where it came from, and the push that led here.
  const states: number[][] = [[...b.blocks]];
  const heroes = [b.start];
  const from = [-1];
  const pushes: (Push | null)[] = [null];
  const seen = new Set<number>();
  for (let i = 0; i < states.length && i < most; i++) {
    const blocks = states[i];
    if (goal(blocks)) {
      const out: Push[] = [];
      for (let k = i; k > 0; k = from[k]) {
        const push = pushes[k];
        if (push) out.unshift(push);
      }
      return out;
    }
    const walk = walkable(b, blocks, heroes[i]);
    let name = walk.indexOf(1);
    for (const at of [...blocks].sort((x, y) => x - y)) name = name * n + at;
    if (seen.has(name)) continue;
    seen.add(name);
    for (let block = 0; block < blocks.length; block++) {
      const at = blocks[block];
      for (const [dx, dz] of WAYS) {
        const behind = at - dx - dz * b.cols;
        const c = (at % b.cols) - dx;
        if (c < 0 || c >= b.cols || behind < 0 || behind >= n || !walk[behind]) continue;
        const to = pushed(b, blocks, at, dx, dz);
        if (to < 0) continue;
        const next = [...blocks];
        next[block] = to;
        states.push(next);
        heroes.push(at);
        from.push(i);
        pushes.push({ block, dx, dz });
      }
    }
  }
  return null;
}

/** A board that takes at least so many pushes. `keep`: squares that always stay free. */
export function makeBoard(
  rng: Rng,
  o: {
    cols: number;
    rows: number;
    blocks: number;
    walls: number;
    pushes: readonly [number, number];
    slides: boolean;
    start: number;
    keep: readonly number[];
  },
): { board: Board; answer: Push[] } {
  let best: { board: Board; answer: Push[] } | null = null;
  // The best of some boards. More of them make no better riddle, only a longer loading screen.
  for (let i = 0; i < 400 && (i < 24 || !best); i++) {
    const free = Array.from({ length: o.cols * o.rows }, (_, n) => n).filter(
      (n) => !o.keep.includes(n) && n !== o.start,
    );
    rng.shuffle(free);
    const inner = (n: number): boolean => {
      const [c, r] = [n % o.cols, Math.floor(n / o.cols)];
      return c > 0 && r > 0 && c < o.cols - 1 && r < o.rows - 1;
    };
    // A block that stands at the edge can only ever move along it.
    const blocks: number[] = [];
    for (const n of free) if (blocks.length < o.blocks && inner(n)) blocks.push(n);
    const goals: number[] = [];
    for (const n of free) if (goals.length < o.blocks && !blocks.includes(n)) goals.push(n);
    const walls = new Set(free.filter((n) => !blocks.includes(n) && !goals.includes(n)).slice(0, o.walls));
    const board: Board = {
      cols: o.cols,
      rows: o.rows,
      walls,
      blocks,
      goals,
      start: o.start,
      slides: o.slides,
    };
    // Whoever stands in the riddle must always get around in it.
    const walk = walkable(board, [], o.start);
    if (o.keep.some((k) => !walk[k])) continue;
    const answer = solve(board, 2600);
    if (!answer || answer.length < 1) continue;
    const far = (n: number): number => Math.max(o.pushes[0] - n, n - o.pushes[1], 0);
    if (!best || far(answer.length) < far(best.answer.length)) best = { board, answer };
    if (far(answer.length) === 0) return { board, answer };
  }
  if (!best) throw new Error('No riddle with blocks was found');
  return best;
}
