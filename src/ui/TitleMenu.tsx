import { useState } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { WEAPON_CLASSES, type WeaponClass } from '../content/weapons.ts';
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

/** Practice begins with a choice: all six kinds of weapons can be tried here. */
function Practice({ game, back }: { game: Game; back: () => void }) {
  const ref = useMenuKeys<HTMLElement>();
  const { base, style } = TEXT.item;
  const [over, setOver] = useState<WeaponClass | null>(null);
  return (
    <nav ref={ref} className={`${css.newGame} ${css.weapons}`} aria-label={TEXT.menu.practice}>
      <p>{over ? style[over] : TEXT.menu.practiceWeapon}</p>
      <div>
        {WEAPON_CLASSES.map((w) => (
          <button
            key={w}
            type="button"
            className={css.mode}
            onClick={() => game.practice({ weapon: w })}
            onMouseEnter={() => setOver(w)}
            onFocus={() => setOver(w)}
          >
            <img src={game.view.portraits.icon({ base: w })} alt="" draggable={false} />
            <b>{base[w]}</b>
          </button>
        ))}
      </div>
      <button type="button" className={css.button} onClick={back}>
        {TEXT.back}
      </button>
    </nav>
  );
}

function Start({ game, onNew, onPractice }: { game: Game; onNew: () => void; onPractice: () => void }) {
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
      <button type="button" className={css.button} title={menu.practiceHint} onClick={onPractice}>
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
  const [page, open] = useState<'start' | 'new' | 'practice'>('start');
  const back = (): void => open('start');
  return (
    <div className={`${css.screen} ${css.title}`}>
      <header>
        <h1>{TEXT.title}</h1>
        <Twig />
        <p className={css.tagline}>{TEXT.tagline}</p>
      </header>
      <footer>
        {page === 'new' && <NewGame game={game} back={back} />}
        {page === 'practice' && <Practice game={game} back={back} />}
        {page === 'start' && (
          <Start game={game} onNew={() => open('new')} onPractice={() => open('practice')} />
        )}
      </footer>
    </div>
  );
}
