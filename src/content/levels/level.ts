import { Rng } from '../../shared/rng.ts';
import type { ChestSpot, DoorSpot, PackSpot, Spot, Track } from '../map.ts';
import type { PropPlacement } from '../rooms/types.ts';
import { turnOf } from '../turns.ts';
import type { LayerPlan, LevelPlan } from '../world/compose.ts';
import { type CellPlan, type PlacePlan, pillar, way } from '../world/plan.ts';
import { ARMS, mouthOf, type Side } from './arms.ts';
import { CAVES, type Cave, type CaveKind, type Room } from './caves.ts';
import { drenched, type Kit, patch, WET_CAVES } from './kits.ts';
import { CELL, type Cell, closedArms, layout, type Wish } from './layout.ts';
import { type Arms, mirrored, mirroredArms } from './mirror.ts';
import { LEVEL } from './numbers.ts';
import { crowds, settle } from './settle.ts';

const armsOf = (id: string): Arms =>
  Object.fromEntries(
    Object.entries(ARMS[id] ?? {}).map(([side, at]) => [
      side,
      typeof at === 'number' ? mouthOf(side as Side, at) : at,
    ]),
  );

/**
 * A handmade place that visits another level. Nobody finds the same keepsake, fire or fight twice, and those
 * who live there belong to this level.
 */
function guestOf(place: PlacePlan, prefix: string, rng: Rng, plan: LayerPlan, level: number): PlacePlan {
  const groups = crowds(plan, level);
  const packs = (place.packs ?? []).slice(0, LEVEL.guests).map((p, i): PackSpot => {
    const { champion, elite, ...pack } = p;
    return {
      ...pack,
      id: `${prefix}-${p.id}`,
      kinds: rng.pick(groups),
      budget: LEVEL.budget(level),
      ...(i === 0 && LEVEL.strong(level) > 3 && { guard: true }),
    };
  });
  const chests = (place.chests ?? []).map(({ ambush, gift, rich, ...c }): ChestSpot => {
    const hidden = (place.cracks ?? []).some((k) => Math.hypot(k.x - c.x, k.z - c.z) < 9);
    return { ...c, id: `${prefix}-${c.id}`, ...(rich && hidden && { rich }) };
  });
  return {
    ...place,
    ...{ camps: [], keepsakes: [], traders: [], gates: [], ambushes: [] },
    packs,
    chests: chests.slice(0, 2),
    cracks: (place.cracks ?? []).map((c) => ({ ...c, id: `${prefix}-${c.id}` })),
  };
}

/** Where nobody comes from, the tunnel has fallen in. */
function wallUp(cell: Cell, kit: Kit, rng: Rng): Pick<PlacePlan, 'carve' | 'props'> {
  const carve: PlacePlan['carve'][number][] = [];
  const props: PropPlacement[] = [];
  for (const side of closedArms(cell)) {
    const at = cell.arms?.[side];
    if (!at) continue;
    const flat = side === 'e' || side === 'w';
    const out = side === 'e' || side === 's' ? 1 : -1;
    const [x, z] = flat ? [out * 32.5, at[1]] : [at[0], out * 25];
    carve.push(pillar(x, z, flat ? 4.4 : 7, flat ? 7 : 4.4));
    for (let i = -2; i <= 2; i++) {
      const [along, deep] = [
        i * 1.05 + rng.range(-0.2, 0.2),
        out * (flat ? 27.4 : 20) + rng.range(-0.5, 0.5),
      ];
      props.push({
        kind: rng.pick(kit.rubble),
        x: flat ? deep : at[0] + along,
        z: flat ? at[1] + along : deep,
        turn: rng.range(0, 360),
        scale: rng.range(1.1, 1.55),
      });
    }
  }
  return { carve, props };
}

/** Deep enough to swim, with a shore that somebody can walk out on. */
const WATERS = { depth: 2.1, slope: 1 } as const;

/** A cave as a cell: the look comes from the place that gives the level its name. */
function dug(cave: Cave, home: PlacePlan, kit: Kit, prefix: string): PlacePlan {
  return {
    ...{ id: prefix, depth: home.depth, mood: home.mood, water: home.water, stone: home.stone },
    ...{ veins: home.veins, style: home.style },
    carve: cave.carve,
    ...(cave.pool && kit.pool === 'water'
      ? { works: { basins: [{ id: `${prefix}-water`, shape: cave.pool, ...WATERS }] } }
      : cave.pool && kit.pool && { [kit.pool]: cave.pool }),
    ...(cave.tracks && { tracks: cave.tracks }),
    ...(cave.props && { props: cave.props }),
    ...(cave.gate && { gates: [{ id: `${prefix}-gate`, x: cave.gate[0], z: cave.gate[1], turn: 0 }] }),
    cracks: (cave.cracks ?? []).map((c, i) => ({ ...c, id: `${prefix}-crack${i}` })),
    chests: (cave.chests ?? []).map((c, i) => ({ ...c, id: `${prefix}-hoard${i}` })),
  };
}

/** What stands in which cell, before anything is dug. */
interface Draft {
  cells: Cell[];
  places: Map<Cell, PlacePlan>;
}

function draft(plan: LayerPlan, level: number, rng: Rng, prefix: string): Draft | null {
  const home = plan.plans[level - 1];
  if (level === plan.plans.length && home.bosses) {
    // Nothing changes in the halls of the bosses. There is only a door in front of them.
    const cells = layout(
      rng,
      [
        { role: 'start', door: true },
        { role: 'home', arms: armsOf(home.id) },
      ],
      1,
    );
    return cells && { cells, places: new Map([[cells[1], { ...home, depth: level }]]) };
  }
  const first = level === 1;
  const turned = !first && rng.chance(0.5);
  const others = plan.plans.filter((p) => !p.bosses && Math.abs(p.depth - level) > 1 && p.depth > 1);
  const other = rng.pick(others);
  const twisted = rng.chance(0.5);
  const homeArms = turned ? mirroredArms(armsOf(home.id)) : armsOf(home.id);
  const guestArms = twisted ? mirroredArms(armsOf(other.id)) : armsOf(other.id);
  const caves = LEVEL.cells(level) - (first ? 3 : 4);
  const wishes: Wish[] = [
    first ? { role: 'home', arms: homeArms } : { role: 'start', door: true },
    ...(first ? [] : [{ role: 'home', arms: homeArms } as const]),
    { role: 'guest', arms: guestArms },
    ...Array.from({ length: caves }, () => ({ role: 'cave' }) as const),
    { role: 'end', door: true },
  ];
  const cells = layout(rng, wishes, LEVEL.apart(level));
  if (!cells) return null;
  const places = new Map<Cell, PlacePlan>();
  for (const cell of cells) {
    if (cell.role === 'home') {
      const made = turned ? mirrored(home) : home;
      const packs = (made.packs ?? []).map((p, i) => ({
        ...p,
        ...(first && i === (made.packs?.length ?? 0) - 1 && !p.champion && { guard: true }),
      }));
      places.set(cell, { ...made, packs, traders: [] });
    } else if (cell.role === 'guest')
      places.set(cell, guestOf(twisted ? mirrored(other) : other, `${prefix}g`, rng, plan, level));
  }
  return { cells, places };
}

/** The line of the old carts went on into the next place. Here it ends in front of the wall. */
const shortened = (tracks: readonly Track[] | undefined): Track[] =>
  (tracks ?? [])
    .map((t) => ({ ...t, points: t.points.filter(([x, z]) => Math.abs(x) < 28.5 && Math.abs(z) < 21) }))
    .filter((t) => t.points.length > 1);

/** Two handmade places side by side: a tunnel along the border joins their openings. */
function between(cell: Cell): PlacePlan['carve'] {
  return cell.links.flatMap(({ side, mouth: [x, z], to }) => {
    if (!cell.arms || !to.arms || side === 'n' || side === 'w') return [];
    const back = to.links.find((l) => l.to === cell)?.mouth ?? [0, 0];
    const [bx, bz] = [back[0] + to.x - cell.x, back[1] + to.z - cell.z];
    return side === 'e'
      ? [way(2.4, [x, z], [30, z], [30, bz], [bx, bz])]
      : [way(2.4, [x, z], [x, 22], [bx, 22], [bx, bz])];
  });
}

/**
 * Plans one level of a layer. The same game always gets the same level. `attempt` counts up when the caves
 * could not be filled.
 */
export function planLevel(plan: LayerPlan, level: number, seed: number, attempt: number): LevelPlan | null {
  const home = plan.plans[level - 1];
  if (!home) throw new Error(`There is no level ${level} in layer ${plan.layer}`);
  const rng = new Rng(seed + plan.layer * 7919 + level * 104_729, 40 + attempt);
  const prefix = `${plan.layer}.${level}`;
  let made: Draft | null = null;
  for (let i = 0; i < 20 && !made; i++) made = draft(plan, level, rng, prefix);
  if (!made) return null;
  const { cells, places } = made;
  const flooded = turnOf(plan.layer, level)?.flooded === true;
  const kit = flooded ? drenched(plan.kit) : plan.kit;
  const kinds: CaveKind[] = [...kit.caves];
  rng.shuffle(kinds);
  // Only a few levels are caves, so the best of them must not wait for luck alone.
  if (level > 2 && rng.chance(LEVEL.vaults)) kinds.push('vault');
  if (flooded) kinds.push(...WET_CAVES);
  const rooms = new Map<Cell, Room[]>();
  const door = (cell: Cell, [x, z]: Spot, id: string): DoorSpot => ({ id, x: cell.x + x, z: cell.z + z });
  let ahead: DoorSpot | null = null;
  let back: DoorSpot | null = null;
  const plans = cells.map((cell, i): CellPlan => {
    let place = places.get(cell);
    if (!place) {
      const kind: CaveKind =
        cell.role === 'start' ? 'arrival' : cell.role === 'end' ? 'doorway' : (kinds.pop() ?? 'cavern');
      const cave = CAVES[kind]({
        rng,
        links: cell.links,
        square: kit.square,
        wet: kit.pool !== null,
        half: kit.half,
      });
      if (cave.door && cell.role === 'start') back = door(cell, cave.door, `back-${prefix}`);
      if (cave.door && cell.role === 'end') ahead = door(cell, cave.door, `door-${prefix}`);
      rooms.set(cell, cave.rooms);
      place = dug(cave, home, kit, `${prefix}.${i}`);
      if (kit.patches && !cave.pool && cell.role === 'cave') {
        const spots = cave.rooms.slice(0, rng.int(1, 2)).map((r) => patch(r.x, r.z, r.r));
        place = { ...place, [kit.patches]: spots };
      }
    } else {
      const shut = wallUp(cell, kit, rng);
      place = {
        ...place,
        tracks: shortened(place.tracks),
        carve: [...place.carve, ...between(cell), ...shut.carve],
        props: [...(place.props ?? []), ...(shut.props ?? [])],
      };
    }
    return { ...place, depth: level, x: cell.x, z: cell.z, seed: rng.int(0, 1e6) };
  });
  const boss = plans.find((p) => p.bosses);
  const begin = cells.find((c) => c.role === (level === 1 ? 'home' : 'start')) ?? cells[0];
  const gate = back as DoorSpot | null;
  return {
    id: `${plan.id}-${level}`,
    whole: true,
    layer: plan.layer,
    look: plan.look,
    level,
    bounds: [
      0,
      0,
      Math.max(...cells.map((c) => c.c + 1)) * CELL.w + CELL.edge * 2,
      Math.max(...cells.map((c) => c.r + 1)) * CELL.d + CELL.edge * 2,
    ],
    home,
    cells: plans,
    start: gate ? [gate.x, gate.z + 3.2] : [begin.x + plan.start[0], begin.z + plan.start[1]],
    exit: boss && plan.exit ? [boss.x + plan.exit[0], boss.z + plan.exit[1]] : null,
    door: ahead,
    back,
    dress: plan.dress,
    settle: (map, realm, field, shells) =>
      settle({
        ...{ plan, level, prefix, cells, rooms, map, realm, field, shells, seed },
        rng: new Rng(seed + plan.layer * 31 + level * 577, 60 + attempt),
      }),
  };
}

/**
 * One handmade place all by itself, exactly as it was drawn. Scenes that count on every wall are shown here.
 */
export function planPlace(plan: LayerPlan, level: number): LevelPlan {
  const home = plan.plans[level - 1];
  if (!home) throw new Error(`There is no level ${level} in layer ${plan.layer}`);
  const [x, z] = [CELL.w / 2 + CELL.edge, CELL.d / 2 + CELL.edge];
  return {
    ...{ id: `${plan.id}-scene`, layer: plan.layer, look: plan.look, level, home, dress: plan.dress },
    bounds: [0, 0, x * 2, z * 2],
    cells: [{ ...home, traders: [], depth: level, x, z, seed: level }],
    start: [x, z],
    ...{ exit: null, door: null, back: null },
    settle: (_map, _realm, _field, shells) => ({
      ...{
        packs: [],
        chests: [],
        camps: [],
        traders: [],
        sleepers: [],
        hollows: [],
        quests: [],
        ores: [],
        forges: [],
        wonders: [],
        marvels: [],
        critters: [],
        levers: new Map(),
      },
      ...{ traps: {}, props: [...shells], lights: [] },
    }),
  };
}
