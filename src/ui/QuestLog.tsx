import { useState } from 'react';
import type { Game } from '../app/game.ts';
import { levelName } from '../app/story.ts';
import { PARTS, SEARCH } from '../content/quests/rules.ts';
import { TALES, taleOf } from '../content/quests/tales.ts';
import type { QuestKind } from '../content/quests/types.ts';
import { TEXT } from '../content/text/en.ts';
import { HOW, STORIES } from '../content/text/stories.ts';
import { TALE_TEXT } from '../content/text/tales.ts';
import type { Entry } from '../sim/quests/errands.ts';
import { homeOf } from '../sim/realm/layers.ts';
import { Art } from './art.tsx';
import type { ArtName } from './forge/drawings.ts';
import { nameOf } from './itemText.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Panel } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import css from './quests.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';

const SIGN: Readonly<Record<QuestKind, ArtName>> = {
  pickaxe: 'questPickaxe',
  thief: 'questThief',
  lead: 'questLead',
  hold: 'questHold',
  search: 'questSearch',
  lamps: 'questLamps',
  melody: 'questMelody',
  wager: 'questWager',
  letter: 'questLetter',
  parts: 'questParts',
};

/** The layer and the level. Its name only if somebody has been there. */
function whereTo({ tale, layer, level, done }: Entry): string {
  const { kind } = taleOf(tale);
  const known = done || (kind !== 'letter' && kind !== 'parts');
  return [TEXT.layers[layer], levelName(layer, level), known && TEXT.places[homeOf({ layer, level })]]
    .filter(Boolean)
    .join(' · ');
}

/** What is still missing, in one line. */
function taskOf({ tale, ready, got, taken }: Entry): string {
  const { task, back } = TALE_TEXT[tale];
  const { kind } = taleOf(tale);
  const { log } = TEXT;
  if (ready) return back ?? log.ready;
  const all = kind === 'search' ? SEARCH.count : kind === 'parts' ? PARTS.count : 0;
  if (all > 0) return `${task} · ${TEXT.errand.count(got, all)}`;
  if (!taken) return task;
  const what = taken.item ? log.item(nameOf(taken.item)) : taken.gold ? log.gold(taken.gold) : log.potions;
  return `${task}. ${log.holds(what)}`;
}

/** Everything about one of them. */
function Page({ entry, here }: { entry: Entry; here: boolean }) {
  const { name, role, ask, thanks } = TALE_TEXT[entry.tale];
  const { lore, end } = STORIES[entry.tale];
  const { kind } = taleOf(entry.tale);
  const { log } = TEXT;
  return (
    <article className={css.page} key={entry.tale}>
      <header>
        <span className={css.sign} data-done={entry.done}>
          <Art name={SIGN[kind]} />
        </span>
        <h3>{name}</h3>
        <em>{role}</em>
        <p>
          {whereTo(entry)}
          {here && !entry.done && <b>{log.here}</b>}
        </p>
      </header>
      {!entry.done && (
        <section>
          <h4>{log.task}</h4>
          <p className={css.task}>{taskOf(entry)}</p>
          {!entry.ready && <p className={css.how}>{HOW[kind]}</p>}
        </section>
      )}
      <section>
        <h4>{log.lore}</h4>
        <p>{lore}</p>
      </section>
      {entry.done && (
        <section>
          <h4>{log.end}</h4>
          <p>{end}</p>
        </section>
      )}
      <section>
        <h4>{log.words}</h4>
        <blockquote>
          {(entry.done ? thanks : ask).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </blockquote>
      </section>
    </article>
  );
}

/** Everybody who has asked the hero for something. The game stands still behind it. */
export function QuestLog({ game }: { game: Game }) {
  const { realm } = game.world;
  const key = useUi((s) => s.settings.keys.quests);
  const ref = useMenuKeys<HTMLDivElement>();
  const [entries] = useState<readonly Entry[]>(() => realm?.errands.log ?? []);
  const inThisLevel = (e: Entry): boolean => e.layer === realm?.layer && e.level === realm.level;
  // What can be done right here comes first.
  const active = entries
    .filter((e) => !e.done)
    .sort((a, b) => Number(inThisLevel(b)) - Number(inThisLevel(a)));
  const done = entries.filter((e) => e.done);
  const [chosen, choose] = useState((active[0] ?? done[0])?.tale);
  const entry = entries.find((e) => e.tale === chosen);
  const { log } = TEXT;
  const list = (title: string, all: readonly Entry[]) => (
    <>
      <h3>
        {title} <small>{all.length}</small>
      </h3>
      {all.map((e) => (
        <button
          key={e.tale}
          type="button"
          role="tab"
          aria-selected={e.tale === chosen}
          className={css.row}
          data-done={e.done}
          onClick={() => choose(e.tale)}
          onFocus={() => choose(e.tale)}
        >
          <Art name={SIGN[taleOf(e.tale).kind]} />
          <strong>{TALE_TEXT[e.tale].name}</strong>
          <small>
            {!e.done && inThisLevel(e)
              ? log.here
              : [TEXT.layers[e.layer], levelName(e.layer, e.level)].filter(Boolean).join(' · ')}
          </small>
        </button>
      ))}
    </>
  );
  return (
    <div className={`${ui.screen} ${ui.dusk}`} ref={ref} data-whole>
      <Panel title={log.title} className={css.log}>
        <p className={css.kept}>{log.kept(done.length, TALES.length)}</p>
        {entry ? (
          <div className={css.book}>
            <div className={css.list} role="tablist" aria-label={log.title}>
              {list(log.open, active)}
              {active.length === 0 && <p>{log.none}</p>}
              {done.length > 0 && list(log.done, done)}
            </div>
            <Page entry={entry} here={inThisLevel(entry)} />
          </div>
        ) : (
          <div className={css.empty}>
            <p>{log.empty}</p>
            <p>{log.emptyHint}</p>
          </div>
        )}
        <div className={ui.panelFoot}>
          <button type="button" className={ui.button} onClick={() => game.toggleQuests()}>
            {TEXT.close} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
          </button>
        </div>
      </Panel>
    </div>
  );
}
