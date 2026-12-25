import type { Carve, HollowSpot } from './map.ts';

/**
 * Rooms that nobody has marked. They are dug, but the rock in front of them is whole: they are neither to be
 * seen nor on the map. Only a little grit at the foot of the wall gives them away, and the hollow sound when a
 * blade meets the rock.
 */
export const HOLLOW = {
  /** Share of the levels that have one. */
  chance: 0.45,
  /** Half of the way in, its length, and how large the room is. */
  half: 1.35,
  deep: 2.5,
  room: [3.5, 4.1],
  /** So much rock has to be around it, or somebody would see it from the next cave. */
  rock: 1.1,
  /** Points of toughness, counted like those of everything else that breaks. One heavy blow is enough. */
  tough: 3,
  /** Seconds until the wall lies on the ground. */
  falls: 0.5,
  /** Metres beyond the reach of the blade that still sound hollow. */
  near: 1.2,
  /** Grit trickles while the hero is this close, every so many seconds. */
  tells: 10,
  trickle: [3.5, 7],
} as const;

/** The hidden room in which this spot lies. */
export const hollowAt = (rooms: readonly HollowSpot[], x: number, z: number): HollowSpot | undefined =>
  rooms.find(({ room }) => Math.hypot(x - room.x, z - room.z) < room.r + 0.4);

/** What is dug for it: the way in and the room. */
export function hollowCarve({ x, z, turn, room }: HollowSpot): Carve[] {
  const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
  return [
    {
      kind: 'path',
      half: HOLLOW.half,
      points: [
        [x + sin * 0.9, z + cos * 0.9],
        [room.x, room.z],
      ],
    },
    { kind: 'oval', x: room.x, z: room.z, w: room.r, d: room.r * 0.92 },
  ];
}
