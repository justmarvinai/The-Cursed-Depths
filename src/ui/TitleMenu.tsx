import { useEffect, useState } from 'react';
import type { Game } from '../app/game.ts';
import { CLASSES, type HeroClass } from '../content/classes.ts';
import { TEXT } from '../content/text/en.ts';
import { Creator } from './Creator.tsx';
import { Credits } from './Credits.tsx';
import { clock } from './format.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Twig } from './Ornaments.tsx';
import { Records } from './Records.tsx';
import { useUi } from './store.ts';
import css from './ui.module.css';

function Mode({ name, note, onPick }: { name: string; note: string; onPick: () => void }) {
  return (
    <button type="button" className={css.mode} onClick={onPick}>
      <b>{name}</b>
      <small>{note}</small>
    </button>
  );
}

function NewGame({ begin, back }: { begin: (hard: boolean) => void; back: () => void }) {
  const saved = useUi((s) => s.saved);
  const ref = useMenuKeys<HTMLElement>();
  const { menu } = TEXT;
  return (
    <nav ref={ref} className={css.newGame} aria-label={menu.newGame}>
      {saved && <p>{menu.replace}</p>}
      <div>
        <Mode name={menu.normal} note={menu.normalHint} onPick={() => begin(false)} />
        <Mode name={menu.hard} note={menu.hardHint} onPick={() => begin(true)} />
      </div>
      <button type="button" className={css.button} onClick={back}>
        {TEXT.back}
      </button>
    </nav>
  );
}

/** Practice begins with a choice: all six classes can be tried here. */
function Practice({ game, back }: { game: Game; back: () => void }) {
  const ref = useMenuKeys<HTMLElement>();
  const { classes } = TEXT.hero;
  const [over, setOver] = useState<HeroClass | null>(null);
  return (
    <nav ref={ref} className={`${css.newGame} ${css.weapons}`} aria-label={TEXT.menu.practice}>
      <p>{over ? classes[over].about : TEXT.menu.practiceWeapon}</p>
      <div>
        {CLASSES.map((c) => (
          <button
            key={c}
            type="button"
            className={css.mode}
            onClick={() => game.practice({ hero: c })}
            onMouseEnter={() => setOver(c)}
            onFocus={() => setOver(c)}
          >
            <img src={game.view.portraits.icon(c, 'weapon', 1)} alt="" draggable={false} />
            <b>{classes[c].name}</b>
          </button>
        ))}
      </div>
      <button type="button" className={css.button} onClick={back}>
        {TEXT.back}
      </button>
    </nav>
  );
}

type Page = 'start' | 'new' | 'creator' | 'returning' | 'practice' | 'records' | 'credits';

function Start({ game, open }: { game: Game; open: (page: Page) => void }) {
  const saved = useUi((s) => s.saved);
  const best = useUi((s) => s.records.bestWave);
  const set = useUi((s) => s.set);
  const ref = useMenuKeys<HTMLElement>();
  const { menu } = TEXT;
  return (
    <nav ref={ref} className={css.titleMenu}>
      {saved && (
        <button
          type="button"
          className={css.button}
          onClick={() => (saved.who ? open('returning') : game.continueGame())}
        >
          {menu.continue}
          <small>{menu.slot(saved.place, clock(saved.time))}</small>
        </button>
      )}
      <button type="button" className={css.button} onClick={() => open('new')}>
        {menu.newGame}
      </button>
      <button type="button" className={css.button} title={menu.practiceHint} onClick={() => open('practice')}>
        {menu.practice}
        {best > 0 && <small>{TEXT.bestWave(best)}</small>}
      </button>
      <div className={css.small}>
        <button type="button" className={css.button} onClick={() => open('records')}>
          {menu.records}
        </button>
        <button type="button" className={css.button} onClick={() => set({ settingsOpen: true })}>
          {menu.settings}
        </button>
        <button type="button" className={css.button} onClick={() => open('credits')}>
          {menu.credits}
        </button>
      </div>
    </nav>
  );
}

export function TitleMenu({ game }: { game: Game }) {
  const [page, open] = useState<Page>('start');
  const back = (): void => open('start');
  const [hard, setHard] = useState(false);
  const who = useUi((s) => s.saved?.who);
  useEffect(() => {
    const leave = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') open('start');
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, []);
  if (page === 'records') return <Records back={back} />;
  if (page === 'credits') return <Credits back={back} />;
  if (page === 'creator')
    return (
      <Creator
        game={game}
        back={() => open('new')}
        done={(w) => game.newGame(hard, undefined, undefined, undefined, w)}
      />
    );
  if (page === 'returning' && who)
    return <Creator game={game} start={who} returning back={back} done={(w) => game.continueGame(w)} />;
  return (
    <div className={`${css.screen} ${css.title}`}>
      <header>
        <h1>{TEXT.title}</h1>
        <Twig />
        <p className={css.tagline}>{TEXT.tagline}</p>
      </header>
      <footer>
        {page === 'new' && (
          <NewGame
            begin={(h) => {
              setHard(h);
              open('creator');
            }}
            back={back}
          />
        )}
        {page === 'practice' && <Practice game={game} back={back} />}
        {page === 'start' && <Start game={game} open={open} />}
      </footer>
    </div>
  );
}
