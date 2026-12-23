import { lazy, Suspense, useEffect, useMemo } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { Art } from './art.tsx';
import type { ArtName } from './forge/drawings.ts';
import { Hud } from './Hud.tsx';
import { Embers, Panel, Spear, Twig } from './Ornaments.tsx';
import shared from './ornaments.module.css';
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
    <div className={`${css.screen} ${css.dusk} ${css.loading}`}>
      <Embers />
      <Art name="crest" className={css.loadingCrest} />
      <h1>{TEXT.title}</h1>
      <div
        className={css.progress}
        role="progressbar"
        aria-valuenow={Math.round(progress * 100)}
        aria-label={step}
      >
        <div className={css.barFrame}>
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
      <button type="button" className={css.startArea} aria-label={TEXT.start} onClick={() => game.start()} />
      <header>
        <Spear />
        <h1>{TEXT.title}</h1>
        <Twig />
        <p className={css.tagline}>{TEXT.tagline}</p>
      </header>
      <footer>
        <p className={css.prompt}>
          <Art name="sign" />
          <span>{TEXT.start}</span>
        </p>
        <p className={css.titleRow}>
          <span>{TEXT.practice}</span>
          {best > 0 && (
            <span className={css.gold}>
              <Art name="skullGold" />
              {TEXT.bestWave(best)}
            </span>
          )}
        </p>
        <button type="button" className={css.button} onClick={() => set({ settingsOpen: true })}>
          {TEXT.settings}
        </button>
      </footer>
    </div>
  );
}

function Pause({ game }: { game: Game }) {
  const set = useUi((s) => s.set);
  return (
    <div className={`${css.screen} ${css.dusk}`}>
      <Embers />
      <Panel title={TEXT.paused} className={css.pause}>
        <nav className={css.menu}>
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
      </Panel>
    </div>
  );
}

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function Result({ icon, value, label }: { icon: ArtName; value: string | number; label: string }) {
  return (
    <div>
      <Art name={icon} />
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function Death({ game }: { game: Game }) {
  const summary = useUi((s) => s.summary);
  const line = useMemo(() => TEXT.death.lines[Math.floor(Math.random() * TEXT.death.lines.length)], []);
  if (!summary) return null;
  return (
    <div className={`${css.screen} ${css.dusk} ${css.death}`}>
      <Embers />
      <Art name="crest" className={css.deathCrest} />
      <h2>{TEXT.death.title}</h2>
      <Twig />
      <p>{line}</p>
      <div className={css.results}>
        <Result icon="waveGold" value={summary.wave} label={TEXT.death.wave} />
        <Result icon="skullGold" value={summary.kills} label={TEXT.death.kills} />
        <Result icon="timeGold" value={clock(summary.time)} label={TEXT.death.time} />
      </div>
      <div className={css.record}>{summary.best ? TEXT.death.best : ''}</div>
      <div className={css.deathButtons}>
        <button type="button" className={`${css.button} ${css.hot}`} onClick={() => game.start()}>
          {TEXT.death.again} <kbd className={shared.key}>{TEXT.death.againHint}</kbd>
        </button>
        <button type="button" className={css.button} onClick={() => game.toTitle()}>
          {TEXT.toTitle}
        </button>
      </div>
    </div>
  );
}

function Failure() {
  const error = useUi((s) => s.error);
  return (
    <div className={`${css.screen} ${css.dusk}`}>
      <Panel title={TEXT.error.title} className={css.error}>
        <p>{TEXT.error.text}</p>
        <pre>{error}</pre>
        <button type="button" className={css.button} onClick={() => location.reload()}>
          {TEXT.error.reload}
        </button>
      </Panel>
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
