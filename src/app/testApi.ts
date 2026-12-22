import { dirX, dirZ } from '../shared/math.ts';
import { idleInput, type PlayerInput } from '../sim/core/input.ts';
import type { World } from '../sim/world.ts';
import { useUi } from '../ui/store.ts';
import type { Game } from './game.ts';

/**
 * Lets automatic tests play without waiting for real time: `window.__cd`.
 * With `?manual` in the address the clock stands still until a test moves it.
 * With `?draw=4` the game runs in real time but shows a new picture only every 4 seconds.
 */
export interface TestApi {
  game: Game;
  ui: typeof useUi;
  /** Plays some seconds with a simple fighter at the controls, then draws one picture. */
  play(seconds: number, options?: { fight?: boolean; until?: (world: World) => boolean }): void;
  /** The same without drawing. */
  bot: TestApi['play'];
  draw(): void;
}

declare global {
  interface Window {
    __cd?: TestApi;
  }
}

/** A fighter that is good enough for tests and pictures. */
function fight(world: World, input: PlayerInput, tick: number): void {
  Object.assign(input, idleInput());
  const p = world.player;
  let best = 99;
  let target = null;
  for (const e of world.enemies) {
    if (e.state === 'dead' || e.state === 'spawn') continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < best) {
      best = d;
      target = e;
    }
  }
  if (!target) {
    input.aimX = p.x + dirX(p.facing);
    input.aimZ = p.z + dirZ(p.facing);
    input.moveX = -p.x * 0.4;
    input.moveZ = (1 - p.z) * 0.4;
    return;
  }
  input.aimX = target.x;
  input.aimZ = target.z;
  if (best > 1.8) {
    input.moveX = (target.x - p.x) / best;
    input.moveZ = (target.z - p.z) / best;
  } else if (tick % 170 === 0) input.heavy = true;
  else input.attack = tick % 6 === 0;
  if (target.state === 'windup' && target.t > target.def.attacks[0].windup * 0.55 && best < 2.6)
    input.dash = true;
}

export function installTestApi(game: Game, params: URLSearchParams): void {
  if (params.has('manual')) game.manual = true;
  game.drawEvery = Number(params.get('draw') ?? 0);
  let tick = 0;
  const input = idleInput();
  const read = game.input.read.bind(game.input);
  let auto = false;
  game.input.read = (out, x, z) => {
    if (!auto) read(out, x, z);
    else {
      fight(game.world, input, tick++);
      Object.assign(out, input);
    }
  };
  window.__cd = {
    game,
    ui: useUi,
    play(seconds, options = {}) {
      this.bot(seconds, options);
      game.view.render(1 / 60);
    },
    bot(seconds, options = {}) {
      auto = options.fight ?? true;
      const dt = 1 / 60;
      for (let t = 0; t < seconds; t += dt) {
        game.tick(dt);
        if (options.until?.(game.world)) break;
      }
      auto = false;
    },
    draw: () => game.view.render(1 / 60),
  };
}
