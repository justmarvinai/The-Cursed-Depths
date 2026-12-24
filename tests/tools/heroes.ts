import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { openLayer } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { deeper, ROUTES, Traveller } from './journey.ts';
import { Style, type StyleName } from './styles.ts';

const FOLDER = 'node_modules/.cache/cursed-heroes';
/** The last fire before the boss of each layer. */
const LAST = ['camp-foreman', 'camp-warden', 'camp-hearth', 'camp-heart', 'camp-last'];

export const newWorld = (seed: number): World => {
  const { map, field } = openLayer(1);
  return new World(seed, map, field, newRun(seed, false, 'camp-adit', map.start[0], map.start[1]));
};

export const load = (run: RunState, seed = run.seed): World => {
  const { map, field } = openLayer(run.layer);
  return new World(seed, map, field, structuredClone({ ...run, seed }));
};

/** The first step into this layer: with everything that was found above. */
export function arrival(name: StyleName, seed: number, layer: number): World {
  if (layer === 1) return newWorld(seed);
  const world = load(heroAt(name, seed, layer - 1));
  const t = new Traveller(world, 0.6, seed, new Style(name));
  // How the boss above went does not matter here.
  world.cheats.godMode = true;
  const route = ROUTES[layer - 2];
  for (const goal of route.slice(route.indexOf(LAST[layer - 2]))) t.visit(goal, 1500);
  return deeper(world);
}

/** A hero as they arrive at the last fire of a layer. Walking there takes a while, so it is remembered. */
export function heroAt(name: StyleName, seed: number, layer: number, fresh = false): RunState {
  const file = `${FOLDER}/${layer}-${name}-${seed}.json`;
  if (!fresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const world = arrival(name, seed, layer);
  const style = new Style(name);
  const t = new Traveller(world, 0.6, seed, style);
  for (const goal of ROUTES[layer - 1]) {
    t.visit(goal, 1500);
    if (goal.startsWith('camp')) t.spend();
    if (world.player.gold > 150) style.shop(world);
    if (goal === LAST[layer - 1]) break;
  }
  const run = world.realm?.snapshot(world);
  if (!run) throw new Error('no realm');
  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(file, JSON.stringify(run));
  return run;
}
