import { FROST_CAVERNS } from '../../content/caverns/frostCaverns.ts';
import { LAVA_CHAMBERS } from '../../content/chambers/lavaChambers.ts';
import { planCourse } from '../../content/courses/course.ts';
import { ENCHANTED_JUNGLE } from '../../content/jungle/enchantedJungle.ts';
import { prowlers } from '../../content/levels/crowd.ts';
import { planLevel, planPlace } from '../../content/levels/level.ts';
import { crowds } from '../../content/levels/settle.ts';
import { reachable } from '../../content/levels/site.ts';
import type { CampSpot, GameMap, Realm, Spot } from '../../content/map.ts';
import { OLD_MINE } from '../../content/mine/oldMine.ts';
import { FORGOTTEN_TOMBS } from '../../content/origin/forgottenTombs.ts';
import { ORIGIN_OF_THE_CURSE } from '../../content/origin/originOfTheCurse.ts';
import { GATE, STAGE } from '../../content/realm.ts';
import { turnOf } from '../../content/turns.ts';
import { parkCarts, seedOf } from '../../content/world/carts.ts';
import { finish, type LayerPlan, type LevelPlan, raise } from '../../content/world/compose.ts';
import { doorFireOf, placeDoorFire } from '../../content/world/doorFire.ts';
import { placeSmithy } from '../../content/world/smithy.ts';
import { sprout } from '../../content/world/sprouts.ts';
import { Rng } from '../../shared/rng.ts';
import { RoomField } from '../room/field.ts';
import { passable } from './passable.ts';
import { addBarriers } from './realm.ts';
import type { RunState } from './state.ts';

/** From top to bottom. */
export const PLANS: readonly LayerPlan[] = [
  OLD_MINE,
  ENCHANTED_JUNGLE,
  FROST_CAVERNS,
  LAVA_CHAMBERS,
  FORGOTTEN_TOMBS,
  ORIGIN_OF_THE_CURSE,
];

/** One level, ready to play: map, collision and doors. */
export interface Level {
  layer: number;
  level: number;
  map: GameMap;
  field: RoomField;
  realm: Realm;
  /** Middle of the handmade place around which the level was dug. */
  middle: Spot;
}

const TRIES = 40;

function* build(plan: LevelPlan): Generator<void, Level | null> {
  const made = yield* raise(plan, (m) => new RoomField(m));
  const { layer, level, home, cells } = plan;
  const cell = cells.find((c) => c.id === home.id);
  if (!made || !cell) return null;
  const { field, map } = made;
  const { realm } = map;
  if (!realm) return null;
  addBarriers(field, realm);
  // Nobody ever gets behind these bars, on foot or in the air. Only carts fit under them.
  map.tracks.forEach(({ dens }, track) => {
    dens?.forEach((den, side) => {
      if (!den) return;
      const id = `den-${track}.${side}`;
      field.addBarrier(id, { ...den, w: GATE.w, d: GATE.d });
      field.setClosed(id, true);
    });
  });
  yield;
  if (!passable(field, realm, map)) return null;
  yield;
  // Between bridges and traps nobody needs carts, and nobody who waits around the corner.
  const calmOnes = plan.course !== undefined;
  // Only now, or a cart could throw away a level that old saved games know.
  const carts = calmOnes ? [] : parkCarts(map, realm, field, () => passable(field, realm, map));
  yield;
  const lit = (camp: CampSpot): Realm => ({ ...realm, camps: [...realm.camps, camp] });
  const parked = { ...map, props: [...map.props, ...carts] };
  const last = placeDoorFire(parked, realm, field, doorFireOf(layer, level), (camp) =>
    passable(field, lit(camp), map),
  );
  yield;
  const warm = last ? lit(last.camp) : realm;
  const heated = { ...parked, props: last ? [...parked.props, last.prop] : parked.props };
  // Where a stage begins, Runa has built her anvil. The first one she only reaches together with the hero.
  const forges = level === 1 && layer > STAGE.mine && layer <= STAGE.tombs;
  const can = forges ? reachable(field, map.bounds, map.start, [], []) : null;
  const smithy =
    can && placeSmithy(heated, warm, field, `forge-${layer}`, can, () => passable(field, warm, map));
  yield;
  const calm = smithy ? { ...warm, forges: [smithy.forge] } : warm;
  const furnished = smithy
    ? { ...heated, props: [...heated.props, ...smithy.props], lights: [...heated.lights, ...smithy.lights] }
    : heated;
  // Single places are only built for scenes. Nobody disturbs them.
  const late =
    (realm.door || realm.back) && !calmOnes
      ? prowlers(
          { map: furnished, realm: calm, field },
          crowds(PLANS[layer - 1], level),
          new Rng(seedOf(realm), 47),
          level,
          `${layer}.${level}`,
        )
      : [];
  const whole = { ...calm, packs: [...calm.packs, ...late] };
  yield;
  const turn = plan.whole ? turnOf(layer, level) : null;
  const grown =
    turn && map.growth ? sprout(furnished, whole, field, cells, turn, map.growth, seedOf(realm)) : null;
  return {
    ...{ layer, level, field, realm: whole },
    map: {
      ...{ ...furnished, realm: whole },
      ...(grown && {
        props: [...furnished.props, ...grown.props],
        lights: [...furnished.lights, ...grown.lights],
      }),
    },
    middle: [cell.x, cell.z],
  };
}

/**
 * Digs out one level of one game. This takes a moment, so whoever needs it more often keeps it.
 * The same seed always gives the same caves.
 */
export const openLevel = (seed: number, layer: number, level: number): Level =>
  finish(digging(seed, layer, level));

/** The same in small steps, so somebody can play on in the meantime. */
export function* digging(seed: number, layer: number, level: number): Generator<void, Level> {
  const plan = PLANS[layer - 1];
  if (!plan) throw new Error(`There is no layer ${layer}`);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const course = plan.courses?.[level];
    const drawn = course
      ? planCourse(plan, course, level, seed, attempt)
      : planLevel(plan, level, seed, attempt);
    const made = drawn && (yield* build(drawn));
    if (made) return made;
  }
  throw new Error(`Level ${level} of layer ${layer} cannot be built for ${seed}`);
}

/** One handmade place without its surroundings, for scenes. */
export function openPlace(layer: number, level: number): Level {
  const made = finish(build(planPlace(PLANS[layer - 1], level)));
  if (!made) throw new Error(`Place ${level} of layer ${layer} cannot be built`);
  return made;
}

/** How many levels a layer has. */
export const levelsOf = (layer: number): number => PLANS[layer - 1]?.plans.length ?? 0;

export interface Depth {
  layer: number;
  level: number;
}

/** Which level a fire burns in. Those of the random caves carry it in their name. */
export function depthOfCamp(camp: string): Depth {
  const dug = /^fire-(\d+)\.(\d+)(-door|-mid)?$/.exec(camp);
  if (dug) return { layer: Number(dug[1]), level: Number(dug[2]) };
  for (const { layer, plans } of PLANS) {
    const at = plans.findIndex((p) => p.camps?.some((c) => c.id === camp));
    if (at >= 0) return { layer, level: at + 1 };
  }
  return { layer: 1, level: 1 };
}

/** Everything that somebody left behind in one layer. */
export const keepsakesOf = (layer: number): string[] =>
  PLANS[layer - 1]?.plans.flatMap((p) => (p.keepsakes ?? []).map((k) => k.id)) ?? [];

/** The place that gives a level its name. */
export const homeOf = ({ layer, level }: Depth): string => PLANS[layer - 1]?.plans[level - 1]?.id ?? '';

/** The deepest level a game has seen. The explored squares are kept under the name of each map. */
export function deepest(run: Pick<RunState, 'layer' | 'level' | 'fogs'>): Depth {
  let best: Depth = { layer: run.layer, level: run.level };
  for (const { id, layer, plans } of PLANS)
    for (let level = 1; level <= plans.length; level++)
      if (
        `${id}-${level}` in run.fogs &&
        (layer > best.layer || (layer === best.layer && level > best.level))
      )
        best = { layer, level };
  return best;
}
