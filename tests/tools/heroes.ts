import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { levelsOf, openLevel } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { deeper, type Leg, Traveller } from './journey.ts';
import { Style, type StyleName } from './styles.ts';

const FOLDER = 'node_modules/.cache/cursed-heroes';

export const newWorld = (seed: number, layer = 1, level = 1): World => {
  const to = openLevel(seed, layer, level);
  return new World(seed, to.map, to.field, newRun(seed, false, to));
};

export const load = (run: RunState, seed = run.seed): World => {
  const { map, field } = openLevel(run.seed, run.layer, run.level);
  return new World(seed, map, field, structuredClone({ ...run, seed }));
};

/** A hero as they walk into a level: with everything that was found above. */
export function arrival(name: StyleName, seed: number, layer: number, level = 1): World {
  if (level > 1) return deeper(load(heroAt(name, seed, layer, level - 1)));
  if (layer === 1) return newWorld(seed);
  const world = load(heroAt(name, seed, layer - 1, levelsOf(layer - 1)));
  // How the boss above went does not matter here.
  world.cheats.godMode = true;
  world.cheats.oneHitKills = true;
  new Traveller(world, 0.6, seed, new Style(name)).explore();
  return deeper(world);
}

/** Spends what was found, as everybody does at a fire. */
export function rest(t: Traveller, world: World, style: Style, { goal }: Leg): void {
  if (goal.startsWith('camp')) t.spend();
  if (world.player.gold > 150) style.shop(world);
}

/**
 * A hero who has seen a whole level and stands in front of its door, or at the last fire before a boss.
 * Walking there takes a while, so it is remembered.
 */
export function heroAt(name: StyleName, seed: number, layer: number, level: number, fresh = false): RunState {
  const file = `${FOLDER}/${layer}.${level}-${name}-${seed}.json`;
  if (!fresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const world = arrival(name, seed, layer, level);
  const style = new Style(name);
  const t = new Traveller(world, 0.6, seed, style);
  t.explore(
    ({ kind }) => kind === 'door' || kind === 'boss',
    (leg) => rest(t, world, style, leg),
  );
  const run = world.realm?.snapshot(world);
  if (!run) throw new Error('no realm');
  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(file, JSON.stringify(run));
  return run;
}

export interface Walk {
  name: StyleName;
  seed: number;
  skill: number;
  layer: number;
  /** The last level that is walked. */
  to?: number;
  enter?: (world: World, traveller: Traveller) => void;
  after?: (leg: Leg, world: World, style: Style) => void;
  leave?: (world: World) => void;
}

/** One hero walks through all levels of a layer, down to the last fire before the boss. */
export function walk({ name, seed, skill, layer, to = levelsOf(layer), enter, after, leave }: Walk): World {
  let world = arrival(name, seed, layer);
  for (;;) {
    const style = new Style(name);
    const t = new Traveller(world, skill, seed, style);
    enter?.(world, t);
    t.explore(
      ({ kind }) => kind === 'boss',
      (leg) => {
        rest(t, world, style, leg);
        after?.(leg, world, style);
      },
    );
    leave?.(world);
    if ((world.realm?.level ?? to) >= to) return world;
    world = deeper(world);
  }
}
