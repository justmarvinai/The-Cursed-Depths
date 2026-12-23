import { idleInput } from '../sim/core/input.ts';
import type { World } from '../sim/world.ts';
import { useUi } from '../ui/store.ts';
import { Bot } from './bot.ts';
import type { Game } from './game.ts';

/**
 * Lets automatic tests play without waiting for real time: `window.__cd`.
 * With `?manual` in the address the clock stands still until a test moves it.
 * With `?draw=4` the game runs in real time but shows a new picture only every 4 seconds.
 */
export interface TestApi {
  game: Game;
  ui: typeof useUi;
  /** Plays some seconds with a bot at the controls, then draws one picture. */
  play(seconds: number, options?: { fight?: boolean; until?: (world: World) => boolean }): void;
  /** The same without drawing. */
  bot: TestApi['play'];
  draw(): void;
  /** Goes to another room and waits until the hero stands in it. */
  visit(room: string): Promise<void>;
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
  let auto: 'off' | 'fight' | 'stand' = 'off';
  game.input.read = (out, x, z) => {
    if (auto === 'off') read(out, x, z);
    else Object.assign(out, auto === 'fight' ? bot.play(game.world) : { ...idleInput(), aimX: x, aimZ: z });
  };
  window.__cd = {
    game,
    ui: useUi,
    play(seconds, options = {}) {
      this.bot(seconds, options);
      game.view.render(1 / 60);
    },
    bot(seconds, options = {}) {
      auto = (options.fight ?? true) ? 'fight' : 'stand';
      const dt = 1 / 60;
      for (let t = 0; t < seconds; t += dt) {
        game.tick(dt);
        if (options.until?.(game.world)) break;
      }
      auto = 'off';
    },
    draw: () => game.view.render(1 / 60),
    async visit(room) {
      game.visit(room);
      while (game.world.template.id !== room) {
        await new Promise((done) => setTimeout(done, 20));
        if (game.manual) game.tick(1 / 60);
      }
      if (game.manual) this.bot(0.6, { fight: false });
    },
  };
}
