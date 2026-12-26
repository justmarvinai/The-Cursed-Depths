import { idleInput } from '../sim/core/input.ts';
import { STEP, type World } from '../sim/world.ts';
import { useUi } from '../ui/store.ts';
import { Bot } from './bot.ts';
import type { Game } from './game.ts';
import { Guide } from './guide.ts';

/**
 * Lets automatic tests play without waiting for real time: `window.__cd`.
 * With `?manual` in the address the clock stands still until a test moves it.
 * With `?draw=4` the game runs in real time but shows a new picture only every 4 seconds.
 */
export interface TestApi {
  game: Game;
  ui: typeof useUi;
  /** Plays some seconds with a bot at the controls, then draws one picture. `guide`: it follows the way of the level. */
  play(
    seconds: number,
    options?: { fight?: boolean; guide?: boolean; until?: (world: World) => boolean },
  ): void;
  /** The same without drawing. */
  bot: TestApi['play'];
  draw(): void;
  /** Goes to another practice room and waits until the hero stands in it. */
  visit(room: string): Promise<void>;
  /** Goes to a point of the open world and waits until everything around it is built. */
  go(x: number, z: number): Promise<void>;
  /** Waits until the picture is back after a passage. */
  settle(): Promise<void>;
  /** Starts a new game in the open world and waits for it. */
  begin(hard?: boolean, seed?: number, layer?: number, level?: number): Promise<void>;
  /** Starts a new game in the village, or with the scene before it. */
  village(scene?: boolean, seed?: number): Promise<void>;
  /** Presses the key for using things. */
  use(): void;
}

declare global {
  interface Window {
    __cd?: TestApi;
  }
}

export function installTestApi(game: Game, params: URLSearchParams): void {
  if (params.has('manual')) game.manual = true;
  game.drawEvery = Number(params.get('draw') ?? 0);
  const bot = new Bot(0.85);
  const read = game.input.read.bind(game.input);
  let auto: 'off' | 'fight' | 'stand' | 'use' | 'guide' = 'off';
  let guide: { world: World; it: Guide; x: number; z: number } | null = null;
  const guided = (world: World) => {
    if (guide?.world !== world) guide = { world, it: new Guide(world), x: 0, z: 0 };
    return guide.it.think(world, STEP);
  };
  game.input.read = (out, x, z) => {
    if (auto === 'off') read(out, x, z);
    else if (auto === 'use') {
      Object.assign(out, idleInput(), { aimX: x, aimZ: z, interact: true });
      auto = 'stand';
    } else if (auto === 'guide') Object.assign(out, guided(game.world));
    else Object.assign(out, auto === 'fight' ? bot.play(game.world) : { ...idleInput(), aimX: x, aimZ: z });
  };
  window.__cd = {
    game,
    ui: useUi,
    play(seconds, options = {}) {
      this.bot(seconds, options);
      game.draw(1 / 60);
    },
    bot(seconds, options = {}) {
      auto = options.guide ? 'guide' : (options.fight ?? true) ? 'fight' : 'stand';
      const { world } = game;
      if (options.guide) {
        const { x, z } = world.player;
        // On with the same way, or from wherever somebody has put the hero.
        if (guide?.world === world && Math.hypot(guide.x - x, guide.z - z) < 3) guide.it.resume();
        else {
          const it = new Guide(world);
          it.join(world);
          guide = { world, it, x, z };
        }
      }
      const dt = 1 / 60;
      for (let t = 0; t < seconds; t += dt) {
        game.tick(dt);
        if (options.until?.(game.world)) break;
      }
      auto = 'off';
      if (options.guide && guide) [guide.x, guide.z] = [world.player.x, world.player.z];
    },
    draw: () => game.draw(1 / 60),
    async settle() {
      // Real time passes here, because the workers build in real time.
      while (game.travelling || game.view.fade < 0.99) {
        await new Promise((done) => setTimeout(done, 16));
        if (game.manual) game.tick(1 / 30);
        if (useUi.getState().screen === 'error') throw new Error(useUi.getState().error);
        if (useUi.getState().screen === 'dead') return;
      }
    },
    async visit(room) {
      game.visit(room);
      await this.settle();
      if (game.manual) this.bot(0.6, { fight: false });
    },
    async go(x, z) {
      game.teleport(x, z);
      await this.settle();
      if (game.manual) this.bot(0.3, { fight: false });
    },
    async begin(hard = false, seed = 7, layer = 1, level = 1) {
      game.newGame(hard, seed, 'mine', { layer, level });
      await this.settle();
    },
    async village(scene = false, seed = 7) {
      game.newGame(false, seed, scene ? 'opening' : 'village');
      while (game.travelling) {
        await new Promise((done) => setTimeout(done, 16));
        if (game.manual) game.tick(1 / 30);
      }
      if (!scene) await this.settle();
    },
    use() {
      auto = 'use';
      for (let i = 0; i < 3; i++) game.tick(1 / 60);
      auto = 'off';
    },
  };
}
