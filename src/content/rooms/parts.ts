import type { PropPlacement, RoomLight } from './types.ts';

/** The sealed gate in its timber frame. Every room has one: it is the way down. */
export const gateway = (x: number, z: number): PropPlacement[] => [
  { kind: 'gate', x, z: z - 0.45 },
  { kind: 'post', x: x - 2.05, z },
  { kind: 'post', x: x + 2.05, z },
  { kind: 'beam', x, y: 3.12, z, stretch: [1.32, 1.1, 1.1] },
  { kind: 'brace', x: x - 2.62, y: 2.5, z: z + 0.1 },
  { kind: 'brace', x: x + 2.62, y: 2.5, z: z + 0.1, turn: 180 },
];

/** Lanterns on both posts of a gateway. */
export const gateLamps = (x: number, z: number, strength = 1): RoomLight[] => [
  { kind: 'lantern', x: x - 2.05, y: 2.35, z: z + 0.35, strength, shadow: true },
  { kind: 'lantern', x: x + 2.05, y: 2.35, z: z + 0.35, strength },
];

/** Timber frame along a wall that faces the camera. */
export const support = (x: number, z: number, width = 4.2, turn = 0): PropPlacement[] => {
  const a = (turn * Math.PI) / 180;
  const dx = (Math.cos(a) * width) / 2;
  const dz = (-Math.sin(a) * width) / 2;
  return [
    { kind: 'post', x: x - dx, z: z - dz },
    { kind: 'post', x: x + dx, z: z + dz },
    { kind: 'beam', x, y: 2.94, z, turn, stretch: [(width + 0.35) * 0.3, 1, 1] },
  ];
};

/** Where rails leave the room: a frame with bars. `side` is -1 for the left wall. */
export const tunnel = (side: 1 | -1, z: number): PropPlacement[] => [
  { kind: 'post', x: side * 11.45, z: z - 2 },
  { kind: 'post', x: side * 11.45, z: z + 2 },
  { kind: 'beam', x: side * 11.45, y: 3.0, z, turn: 90, stretch: [1.18, 1, 1] },
  { kind: 'bars', x: side * 12.02, z: z + 0.05, turn: 90 },
];

export const tunnelLamp = (side: 1 | -1, z: number, strength = 0.9): RoomLight => ({
  kind: 'lantern',
  x: side * 11.1,
  y: 2.35,
  z,
  strength,
  shadow: true,
});
