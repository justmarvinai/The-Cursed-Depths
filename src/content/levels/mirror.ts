import type { Carve, Spot, Track } from '../map.ts';
import type { GloomPath, PropPlacement, RoomLight, RoomTemplate, RoomTraps } from '../rooms/types.ts';
import { mirroredWorks } from '../works/move.ts';
import type { PlacePlan } from '../world/plan.ts';
import type { Side } from './arms.ts';

type Turned = readonly [number, number, number];

const flip = ([x, z]: Spot): Spot => [-x, z];
const spots = (l: readonly Spot[] | undefined): Spot[] => (l ?? []).map(flip);
/** A point with a direction in degrees. */
const turned = (l: readonly Turned[] | undefined): Turned[] => (l ?? []).map(([x, z, t]) => [-x, z, -t]);
/** A point with a size. */
const sized = (l: readonly Turned[] | undefined): Turned[] => (l ?? []).map(([x, z, r]) => [-x, z, r]);
const thing = <T extends { x: number; turn?: number }>(t: T): T => ({
  ...t,
  x: -t.x,
  ...(t.turn !== undefined && { turn: -t.turn }),
});

/** A brace leans to one side. Its mirror image is the same brace, seen from behind. */
const prop = (p: PropPlacement): PropPlacement =>
  p.kind === 'brace'
    ? { ...p, x: -p.x, turn: 180 - (p.turn ?? 0) }
    : { ...thing(p), ...(p.tilt && { tilt: [p.tilt[0], -p.tilt[1], -p.tilt[2]] as const }) };
const light = (l: RoomLight): RoomLight => ({ ...l, x: -l.x });
const carve = (c: Carve): Carve =>
  c.kind === 'path' || c.kind === 'bridge'
    ? { ...c, points: spots(c.points) }
    : c.kind === 'room'
      ? { ...c, x: -c.x, map: c.map.map(back) }
      : thing(c);
const back = (row: string): string => [...row].reverse().join('');
const carves = (l: readonly Carve[] | undefined): Carve[] => (l ?? []).map(carve);
const track = (t: Track): Track => ({ ...t, points: spots(t.points) });
const gloom = (g: GloomPath): GloomPath => ({ ...g, points: spots(g.points) });

const traps = (t: RoomTraps): RoomTraps => ({
  ...t,
  ...(t.spikes && { spikes: t.spikes.map(([x, z, ...size]) => [-x, z, ...size] as const) }),
  ...(t.kegs && { kegs: spots(t.kegs) }),
  ...(t.rockfall && { rockfall: sized(t.rockfall) }),
});
const room = (r: RoomTemplate): RoomTemplate => ({
  ...r,
  map: r.map.map(back),
  props: r.props.map(prop),
  lights: r.lights.map(light),
  ...(r.rails && { rails: spots(r.rails) }),
  ...(r.traps && { traps: traps(r.traps) }),
});

/** The same place, seen in a mirror: left is right. Doors, treasures and traps go along. */
export function mirrored(p: PlacePlan): PlacePlan {
  return {
    ...p,
    carve: carves(p.carve),
    stamps: (p.stamps ?? []).map((s) => ({ ...s, x: -s.x, room: room(s.room) })),
    props: (p.props ?? []).map(prop),
    lights: (p.lights ?? []).map(light),
    tracks: (p.tracks ?? []).map(track),
    spikes: spots(p.spikes),
    kegs: spots(p.kegs),
    rockfall: sized(p.rockfall),
    ice: carves(p.ice),
    vents: turned(p.vents),
    spears: turned(p.spears),
    lava: carves(p.lava),
    jets: (p.jets ?? []).map(([x, z, t, beat]) => [-x, z, -t, beat] as const),
    geysers: spots(p.geysers),
    slabs: spots(p.slabs),
    bog: carves(p.bog),
    ponds: carves(p.ponds),
    vines: spots(p.vines),
    snappers: spots(p.snappers),
    puffs: spots(p.puffs),
    dewcups: spots(p.dewcups),
    chasm: carves(p.chasm),
    rifts: turned(p.rifts),
    wells: spots(p.wells),
    candles: spots(p.candles),
    glooms: (p.glooms ?? []).map(gloom),
    ...(p.shadows && {
      shadows: p.shadows.map((h) => ({
        ...h,
        area: [-h.area[2], h.area[1], -h.area[0], h.area[3]] as const,
      })),
    }),
    camps: (p.camps ?? []).map(thing),
    packs: (p.packs ?? []).map(thing),
    chests: (p.chests ?? []).map(thing),
    keepsakes: (p.keepsakes ?? []).map(thing),
    traders: (p.traders ?? []).map(thing),
    cracks: (p.cracks ?? []).map(thing),
    ...(p.works && { works: mirroredWorks(p.works) }),
    ambushes: (p.ambushes ?? []).map((a) => ({ ...thing(a), bars: turned(a.bars), spawns: spots(a.spawns) })),
  };
}

export type Arms = Partial<Record<Side, Spot>>;

export const mirroredArms = ({ n, e, s, w }: Arms): Arms => ({
  ...(n && { n: flip(n) }),
  ...(s && { s: flip(s) }),
  ...(e && { w: flip(e) }),
  ...(w && { e: flip(w) }),
});
