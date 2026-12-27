import { clamp } from '../../shared/math.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { CoursePlan } from '../courses/course.ts';
import { KEG } from '../hazards.ts';
import { hollowCarve } from '../hollows.ts';
import type { Kit } from '../levels/kits.ts';
import { reachable } from '../levels/site.ts';
import type {
  CampSpot,
  Carve,
  ChestSpot,
  DoorSpot,
  ForgeSpot,
  GameMap,
  HollowSpot,
  MarvelSpot,
  OreSpot,
  PackSpot,
  Realm,
  SleeperSpot,
  Spot,
  Track,
  TraderSpot,
  WonderSpot,
} from '../map.ts';
import type { QuestSpot } from '../quests/types.ts';
import {
  type GloomPath,
  PROP_COLLIDERS,
  type PropPlacement,
  type RoomLight,
  type RoomTraps,
  type ShadowHall,
} from '../rooms/types.ts';
import { HIDINGS } from '../sleepers.ts';
import { turnOf } from '../turns.ts';
import { joinedWorks, movedWorks } from '../works/move.ts';
import type { Skin } from '../works/types.ts';
import { digDens } from './dens.ts';
import { narrows } from './furnish.ts';
import type { CellPlan, PlacePlan } from './plan.ts';
import { fallen } from './timber.ts';

/** One layer from top to bottom: ten handmade places, one for each level. The last one belongs to its boss. */
export interface LayerPlan {
  id: string;
  /** 1 is the Old Mine. */
  layer: number;
  /** The layer whose stone, light and people it shares. */
  look: number;
  plans: readonly PlacePlan[];
  /** Where the hero arrives in the first place, counted from its middle. */
  start: Spot;
  /** The shaft behind the boss, counted from the middle of the last place. The last layer has none. */
  exit: Spot | null;
  dress: Dress;
  kit: Kit;
  /** Levels that are more than caves full of enemies, by their number. */
  courses?: Readonly<Partial<Record<number, CoursePlan>>>;
}
type Dress = (
  map: GameMap,
  realm: Realm,
  plans: readonly CellPlan[],
  field: RoomField,
) => { props: PropPlacement[]; lights: RoomLight[] };

/** One level, ready to be dug. */
export interface LevelPlan {
  id: string;
  layer: number;
  look: number;
  level: number;
  bounds: GameMap['bounds'];
  /** The handmade place that gives the level its name and its light. */
  home: PlacePlan;
  cells: readonly CellPlan[];
  /** Made of chambers with machines. Only somebody who uses them gets to the end. */
  course?: Skin;
  /** Melted rock lies below its holes. */
  molten?: true;
  /** Not only one place for a scene: it shows what grows in from the neighbours. */
  whole?: true;
  start: Spot;
  exit: Spot | null;
  door: DoorSpot | null;
  back: DoorSpot | null;
  dress: Dress;
  /** Fills the caves once they are dug. */
  settle: (map: GameMap, realm: Realm, field: RoomField, shells: readonly PropPlacement[]) => Extras | null;
}
/** What only finds its place when the caves are there. */
export interface Extras {
  packs: PackSpot[];
  chests: ChestSpot[];
  camps: CampSpot[];
  traders: TraderSpot[];
  sleepers: SleeperSpot[];
  hollows: HollowSpot[];
  quests: QuestSpot[];
  ores: OreSpot[];
  forges: ForgeSpot[];
  wonders: WonderSpot[];
  marvels: MarvelSpot[];
  critters: Spot[];
  /** Where the levers of the locked chambers are, by the name of their gate. */
  levers: ReadonlyMap<string, readonly [number, number, number]>;
  traps: Partial<RoomTraps>;
  props: PropPlacement[];
  lights: RoomLight[];
}

const move = <T extends { x: number; z: number }>(
  list: readonly T[] | undefined,
  dx: number,
  dz: number,
): T[] => (list ?? []).map((t) => ({ ...t, x: t.x + dx, z: t.z + dz }));

const spots = (list: readonly Spot[] | undefined, dx: number, dz: number): Spot[] =>
  (list ?? []).map(([x, z]) => [x + dx, z + dz] as const);

const rings = (list: RoomTraps['rockfall'], dx: number, dz: number): (readonly [number, number, number])[] =>
  (list ?? []).map(([x, z, r]) => [x + dx, z + dz, r] as const);

const carve = (c: Carve, dx: number, dz: number): Carve =>
  c.kind === 'path' || c.kind === 'bridge'
    ? { ...c, points: spots(c.points, dx, dz) }
    : { ...c, x: c.x + dx, z: c.z + dz };

/** How far a spot is from the middle of a way, compared to its width. Below 1 it stands in the way. */
function inWay(ways: readonly Carve[], x: number, z: number): boolean {
  for (const w of ways) {
    if (w.kind !== 'path') continue;
    for (let i = 0; i < w.points.length - 1; i++) {
      const [ax, az] = w.points[i];
      const bx = w.points[i + 1][0] - ax;
      const bz = w.points[i + 1][1] - az;
      const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1);
      if (Math.hypot(x - ax - bx * t, z - az - bz * t) < w.half * 0.78 + 0.1) return true;
    }
  }
  return false;
}

/**
 * A handmade room as part of a bigger place. Its own gates are gone: real ones stand elsewhere.
 * Where new ways open its walls, whatever stood there has been cleared.
 */
function stamp(
  { room, x, z, open }: NonNullable<PlacePlan['stamps']>[number],
  plan: CellPlan,
): { props: PropPlacement[]; lights: RoomLight[]; track: Track[]; kegs: Spot[] } {
  const blocks = (p: { x: number; z: number }): boolean =>
    (Math.abs(p.x) > 7.5 || Math.abs(p.z) > 4) && inWay(plan.carve, p.x + x, p.z + z);
  const gone = room.props.filter((p) => p.kind === 'gate' || (p.kind === 'bars' && open) || blocks(p));
  const lights = room.lights.filter(
    (l) =>
      !gone.some(
        (p) => (p.kind === 'crystals' || p.kind === 'post') && Math.hypot(p.x - l.x, p.z - l.z) < 0.9,
      ),
  );
  const dx = x + plan.x;
  const dz = z + plan.z;
  return {
    props: move(
      room.props.filter((p) => !gone.includes(p)),
      dx,
      dz,
    ),
    lights: move(lights, dx, dz),
    track:
      room.rails && !open ? [{ points: spots(room.rails, dx, dz), carts: room.traps?.carts ?? false }] : [],
    kegs: spots(
      room.traps?.kegs?.filter(([kx, kz]) => !blocks({ x: kx, z: kz })),
      dx,
      dz,
    ),
  };
}

/** Puts all places together. Still without furniture. */
function compose(plan: LevelPlan): { map: GameMap; realm: Realm } {
  const { id, layer, look, level, bounds, home, cells: plans, start, exit, door, back } = plan;
  const shapes: Carve[] = [];
  const props: PropPlacement[] = [];
  const lights: RoomLight[] = [];
  const tracks: Track[] = [];
  const spikes: Spot[] = [];
  const kegs: Spot[] = [];
  const rockfall: (readonly [number, number, number])[] = [];
  const ice: Carve[] = [];
  const vents: (readonly [number, number, number])[] = [];
  const spears: (readonly [number, number, number])[] = [];
  const lava: Carve[] = [];
  const jets: (readonly [number, number, number, number])[] = [];
  const geysers: Spot[] = [];
  const slabs: Spot[] = [];
  const bog: Carve[] = [];
  const ponds: Carve[] = [];
  const chasm: Carve[] = [];
  const rifts: (readonly [number, number, number])[] = [];
  const wells: Spot[] = [];
  const candles: Spot[] = [];
  const glooms: GloomPath[] = [];
  const shadows: ShadowHall[] = [];
  const plants = { vines: [] as Spot[], snappers: [] as Spot[], puffs: [] as Spot[], dewcups: [] as Spot[] };
  for (const p of plans) {
    const { x, z } = p;
    for (const s of p.stamps ?? []) {
      shapes.push({ kind: 'room', x: x + s.x, z: z + s.z, map: s.room.map, reach: s.open ? 1 : 4 });
      const made = stamp(s, p);
      props.push(...made.props);
      lights.push(...made.lights);
      tracks.push(...made.track);
      const { traps } = s.room;
      for (const [sx, sz] of traps?.spikes ?? []) spikes.push([sx + x + s.x, sz + z + s.z]);
      kegs.push(...made.kegs);
      rockfall.push(...rings(traps?.rockfall, x + s.x, z + s.z));
    }
    for (const c of p.carve) shapes.push(carve(c, x, z));
    props.push(...move(p.props, x, z));
    lights.push(...move(p.lights, x, z));
    for (const t of p.tracks ?? []) tracks.push({ ...t, points: spots(t.points, x, z) });
    spikes.push(...spots(p.spikes, x, z));
    kegs.push(...spots(p.kegs, x, z));
    rockfall.push(...rings(p.rockfall, x, z));
    for (const c of p.ice ?? []) ice.push(carve(c, x, z));
    vents.push(...rings(p.vents, x, z));
    spears.push(...rings(p.spears, x, z));
    for (const c of p.lava ?? []) lava.push(carve(c, x, z));
    for (const [jx, jz, turn, beat] of p.jets ?? []) jets.push([jx + x, jz + z, turn, beat]);
    geysers.push(...spots(p.geysers, x, z));
    slabs.push(...spots(p.slabs, x, z));
    for (const c of p.bog ?? []) bog.push(carve(c, x, z));
    for (const c of p.ponds ?? []) ponds.push(carve(c, x, z));
    for (const c of p.chasm ?? []) chasm.push(carve(c, x, z));
    rifts.push(...rings(p.rifts, x, z));
    wells.push(...spots(p.wells, x, z));
    candles.push(...spots(p.candles, x, z));
    for (const g of p.glooms ?? []) glooms.push({ ...g, points: spots(g.points, x, z) });
    for (const h of p.shadows ?? []) {
      const [a, b, c, d] = h.area;
      shadows.push({ ...h, area: [a + x, b + z, c + x, d + z] });
    }
    for (const k of ['vines', 'snappers', 'puffs', 'dewcups'] as const) plants[k].push(...spots(p[k], x, z));
  }
  const works = joinedWorks(plans.map((p) => movedWorks(p.works ?? {}, p.x, p.z)));
  const all = <T extends { x: number; z: number }>(pick: (p: CellPlan) => readonly T[] | undefined): T[] =>
    plans.flatMap((p) => move(pick(p), p.x, p.z));
  const realm: Realm = {
    // A level is one place, however many caves it has.
    places: [
      {
        id: home.id,
        depth: level,
        mood: home.mood,
        water: home.water,
        stone: home.stone,
        veins: home.veins,
        area: bounds,
      },
    ],
    camps: all((p) => p.camps),
    packs: all((p) => p.packs),
    chests: all((p) => p.chests),
    keepsakes: all((p) => p.keepsakes),
    traders: all((p) => p.traders),
    cracks: all((p) => p.cracks),
    sleepers: [],
    hollows: [],
    quests: [],
    ores: [],
    forges: [],
    wonders: [],
    marvels: [],
    critters: [],
    gates: plans.flatMap((p) =>
      move(p.gates, p.x, p.z).map((g) =>
        g.lever ? { ...g, lever: [g.lever[0] + p.x, g.lever[1] + p.z, g.lever[2]] as const } : g,
      ),
    ),
    ambushes: plans.flatMap((p) =>
      move(p.ambushes, p.x, p.z).map((a) => ({
        ...a,
        bars: a.bars.map(([x, z, turn]) => [x + p.x, z + p.z, turn] as const),
        spawns: spots(a.spawns, p.x, p.z),
      })),
    ),
    bosses: plans.flatMap((p) =>
      move(p.bosses, p.x, p.z).map((b) => ({
        ...b,
        hall: [b.hall[0] + p.x, b.hall[1] + p.z, b.hall[2] + p.x, b.hall[3] + p.z] as const,
        bars: b.bars.map(([x, z, turn]) => [x + p.x, z + p.z, turn] as const),
        pillars: spots(b.pillars, p.x, p.z),
        ...(b.snow && { snow: [b.snow[0] + p.x, b.snow[1] + p.z, b.snow[2], b.snow[3]] as const }),
        ...(b.lake && {
          lake: [b.lake[0] + p.x, b.lake[1] + p.z, b.lake[2] + p.x, b.lake[3] + p.z] as const,
        }),
        ...(b.seats && { seats: spots(b.seats, p.x, p.z) }),
        ...(b.trophy && { trophy: [b.trophy[0] + p.x, b.trophy[1] + p.z] as const }),
      })),
    ),
    exit,
    door,
    back,
    ...(plan.course && { works: { ...works, parts: works.parts ?? [], skin: plan.course } }),
  };
  const turn = plan.whole ? turnOf(layer, level) : null;
  const map: GameMap = {
    id,
    layer,
    look,
    level,
    bounds,
    carve: shapes,
    props,
    lights,
    tracks,
    ...(ice.length > 0 && { ice }),
    ...(lava.length > 0 && { lava }),
    ...(bog.length > 0 && { bog }),
    ...(ponds.length > 0 && { ponds }),
    ...(chasm.length > 0 && { chasm }),
    ...(plan.molten && { molten: true as const }),
    ...(turn?.stone && { stone: turn.stone }),
    ...(turn?.growth && {
      growth: {
        ...{ ...turn.growth, from: start, to: door ? ([door.x, door.z] as const) : (exit ?? start) },
        ...(turn.sprouts && { visits: true as const }),
      },
    }),
    ...(works.basins?.length && { basins: works.basins }),
    traps: {
      ...{ spikes, kegs, rockfall, vents, spears, jets, geysers, slabs },
      ...plants,
      ...{ rifts, wells, candles, glooms },
      ...(shadows.length > 0 && { shadows }),
    },
    start,
    spawns: [],
    realm,
  };
  return { map, realm };
}

/** Lamps on both sides of every door, so nobody walks past one in the dark. */
const doorLamps = ({ door, back }: Realm): RoomLight[] =>
  [door, back].flatMap((d) =>
    d
      ? [-1, 1].map(
          (k) => ({ kind: 'lantern', x: d.x + k * 2.3, y: 2.3, z: d.z + 0.62, strength: 1.05 }) as const,
        )
      : [],
  );

/** The solid parts of everything the player can use. What moves on them is drawn elsewhere. */
function fixtures(realm: Realm, field: RoomField): PropPlacement[] {
  const out: PropPlacement[] = [];
  for (const { x, z } of realm.camps) {
    out.push({ kind: 'campfire', x, z });
    for (const [dx, dz, turn] of [
      [-1.72, 0.45, 76],
      [1.6, 0.75, -64],
      [0.5, -1.7, 12],
    ])
      if (field.wallDistance(x + dx, z + dz) > 0.75) out.push({ kind: 'bench', x: x + dx, z: z + dz, turn });
  }
  for (const c of realm.chests)
    out.push({ kind: c.rich ? 'strongbox' : 'chest', x: c.x, z: c.z, turn: c.turn ?? 0 });
  for (const k of realm.keepsakes) out.push({ kind: 'cairn', x: k.x, z: k.z });
  for (const { lever } of realm.gates)
    if (lever) out.push({ kind: 'leverBase', x: lever[0], z: lever[1], turn: lever[2] });
  for (const a of realm.ambushes) if (a.heart) out.push({ kind: 'sealStone', x: a.x, z: a.z });
  if (realm.exit) out.push({ kind: 'deepShaft', x: realm.exit[0], z: realm.exit[1] });
  for (const d of [realm.door, realm.back]) if (d) out.push({ kind: 'doorFrame', x: d.x, z: d.z });
  return out;
}

/** Things that come out of a wall are only roughly placed in the plan. Here they get their exact spot at the rock. */
function hung<T extends readonly number[]>(
  list: readonly (readonly [number, number, number, ...T])[] | undefined,
  field: RoomField,
): (readonly [number, number, number, ...T])[] {
  return (list ?? []).flatMap(([x0, z0, turn, ...rest]) => {
    const [dx, dz] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
    let [x, z] = [x0 + dx * 2.5, z0 + dz * 2.5];
    for (let far = 0; far < 5.5; far += 0.05) {
      if (field.wallDistance(x, z) <= 0.12) return [[x, z, turn, ...rest] as const];
      x -= dx * 0.05;
      z -= dz * 0.05;
    }
    // A tunnel has opened the wall behind it.
    return [];
  });
}

/** Leaves lie on the water. Everything else belongs on firm ground. */
const SWIMS = /^junglePads$/;
const soaked = (field: RoomField, { x, z }: PropPlacement): boolean =>
  Math.max(
    field.lavaDistance(x, z),
    field.bogDistance(x, z),
    field.pondDistance(x, z),
    field.chasmDistance(x, z),
    field.sunken(x, z) - 0.2,
  ) > 0.05;

/** Half the width of every way that somebody has to take. Nobody should have to search for the gap. */
const WAY = 0.6;

/** Are the ways to everything that matters wide enough, now that every stone has found its place? */
function open(field: RoomField, realm: Realm, { bounds, start }: GameMap): boolean {
  const { door, back, camps, packs, keepsakes, cracks, gates, traders } = realm;
  // Scenes have no doors, and nobody has to walk anywhere.
  if (!door && !back) return true;
  const can = reachable(field, bounds, start, cracks, gates, WAY, realm.works !== undefined);
  const near = ({ x, z }: { x: number; z: number }): boolean => {
    for (let dz = -1.5; dz <= 1.5; dz += 0.5)
      for (let dx = -1.5; dx <= 1.5; dx += 0.5) if (can(x + dx, z + dz)) return true;
    return false;
  };
  const strong = packs.filter((p) => p.guard || p.champion);
  return [
    ...camps,
    ...strong,
    ...keepsakes,
    ...traders,
    ...(door ? [{ x: door.x, z: door.z + 2 }] : []),
  ].every(near);
}

const split = <T>(list: readonly T[], test: (t: T) => boolean): [T[], T[]] => {
  const yes: T[] = [];
  const no: T[] = [];
  for (const t of list) (test(t) ? yes : no).push(t);
  return [yes, no];
};

/** Both lists of every kind of trap. */
const joined = (a: RoomTraps, b: Partial<RoomTraps>): RoomTraps => {
  const out: Record<string, unknown> = { ...a };
  for (const [kind, list] of Object.entries(b))
    if (Array.isArray(list)) out[kind] = [...((out[kind] as unknown[] | undefined) ?? []), ...list];
  return out as RoomTraps;
};

/** The finished level, with a dark chamber at both ends of its rails. */
function railed(map: GameMap, realm: Realm, field: RoomField): GameMap {
  const { tracks, carve, props, moved, dark, lamps } = digDens(map, realm, field);
  field.dig(carve);
  for (const [old, now] of moved) {
    field.setGone(old, true);
    if (now) field.addProps([now]);
  }
  field.addProps(props);
  const kept = map.props.flatMap((p) => {
    const now = moved.get(p);
    return now === undefined ? [p] : now ? [now] : [];
  });
  return {
    ...map,
    tracks,
    carve: [...map.carve, ...carve],
    props: [...kept, ...props],
    lights: [...map.lights.filter((l) => !dark.has(l)), ...lamps],
  };
}

/**
 * Digs one level and fills it. `build` makes the collision map. It is handed in because it lives in the
 * simulation. Returns nothing if something important cannot be reached.
 */
export function buildLevel(plan: LevelPlan, build: (map: GameMap) => RoomField): Built | null {
  return finish(raise(plan, build));
}

interface Built {
  map: GameMap;
  field: RoomField;
}

/** Does all steps of a longer piece of work at once. */
export function finish<T>(work: Generator<void, T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** The same in steps, for whoever builds a level while somebody plays in another one. */
export function* raise(plan: LevelPlan, build: (map: GameMap) => RoomField): Generator<void, Built | null> {
  const { map: whole, realm: empty } = compose(plan);
  // Somebody could be in there. What they stand on is only solid as long as they sleep.
  const [shells, rest] = split(whole.props, (p) => !!HIDINGS[p.kind] && !p.tilt && !p.y);
  const map: GameMap = { ...whole, props: rest };
  const field = build(map);
  yield;
  const more = plan.settle(map, empty, field, shells);
  if (!more) return null;
  yield;
  const realm: Realm = {
    ...empty,
    packs: [...empty.packs, ...more.packs],
    chests: [...empty.chests, ...more.chests],
    camps: [...more.camps, ...empty.camps],
    traders: [...empty.traders, ...more.traders],
    sleepers: more.sleepers,
    hollows: more.hollows,
    quests: more.quests,
    ores: more.ores,
    forges: more.forges,
    wonders: more.wonders,
    marvels: more.marvels,
    critters: more.critters,
    gates: empty.gates.map((g) => ({ ...g, lever: more.levers.get(g.id) ?? g.lever })),
  };
  const traps = joined(map.traps ?? {}, more.traps);
  const full: GameMap = {
    ...map,
    realm,
    traps: {
      ...traps,
      vents: hung(traps.vents, field),
      spears: hung(traps.spears, field),
      jets: hung(traps.jets, field),
      kegs: (traps.kegs ?? []).filter(([x, z]) => !narrows(field, x, z, KEG.radius)),
    },
    props: [...map.props, ...more.props],
    lights: [...map.lights, ...more.lights, ...doorLamps(realm)],
  };
  field.addProps(more.props);
  for (const h of realm.hollows) field.addHollow(h.id, hollowCarve(h));
  const { props: loose, lights } = plan.dress(full, realm, plan.cells, field);
  yield;
  const props = fixtures(realm, field);
  field.addProps(props);
  const gone: PropPlacement[] = [];
  for (const p of loose) {
    if (!SWIMS.test(p.kind) && (p.y ?? 0) < 0.6 && soaked(field, p)) {
      gone.push(p);
      continue;
    }
    const body = PROP_COLLIDERS[p.kind];
    // What carries a lamp stays, or the lamp would hang in the air.
    const holds = lights.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 1.4);
    if (body && !p.tilt && !holds) {
      const size = 'r' in body ? body.r : Math.max(body.w, body.d);
      if (narrows(field, p.x, p.z, size * (p.scale ?? 1))) {
        gone.push(p);
        continue;
      }
    }
    props.push(p);
    field.addProps([p]);
  }
  yield;
  if (!open(field, realm, full)) return null;
  const hanging = new Set(fallen(props, gone));
  const dressed = props.filter((p) => !hanging.has(p));
  const done: GameMap = { ...full, props: [...full.props, ...dressed], lights: [...full.lights, ...lights] };
  const last = done.tracks.length > 0 ? railed(done, realm, field) : done;
  return { map: last, field };
}
