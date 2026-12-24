import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { ENDING_TEXT } from '../content/text/village.ts';
import { Result } from './Death.tsx';
import css from './ending.module.css';
import { clock } from './format.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Twig } from './Ornaments.tsx';
import { useUi } from './store.ts';
import ui from './ui.module.css';

/** The names of everybody and everything behind the game move past, while it is morning in Ashfold. */
function Roll({ done }: { done: () => void }) {
  const ref = useMenuKeys<HTMLDivElement>();
  const { credits } = TEXT;
  return (
    <div className={`${ui.screen} ${css.ending} ${css.roll}`} ref={ref}>
      <div
        className={css.names}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) done();
        }}
      >
        <h2>{TEXT.title}</h2>
        {credits.groups.map(({ head, lines }) => (
          <section key={head}>
            <h3>{head}</h3>
            {lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </section>
        ))}
        <p className={css.thanks}>{credits.thanks}</p>
      </div>
      <button type="button" className={`${ui.button} ${css.on}`} onClick={done}>
        {ENDING_TEXT.skip}
      </button>
    </div>
  );
}

/** What it has cost, and where to go from here. */
function Results({ game }: { game: Game }) {
  const ref = useMenuKeys<HTMLElement>();
  const summary = useUi((s) => s.summary);
  const charLevel = useUi((s) => s.hud.charLevel);
  const set = useUi((s) => s.set);
  const { death } = TEXT;
  return (
    <div className={`${ui.screen} ${css.ending}`}>
      <div className={css.words}>
        <h2>{ENDING_TEXT.title}</h2>
        <Twig />
        {ENDING_TEXT.lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
        {summary?.mode === 'world' && (
          <div className={ui.results}>
            <Result value={clock(summary.time)} label={death.time} />
            <Result value={summary.kills} label={death.kills} />
            <Result value={summary.deaths} label={death.deaths} />
            <Result value={charLevel} label={ENDING_TEXT.charLevel} />
          </div>
        )}
        <nav ref={ref}>
          <button type="button" className={`${ui.button} ${ui.hot}`} onClick={() => game.toTitle()}>
            {ENDING_TEXT.leave}
          </button>
          <button type="button" className={ui.button} onClick={() => game.goOn()}>
            {ENDING_TEXT.explore}
          </button>
          <button type="button" className={ui.button} onClick={() => set({ roll: true })}>
            {ENDING_TEXT.credits}
          </button>
        </nav>
        <p className={css.more}>{ENDING_TEXT.more}</p>
      </div>
    </div>
  );
}

/** The morning after. First the names, then the numbers. */
export function Ending({ game }: { game: Game }) {
  const roll = useUi((s) => s.roll);
  const set = useUi((s) => s.set);
  return roll ? <Roll done={() => set({ roll: false })} /> : <Results game={game} />;
}
