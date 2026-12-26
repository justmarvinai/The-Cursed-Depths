/** What can grow over the rock of a stage. */
export type GrowthKind = 'moss' | 'algae' | 'snow' | 'rime' | 'ash' | 'bone' | 'gravel' | 'ice';

interface GrowthLook {
  /** Which picture it uses. */
  surface: 'moss' | 'snow' | 'ash' | 'bone' | 'gravel' | 'lake';
  tint: readonly [number, number, number];
  rough: number;
}

export const GROWTH: Readonly<Record<GrowthKind, GrowthLook>> = {
  moss: { surface: 'moss', tint: [1.5, 1.45, 1.1], rough: 0.97 },
  /** Slime where water stood. */
  algae: { surface: 'moss', tint: [0.75, 1.15, 0.9], rough: 0.5 },
  snow: { surface: 'snow', tint: [0.9, 0.95, 1], rough: 0.85 },
  /** The first frost: thinner and greyer. */
  rime: { surface: 'snow', tint: [0.62, 0.72, 0.82], rough: 0.7 },
  ash: { surface: 'ash', tint: [1.1, 1, 0.95], rough: 0.98 },
  bone: { surface: 'bone', tint: [1, 0.97, 0.95], rough: 0.97 },
  gravel: { surface: 'gravel', tint: [1.2, 1.1, 1], rough: 0.95 },
  ice: { surface: 'lake', tint: [1.4, 1.5, 1.6], rough: 0.12 },
};
