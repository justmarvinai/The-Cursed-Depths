import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import type { Game } from '../app/game.ts';
import { anybody, SOMEBODY, step, type Who } from '../app/who.ts';
import {
  type Appearance,
  BEARDS,
  BODIES,
  BUILDS,
  EYES,
  FACES,
  HAIR_COLOURS,
  HAIRS,
  MARKS,
  SKINS,
} from '../content/appearance.ts';
import { CLASS, CLASSES } from '../content/classes.ts';
import { TEXT } from '../content/text/en.ts';
import css from './creator.module.css';
import { useEnter, useMenuKeys } from './menuKeys.ts';
import { Niche } from './Niche.tsx';
import ornaments from './ornaments.module.css';
import ui from './ui.module.css';

/** One line with a word in the middle, and arrows to the ones before and after it. */
function Turner({ name, value, onStep }: { name: string; value: string; onStep: (by: number) => void }) {
  return (
    <fieldset className={css.turner} aria-label={name}>
      <span>{name}</span>
      <button type="button" aria-label={`${name}: ${TEXT.hero.creator.before}`} onClick={() => onStep(-1)}>
        ‹
      </button>
      <b aria-live="polite">{value}</b>
      <button type="button" aria-label={`${name}: ${TEXT.hero.creator.after}`} onClick={() => onStep(1)}>
        ›
      </button>
    </fieldset>
  );
}

/** A row of colours. */
function Colours({
  name,
  all,
  names,
  value,
  onPick,
}: {
  name: string;
  all: readonly number[];
  names: readonly string[];
  value: number;
  onPick: (i: number) => void;
}) {
  return (
    <fieldset className={css.colours} aria-label={name}>
      <span>{name}</span>
      {all.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-label={names[i]}
          title={names[i]}
          aria-pressed={i === value}
          style={{ '--colour': `#${c.toString(16).padStart(6, '0')}` } as CSSProperties}
          onClick={() => onPick(i)}
        />
      ))}
    </fieldset>
  );
}

/** Two to four words side by side. */
function Choice<T extends string>({
  name,
  all,
  words,
  value,
  onPick,
}: {
  name: string;
  all: readonly T[];
  words: Readonly<Record<T, string>>;
  value: T;
  onPick: (v: T) => void;
}) {
  return (
    <fieldset className={css.choice} aria-label={name}>
      <span>{name}</span>
      {all.map((v) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>
          {words[v]}
        </button>
      ))}
    </fieldset>
  );
}

function Classes({ game, who, change }: { game: Game; who: Who; change: (who: Who) => void }) {
  const { classes, creator, powers } = TEXT.hero;
  const { trait, demands } = CLASS[who.hero];
  return (
    <section className={css.classes} aria-label={creator.who}>
      <div>
        {CLASSES.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={c === who.hero}
            onClick={() => change({ ...who, hero: c })}
          >
            <img src={game.view.portraits.icon(c, 'weapon', 1)} alt="" draggable={false} />
            <b>{classes[c].name}</b>
            <small>{classes[c].line}</small>
          </button>
        ))}
      </div>
      <p>{classes[who.hero].about}</p>
      <p>
        <small>{creator.trait}</small>
        <b>{powers[trait].name}.</b> {powers[trait].effect}
      </p>
      <small>{creator.demands[demands - 1]}</small>
    </section>
  );
}

function Looks({
  look,
  change,
}: {
  look: Appearance;
  change: (part: Partial<Appearance>, close: boolean) => void;
}) {
  const { creator: t } = TEXT.hero;
  const next = <T extends string>(all: readonly T[], at: T, by: number): T =>
    all[step(all.indexOf(at), all.length, by)];
  return (
    <section className={css.looks} aria-label={t.looks}>
      <Choice
        name={t.body}
        all={BODIES}
        words={t.bodies}
        value={look.body}
        // A beard is still possible, but not the first thing somebody expects.
        onPick={(body) => change(body === 'female' ? { body, beard: 'none' } : { body }, false)}
      />
      <Choice
        name={t.build}
        all={BUILDS}
        words={t.builds}
        value={look.build}
        onPick={(build) => change({ build }, false)}
      />
      <Turner
        name={t.face}
        value={t.face_(look.face)}
        onStep={(by) => change({ face: step(look.face, FACES, by) }, true)}
      />
      <Colours
        name={t.skin}
        all={SKINS}
        names={t.skins}
        value={look.skin}
        onPick={(skin) => change({ skin }, true)}
      />
      <Turner
        name={t.hair}
        value={t.hairs[look.hair]}
        onStep={(by) => change({ hair: next(HAIRS, look.hair, by) }, true)}
      />
      <Turner
        name={t.beard}
        value={t.beards[look.beard]}
        onStep={(by) => change({ beard: next(BEARDS, look.beard, by) }, true)}
      />
      <Colours
        name={t.hairColour}
        all={HAIR_COLOURS}
        names={t.hairColours}
        value={look.hairColour}
        onPick={(hairColour) => change({ hairColour }, true)}
      />
      <Colours
        name={t.eyes}
        all={EYES}
        names={t.eyeColours}
        value={look.eyes}
        onPick={(eyes) => change({ eyes }, true)}
      />
      <Turner
        name={t.mark}
        value={t.marks[look.mark]}
        onStep={(by) => change({ mark: next(MARKS, look.mark, by) }, true)}
      />
    </section>
  );
}

/** Who goes down there? `returning`: somebody with a game from before there were classes. */
export function Creator({
  game,
  start = SOMEBODY,
  returning = false,
  back,
  done,
}: {
  game: Game;
  start?: Who;
  returning?: boolean;
  back: () => void;
  done: (who: Who) => void;
}): ReactNode {
  const ref = useMenuKeys<HTMLDivElement>(false);
  const [who, setWho] = useState(start);
  const [close, setClose] = useState(false);
  /** The helmet comes off while somebody chooses a face. */
  const [bare, setBare] = useState(true);
  const t = TEXT.hero.creator;
  useEnter(() => done(who));
  useEffect(() => {
    game.tryOn({ ...who, look: { ...who.look, helmet: !bare } }, close);
  }, [game, who, close, bare]);
  useEffect(() => () => game.tryOn(null, false), [game]);
  return (
    <div ref={ref} className={`${ui.screen} ${css.creator}`} data-whole role="dialog" aria-label={t.title}>
      <header>
        <h1>{returning ? t.returning : t.title}</h1>
        {returning && <p>{t.returningHint}</p>}
      </header>
      <Classes
        game={game}
        who={who}
        change={(next) => {
          setWho(next);
          setClose(false);
          setBare(false);
        }}
      />
      <div className={css.stage}>
        <Niche game={game} />
        <div>
          <button
            type="button"
            aria-pressed={close}
            onClick={() => {
              if (!close) setBare(true);
              setClose(!close);
            }}
          >
            {close ? t.far : t.near}
          </button>
          <button type="button" aria-pressed={!bare} onClick={() => setBare(!bare)}>
            {t.helmet}
          </button>
        </div>
      </div>
      <Looks
        look={who.look}
        change={(part, near) => {
          setWho({ ...who, look: { ...who.look, ...part } });
          setClose(near);
          if (near) setBare(true);
        }}
      />
      <footer>
        <button type="button" className={ui.button} onClick={back}>
          {TEXT.back}
        </button>
        <button
          type="button"
          className={ui.button}
          onClick={() => {
            setWho(anybody(who.hero));
            setBare(true);
          }}
        >
          {t.chance}
        </button>
        <button type="button" className={`${ui.button} ${ui.hot}`} onClick={() => done(who)}>
          {returning ? t.goOn : t.begin} <kbd className={ornaments.key}>{TEXT.keyName('Enter')}</kbd>
        </button>
      </footer>
    </div>
  );
}
