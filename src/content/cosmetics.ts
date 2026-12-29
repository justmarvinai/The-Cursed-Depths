/** Things without any use. The trader is very proud of them. */
export const WEAR_SLOTS = ['hat', 'face', 'back'] as const;
export type WearSlot = (typeof WEAR_SLOTS)[number];

export const COSMETICS = [
  'partyHat',
  'cookHat',
  'henHat',
  'candleHat',
  'capHat',
  'pumpkinHat',
  'potHat',
  'fishHat',
  'noseGlasses',
  'redNose',
  'eyePatch',
  'magpieMask',
  'tinyWings',
  'keyBack',
  'moleBack',
  'shellBack',
] as const;
export type CosmeticId = (typeof COSMETICS)[number];

export interface CosmeticDef {
  slot: WearSlot;
  /** Gold. Nothing: nobody sells it. */
  price: number;
}

export const COSMETIC: Readonly<Record<CosmeticId, CosmeticDef>> = {
  partyHat: { slot: 'hat', price: 90 },
  cookHat: { slot: 'hat', price: 110 },
  henHat: { slot: 'hat', price: 260 },
  candleHat: { slot: 'hat', price: 180 },
  capHat: { slot: 'hat', price: 150 },
  pumpkinHat: { slot: 'hat', price: 220 },
  potHat: { slot: 'hat', price: 70 },
  fishHat: { slot: 'hat', price: 240 },
  noseGlasses: { slot: 'face', price: 120 },
  redNose: { slot: 'face', price: 60 },
  eyePatch: { slot: 'face', price: 80 },
  /** The thief leaves it behind when he is caught for the last time. */
  magpieMask: { slot: 'face', price: 0 },
  tinyWings: { slot: 'back', price: 280 },
  keyBack: { slot: 'back', price: 200 },
  moleBack: { slot: 'back', price: 320 },
  shellBack: { slot: 'back', price: 160 },
};
export const ON_SALE: readonly CosmeticId[] = COSMETICS.filter((c) => COSMETIC[c].price > 0);
export type Wears = Record<WearSlot, CosmeticId | null>;
export const noWears = (): Wears => ({ hat: null, face: null, back: null });
