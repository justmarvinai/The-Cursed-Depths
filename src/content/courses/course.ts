import { Rng } from '../../shared/rng.ts';
import { mirrored } from '../levels/mirror.ts';
import { LEVEL } from '../levels/numbers.ts';
import { crowds } from '../levels/settle.ts';
import type { Carve, DoorSpot, GameMap, PackSpot, Spot } from '../map.ts';
import { type Errand, errandsOf } from '../quests/deal.ts';
import { voices } from '../quests/rules.ts';
import type { PropKind, PropPlacement, RoomLight } from '../rooms/types.ts';
import { turnOf } from '../turns.ts';
import type { Skin, TrialSpot } from '../works/types.ts';
import type { Extras, LayerPlan, LevelPlan } from '../world/compose.ts';
import { middleFireOf } from '../world/doorFire.ts';
import { type CellPlan, type PlacePlan, way } from '../world/plan.ts';
import type { Chamber, Course } from './chamber.ts';
import { enrich } from './riches.ts';
import { parlour, refuge } from './rooms/basics.ts';

/** How a level that asks for more than a sword is put together. */
export interface CoursePlan {
  skin: Skin;
  /** From the door the hero came through to the next one. */
  rooms: (c: Course) => Chamber[];
  /** What the door asks for, besides strong enemies and the keepsake. */
  task?: string;
  /** Below its holes lies melted rock. */
  molten?: true;
  /** Widest row of chambers, in metres. */
  row?: number;
  style?: Partial<PlacePlan['style']>;
}

const GAP = 6.4;
const EDGE = 9;
const HALF = 2.1;
/** Whoever has to read the ground needs light: metres between two lamps. */
const DENSE = 7.5;

interface Placed {
  room: Chamber;
  x: number;
  z: number;
  west: boolean;
}

/** Puts the chambers into rows: the first one from west to east, the next one back again. */
function rows(rooms: readonly Chamber[], most: number, rng: Rng): { placed: Placed[]; w: number; d: number } {
  const lines: Chamber[][] = [[]];
  let wide = 0;
  for (const r of rooms) {
    const line = lines[lines.length - 1];
    if (line.length > 0 && wide + r.w * 2 + GAP > most) {
      lines.push([r]);
      wide = r.w * 2;
    } else {
      line.push(r);
      wide += r.w * 2 + (line.length > 1 ? GAP : 0);
    }
  }
  const width = (l: readonly Chamber[]): number => l.reduce((n, r) => n + r.w * 2 + GAP, -GAP);
  const w = Math.max(...lines.map(width)) + (EDGE + 4) * 2;
  const placed: Placed[] = [];
  let z = EDGE;
  // A row begins above or below the end of the last one.
  let edge = EDGE + 4;
  lines.forEach((line, i) => {
    const west = i % 2 === 1;
    const deep = Math.max(...line.map((r) => r.d)) + 1.5;
    z += deep;
    let x = west ? Math.max(edge, width(line) + EDGE + 4) : edge;
    if (!west) x = Math.min(edge, w - EDGE - 4 - width(line));
    for (const room of line) {
      const at = x + (west ? -room.w : room.w);
      placed.push({ room, x: at, z: z + rng.range(-1.4, 1.4), west });
      x += (west ? -1 : 1) * (room.w * 2 + GAP);
    }
    edge = x + (west ? GAP : -GAP);
    z += deep + 3.4;
  });
  return { placed, w, d: z - 3.4 + EDGE };
}

const entry = ({ room, x, z, west }: Placed): Spot => [x + (west ? room.w : -room.w), z + room.in];
const leave = ({ room, x, z, west }: Placed): Spot => [x + (west ? -room.w : room.w), z + room.out];

/** Where a fire helps most: behind the fight that lies closest to the middle of the way. */
function middle(rooms: readonly Chamber[]): number {
  const whole = rooms.reduce((sum, r) => sum + r.w, 0);
  let [best, least, far] = [rooms.length - 1, Number.POSITIVE_INFINITY, 0];
  rooms.forEach((r, i) => {
    far += r.w;
    const off = Math.abs(far - whole / 2);
    if (!r.host || off >= least) return;
    [best, least] = [i + 1, off];
  });
  return best;
}

/** The tunnel from one chamber to the next. */
function tunnel(a: Placed, b: Placed): Carve {
  const [ax, az] = leave(a);
  const [bx, bz] = entry(b);
  const sa = a.west ? -1 : 1;
  const sb = b.west ? -1 : 1;
  if (sa === sb) {
    const mid = (ax + bx) / 2;
    return way(HALF, [ax - sa * 2, az], [mid, az], [mid, bz], [bx + sb * 2, bz]);
  }
  // Around the corner into the next row.
  const far = sa > 0 ? Math.max(ax, bx) + 4.2 : Math.min(ax, bx) - 4.2;
  return way(HALF, [ax - sa * 2, az], [far, az], [far, bz], [bx + sb * 2, bz]);
}

/**
 * Whoever fails in a room full of traps or riddles begins it anew. Fights do not count, and neither do quiet rooms.
 * Seen from the middle of the room, before it is put anywhere.
 */
export function trialOf(room: Chamber): TrialSpot | null {
  const { works, chasm } = room.plan;
  const asks =
    (chasm?.length ?? 0) > 0 ||
    works?.parts?.some((p) => p.kind !== 'ladder') ||
    works?.basins?.some((b) => b.dives);
  if (room.host || room.door || works?.siege || !asks) return null;
  const { w, d } = room;
  return {
    area: [-w - 1.4, -d - 2, w + 1.4, d + 2],
    // In the middle of the tunnels on both sides.
    ends: [
      [-w - GAP / 2, room.in],
      [w + GAP / 2, room.out],
    ],
  };
}

const nothing = (): Extras => ({
  ...{ packs: [], chests: [], camps: [], traders: [], sleepers: [], hollows: [], quests: [], ores: [] },
  ...{
    forges: [],
    wonders: [],
    marvels: [],
    critters: [],
    levers: new Map(),
    traps: {},
    props: [],
    lights: [],
  },
});

/** A level that is made of chambers. The same game always gets the same one. */
export function planCourse(
  plan: LayerPlan,
  course: CoursePlan,
  level: number,
  seed: number,
  attempt: number,
): LevelPlan {
  const home = plan.plans[level - 1];
  const square = plan.kit.square || (turnOf(plan.layer, level)?.stone ?? 1) === 5;
  const rng = new Rng(seed + plan.layer * 6007 + level * 90_001, 70 + attempt);
  let n = 0;
  const rooms = course.rooms({
    ...{ rng, level, layer: plan.layer, skin: course.skin, hard: (level - 1) / 8, square },
    // Saved games remember these names.
    id: (name) => `${plan.layer}.${level}.${n++}-${name}`,
    groups: crowds(plan, level),
    budget: LEVEL.budget(level) * LEVEL.chambers,
    home,
    task: course.task ?? null,
    rubble: plan.kit.rubble,
  });
  // Sidequests get caves of their own, behind the places where somebody has fought.
  const errands = errandsOf(seed, plan.layer, level);
  const visits = new Map<Chamber, Errand>();
  const quiet = new Rng(seed + plan.layer * 6007 + level * 90_001, 170 + attempt);
  errands.forEach((errand, i) => {
    const hosts = rooms.filter((r) => r.host);
    const behind = hosts.length > 0 ? rooms.indexOf(hosts[Math.min(i, hosts.length - 1)]) : rooms.length - 2;
    const room = parlour(square, quiet);
    visits.set(room, errand);
    rooms.splice(behind + 1, 0, room);
  });
  const name = home.camps?.[0]?.id ?? middleFireOf(plan.layer, level);
  const fire = refuge(square, quiet, name, `${plan.layer}.${level}`);
  rooms.splice(middle(rooms), 0, fire);
  const { placed, w, d } = rows(rooms, course.row ?? 118, rng);
  let door: DoorSpot | null = null;
  let back: DoorSpot | null = null;
  const cells = placed.map((p, i): CellPlan => {
    const { room, x, z, west } = p;
    const lamps = hang(course.skin, room);
    const trial = trialOf(room);
    const whole: PlacePlan = {
      ...{ id: i === 0 ? home.id : `${home.id}-${i}`, depth: level, mood: home.mood, water: home.water },
      ...{ stone: home.stone, veins: home.veins },
      style: { ...home.style, lamps: Math.min(home.style.lamps, DENSE), ...course.style },
      carve: [],
      ...room.plan,
      packs: escorts(room.plan.packs ?? []),
      ...(trial && { works: { ...room.plan.works, trials: [trial] } }),
      props: [...(room.plan.props ?? []), ...lamps.props],
      lights: [...(room.plan.lights ?? []), ...lamps.lights],
    };
    const seen = west ? mirrored(whole) : whole;
    const next = placed[i + 1];
    const link = next ? [tunnel(p, next)] : [];
    if (room.door) {
      const at = { x: x + room.door[0] * (west ? -1 : 1), z: z + room.door[1] };
      if (i === 0) back = { id: `back-${plan.layer}.${level}`, ...at };
      else door = { id: `door-${plan.layer}.${level}`, ...at };
    }
    return {
      ...seen,
      ...{ x, z, seed: rng.int(0, 1e6), half: { w: room.w + 4, d: room.d + 3 } },
      carve: [...seen.carve, ...link.map((l) => local(l, x, z))],
    };
  });
  if (!door || !back) throw new Error(`Level ${level} of layer ${plan.layer} has no doors`);
  const { x, z } = back as DoorSpot;
  return {
    ...{ id: `${plan.id}-${level}`, layer: plan.layer, look: plan.look, level, home, cells },
    bounds: [0, 0, w, d] as GameMap['bounds'],
    course: course.skin,
    whole: true,
    ...(course.molten && { molten: true as const }),
    start: [x, z + 3.2],
    exit: null,
    ...{ door, back },
    dress: plan.dress,
    settle: (map, realm, field, shells) => {
      const out = nothing();
      for (const { room, x, z } of placed) {
        const errand = visits.get(room);
        if (!errand) continue;
        const { tale, part } = errand;
        out.quests.push({
          ...{ id: `${plan.layer}.${level}-${tale.id}`, tale: tale.id, part, x, z },
          points: tale.kind === 'melody' ? voices(x, z) : [],
        });
      }
      const rooms = placed
        .filter(({ room }, i) => room.host || room === fire || visits.has(room) || i === placed.length - 1)
        .map(({ room, x, z }) => ({ x, z, w: room.w, d: room.d }));
      const luck = new Rng(seed + plan.layer * 6007 + level * 90_001, 270 + attempt);
      enrich({ plan, rooms, map, realm, field, shells, rng: luck, level, seed }, out);
      return out;
    },
  };
}

/** Whoever stands in one room with a strong one belongs to its fight: each of them that is beaten stays beaten. */
export const escorts = (packs: readonly PackSpot[]): PackSpot[] =>
  packs.some((p) => p.guard || p.champion)
    ? packs.map((p) => (p.guard || p.champion ? p : { ...p, beside: true }))
    : [...packs];

/** Lamps on chains light up the holes, where nobody could have put a post. */
const LAMPS: Readonly<Record<Skin, { prop: PropKind; light: RoomLight['kind'] }>> = {
  mine: { prop: 'workLampMine', light: 'lantern' },
  wild: { prop: 'workLampBud', light: 'glow' },
  frost: { prop: 'workLampIce', light: 'ice' },
  lava: { prop: 'workLampFire', light: 'fire' },
  tomb: { prop: 'workLampSoul', light: 'soul' },
};
const HANG = { every: 7.5, y: 2.05, strength: 0.95 } as const;

function hang(skin: Skin, { w, d, plan }: Chamber): { props: PropPlacement[]; lights: RoomLight[] } {
  const props: PropPlacement[] = [];
  const lights: RoomLight[] = [];
  if (!plan.chasm) return { props, lights };
  const { prop, light } = LAMPS[skin];
  const n = Math.max(1, Math.round((w * 2 - 11) / HANG.every));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * (w * 2 - 11);
    const z = i % 2 ? d * 0.52 : -d * 0.62;
    props.push({ kind: prop, x, z, turn: i * 67 });
    lights.push({ kind: light, x, y: HANG.y, z: z + 0.1, strength: HANG.strength });
  }
  return { props, lights };
}

/** A way of the whole level, as seen from the middle of a cell. */
const local = (c: Carve, x: number, z: number): Carve =>
  'points' in c ? { ...c, points: c.points.map(([px, pz]) => [px - x, pz - z] as const) } : c;
