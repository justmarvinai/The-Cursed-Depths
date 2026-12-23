import type { Game } from '../app/game.ts';
import { KEEPSAKE } from '../content/realm.ts';
import { TEXT } from '../content/text/en.ts';
import { Result } from './Death.tsx';
import { clock } from './format.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Embers, Twig } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import css from './world.module.css';

/** A keepsake and what it tells about its owner, or the seal that a boss guarded. */
export function Found({ game }: { game: Game }) {
  const found = useUi((s) => s.found);
  const key = useUi((s) => s.settings.keys.interact);
  const ref = useMenuKeys<HTMLDivElement>();
  const seal = found && TEXT.graveSeals[found.id];
  const words = seal ?? (found && TEXT.keepsakes[found.id]);
  if (!found || !words) return null;
  return (
    <div className={`${ui.screen} ${css.found}`} ref={ref}>
      <div role="dialog" aria-label={words.name}>
        <h2>{words.name}</h2>
        <Twig />
        <p>{words.note}</p>
        <span>{seal ? seal.gain : TEXT.keepsakeGain(KEEPSAKE.health, found.count, found.all)}</span>
        <button type="button" className={ui.button} onClick={() => game.resume()}>
          {TEXT.use.keepsake} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </button>
      </div>
    </div>
  );
}

/** The end of a layer: a look down the shaft, and what it has cost to get here. */
export function Ending({ game }: { game: Game }) {
  const ref = useMenuKeys<HTMLElement>();
  const summary = useUi((s) => s.summary);
  const charLevel = useUi((s) => s.hud.charLevel);
  const { death } = TEXT;
  return (
    <div className={`${ui.screen} ${ui.dusk} ${ui.death} ${css.ending}`}>
      <Embers />
      <h2>{TEXT.ending.title}</h2>
      <Twig />
      {TEXT.ending.lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      {summary?.mode === 'world' && (
        <div className={ui.results}>
          <Result value={clock(summary.time)} label={death.time} />
          <Result value={summary.kills} label={death.kills} />
          <Result value={summary.deaths} label={death.deaths} />
          <Result value={charLevel} label={TEXT.ending.charLevel} />
        </div>
      )}
      <p className={css.more}>{TEXT.ending.more}</p>
      <nav className={ui.deathButtons} ref={ref}>
        <button type="button" className={`${ui.button} ${ui.hot}`} onClick={() => game.resume()}>
          {TEXT.ending.explore}
        </button>
        <button type="button" className={ui.button} onClick={() => game.toTitle()}>
          {TEXT.toTitle}
        </button>
      </nav>
    </div>
  );
}
