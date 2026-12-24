import { FROST_CAVERNS } from '../../content/caverns/frostCaverns.ts';
import { LAVA_CHAMBERS } from '../../content/chambers/lavaChambers.ts';
import { ENCHANTED_JUNGLE } from '../../content/jungle/enchantedJungle.ts';
import type { GameMap, Realm } from '../../content/map.ts';
import { OLD_MINE } from '../../content/mine/oldMine.ts';
import { ORIGIN_OF_THE_CURSE } from '../../content/origin/originOfTheCurse.ts';
import { buildLayer, type LayerPlan } from '../../content/world/compose.ts';
import { RoomField } from '../room/field.ts';
import { addBarriers } from './realm.ts';
import type { RunState } from './state.ts';

/** From top to bottom. */
export const PLANS: readonly LayerPlan[] = [
  OLD_MINE,
  FROST_CAVERNS,
  LAVA_CHAMBERS,
  ENCHANTED_JUNGLE,
  ORIGIN_OF_THE_CURSE,
];

/** One layer, ready to play: map, collision and doors. */
export interface Layer {
  layer: number;
  map: GameMap;
  field: RoomField;
  realm: Realm;
}

/** Digs out one layer. This takes a moment, so whoever needs it more often keeps it. */
export function openLayer(layer: number): Layer {
  const plan = PLANS[layer - 1];
  if (!plan) throw new Error(`There is no layer ${layer}`);
  const { map, field } = buildLayer(plan, (m) => new RoomField(m));
  if (!map.realm) throw new Error(`Layer ${layer} is empty`);
  addBarriers(field, map.realm);
  return { layer, map, field, realm: map.realm };
}

/** Which layer a fire burns in. */
export function layerOfCamp(camp: string): number {
  const i = PLANS.findIndex((p) => p.plans.some((place) => place.camps?.some((c) => c.id === camp)));
  return i < 0 ? 1 : i + 1;
}

/** The deepest layer a game has seen. The explored squares are kept under the name of each map. */
export function deepestLayer(run: Pick<RunState, 'layer' | 'fogs'>): number {
  return Math.max(run.layer, ...PLANS.filter((p) => p.id in run.fogs).map((p) => p.layer));
}

/** Where a layer begins, without digging it out first. */
export function startOf(layer: number): { camp: string; x: number; z: number } {
  const plan = PLANS[layer - 1];
  const camp = plan?.plans.flatMap((p) => p.camps ?? [])[0];
  if (!plan || !camp) throw new Error(`There is no layer ${layer}`);
  return { camp: camp.id, x: plan.start[0], z: plan.start[1] };
}

/** All fires from top to bottom, with their layer. */
export const ALL_CAMPS: readonly { id: string; layer: number }[] = PLANS.flatMap((p) =>
  p.plans.flatMap((place) => (place.camps ?? []).map((c) => ({ id: c.id, layer: p.layer }))),
);
