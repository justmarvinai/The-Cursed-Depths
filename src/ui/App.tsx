import { lazy, Suspense, useEffect, useMemo } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { Hud } from './Hud.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { useUi } from './store.ts';
import css from './ui.module.css';

const DevMenu = __DEV_TOOLS__
  ? lazy(() => import('./DevMenu.tsx').then((m) => ({ default: m.DevMenu })))
  : null;

function Loading() {
  const progress = useUi((s) => s.progress);
  const step = useUi((s) => s.step);
  return (
    <div className={`${css.screen} ${css.loading}`}>
      <h1>{TEXT.title}</h1>
      <div
        className={css.progress}
        role="progressbar"
        aria-valuenow={Math.round(progress * 100)}
        aria-label={step}
      >
        <div>
          <i style={{ transform: `scaleX(${progress})` }} />
        </div>
        {step}
      </div>
    </div>
  );
}

function Title({ game }: { game: Game }) {
  const best = useUi((s) => s.records.bestWave);
  const set = useUi((s) => s.set);
  return (
    <div className={`${css.screen} ${css.title}`}>
      <button
        type="button"
        className={css.plain}
        style={{ position: 'absolute', inset: 0 }}
        aria-label={TEXT.start}
        onClick={() => game.start()}
      />
      <header style={{ pointerEvents: 'none', position: 'relative' }}>
        <h1>
          The Cursed
          <br />
          Depths
        </h1>
        <p className={css.tagline}>{TEXT.tagline}</p>
      </header>
      <footer className={css.titleFoot} style={{ pointerEvents: 'none', position: 'relative' }}>
        <p className={css.start}>{TEXT.start}</p>
        <div className={css.titleRow}>
          <span>{TEXT.practice}</span>
          {best > 0 && <span>{TEXT.bestWave(best)}</span>}
          <button
            type="button"
            className={`${css.button} ${css.small}`}
            style={{ pointerEvents: 'auto' }}
            onClick={() => set({ settingsOpen: true })}
          >
            {TEXT.settings}
          </button>
        </div>
      </footer>
    </div>
  );
}

function Pause({ game }: { game: Game }) {
  const set = useUi((s) => s.set);
  return (
    <div className={`${css.screen} ${css.shade}`}>
      <nav className={css.menu}>
        <h2>{TEXT.paused}</h2>
        {/* biome-ignore lint/a11y/noAutofocus: the menu must work with the keyboard right away */}
        <button type="button" autoFocus className={css.button} onClick={() => game.resume()}>
          {TEXT.resume}
        </button>
        <button type="button" className={css.button} onClick={() => set({ settingsOpen: true })}>
          {TEXT.settings}
        </button>
        <button type="button" className={css.button} onClick={() => game.restart()}>
          {TEXT.restart}
        </button>
        <button type="button" className={css.button} onClick={() => game.toTitle()}>
          {TEXT.toTitle}
        </button>
      </nav>
    </div>
  );
}

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function Death({ game }: { game: Game }) {
  const summary = useUi((s) => s.summary);
  const line = useMemo(() => TEXT.death.lines[Math.floor(Math.random() * TEXT.death.lines.length)], []);
  if (!summary) return null;
  return (
    <div className={`${css.screen} ${css.death}`}>
      <h2>{TEXT.death.title}</h2>
      <p>{line}</p>
      <div className={css.results}>
        <div>
          <b>{summary.wave}</b>
          <span>{TEXT.death.wave}</span>
        </div>
        <div>
          <b>{summary.kills}</b>
          <span>{TEXT.death.kills}</span>
        </div>
        <div>
          <b>{clock(summary.time)}</b>
          <span>{TEXT.death.time}</span>
        </div>
      </div>
      <div className={css.record}>{summary.best ? TEXT.death.best : ''}</div>
      <div className={css.deathButtons}>
        <button type="button" className={css.button} onClick={() => game.start()}>
          {TEXT.death.again} <kbd className={css.key}>{TEXT.death.againHint}</kbd>
        </button>
        <button type="button" className={`${css.button} ${css.small}`} onClick={() => game.toTitle()}>
          {TEXT.toTitle}
        </button>
      </div>
    </div>
  );
}

function Failure() {
  const error = useUi((s) => s.error);
  return (
    <div className={`${css.screen} ${css.shade} ${css.error}`}>
      <section className={css.panel}>
        <h2>{TEXT.error.title}</h2>
        <p>{TEXT.error.text}</p>
        <pre>{error}</pre>
        <button type="button" className={css.button} onClick={() => location.reload()}>
          {TEXT.error.reload}
        </button>
      </section>
    </div>
  );
}

export function App({ game }: { game: Game }) {
  const screen = useUi((s) => s.screen);
  const settingsOpen = useUi((s) => s.settingsOpen);
  const devOpen = useUi((s) => s.devOpen);
  useEffect(() => {
    document.getElementById('ui')?.setAttribute('data-screen', screen);
  }, [screen]);
  return (
    <>
      {(screen === 'playing' || screen === 'paused') && <Hud />}
      {screen === 'loading' && <Loading />}
      {screen === 'title' && !settingsOpen && <Title game={game} />}
      {screen === 'paused' && !settingsOpen && <Pause game={game} />}
      {screen === 'dead' && <Death game={game} />}
      {screen === 'error' && <Failure />}
      {settingsOpen && screen !== 'loading' && <SettingsPanel />}
      {DevMenu && devOpen && screen !== 'loading' && (
        <Suspense>
          <DevMenu game={game} />
        </Suspense>
      )}
    </>
  );
}
