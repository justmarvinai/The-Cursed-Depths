import { useMemo } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { Art } from './art.tsx';
import { clock } from './format.ts';
import { Embers, Twig } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import css from './ui.module.css';

export function Result({ value, label }: { value: string | number; label: string }) {
  return (
    <div>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

export function Death({ game }: { game: Game }) {
  const summary = useUi((s) => s.summary);
  const line = useMemo(() => TEXT.death.lines[Math.floor(Math.random() * TEXT.death.lines.length)], []);
  if (!summary) return null;
  const { death } = TEXT;
  const world = summary.mode === 'world';
  const note = world
    ? summary.hard
      ? death.final
      : death.lost(summary.lost)
    : summary.best
      ? death.best
      : '';
  return (
    <div className={`${css.screen} ${css.dusk} ${css.death}`}>
      <Embers />
      <Art name="crest" className={css.deathCrest} />
      <h2>{death.title}</h2>
      <Twig />
      <p>{line}</p>
      <div className={css.results}>
        {world ? (
          <Result value={summary.deaths} label={death.deaths} />
        ) : (
          <Result value={summary.wave} label={death.wave} />
        )}
        <Result value={summary.kills} label={death.kills} />
        <Result value={clock(summary.time)} label={death.time} />
      </div>
      <div className={css.record}>{note}</div>
      <div className={css.deathButtons}>
        <button type="button" className={`${css.button} ${css.hot}`} onClick={() => game.again()}>
          {world ? (summary.hard ? death.title2 : death.wake) : death.again}{' '}
          <kbd className={shared.key}>{death.againHint}</kbd>
        </button>
        {!(world && summary.hard) && (
          <button type="button" className={css.button} onClick={() => game.toTitle()}>
            {TEXT.toTitle}
          </button>
        )}
      </div>
    </div>
  );
}
