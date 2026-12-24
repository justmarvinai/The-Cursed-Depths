/** One picture of the opening scene. */
export interface Shot {
  /** Seconds it stays. */
  time: number;
  /** Where the camera looks at the beginning and at the end. */
  from: readonly [number, number];
  to: readonly [number, number];
  zoom: readonly [number, number];
  /** Degrees above the ground from which the camera looks. */
  tilt: readonly [number, number];
  /** The hero walks into the picture. */
  walk?: boolean;
}

/** Seconds in which the picture goes dark before a cut, and comes back after it. */
export const CUT = 0.55;

/** The village, the graves, the mine, the hero. The lines are in the text file, in the same order. */
export const SHOTS: readonly Shot[] = [
  { time: 6.4, from: [-9.5, 6.6], to: [-6.2, 5.4], zoom: [0.98, 1.06], tilt: [40, 43] },
  { time: 7, from: [11.4, -3.2], to: [8.8, -3.3], zoom: [1.75, 1.6], tilt: [38, 41] },
  { time: 7.8, from: [0.9, -5.6], to: [0.2, -7.2], zoom: [1.35, 1.75], tilt: [40, 34] },
  { time: 5.6, from: [0.8, 13.6], to: [1.1, 16.6], zoom: [1.12, 1.02], tilt: [47, 55], walk: true },
];

/** Where the hero comes from, and how fast they walk, as a share of running. */
export const ARRIVAL = { z: 26.2, pace: 0.42 } as const;
