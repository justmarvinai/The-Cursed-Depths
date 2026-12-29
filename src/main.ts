import './ui/base.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Game } from './app/game.ts';
import { TEXT } from './content/text/en.ts';
import { App } from './ui/App.tsx';
import { forgeArt } from './ui/art.tsx';
import { useUi } from './ui/store.ts';

const params = new URLSearchParams(location.search);

/** Pages for judging models, rooms and animation. They exist only in test builds. */
async function openWorkshop(): Promise<boolean> {
  if (!__DEV_TOOLS__) return false;
  if (params.has('view')) await import('./app/viewer.ts').then((m) => m.startViewer(params));
  else if (params.has('room')) await import('./app/viewer.ts').then((m) => m.startRoomViewer(params));
  else if (params.has('anim'))
    await import('./app/animationViewer.ts').then((m) => m.startAnimationViewer(params));
  else if (params.has('looks')) await import('./app/lookViewer.ts').then((m) => m.startLookViewer(params));
  else return false;
  return true;
}

function startGame(): void {
  forgeArt(document.documentElement);
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLElement;
  const screens = document.createElement('div');
  screens.id = 'screens';
  ui.append(screens);
  const game = new Game(canvas, ui);
  createRoot(screens).render(createElement(App, { game }));
  if (!document.createElement('canvas').getContext('webgl2')) {
    useUi.getState().set({ screen: 'error', error: TEXT.error.webgl });
    return;
  }
  if (__DEV_TOOLS__) void import('./app/testApi.ts').then((m) => m.installTestApi(game, params));
  game.load().catch((e) => game.fail(e));
}

void openWorkshop().then((opened) => {
  if (!opened) startGame();
});
