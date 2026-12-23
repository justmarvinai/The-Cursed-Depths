import type { Upgrade } from '../../content/realm.ts';

/**
 * Everything about one game that has to be remembered. Plain data, so it can be saved as it is.
 * Marked spots of the map are known by their id.
 */
export interface RunState {
  seed: number;
  /** One life. */
  hard: boolean;
  /** Where the player stands, and the camp where they wake up. */
  x: number;
  z: number;
  camp: string;
  health: number;
  potions: number;
  gold: number;
  upgrades: Record<Upgrade, number>;
  time: number;
  kills: number;
  deaths: number;
  /** Counts up with every rest. New enemies come with it. */
  night: number;
  camps: string[];
  chests: string[];
  gates: string[];
  cracks: string[];
  keepsakes: string[];
  ambushes: string[];
  places: string[];
  /** Has seen the way down. */
  finished: boolean;
  /** Enemies that are gone until the next rest: how many of each pack still live. */
  packs: Record<string, number[]>;
  /** Explored squares, packed. */
  fog: string;
}

export const newRun = (seed: number, hard: boolean, camp: string, x: number, z: number): RunState => ({
  seed,
  hard,
  x,
  z,
  camp,
  health: 0,
  potions: 0,
  gold: 0,
  upgrades: { blade: 0, armour: 0 },
  time: 0,
  kills: 0,
  deaths: 0,
  night: 0,
  camps: [camp],
  chests: [],
  gates: [],
  cracks: [],
  keepsakes: [],
  ambushes: [],
  places: [],
  finished: false,
  packs: {},
  fog: '',
});
