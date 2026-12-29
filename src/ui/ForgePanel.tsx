import { useEffect, useState } from 'react';
import type { Game } from '../app/game.ts';
import { CLASS } from '../content/classes.ts';
import { FORGE } from '../content/forge.ts';
import { FORGE_COST, PIECES, type Piece, TIERS } from '../content/gear.ts';
import { TEXT } from '../content/text/en.ts';
import { forge, forgePrice } from '../sim/items/actions.ts';
import { Art } from './art.tsx';
import css from './forge.module.css';
import { PieceCell, Purse, tierStyle } from './Gear.tsx';
import { gainsOf, gearName } from './gearText.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Panel } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import world from './world.module.css';

/** What a pattern teaches the weapon, or the whole armour. */
function Teaches({ game, piece, tier }: { game: Game; piece: Piece; tier: number }) {
  const { kit } = game.world.player;
  const { weaponPowers, setPowers } = CLASS[kit.hero];
  const { powers, gear } = TEXT.hero;
  const id = (piece === 'weapon' ? weaponPowers : setPowers)[tier - 2];
  if (!id) return null;
  return (
    <p className={css.teaches}>
      <small>{piece === 'weapon' ? gear.byWeapon : gear.bySet}</small>
      <b>{powers[id].name}.</b> {powers[id].effect}
    </p>
  );
}

/** Runa's anvil: gems and the pattern of a boss turn a piece into one for this stage. */
export function ForgePanel({ game }: { game: Game }) {
  // After a deal the pouch is lighter.
  useUi((s) => s.changes);
  const key = useUi((s) => s.settings.keys.interact);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const { kit, shards } = game.world.player;
  const text = TEXT.forge;
  const { stage } = TEXT.hero.gear;
  const [piece, choose] = useState<Piece>(
    () => PIECES.find((p) => forgePrice(game.world, p) !== null) ?? 'weapon',
  );
  const [works, setWorks] = useState(false);
  useEffect(() => {
    if (!works) return;
    const timer = setTimeout(() => setWorks(false), FORGE.works * 1000);
    return () => clearTimeout(timer);
  }, [works]);
  const made = kit.gear[piece];
  const price = forgePrice(game.world, piece);
  const missing = price === null ? 0 : price - shards;
  // While the hammer falls, the picture is already the new piece.
  const next = works ? made.tier : Math.min(TIERS, made.tier + 1);
  const all = PIECES.every((p) => kit.gear[p].tier >= Math.min(TIERS, game.world.layer));
  const strike = (): void => {
    let done = false;
    game.act((w) => {
      done = forge(w, piece);
    });
    if (done) setWorks(true);
  };
  return (
    <div className={`${ui.screen} ${world.camp}`} ref={ref}>
      <Panel title={text.title} className={css.forge}>
        <p className={css.words}>
          {all ? text.all : text.friend[(game.world.layer - 1) % text.friend.length]}
        </p>
        <h3>
          {text.choose}
          <Purse game={game} show={['gems']} />
        </h3>
        <div className={css.pieces}>
          {PIECES.map((p) => {
            const cost = forgePrice(game.world, p);
            return (
              <div key={p}>
                <PieceCell
                  game={game}
                  piece={p}
                  made={kit.gear[p]}
                  chosen={p === piece}
                  marked={cost !== null && shards >= cost}
                  onPick={() => !works && choose(p)}
                />
                <span className={world.price} data-poor={cost !== null && shards < cost}>
                  {cost === null ? (
                    <small>{stage[kit.gear[p].tier - 1]}</small>
                  ) : (
                    <>
                      <Art name="shards" />
                      {FORGE_COST[p]}
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
        <div className={css.anvil} aria-live="polite" style={tierStyle(next)} data-hot={works}>
          {price === null && !works ? (
            <p>
              {made.tier >= Math.min(TIERS, kit.pattern) && made.tier < TIERS ? text.noPattern : text.all}
            </p>
          ) : (
            <>
              <figure>
                <img src={game.view.portraits.icon(kit.hero, piece, next)} alt="" draggable={false} />
              </figure>
              <div>
                <b>{gearName(kit.hero, piece, next)}</b>
                <small>{text.pattern(stage[next - 1])}</small>
                {works ? (
                  <p>{text.works}</p>
                ) : (
                  <>
                    <ul>
                      {gainsOf(game.world, piece, { tier: next, rank: 0 }).map((g) => (
                        <li key={g}>{g}</li>
                      ))}
                    </ul>
                    <Teaches game={game} piece={piece} tier={next} />
                  </>
                )}
              </div>
            </>
          )}
        </div>
        <div className={css.deeds}>
          <button
            type="button"
            className={`${ui.button} ${ui.hot}`}
            disabled={works || price === null || missing > 0}
            onClick={strike}
          >
            {missing > 0 ? text.poor(missing) : text.make}
          </button>
          <button type="button" className={ui.button} onClick={() => game.resume()}>
            {text.leave} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
          </button>
        </div>
      </Panel>
    </div>
  );
}
