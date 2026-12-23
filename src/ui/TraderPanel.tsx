import { useEffect, useMemo } from 'react';
import type { Game } from '../app/game.ts';
import { POTION } from '../content/hazards.ts';
import { BAG, TRADER } from '../content/items/loot.ts';
import { TEXT } from '../content/text/en.ts';
import { isBetter } from '../sim/items/actions.ts';
import { Trader } from '../sim/realm/trader.ts';
import { Art } from './art.tsx';
import hero from './hero.module.css';
import { Cell, rarityStyle, Tooltip, useHover } from './Item.tsx';
import { nameOf } from './itemText.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Panel } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import css from './trader.module.css';
import ui from './ui.module.css';
import world from './world.module.css';

function Price({ gold, poor }: { gold: number; poor: boolean }) {
  return (
    <span className={`${world.price} ${poor ? css.poor : ''}`}>
      <Art name="coin" />
      {gold}
    </span>
  );
}

/** The cart of the trader: his goods on top, the own bag below. A click buys or sells. */
export function TraderPanel({ game }: { game: Game }) {
  const changes = useUi((s) => s.changes);
  const gold = useUi((s) => s.hud.gold);
  const potions = useUi((s) => s.hud.potions);
  const key = useUi((s) => s.settings.keys.interact);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const [over, look, clear] = useHover();
  // The cards open next to the window, so all goods stay visible.
  const watch: typeof look = (item, rest) => (rect) => {
    const edge = ref.current?.querySelector('section')?.getBoundingClientRect().left;
    look(item, rest)(rect && new DOMRect(edge ?? rect.left, rect.top, rect.width, rect.height));
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: after a deal the piece under the mouse is another one
  useEffect(clear, [changes]);
  const cart = game.world.realm?.trader;
  const visit = cart?.visit ?? 0;
  const text = TEXT.item.trader;
  const greeting = useMemo(() => text.greetings[visit % text.greetings.length], [visit, text]);
  if (!cart) return null;
  const { player } = game.world;
  const { bag } = player.gear;
  const { hints } = TEXT.item;
  const full = bag.length >= BAG;
  const poor = gold < TRADER.potion;
  const enough = potions >= POTION.most;
  return (
    <div className={`${ui.screen} ${world.camp}`} ref={ref}>
      <Panel title={text.title} className={css.trader}>
        <p className={css.greeting}>{cart.goods.length === 0 ? text.soldOut : greeting}</p>
        <h3>
          {text.goods}
          <span className={world.purse}>
            <Art name="coin" />
            {gold}
          </span>
        </h3>
        <div className={css.goods}>
          {cart.goods.map(({ item, price, special }) => (
            <div key={item.id} className={css.ware} style={rarityStyle(item.rarity)}>
              <Cell
                game={game}
                item={item}
                label={nameOf(item)}
                marked={isBetter(game.world, item)}
                onHover={watch(item, {
                  price,
                  poor: gold < price,
                  hints: full ? [TEXT.item.bagFull] : [hints.buy],
                })}
                onPick={() => game.act((w) => cart.buy(w, item.id))}
              />
              <Price gold={price} poor={gold < price} />
              {special && <small>{text.special}</small>}
            </div>
          ))}
        </div>
        <button
          type="button"
          className={`${world.craft} ${css.potion}`}
          disabled={cart.potions === 0 || poor || enough}
          onClick={() => game.act((w) => cart.buyPotion(w))}
        >
          <Art name="flask" />
          <b>{text.potion}</b>
          <small>{enough ? text.potionFull : cart.potions === 0 ? text.none : text.left(cart.potions)}</small>
          <Price gold={TRADER.potion} poor={poor} />
        </button>
        <h3>
          {text.yours}
          <small>
            {bag.length} / {BAG} · {TEXT.potions(potions)}
          </small>
        </h3>
        <div className={css.cells}>
          {Array.from({ length: BAG }, (_, i) => {
            const item = bag[i] ?? null;
            return (
              <Cell
                key={item?.id ?? `empty${i}`}
                game={game}
                item={item}
                label={TEXT.item.empty}
                marked={item !== null && isBetter(game.world, item)}
                onHover={watch(item, item ? { price: Trader.worth(item), hints: [hints.sell] } : {})}
                onPick={() => item && game.act((w) => cart.sell(w, item.id))}
              />
            );
          })}
        </div>
        <button
          type="button"
          className={`${ui.button} ${ui.hot} ${hero.close}`}
          onClick={() => game.resume()}
        >
          {text.leave} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </button>
      </Panel>
      <Tooltip game={game} over={over} />
    </div>
  );
}
