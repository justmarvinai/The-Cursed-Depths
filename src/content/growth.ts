import type { Growth } from './map.ts';

/** What can grow over the rock of a stage. */
export type GrowthKind = 'moss' | 'algae' | 'snow' | 'rime' | 'ash' | 'bone' | 'gravel' | 'ice';

interface GrowthLook {
  /** Which picture it uses. */
  surface: 'moss' | 'snow' | 'ash' | 'bone' | 'gravel' | 'lake';
  tint: readonly [number, number, number];
  rough: number;
  /** How the light and the air change where it covers everything. */
  air: { sky: number; ground: number; light: number; mist: number };
  /** What lies on top of posts, crates and stones. */
  lies?: 'moss' | 'snow';
  /** Specks of light wander through the air. */
  spores?: true;
  /** The air shimmers. */
  heat?: true;
  /** It leaves the ground alone: whoever sees ice down there expects to slip. */
  walls?: true;
}

/** The light of the stage where each of them comes from. */
const GREEN = { sky: 0x9ccb92, ground: 0x355f3e, light: 1.12, mist: 1.1 };
const COLD = { sky: 0x86b4dc, ground: 0x2f6488, light: 0.76, mist: 1.1 };
const WARM = { sky: 0xc68a64, ground: 0x8a3a14, light: 0.62, mist: 1.05 };
const DEAD = { sky: 0xa79bc4, ground: 0x3a3048, light: 0.64, mist: 0.95 };
const OLD = { sky: 0x6b7a9c, ground: 0x4c3826, light: 0.86, mist: 1 };

export const GROWTH: Readonly<Record<GrowthKind, GrowthLook>> = {
  moss: { surface: 'moss', tint: [1.5, 1.45, 1.1], rough: 0.97, air: GREEN, lies: 'moss', spores: true },
  /** Slime where water stood. */
  algae: { surface: 'moss', tint: [0.75, 1.15, 0.9], rough: 0.5, air: OLD, lies: 'moss' },
  snow: { surface: 'snow', tint: [0.9, 0.95, 1], rough: 0.85, air: COLD, lies: 'snow' },
  /** The first frost: thinner and greyer. */
  rime: { surface: 'snow', tint: [0.62, 0.72, 0.82], rough: 0.7, air: COLD, lies: 'snow' },
  ash: { surface: 'ash', tint: [1.1, 1, 0.95], rough: 0.98, air: WARM, heat: true },
  bone: { surface: 'bone', tint: [1, 0.97, 0.95], rough: 0.97, air: DEAD },
  gravel: { surface: 'gravel', tint: [1.2, 1.1, 1], rough: 0.95, air: OLD },
  ice: { surface: 'lake', tint: [0.75, 1.75, 2.6], rough: 0.1, air: COLD, lies: 'snow', walls: true },
};

/** How much of the ground is covered here. The same sum as in the shader of the ground. */
export function growthAt({ from, to, low, high }: Growth, x: number, z: number): number {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const t = ((x - from[0]) * dx + (z - from[1]) * dz) / Math.max(dx * dx + dz * dz, 1);
  return low + (high - low) * Math.min(1, Math.max(0, t));
}
