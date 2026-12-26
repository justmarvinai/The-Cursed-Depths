import type { Skin } from '../../../content/works/types.ts';

type Tone = readonly [number, number, number];

/** What the grey stone, the wood and the iron of the machines look like in each stage. */
export interface SkinLook {
  stone: Tone;
  wood: Tone;
  iron: Tone;
  /** Signs that are switched on. */
  glow: Tone;
  /** Deep water: its colour, and how clear it is. */
  water: Tone;
  clear: number;
}

export const SKIN_LOOK: Readonly<Record<Skin, SkinLook>> = {
  mine: {
    stone: [0.82, 0.72, 0.62],
    wood: [1, 0.94, 0.86],
    iron: [1, 0.96, 0.9],
    glow: [2.6, 1.5, 0.5],
    water: [0.02, 0.055, 0.05],
    clear: 0.5,
  },
  wild: {
    stone: [0.62, 0.72, 0.54],
    wood: [0.78, 0.86, 0.62],
    iron: [0.8, 0.88, 0.72],
    glow: [0.5, 2.6, 1.5],
    water: [0.012, 0.06, 0.04],
    clear: 0.6,
  },
  frost: {
    stone: [0.72, 0.88, 1.1],
    wood: [0.82, 0.92, 1.05],
    iron: [0.86, 0.95, 1.1],
    glow: [0.6, 1.8, 3],
    water: [0.01, 0.05, 0.1],
    clear: 0.75,
  },
  lava: {
    stone: [0.46, 0.38, 0.37],
    wood: [0.6, 0.46, 0.4],
    iron: [0.82, 0.66, 0.6],
    glow: [3, 1, 0.24],
    water: [0.05, 0.02, 0.01],
    clear: 0.4,
  },
  tomb: {
    stone: [0.92, 0.86, 0.98],
    wood: [0.72, 0.66, 0.78],
    iron: [0.86, 0.82, 0.98],
    glow: [1.5, 0.9, 3],
    water: [0.022, 0.014, 0.06],
    clear: 0.45,
  },
};
