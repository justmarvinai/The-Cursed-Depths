import type { SaveStorage } from '../platform/storage.ts';
import { eraseRun, loadRun, saveRun } from '../save/run.ts';
import type { RunState } from '../sim/realm/state.ts';
import type { World } from '../sim/world.ts';

/** Seconds between two automatic saves, and after something important has happened. */
const PAUSE = 20;
const SOON = 0.8;

/** Decides when the game is written down. */
export class Saver {
  private readonly storage: SaveStorage;
  private left = PAUSE;

  constructor(storage: SaveStorage) {
    this.storage = storage;
  }

  load(): RunState | null {
    return loadRun(this.storage);
  }

  tick(world: World, dt: number): void {
    this.left -= dt;
    if (this.left <= 0) this.now(world);
  }

  /** A game that has not begun inside the mine yet. */
  write(run: RunState): void {
    saveRun(this.storage, run);
  }

  /** Something happened that must not be lost. */
  soon(): void {
    this.left = Math.min(this.left, SOON);
  }

  now(world: World): void {
    this.left = PAUSE;
    if (world.realm && world.player.state !== 'dead') saveRun(this.storage, world.realm.snapshot(world));
  }

  /** After a death the game goes on at the last fire, even if the page is closed now. */
  fallen(world: World): void {
    this.left = PAUSE;
    if (world.realm) saveRun(this.storage, world.realm.afterlife(world));
  }

  erase(): void {
    eraseRun(this.storage);
  }
}
