import type { Carve, Spot } from '../map.ts';
import type { Basin, PartSpot, RideThing, SiegeSpot, Step, TaskSpot, TrialSpot, WorksPlan } from './types.ts';

/** What one chamber gives to the machines of its level. */
export type WorksBit = Partial<Omit<WorksPlan, 'skin'>>;

/** Where everything goes: moved by so many metres, and seen in a mirror first if `flip` is -1. */
interface Shift {
  flip: 1 | -1;
  dx: number;
  dz: number;
}

const spot = ([x, z]: Spot, { flip, dx, dz }: Shift): Spot => [x * flip + dx, z + dz];
const thing = <T extends { x: number; z: number; turn?: number }>(t: T, s: Shift): T => ({
  ...t,
  x: t.x * s.flip + s.dx,
  z: t.z + s.dz,
  ...(t.turn !== undefined && { turn: t.turn * s.flip }),
});
const carve = (c: Carve, s: Shift): Carve =>
  'points' in c ? { ...c, points: c.points.map((p) => spot(p, s)) } : thing(c, s);

const flipped = (t: RideThing): RideThing => ({
  ...t,
  lane: -t.lane,
  ...(t.kind === 'sign' && { left: t.right, right: t.left }),
});

function part(p: PartSpot, s: Shift): PartSpot {
  const at = thing(p, s);
  if (at.kind === 'mover') return { ...at, path: at.path.map((o) => spot(o, s)) };
  if (at.kind === 'tide') return { ...at, to: spot(at.to, s), from: spot(at.from, s) };
  if (at.kind === 'pad' || at.kind === 'ladder' || at.kind === 'boulder')
    return { ...at, to: spot(at.to, s) };
  if (at.kind === 'ride')
    return {
      ...at,
      ...{ from: spot(at.from, s), to: spot(at.to, s) },
      legs: at.legs.map((l) => ({
        ...l,
        path: l.path.map((o) => spot(o, s)),
        // In a mirror left is right.
        ...(s.flip < 0 && { next: [...l.next].reverse(), things: l.things.map(flipped) }),
      })),
    };
  if (at.kind === 'stone' && at.within) {
    const [ax, az, bx, bz] = at.within;
    const [a, b] = [spot([ax, az], s), spot([bx, bz], s)];
    return { ...at, within: [Math.min(a[0], b[0]), a[1], Math.max(a[0], b[0]), b[1]] };
  }
  if (at.kind === 'path' && s.flip < 0)
    // The tiles are counted from the west.
    return { ...at, safe: at.safe.map((i) => i - (i % at.cols) + at.cols - 1 - (i % at.cols)) };
  if (at.kind === 'clue' && s.flip < 0 && !at.glyphs)
    return { ...at, shows: at.shows.map((i) => i - (i % at.cols) + at.cols - 1 - (i % at.cols)) };
  return at;
}

const basin = (b: Basin, s: Shift): Basin => ({
  ...b,
  shape: b.shape.map((c) => carve(c, s)),
  ...(b.dives && { dives: b.dives.map((c) => carve(c, s)) }),
});

function step(o: Step, s: Shift): Step {
  if ('unless' in o) return { ...o, steps: o.steps.map((g) => step(g, s)) };
  if ('go' in o) return { go: spot(o.go, s) };
  if ('dash' in o)
    return { ...o, dash: spot(o.dash, s), ...(o.via && { via: o.via.map((v) => spot(v, s)) }) };
  if ('find' in o) return { find: spot(o.find, s) };
  if ('light' in o) return { light: spot(o.light, s) };
  if ('fly' in o) return { fly: spot(o.fly, s) };
  if ('push' in o) return { ...o, dx: o.dx * s.flip };
  if ('leap' in o) return { ...o, leap: spot(o.leap, s) };
  if ('board' in o) return { ...o, at: spot(o.at, s) };
  if ('ashore' in o) return { ashore: spot(o.ashore, s), from: spot(o.from, s) };
  return o;
}

function siege(o: SiegeSpot, s: Shift): SiegeSpot {
  const [ax, az, bx, bz] = o.hall;
  const [a, b] = [spot([ax, az], s), spot([bx, bz], s)];
  return {
    ...thing(o, s),
    hall: [Math.min(a[0], b[0]), a[1], Math.max(a[0], b[0]), b[1]],
    bars: o.bars.map(([x, z, turn]) => [...spot([x, z], s), turn * s.flip] as const),
    spawns: o.spawns.map((p) => spot(p, s)),
  };
}

function trial({ area: [ax, az, bx, bz], ends }: TrialSpot, s: Shift): TrialSpot {
  const [a, b] = [spot([ax, az], s), spot([bx, bz], s)];
  return {
    area: [Math.min(a[0], b[0]), a[1], Math.max(a[0], b[0]), b[1]],
    ends: [spot(ends[0], s), spot(ends[1], s)],
  };
}

function shifted(w: WorksBit, s: Shift): WorksBit {
  return {
    ...(w.trials && { trials: w.trials.map((t) => trial(t, s)) }),
    ...(w.parts && { parts: w.parts.map((p) => part(p, s)) }),
    ...(w.basins && { basins: w.basins.map((b) => basin(b, s)) }),
    ...(w.tasks && { tasks: w.tasks.map((t): TaskSpot => thing(t, s)) }),
    ...(w.siege && { siege: siege(w.siege, s) }),
    ...(w.guide && { guide: w.guide.map((g) => step(g, s)) }),
  };
}

export const movedWorks = (w: WorksBit, dx: number, dz: number): WorksBit => shifted(w, { flip: 1, dx, dz });
export const mirroredWorks = (w: WorksBit): WorksBit => shifted(w, { flip: -1, dx: 0, dz: 0 });

/** Several chambers make one level. Tasks of the same name count together. */
export function joinedWorks(all: readonly WorksBit[]): WorksBit {
  const tasks: TaskSpot[] = [];
  for (const t of all.flatMap((w) => w.tasks ?? [])) {
    const at = tasks.findIndex((o) => o.id === t.id);
    if (at < 0) tasks.push(t);
    else tasks[at] = { ...tasks[at], of: [...(tasks[at].of ?? [tasks[at].when]), ...(t.of ?? [t.when])] };
  }
  const found = all.find((w) => w.siege)?.siege;
  return {
    trials: all.flatMap((w) => w.trials ?? []),
    parts: all.flatMap((w) => w.parts ?? []),
    basins: all.flatMap((w) => w.basins ?? []),
    tasks,
    ...(found && { siege: found }),
    guide: all.flatMap((w) => w.guide ?? []),
  };
}
