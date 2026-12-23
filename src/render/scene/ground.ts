import { fbm } from '../../shared/noise.ts';

/** The ground is slightly uneven. Everything that stands on it asks for the height here. */
export const groundHeight = (x: number, z: number): number => fbm(x * 0.35, 2.5, z * 0.35, 2) * 0.09;
