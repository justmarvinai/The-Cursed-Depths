import { FIELD_CELL, type RoomField } from '../room/field.ts';

const STEP = 0.8;

/**
 * A way from one point to another around all corners, as points in between. Souls do not mind lava, poison or the
 * void, so only rock and closed doors are in the way. Returns nothing if there is none.
 */
export function findWay(
  field: RoomField,
  from: { x: number; z: number },
  to: { x: number; z: number },
  // Wider, and some narrow tunnels would count as closed.
  room = 0.45,
): { x: number; z: number }[] | null {
  const { x0, z0 } = field;
  const cols = Math.ceil((field.cols * FIELD_CELL) / STEP) + 1;
  const rows = Math.ceil((field.rows * FIELD_CELL) / STEP) + 1;
  const index = ({ x, z }: { x: number; z: number }): number =>
    Math.round((z - z0) / STEP) * cols + Math.round((x - x0) / STEP);
  const at = (i: number): { x: number; z: number } => ({
    x: x0 + (i % cols) * STEP,
    z: z0 + Math.floor(i / cols) * STEP,
  });
  const goal = index(from);
  const start = index(to);
  const before = new Int32Array(cols * rows).fill(-1);
  before[start] = start;
  const queue = [start];
  for (const i of queue) {
    if (i === goal) break;
    for (const j of [i - 1, i + 1, i - cols, i + cols]) {
      if (j < 0 || j >= before.length || before[j] >= 0) continue;
      const p = at(j);
      // Fires and lamps are solid. Whoever wants to go there stands beside them.
      const ends = Math.min(Math.hypot(p.x - to.x, p.z - to.z), Math.hypot(p.x - from.x, p.z - from.z));
      if (ends > 1.7 && field.distance(p.x, p.z) < room) continue;
      before[j] = i;
      queue.push(j);
    }
  }
  if (before[goal] < 0) return null;
  // Searched from the goal, so the steps already point the right way.
  const steps: { x: number; z: number }[] = [];
  for (let i = goal; i !== start; i = before[i]) steps.push(at(i));
  steps.push({ x: to.x, z: to.z });
  // Only the corners are kept.
  const out: { x: number; z: number }[] = [];
  let here: { x: number; z: number } = { x: from.x, z: from.z };
  for (let i = 0; i < steps.length; ) {
    let far = i;
    for (let j = i + 1; j < steps.length && j < i + 24; j++)
      if (field.lineClear(here.x, here.z, steps[j].x, steps[j].z, room * 0.8)) far = j;
    here = steps[far];
    out.push(here);
    i = far + 1;
  }
  return out;
}

/** Metres of a way. */
export const lengthOf = (
  from: { x: number; z: number },
  way: readonly { x: number; z: number }[],
): number => {
  let sum = 0;
  let last = from;
  for (const p of way) {
    sum += Math.hypot(p.x - last.x, p.z - last.z);
    last = p;
  }
  return sum;
};
