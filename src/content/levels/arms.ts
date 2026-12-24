import type { Spot } from '../map.ts';

export type Side = 'n' | 'e' | 's' | 'w';
export const SIDES = ['n', 'e', 's', 'w'] as const;
export const OPPOSITE = { n: 's', e: 'w', s: 'n', w: 'e' } as const;

/** Where a tunnel from a neighbour has to begin, so that it surely meets the cave. Counted from the middle. */
const REACH = { x: 26, z: 18 } as const;

/** The spot at this side where the neighbour's tunnel comes in. */
export const mouthOf = (side: Side, at: number): Spot =>
  side === 'n'
    ? [at, -REACH.z]
    : side === 's'
      ? [at, REACH.z]
      : side === 'e'
        ? [REACH.x, at]
        : [-REACH.x, at];

/**
 * Where the handmade places can be entered. A number is the position along that side. The hall of the
 * Foreman bends right behind its entrance, so it names the exact spot.
 */
export const ARMS: Readonly<Record<string, Partial<Record<Side, number | Spot>>>> = {
  'old-adit': { e: 1, s: -14 },
  'rail-hub': { w: 1, e: -4, s: 2.2 },
  'powder-store': { w: -4, s: 4.2 },
  'spike-gallery': { w: 3.2, n: 4.2, s: 8.2 },
  'cart-crossing': { e: 4.2, w: -3.8, s: 6, n: 2.2 },
  'fallen-hall': { e: -3.8, s: 4.5, n: -14 },
  'drowned-quarters': { e: 0.3, n: 4.5 },
  'deep-shaft': { e: 2.1, w: 0.2, n: 6 },
  'crystal-vein': { w: 4, n: 8.2, e: [23, -13] },
  'foreman-hall': { w: [-35.5, -12.2] },

  'frost-landing': { w: 2.2, n: 6.2 },
  'icicle-gallery': { e: 2.2, w: -2.8, n: -5.8 },
  'mirror-lake': { w: -13.8, s: 6.2 },
  'lost-expedition': { e: -13.8, w: 2.5, s: -5.8 },
  'glass-tunnels': { e: -2.8, w: 3.3, n: 10.2 },
  'white-web': { e: 3.3, n: -5 },
  'frozen-shift': { e: 2.5, w: -4.8, s: 10.2, n: -3.8 },
  'breathing-hall': { e: -4.8, s: -5 },
  'blue-quarry': { s: -3.8, w: -12 },
  'warden-lake': { e: -12 },

  'scorched-stair': { e: 2.2, s: -7.8 },
  'basalt-organ': { w: 2.2, e: -3, s: 4.2 },
  'ember-river': { e: -13.8, w: 3, n: 4.2 },
  'old-foundry': { e: 3, n: -7.8 },
  'smoking-mouths': { e: 1.2, w: -3, s: -5.8 },
  'ash-fields': { e: 4.2, w: -13.8, n: -5.8 },
  'cinder-chapel': { w: 1.2, s: 5.2 },
  'broken-causeway': { w: 4.2, s: -3.8, n: 5.2 },
  'slag-works': { n: -3.8, w: -12 },
  'burning-lake': { e: -12 },

  'green-gate': { e: 14.5, n: 2.2 },
  'fern-hollow': { e: -1.5, s: 2.2, n: -5.8 },
  'mirror-ponds': { w: -1.5, s: -3.8, n: 6.8 },
  'hollow-tree': { w: 14.5, n: -3.8 },
  'mushroom-halls': { e: 2.2, s: -5.8 },
  'snare-garden': { e: -3.8, w: 2.2, s: 6.8 },
  'hanging-gardens': { e: 0.2, w: -3.8 },
  'green-mire': { w: 0.2, s: 4.2 },
  'thorn-court': { w: 8.5, n: 4.2 },
  heartwood: { e: 8.2 },

  'broken-door': { w: 3.2, n: 0.2 },
  'hall-of-names': { w: -1.5, s: 0.2, n: 4.2 },
  'first-watch': { e: -1.5, s: -3.8, n: 6.2 },
  'candle-gallery': { e: 3.2, n: -3.8 },
  'hanging-shift': { e: 2.2, s: 6.2 },
  ossuary: { e: -3.8, w: 2.2, s: 4.2 },
  'house-of-echoes': { e: 2.5, w: -3.8 },
  'bottomless-nave': { w: 2.5, s: 0.2 },
  'nine-graves': { w: 8, n: 0.2 },
  'last-acre': { e: 8 },
  'burial-chamber': { e: 8 },
};
