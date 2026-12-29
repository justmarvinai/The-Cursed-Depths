import { useState } from 'react';
import type { Game } from '../app/game.ts';
import { campName, fireName, firesOf } from '../app/story.ts';
import { PIECES, type Piece } from '../content/gear.ts';
import { TEXT } from '../content/text/en.ts';
import { canWork, workOn } from '../sim/items/actions.ts';
import { depthOfCamp } from '../sim/realm/layers.ts';
import gearCss from './campGear.module.css';
import { PartCost, PieceCell, Purse } from './Gear.tsx';
import { gainsOf, gearName } from './gearText.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Panel } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import css from './world.module.css';

/** Six pieces, and what the next step of each would cost and give. A click does it. */
function Workbench({ game }: { game: Game }) {
  const [over, look] = useState<Piece>('weapon');
  const { kit } = game.world.player;
  const { camp, hero } = TEXT;
  const made = kit.gear[over];
  const { cost } = canWork(game.world, over);
  const missing = cost && {
    scraps: Math.max(0, cost.scraps - kit.scraps),
    cores: Math.max(0, cost.cores - kit.cores),
  };
  return (
    <section className={gearCss.bench} aria-label={camp.upgrades}>
      <div className={gearCss.pieces}>
        {PIECES.map((piece) => {
          const { cost: price, enough } = canWork(game.world, piece);
          return (
            <div key={piece}>
              <PieceCell
                game={game}
                piece={piece}
                made={kit.gear[piece]}
                marked={enough}
                chosen={piece === over}
                onLook={() => look(piece)}
                onPick={() => {
                  look(piece);
                  game.act((w) => workOn(w, piece));
                }}
              />
              {price ? (
                <PartCost cost={price} scraps={kit.scraps} cores={kit.cores} />
              ) : (
                <small>{camp.done}</small>
              )}
            </div>
          );
        })}
      </div>
      <p aria-live="polite">
        <b>{gearName(kit.hero, over, made.tier)}</b>
        {cost ? (
          <span>{gainsOf(game.world, over, { tier: made.tier, rank: made.rank + 1 }).join(' · ')}</span>
        ) : (
          <span>{camp.finished}</span>
        )}
        {missing && missing.scraps + missing.cores > 0 && (
          <em>
            {[
              missing.scraps > 0 && hero.gear.needScraps(missing.scraps),
              missing.cores > 0 && hero.gear.needCores(missing.cores),
            ]
              .filter(Boolean)
              .join(', ')}
          </em>
        )}
      </p>
    </section>
  );
}

/** Another fire. The one the hero sits at is only a name. */
function Goal({ game, id, name, full }: { game: Game; id: string; name: string; full?: string }) {
  const here = id === game.world.realm?.camp;
  return (
    <button
      type="button"
      className={`${here ? css.here : ''} ${full ? css.atDoor : ''}`}
      title={here ? TEXT.camp.here : undefined}
      aria-label={full}
      disabled={here}
      onClick={() => game.travel(id)}
    >
      {name}
    </button>
  );
}

/** At the fire: better gear for scraps and cores, and the way to other fires. */
export function CampPanel({ game }: { game: Game }) {
  // Work changes the world, not the store. This number says that it is time to look again.
  useUi((s) => s.changes);
  const key = useUi((s) => s.settings.keys.interact);
  const bagKey = useUi((s) => s.settings.keys.inventory);
  const points = useUi((s) => s.hud.points);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const { realm } = game.world;
  /** The layer whose fires are listed. All of them at once would not fit. */
  const [shown, show] = useState(realm?.layer ?? 1);
  if (!realm) return null;
  const layers = [...new Set(realm.fires.map((id) => depthOfCamp(id).layer))].sort((a, b) => a - b);
  const at = layers.indexOf(shown);
  return (
    <div className={`${ui.screen} ${css.camp}`} ref={ref}>
      <Panel title={campName(realm.camp)} className={css.campPanel}>
        <h3>
          {TEXT.camp.upgrades}
          <Purse game={game} show={['scraps', 'cores']} />
        </h3>
        <Workbench game={game} />
        <button type="button" className={`${ui.button} ${css.open}`} onClick={() => game.toggleHero()}>
          {TEXT.item.inventory} <kbd className={shared.key}>{TEXT.keyName(bagKey)}</kbd>
          {points > 0 && <small>{TEXT.item.points(points)}</small>}
        </button>
        <h3>
          {TEXT.camp.travel}
          {layers.length > 1 && (
            <span className={css.layers}>
              <button
                type="button"
                aria-label={TEXT.camp.higher}
                disabled={at < 1}
                onClick={() => show(layers[at - 1])}
              >
                ‹
              </button>
              <strong>{TEXT.layers[shown]}</strong>
              <button
                type="button"
                aria-label={TEXT.camp.lower}
                disabled={at === layers.length - 1}
                onClick={() => show(layers[at + 1])}
              >
                ›
              </button>
            </span>
          )}
        </h3>
        {realm.fires.length < 2 && <p className={css.rested}>{TEXT.camp.alone}</p>}
        {realm.fires.length > 1 && (
          <nav className={css.fires}>
            {firesOf(shown, realm.fires).map(({ level, start, camp, door }) => (
              <div key={level}>
                <i>{level}</i>
                {[start, camp].map((id) => id && <Goal key={id} game={game} id={id} name={fireName(id)} />)}
                {door && <Goal game={game} id={door} name={TEXT.camp.door} full={TEXT.camp.doorOf(level)} />}
              </div>
            ))}
          </nav>
        )}
        <button type="button" className={`${ui.button} ${ui.hot} ${css.leave}`} onClick={() => game.resume()}>
          {TEXT.camp.leave} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </button>
      </Panel>
    </div>
  );
}
