import { lazy, Suspense, useEffect, useState } from 'react';
import type { Game } from '../app/game.ts';
import { levelName } from '../app/story.ts';
import { TEXT } from '../content/text/en.ts';
import { CampPanel } from './CampPanel.tsx';
import { Death } from './Death.tsx';
import { Ending } from './Ending.tsx';
import { ForgePanel } from './ForgePanel.tsx';
import { HeroScreen } from './HeroScreen.tsx';
import { Hud } from './Hud.tsx';
import { MapScreen } from './MapScreen.tsx';
import { useMenuKeys } from './menuKeys.ts';
import { Nine } from './Nine.tsx';
import { Embers, Panel, Twig } from './Ornaments.tsx';
import { QuestLog } from './QuestLog.tsx';
import { Scene } from './Scene.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { Found } from './Story.tsx';
import { useUi } from './store.ts';
import { TitleMenu } from './TitleMenu.tsx';
import { TraderPanel } from './TraderPanel.tsx';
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

/** The dark between two places. */
function Passage() {
  const to = useUi((s) => s.descent);
  if (!to) return <div className={css.passage}>{TEXT.loading.room}</div>;
  return (
    <div className={`${css.passage} ${css.descent}`}>
      <small>{[TEXT.layers[to.layer], levelName(to.layer, to.level)].filter(Boolean).join(' · ')}</small>
      <h2>{TEXT.places[to.name]}</h2>
      <Twig />
      {to.words && <p>{to.words}</p>}
    </div>
  );
}

function Pause({ game }: { game: Game }) {
  const [reads, read] = useState(false);
  return reads ? (
    <Nine game={game} back={() => read(false)} />
  ) : (
    <PauseMenu game={game} read={() => read(true)} />
  );
}

function PauseMenu({ game, read }: { game: Game; read: () => void }) {
  const set = useUi((s) => s.set);
  const practice = useUi((s) => s.hud.place === '');
  const ref = useMenuKeys<HTMLElement>();
  return (
    <div className={`${css.screen} ${css.dusk}`}>
      <Embers />
      <Panel title={TEXT.paused} className={css.pause}>
        <nav className={css.menu} ref={ref}>
          <button type="button" className={css.button} onClick={() => game.resume()}>
            {TEXT.resume}
          </button>
          {!practice && (
            <button type="button" className={css.button} onClick={read}>
              {TEXT.nine.title}
            </button>
          )}
          {!practice && (
            <button type="button" className={css.button} onClick={() => game.toggleQuests()}>
              {TEXT.log.title}
            </button>
          )}
          <button type="button" className={css.button} onClick={() => set({ settingsOpen: true })}>
            {TEXT.settings}
          </button>
          {practice && (
            <button type="button" className={css.button} onClick={() => game.practice()}>
              {TEXT.restart}
            </button>
          )}
          <button type="button" className={css.button} onClick={() => game.toTitle()}>
            {TEXT.toTitle}
          </button>
        </nav>
        {!practice && <p className={css.savedNote}>{TEXT.saved}</p>}
      </Panel>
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

/** In one corner of every screen, so everybody who reports something can say which version they have played. */
function Version({ large }: { large: boolean }) {
  return <p className={`${css.version} ${large ? css.large : ''}`}>{TEXT.version(__VERSION__)}</p>;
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
      {(screen === 'playing' || screen === 'paused') && <Hud game={game} />}
      {(screen === 'opening' || screen === 'playing') && <Scene game={game} />}
      {screen === 'loading' && <Loading />}
      {screen === 'title' && !settingsOpen && <TitleMenu game={game} />}
      {screen === 'passage' && <Passage />}
      {screen === 'paused' && !settingsOpen && <Pause game={game} />}
      {screen === 'camp' && <CampPanel game={game} />}
      {screen === 'trader' && <TraderPanel game={game} />}
      {screen === 'forge' && <ForgePanel game={game} />}
      {screen === 'hero' && <HeroScreen game={game} />}
      {screen === 'map' && <MapScreen game={game} />}
      {screen === 'quests' && <QuestLog game={game} />}
      {screen === 'found' && <Found game={game} />}
      {screen === 'ending' && <Ending game={game} />}
      {screen === 'dead' && <Death game={game} />}
      {screen === 'error' && <Failure />}
      {/* Nothing disturbs a scene. */}
      {screen !== 'opening' && screen !== 'ending' && <Version large={screen === 'title'} />}
      {settingsOpen && screen !== 'loading' && <SettingsPanel />}
      {DevMenu && devOpen && screen !== 'loading' && (
        <Suspense>
          <DevMenu game={game} />
        </Suspense>
      )}
    </>
  );
}
