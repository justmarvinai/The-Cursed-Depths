import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import { growthAt } from '../growth.ts';
import type { GameMap, Growth, Realm } from '../map.ts';
import type { PropKind, PropPlacement, RoomLight } from '../rooms/types.ts';
import type { SproutKind, Turn } from '../turns.ts';
import { backed, clearings, DEG, type Foot, Spread, survey } from './furnish.ts';
import type { CellPlan } from './plan.ts';

/** What one stage sends into its neighbour. Nobody can stumble over any of it. */
interface Sprouts {
  /** On walls that look at the camera. */
  wall: readonly PropKind[];
  /** At the foot of the walls. */
  feet: readonly PropKind[];
  /** In the open. */
  floor: readonly PropKind[];
  /** Metres between two of them where everything is covered. */
  gaps: { wall: number; feet: number; floor: number };
  /** So much has to be covered before heaps lie around. */
  heaps?: number;
  /** Small things that glow, and their light. */
  glow?: { prop: PropKind; light: RoomLight['kind']; y: number; far: number; every: number };
}

const SPROUTS: Readonly<Record<SproutKind, Sprouts>> = {
  green: {
    wall: ['jungleVines'],
    feet: ['jungleFernA', 'jungleFernA', 'jungleFernB', 'jungleFernB', 'jungleLeaf'],
    floor: ['jungleGrass', 'jungleGrass', 'jungleFernB', 'jungleCapSmall', 'jungleMoss'],
    gaps: { wall: 3.1, feet: 1.5, floor: 2.3 },
    glow: { prop: 'jungleCapB', light: 'glow', y: 1, far: 0.12, every: 6.5 },
  },
  cold: {
    wall: ['frostFringe'],
    feet: ['frostDrift'],
    floor: ['frostDrift'],
    gaps: { wall: 2.4, feet: 2.2, floor: 4.5 },
    heaps: 0.5,
  },
  burnt: {
    wall: [],
    feet: ['lavaAsh'],
    floor: ['lavaAsh'],
    gaps: { wall: 9, feet: 2, floor: 4 },
    heaps: 0.4,
  },
  dead: {
    wall: ['tombNiche', 'tombCloth'],
    feet: ['bones'],
    floor: ['tombSlab', 'bones'],
    gaps: { wall: 4.4, feet: 3.4, floor: 4 },
  },
  mine: {
    wall: [],
    feet: ['shovel', 'ropeCoil', 'pickaxeProp', 'bucket', 'stones'],
    floor: ['stones', 'bones'],
    gaps: { wall: 9, feet: 4, floor: 6 },
  },
};
/** Below this nothing of the other stage has arrived yet. */
const FIRST = 0.06;

/** Tools lie on the ground, they do not stand there. */
function lying(kind: PropKind, turn: number): Partial<PropPlacement> {
  if (kind === 'bucket') return { y: 0.16, tilt: [0, turn, 84] };
  if (kind === 'shovel') return { y: 0.03, tilt: [-14, turn, 8] };
  if (kind === 'pickaxeProp') return { y: 0.05, tilt: [0, turn, 0] };
  return { turn };
}

/**
 * The plants, the snow or the bones of the neighbour. They come after everything else and into gaps only, so that
 * the level itself stays exactly as old saved games know it.
 */
export function sprout(
  map: GameMap,
  realm: Realm,
  field: RoomField,
  plans: readonly CellPlan[],
  turn: Turn,
  growth: Growth,
  seed: number,
): { props: PropPlacement[]; lights: RoomLight[] } {
  const props: PropPlacement[] = [];
  const lights: RoomLight[] = [];
  if (!turn.sprouts) return { props, lights };
  const { wall, feet: low, floor: open, gaps, glow, heaps = FIRST } = SPROUTS[turn.sprouts.kind];
  const amount: Growth = { ...growth, low: turn.sprouts.low, high: turn.sprouts.high };
  const rings = clearings(map, realm);
  const halls = realm.bosses.map(({ x, z, hall }) => [x, z, (hall[2] - hall[0]) / 2 - 0.5] as const);
  const free = (x: number, z: number, r: number): boolean =>
    field.chasmDistance(x, z) < -0.5 - r &&
    field.waterDepth(x, z) < 0.05 &&
    Math.max(field.lavaDistance(x, z), field.bogDistance(x, z), field.pondDistance(x, z)) < -0.3 - r &&
    !halls.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr) &&
    !rings.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + r);
  const solid = map.props.map((p) => [p.x, p.z] as const);
  const alone = (x: number, z: number, r: number): boolean =>
    !solid.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < r);
  const [walls, foots, floors, lamps] = Array.from({ length: 4 }, () => new Spread());
  for (const l of map.lights) lamps.add(l.x, l.z);

  for (const plan of plans) {
    const rng = new Rng(seed + plan.seed, 61);
    const { feet, floor, foot } = survey(plan, field, rng);
    /** The less there is, the more room is between them. */
    const gap = (f: Foot, full: number, least = FIRST): number => {
      const k = growthAt(amount, f.x, f.z);
      return k < least ? Number.POSITIVE_INFINITY : full / Math.sqrt(Math.min(1, k));
    };
    if (glow)
      for (const f of feet) {
        if (f.nz < 0.2 || !lamps.free(f.x, f.z, gap(f, glow.every)) || !free(f.x, f.z, 0.3)) continue;
        const at = foot(f, glow.far);
        if (!alone(at.x, at.z, 1)) continue;
        const scale = rng.range(0.7, 1.1);
        props.push({
          kind: glow.prop,
          x: at.x,
          z: at.z,
          turn: Math.atan2(at.nx, at.nz) * DEG + rng.range(-20, 20),
          scale,
        });
        lights.push({
          kind: glow.light,
          x: at.x + at.nx * 0.4,
          y: glow.y * scale,
          z: at.z + at.nz * 0.4,
          strength: 0.62 * scale,
        });
        lamps.add(at.x, at.z);
      }
    if (wall.length > 0)
      for (const f of feet) {
        if (f.nz < 0.55 || !walls.free(f.x, f.z, gap(f, gaps.wall)) || !free(f.x, f.z, -0.4)) continue;
        const at = foot(f, 0.02);
        // Not above lava, poison or the void: there it would stand on nothing.
        if (field.peril(at.x, at.z) > -0.3) continue;
        const hung: PropPlacement = {
          kind: rng.pick(wall),
          x: at.x,
          z: at.z,
          turn: Math.atan2(at.nx, at.nz) * DEG + rng.range(-6, 6),
          stretch: [rng.range(0.85, 1.15), rng.range(0.85, 1.1), 1],
        };
        if (backed(field, at.x, at.z, hung.turn ?? 0, 1.4)) props.push(hung);
        walls.add(f.x, f.z);
      }
    for (const f of feet) {
      if (!foots.free(f.x, f.z, gap(f, gaps.feet, heaps)) || !free(f.x, f.z, 0)) continue;
      const at = foot(f, rng.range(0.12, 0.45));
      if (!alone(at.x, at.z, 0.55)) continue;
      const kind = rng.pick(low);
      const way = Math.atan2(at.nx, at.nz) * DEG + rng.range(-50, 50);
      props.push({ kind, x: at.x, z: at.z, scale: rng.range(0.75, 1.15), ...lying(kind, way) });
      foots.add(f.x, f.z);
    }
    for (const f of floor) {
      if (!floors.free(f.x, f.z, gap(f, gaps.floor, heaps)) || !free(f.x, f.z, 0.2) || !alone(f.x, f.z, 0.8))
        continue;
      const kind = rng.pick(open);
      props.push({
        kind,
        x: f.x,
        z: f.z,
        scale: rng.range(0.75, 1.2),
        ...lying(kind, kind === 'tombSlab' ? rng.pick([0, 90]) : rng.range(0, 360)),
      });
      floors.add(f.x, f.z);
    }
  }
  return { props, lights };
}
