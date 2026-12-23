import { useState } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { clock } from './format.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Twig } from './Ornaments.tsx';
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

function NewGame({ game, back }: { game: Game; back: () => void }) {
  const saved = useUi((s) => s.saved);
  const ref = useMenuKeys<HTMLElement>();
  const { menu } = TEXT;
  return (
    <nav ref={ref} className={css.newGame} aria-label={menu.newGame}>
      {saved && <p>{menu.replace}</p>}
      <div>
        <Mode name={menu.normal} note={menu.normalHint} onPick={() => game.newGame(false)} />
        <Mode name={menu.hard} note={menu.hardHint} onPick={() => game.newGame(true)} />
      </div>
      <button type="button" className={css.button} onClick={back}>
        {TEXT.back}
      </button>
    </nav>
  );
}

function Start({ game, onNew }: { game: Game; onNew: () => void }) {
  const saved = useUi((s) => s.saved);
  const best = useUi((s) => s.records.bestWave);
  const set = useUi((s) => s.set);
  const ref = useMenuKeys<HTMLElement>();
  const { menu } = TEXT;
  return (
    <nav ref={ref} className={css.titleMenu}>
      {saved && (
        <button type="button" className={css.button} onClick={() => game.continueGame()}>
          {menu.continue}
          <small>{menu.slot(TEXT.places[saved.place] ?? '', clock(saved.time))}</small>
        </button>
      )}
      <button type="button" className={css.button} onClick={onNew}>
        {menu.newGame}
      </button>
      <button type="button" className={css.button} title={menu.practiceHint} onClick={() => game.practice()}>
        {menu.practice}
        {best > 0 && <small>{TEXT.bestWave(best)}</small>}
      </button>
      <button type="button" className={css.button} onClick={() => set({ settingsOpen: true })}>
        {menu.settings}
      </button>
    </nav>
  );
}

export function TitleMenu({ game }: { game: Game }) {
  const [choosing, choose] = useState(false);
  return (
    <div className={`${css.screen} ${css.title}`}>
      <header>
        <h1>{TEXT.title}</h1>
        <Twig />
        <p className={css.tagline}>{TEXT.tagline}</p>
      </header>
      <footer>
        {choosing ? (
          <NewGame game={game} back={() => choose(false)} />
        ) : (
          <Start game={game} onNew={() => choose(true)} />
        )}
      </footer>
    </div>
  );
}
