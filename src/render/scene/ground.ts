import { fbm } from '../../shared/noise.ts';

/** Dry ground is slightly uneven. */
export const evenGround = (x: number, z: number): number => fbm(x * 0.35, 2.5, z * 0.35, 2) * 0.09;

let bed: ((x: number, z: number) => number) | null = null;

/** How deep the ground lies below the water, in the world that is on screen. */
export function setBed(sunken: ((x: number, z: number) => number) | null): void {
  bed = sunken;
}

/** The height of the ground on screen. Everything that stands on it asks here. */
export const groundHeight = (x: number, z: number): number => evenGround(x, z) - (bed ? bed(x, z) : 0);
