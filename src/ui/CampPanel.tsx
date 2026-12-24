import { useState } from 'react';
import type { Game } from '../app/game.ts';
import { campName, fireName } from '../app/story.ts';
import { STEPS, UPGRADES, type Upgrade, upgradeGain } from '../content/realm.ts';
import { TEXT } from '../content/text/en.ts';
import { depthOfCamp } from '../sim/realm/layers.ts';
import { Art } from './art.tsx';
import { useMenuKeys } from './menuKeys.ts';
import { Panel } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import css from './world.module.css';

const STAGES = [...Array(STEPS).keys()];

function Craft({ game, upgrade, name, gain }: { game: Game; upgrade: Upgrade; name: string; gain: string }) {
  const { realm, player } = game.world;
  if (!realm) return null;
  const step = realm.upgrades[upgrade];
  const price = realm.price(upgrade);
  /** Every layer adds five steps. Only five of them are drawn, the number tells the rest. */
  const most = STEPS * realm.layer;
  const shown = price === null ? STEPS : step % STEPS;
  return (
    <button
      type="button"
      className={css.craft}
      disabled={price === null || player.gold < price}
      onClick={() => game.buy(upgrade)}
    >
      <b>{name}</b>
      <span className={css.steps}>
        <small>{TEXT.camp.step(step, most)}</small>
        {STAGES.map((i) => (
          <i key={i} className={i < shown ? css.taken : ''} />
        ))}
      </span>
      <small>{gain}</small>
      <span className={css.price}>
        {price === null ? (
          UPGRADES[upgrade].price[step] === undefined ? (
            TEXT.camp.done
          ) : (
            TEXT.camp.deeper
          )
        ) : (
          <>
            <Art name="coin" />
            {price}
          </>
        )}
      </span>
    </button>
  );
}

/** At the fire: better gear for gold, and the way to other fires. */
export function CampPanel({ game }: { game: Game }) {
  // Buying changes the world, not the store. This number says that it is time to look again.
  useUi((s) => s.changes);
  const gold = useUi((s) => s.hud.gold);
  const key = useUi((s) => s.settings.keys.interact);
  const bagKey = useUi((s) => s.settings.keys.inventory);
  const points = useUi((s) => s.hud.points);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const { realm } = game.world;
  /** The layer whose fires are listed. All of them at once would not fit. */
  const [shown, show] = useState(realm?.layer ?? 1);
  if (!realm) return null;
  const fires = realm.fires
    .map((id) => ({ id, ...depthOfCamp(id) }))
    .sort((a, b) => a.layer - b.layer || a.level - b.level);
  const layers = [...new Set(fires.map((c) => c.layer))];
  const at = layers.indexOf(shown);
  const listed = fires.filter((c) => c.layer === shown);
  /** What the next step adds. */
  const percent = (upgrade: Upgrade): number => {
    const step = Math.min(realm.upgrades[upgrade], UPGRADES[upgrade].price.length - 1);
    return Math.round((upgradeGain(upgrade, step + 1) - upgradeGain(upgrade, step)) * 1000) / 10;
  };
  return (
    <div className={`${ui.screen} ${css.camp}`} ref={ref}>
      <Panel title={campName(realm.camp)} className={css.campPanel}>
        <p className={css.rested}>{TEXT.camp.rested}</p>
        <h3>
          {TEXT.camp.upgrades}
          <span className={css.purse}>
            <Art name="coin" />
            {gold}
          </span>
        </h3>
        <Craft
          game={game}
          upgrade="blade"
          name={TEXT.camp.blade}
          gain={TEXT.camp.bladeStep(percent('blade'))}
        />
        <Craft
          game={game}
          upgrade="armour"
          name={TEXT.camp.armour}
          gain={TEXT.camp.armourStep(percent('armour'))}
        />
        <button type="button" className={`${ui.button} ${css.open}`} onClick={() => game.toggleHero()}>
          {TEXT.item.inventory} <kbd className={shared.key}>{TEXT.keyName(bagKey)}</kbd>
          {points > 0 && <small>{TEXT.item.points(points)}</small>}
        </button>
        <h3>{TEXT.camp.travel}</h3>
        {fires.length < 2 && <p className={css.rested}>{TEXT.camp.alone}</p>}
        {layers.length > 1 && (
          <div className={css.layers}>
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
          </div>
        )}
        {fires.length > 1 && (
          <nav
            className={css.fires}
            style={{ gridTemplateRows: `repeat(${Math.ceil(listed.length / 2)}, auto)` }}
          >
            {listed.map(({ id, level }) => (
              <button
                key={id}
                type="button"
                className={id === realm.camp ? css.here : ''}
                title={id === realm.camp ? TEXT.camp.here : undefined}
                disabled={id === realm.camp}
                onClick={() => game.travel(id)}
              >
                <i>{level}</i>
                {fireName(id)}
              </button>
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
