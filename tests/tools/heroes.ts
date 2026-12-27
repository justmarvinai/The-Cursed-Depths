import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readyFor } from '../../src/app/readyHero.ts';
import { BASES } from '../../src/content/items/bases.ts';
import { Rng } from '../../src/shared/rng.ts';
import { rollItem } from '../../src/sim/items/roll.ts';
import { levelsOf, openLevel } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { deeper, type Leg, Traveller } from './journey.ts';
import { Style, type StyleName, TASTES } from './styles.ts';

/** HEROES=<folder> keeps the heroes of two versions apart. */
const FOLDER = process.env.HEROES ?? 'node_modules/.cache/cursed-heroes';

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
export function heroAt(
  name: StyleName,
  seed: number,
  layer: number,
  level: number,
  /** Looks over the shoulder of a hero who still has to walk there. */
  watch?: { enter(world: World): void; step(world: World): void; leave(world: World): void },
): RunState {
  const file = `${FOLDER}/${layer}.${level}-${name}-${seed}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const world = arrival(name, seed, layer, level);
  const style = new Style(name);
  const t = new Traveller(world, 0.6, seed, style);
  t.patience = 1500;
  watch?.enter(world);
  t.onStep = () => watch?.step(world);
  t.explore(
    ({ kind }) => kind === 'door' || kind === 'boss',
    (leg) => rest(t, world, style, leg),
  );
  watch?.leave(world);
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

/**
 * A quick stand-in: somebody who gets what a player has at this place, without walking there.
 * Good for a first look at a boss. The last word have the heroes who really walked.
 */
export function readyAt(name: StyleName, seed: number, layer: number): RunState {
  const world = newWorld(seed, layer, levelsOf(layer));
  const { gear } = world.player;
  const { weapon, family } = TASTES[name];
  for (const base of BASES.values()) {
    if (base.weapon !== weapon && !(base.slot === 'chest' && base.family === family)) continue;
    const item = rollItem(new Rng(seed, 9), world.loot.nextId++, 1, 'chest', {
      base: base.id,
      slot: base.slot,
      rarity: 'common',
    });
    gear.worn[base.slot === 'weapon' ? 'weapon' : 'chest'] = item;
  }
  readyFor(world, world.depth);
  new Style(name).look(world);
  const run = world.realm?.snapshot(world);
  if (!run) throw new Error('no realm');
  return run;
}

/** One hero walks through all levels of a layer, down to the last fire before the boss. */
export function walk({ name, seed, skill, layer, to = levelsOf(layer), enter, after, leave }: Walk): World {
  let world = arrival(name, seed, layer);
  for (;;) {
    const style = new Style(name);
    const t = new Traveller(world, skill, seed, style);
    t.patience = 1500;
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
