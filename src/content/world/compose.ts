import { clamp } from '../../shared/math.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { Carve, GameMap, Realm, Spot, Track } from '../map.ts';
import type { GloomPath, PropPlacement, RoomLight, RoomTraps } from '../rooms/types.ts';
import { PLACE_HALF, type PlacePlan } from './plan.ts';

/** Everything that makes one layer: its places, and how the ground between them is furnished. */
export interface LayerPlan {
  id: string;
  /** 1 is the Old Mine. */
  layer: number;
  bounds: GameMap['bounds'];
  plans: readonly PlacePlan[];
  start: Spot;
  /** The way further down. The last layer has none. */
  exit: Spot | null;
  dress: (
    map: GameMap,
    realm: Realm,
    plans: readonly PlacePlan[],
    field: RoomField,
  ) => { props: PropPlacement[]; lights: RoomLight[] };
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
  plan: PlacePlan,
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
function compose({ id, layer, bounds, plans, start, exit }: LayerPlan): { map: GameMap; realm: Realm } {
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
    for (const k of ['vines', 'snappers', 'puffs', 'dewcups'] as const) plants[k].push(...spots(p[k], x, z));
  }
  const all = <T extends { x: number; z: number }>(pick: (p: PlacePlan) => readonly T[] | undefined): T[] =>
    plans.flatMap((p) => move(pick(p), p.x, p.z));
  const realm: Realm = {
    places: plans.map(({ id, depth, x, z, mood, water, stone, veins }) => ({
      id,
      depth,
      mood,
      water,
      stone,
      veins,
      area: [x - PLACE_HALF.w, z - PLACE_HALF.d, x + PLACE_HALF.w, z + PLACE_HALF.d],
    })),
    camps: all((p) => p.camps),
    packs: all((p) => p.packs),
    chests: all((p) => p.chests),
    keepsakes: all((p) => p.keepsakes),
    traders: all((p) => p.traders),
    cracks: all((p) => p.cracks),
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
  };
  const map: GameMap = {
    id,
    layer,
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
    traps: {
      ...{ spikes, kegs, rockfall, vents, spears, jets, geysers, slabs },
      ...plants,
      ...{ rifts, wells, candles, glooms },
    },
    start,
    spawns: [],
    realm,
  };
  return { map, realm };
}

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
  for (const a of realm.ambushes) if (a.seal) out.push({ kind: 'sealStone', x: a.x, z: a.z });
  if (realm.exit) out.push({ kind: 'deepShaft', x: realm.exit[0], z: realm.exit[1] });
  return out;
}

/** Things that come out of a wall are only roughly placed in the plan. Here they get their exact spot at the rock. */
function hung<T extends readonly number[]>(
  list: readonly (readonly [number, number, number, ...T])[] | undefined,
  field: RoomField,
): (readonly [number, number, number, ...T])[] {
  return (list ?? []).map(([x0, z0, turn, ...rest]) => {
    const [dx, dz] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
    let [x, z] = [x0 + dx * 2.5, z0 + dz * 2.5];
    for (let far = 0; far < 5.5 && field.wallDistance(x, z) > 0.12; far += 0.05) {
      x -= dx * 0.05;
      z -= dz * 0.05;
    }
    return [x, z, turn, ...rest] as const;
  });
}

/**
 * One layer as one open world.
 * `build` makes the collision map. It is handed in because it lives in the simulation.
 */
export function buildLayer(
  plan: LayerPlan,
  build: (map: GameMap) => RoomField,
): { map: GameMap; field: RoomField } {
  const { map, realm } = compose(plan);
  const field = build(map);
  const { traps } = map;
  if (traps)
    map.traps = {
      ...traps,
      vents: hung(traps.vents, field),
      spears: hung(traps.spears, field),
      jets: hung(traps.jets, field),
    };
  const { props, lights } = plan.dress(map, realm, plan.plans, field);
  props.push(...fixtures(realm, field));
  field.addProps(props);
  return {
    map: { ...map, props: [...map.props, ...props], lights: [...map.lights, ...lights] },
    field,
  };
}
