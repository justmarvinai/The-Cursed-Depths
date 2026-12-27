import { STAGE } from '../realm.ts';
import type { BaseId, Bonus, UniqueId } from './types.ts';

export interface UniqueDef {
  id: UniqueId;
  base: BaseId;
  layer: number;
  /** Always the same, on top of three random bonuses. The special effect itself is in `POWERS`. */
  fixed: readonly Bonus[];
}

export const UNIQUES: readonly UniqueDef[] = [
  {
    id: 'boots-of-the-wind',
    base: 'leather-boots',
    layer: STAGE.mine,
    fixed: [{ stat: 'moveSpeed', value: 0.15 }],
  },
  { id: 'ring-of-blood', base: 'ring', layer: STAGE.mine, fixed: [{ stat: 'critChance', value: 0.05 }] },
  {
    id: 'gloves-of-rage',
    base: 'chain-gloves',
    layer: STAGE.mine,
    fixed: [{ stat: 'attackSpeed', value: 0.15 }],
  },
  {
    id: 'helm-of-the-guardian',
    base: 'plate-helmet',
    layer: STAGE.mine,
    fixed: [{ stat: 'guard', value: 0.1 }],
  },
  { id: 'foremans-maul', base: 'hammer', layer: STAGE.mine, fixed: [{ stat: 'heavyDamage', value: 0.2 }] },
  { id: 'canarys-cage', base: 'charm', layer: STAGE.mine, fixed: [{ stat: 'dashCooldown', value: 0.08 }] },
  { id: 'miners-last-lamp', base: 'charm', layer: STAGE.mine, fixed: [{ stat: 'goldFound', value: 0.25 }] },
  {
    id: 'powdermans-trousers',
    base: 'chain-trousers',
    layer: STAGE.mine,
    fixed: [{ stat: 'finisherDamage', value: 0.12 }],
  },
  { id: 'wardens-vigil', base: 'spear', layer: STAGE.frost, fixed: [{ stat: 'heavyDamage', value: 0.2 }] },
  { id: 'winterheart', base: 'amulet', layer: STAGE.frost, fixed: [{ stat: 'resistFrost', value: 0.2 }] },
  {
    id: 'lunds-cleats',
    base: 'chain-boots',
    layer: STAGE.frost,
    fixed: [{ stat: 'moveSpeed', value: 0.08 }],
  },
  { id: 'pale-gloves', base: 'leather-gloves', layer: STAGE.frost, fixed: [{ stat: 'frost', value: 0.1 }] },
  {
    id: 'halvars-avalanche',
    base: 'greatsword',
    layer: STAGE.frost,
    fixed: [{ stat: 'finisherDamage', value: 0.15 }],
  },
  { id: 'ember-flask', base: 'charm', layer: STAGE.frost, fixed: [{ stat: 'potion', value: 0.2 }] },
  {
    id: 'silkwalkers',
    base: 'leather-trousers',
    layer: STAGE.frost,
    fixed: [{ stat: 'dashCooldown', value: 0.08 }],
  },
  { id: 'colossus-plate', base: 'plate-chest', layer: STAGE.frost, fixed: [{ stat: 'health', value: 20 }] },
  { id: 'frost-amulet', base: 'amulet', layer: STAGE.frost, fixed: [{ stat: 'frost', value: 0.12 }] },
  {
    id: 'blade-of-the-gale',
    base: 'longsword',
    layer: STAGE.frost,
    fixed: [{ stat: 'attackSpeed', value: 0.08 }],
  },
  {
    id: 'colossus-fists',
    base: 'plate-gloves',
    layer: STAGE.lava,
    fixed: [{ stat: 'heavyDamage', value: 0.2 }],
  },
  {
    id: 'salamander-hide',
    base: 'leather-chest',
    layer: STAGE.lava,
    fixed: [{ stat: 'resistFire', value: 0.2 }],
  },
  { id: 'ember-twins', base: 'daggers', layer: STAGE.lava, fixed: [{ stat: 'finisherDamage', value: 0.15 }] },
  {
    id: 'ashwalkers',
    base: 'chain-boots',
    layer: STAGE.lava,
    fixed: [{ stat: 'dashCooldown', value: 0.08 }],
  },
  {
    id: 'crown-of-cinders',
    base: 'chain-helmet',
    layer: STAGE.lava,
    fixed: [{ stat: 'critDamage', value: 0.15 }],
  },
  { id: 'smelters-ring', base: 'ring', layer: STAGE.lava, fixed: [{ stat: 'goldFound', value: 0.25 }] },
  { id: 'furnace-blade', base: 'greatsword', layer: STAGE.lava, fixed: [{ stat: 'fire', value: 0.1 }] },
  { id: 'slag-greaves', base: 'plate-trousers', layer: STAGE.lava, fixed: [{ stat: 'health', value: 20 }] },
  { id: 'heart-and-root', base: 'amulet', layer: STAGE.jungle, fixed: [{ stat: 'health', value: 25 }] },
  {
    id: 'mooncap-hood',
    base: 'leather-helmet',
    layer: STAGE.jungle,
    fixed: [{ stat: 'poison', value: 0.12 }],
  },
  {
    id: 'rootwalkers-boots',
    base: 'plate-boots',
    layer: STAGE.jungle,
    fixed: [{ stat: 'health', value: 25 }],
  },
  { id: 'whisper', base: 'shortsword', layer: STAGE.jungle, fixed: [{ stat: 'critChance', value: 0.05 }] },
  { id: 'thornmail', base: 'chain-chest', layer: STAGE.jungle, fixed: [{ stat: 'guard', value: 0.06 }] },
  { id: 'gardeners-ring', base: 'ring', layer: STAGE.jungle, fixed: [{ stat: 'potion', value: 0.2 }] },
  { id: 'spore-heart', base: 'charm', layer: STAGE.jungle, fixed: [{ stat: 'poison', value: 0.12 }] },
  {
    id: 'thunderhorn',
    base: 'twinhammers',
    layer: STAGE.jungle,
    fixed: [{ stat: 'heavyDamage', value: 0.2 }],
  },
  { id: 'shadow-blade', base: 'shortsword', layer: STAGE.tombs, fixed: [{ stat: 'shadow', value: 0.12 }] },
  {
    id: 'hollow-mantle',
    base: 'leather-chest',
    layer: STAGE.tombs,
    fixed: [{ stat: 'dashCooldown', value: 0.1 }],
  },
  { id: 'echo-ring', base: 'ring', layer: STAGE.tombs, fixed: [{ stat: 'attackSpeed', value: 0.06 }] },
  {
    id: 'gravebound-gauntlets',
    base: 'plate-gloves',
    layer: STAGE.tombs,
    fixed: [{ stat: 'finisherDamage', value: 0.15 }],
  },
  { id: 'lanternbearers-grace', base: 'charm', layer: STAGE.tombs, fixed: [{ stat: 'health', value: 25 }] },
  {
    id: 'gravediggers-pick',
    base: 'hammer',
    layer: STAGE.tombs,
    fixed: [{ stat: 'heavyDamage', value: 0.2 }],
  },
  { id: 'last-word', base: 'greatsword', layer: STAGE.tombs, fixed: [{ stat: 'heavyDamage', value: 0.2 }] },
];
export const uniqueOf = (id: UniqueId): UniqueDef => {
  const u = UNIQUES.find((q) => q.id === id);
  if (!u) throw new Error(`Unknown unique "${id}"`);
  return u;
};

/** Numbers of the special effects. */
export const POWERS = {
  /** The first hit after a dash. */
  wind: { damage: 0.25, lasts: 1.6 },
  /** Health for a critical hit, twice as much below half health. */
  blood: { heal: 2, below: 0.5 },
  /** Extra attack speed that an unbroken combo builds up. */
  rage: { most: 0.15, perHit: 0.03, lasts: 1.5 },
  /** One blow is held off completely, then the helm needs time. */
  guardian: { every: 20 },
  /** The heavy attack shakes the ground a second time. */
  maul: { delay: 0.38, radius: 1.35, damage: 0.6 },
  /** A dash at the last moment slows everything else down. */
  canary: { slow: 0.6 },
  /** Finishers leave a small charge that hurts only enemies. */
  powder: { fuse: 0.9, damage: 0.8 },
  /** Metres around the hero in which the map shows hidden things. */
  lamp: { reach: 40 },
  /** A row of ice in front of the heavy attack: where it begins, how it runs on and how hard it hits. */
  vigil: { count: 5, first: 2.1, step: 1.35, wait: 0.075, radius: 0.95, damage: 0.55 },
  /** The heart beats as soon as somebody comes close. Bosses only get cold. */
  heart: { every: 12, wakes: 3, radius: 4.5, boss: 2.5 },
  /** Whoever dies cold bursts. Damage is a share of the hero's normal hit. */
  pale: { wait: 0.14, radius: 2.6, damage: 0.9, chill: 1.4 },
  /** Against everybody who cannot defend themselves right now. */
  avalanche: { damage: 0.35 },
  /** Fire around the hero with every potion. */
  ember: { radius: 4.2 },
  /** Metres around a dash in which others get cold. */
  silk: { reach: 1.15, chill: 1.6 },
  /** Ice that takes its share of one blow, and the cold for whoever struck it. */
  colossus: { every: 15, holds: 0.5, chill: 1.6 },
  /** Cold from the hero builds up faster and stays longer. */
  amulet: { chill: 1.7, lasts: 2 },
  /**
   * A weaker sword, but every third blow sends a blade of wind through everybody in its way.
   * Metres, metres a second and half of its width.
   */
  gale: { edge: 0.82, every: 3, damage: 1.05, range: 9.5, speed: 15, half: 1.05 },
  /** A line of lava in front of the heavy attack. Damage is a share of a normal hit for every touch. */
  fists: { count: 5, first: 1.7, step: 1.3, radius: 0.85, lasts: 3, damage: 0.22 },
  /** Share of all health that burning ground gives back with every touch. */
  hide: { heal: 0.02 },
  /** Embers for each light blow, and what every one of them does when the last blow sets them off. */
  twins: { most: 6, lasts: 4, damage: 0.32, radius: 2.4 },
  /** Fire behind a dash. */
  ashwalkers: { gap: 0.9, radius: 0.75, lasts: 3, damage: 0.2 },
  /** Extra damage with no health left. In between it grows evenly. */
  crown: { most: 0.5 },
  /** After every coin. */
  smelter: { damage: 0.2, lasts: 8 },
  /**
   * The heavy attack waits while the button is held: from this share of the swing on, for so many seconds, until it
   * hits this many times as hard. It can be kept back a little longer.
   */
  furnace: { from: 0.86, time: 1.5, most: 3, keeps: 0.9 },
  /** Seconds of standing still until the crust is complete, seconds of walking until it is gone, and what it holds. */
  slag: { grows: 1.4, breaks: 0.7, holds: 0.35, still: 0.6 },
  /** Seconds that roots hold whoever a heavy blow has hit. */
  root: { holds: 1.8, boss: 0 },
  /** Share of all health for every poisoned enemy that dies. */
  mooncap: { heal: 0.03 },
  /**
   * Seconds without a blow until the hero fades, and how long that takes. The first blow out of the shadow does this
   * much more, and enemies see only this share as far.
   */
  whisper: { after: 1.6, fades: 0.5, damage: 1.2, sight: 0.55 },
  /** Damage to whoever strikes the hero, as a share of a normal hit. */
  thorns: { damage: 1.3, boss: 0.8 },
  /** Every so many enemies a flower grows. Share of all health, and seconds until it withers. */
  garden: { every: 9, heal: 0.14, lasts: 14, reach: 0.9 },
  /** Spores around the hero after a blow. Damage is a share of a normal hit for every touch. */
  spores: { every: 5, damage: 0.12, cloud: { radius: 2.7, lasts: 3.4 } },
  /** When the copies of the hammers fade. Metres, share of a normal hit, and how much it shakes. */
  thunder: { radius: 3.3, damage: 1.6, poise: 60 },
  /** A second blade below the first one. Damage is a share of a normal hit. */
  shadowBlade: { chance: 0.2, damage: 0.8 },
  /**
   * Metres of a teleport, and how many more it may take to find ground on the other side. Whoever stands in its way
   * takes a share of a normal hit and is marked.
   */
  hollow: { distance: 3.4, more: 1.8, reach: 0.75, damage: 0.5 },
  /** One blow in so many falls a second time: after how many seconds, and how hard. */
  echo: { every: 5, wait: 0.34, damage: 0.8, orbit: 5 },
  /** The dead who fight for the hero: how many, for how long, how fast, and how hard they strike. */
  gravebound: {
    most: 3,
    lasts: 6,
    rise: 0.45,
    sink: 0.5,
    sees: 9,
    speed: 5.6,
    reach: 1.15,
    windup: 0.3,
    time: 0.8,
    damage: 0.4,
  },
  /** Metres around the hero, seconds that everybody there needs, seconds in which the world holds its breath, and seconds of mercy. */
  grace: { radius: 4.5, dazed: 1.6, slow: 1.1, mercy: 1.8 },
  /** Extra damage for every group beaten, and how many of them count. */
  pick: { each: 0.012, most: 50 },
  /** Whoever has less than this share of their life left goes into the ground, and what that gives back. */
  lastWord: { below: 0.34, heals: 4 },
} as const;
