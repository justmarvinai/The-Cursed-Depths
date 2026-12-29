import { type ReactNode, useMemo, useState } from 'react';
import type { Game } from '../app/game.ts';
import { COSMETIC, type CosmeticId } from '../content/cosmetics.ts';
import { POTION } from '../content/hazards.ts';
import { TRADER } from '../content/parts.ts';
import { TEXT } from '../content/text/en.ts';
import { Trader, type Ware } from '../sim/realm/trader.ts';
import { Art } from './art.tsx';
import type { ArtName } from './forge/drawings.ts';
import { Purse } from './Gear.tsx';
import hero from './hero.module.css';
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

/** One line on the cart: what it is, how much is left, what it costs. */
function Good({
  game,
  ware,
  art,
  name,
  full,
}: {
  game: Game;
  ware: Ware;
  art: ArtName;
  name: string;
  /** Why nobody can carry more of it. */
  full?: string | false;
}): ReactNode {
  const cart = game.world.realm?.trader;
  if (!cart) return null;
  const text = TEXT.item.trader;
  const price = Trader.price(game.world, ware);
  const left = cart.stock[ware];
  const poor = game.world.player.gold < price;
  return (
    <button
      type="button"
      className={`${world.craft} ${css.good}`}
      disabled={left === 0 || poor || !!full}
      onClick={() => game.act((w) => cart.buy(w, ware))}
    >
      <Art name={art} />
      <b>{name}</b>
      <small>{full || (left === 0 ? text.none : text.left(left))}</small>
      <Price gold={price} poor={poor} />
    </button>
  );
}

/** The cart of the trader: parts, potions, and things that nobody needs. */
export function TraderPanel({ game }: { game: Game }) {
  useUi((s) => s.changes);
  const potions = useUi((s) => s.hud.potions);
  const key = useUi((s) => s.settings.keys.interact);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const [over, look] = useState<CosmeticId | null>(null);
  const cart = game.world.realm?.trader;
  const visit = cart?.visit ?? 0;
  const text = TEXT.item.trader;
  const greeting = useMemo(() => text.greetings[visit % text.greetings.length], [visit, text]);
  if (!cart) return null;
  const { player } = game.world;
  const { wears, gear } = TEXT.hero;
  return (
    <div className={`${ui.screen} ${world.camp}`} ref={ref}>
      <Panel title={text.title} className={css.trader}>
        <p className={css.greeting}>{greeting}</p>
        <h3>
          {text.goods}
          <Purse game={game} show={['gold', 'scraps', 'cores']} />
        </h3>
        <Good game={game} ware="scraps" art="scrap" name={text.scraps(TRADER.scraps.bundle)} />
        <Good game={game} ware="cores" art="core" name={text.core} />
        <Good
          game={game}
          ware="potions"
          art="flask"
          name={text.potion}
          full={potions >= POTION.most && text.potionFull}
        />
        <h3>{text.wears}</h3>
        <div className={css.wears} data-wears>
          {cart.wears.map((id) => {
            const { price } = COSMETIC[id];
            const icon = game.view.portraits.wearIcon(id);
            const owned = player.kit.owned.has(id);
            const poor = player.gold < price;
            return (
              <button
                key={id}
                type="button"
                disabled={owned || poor}
                onClick={() => game.act((w) => cart.buyWear(w, id))}
                onMouseEnter={() => look(id)}
                onFocus={() => look(id)}
              >
                {icon && <img src={icon} alt="" draggable={false} />}
                <b>{wears[id].name}</b>
                {owned ? <small>{text.owned}</small> : <Price gold={price} poor={poor} />}
              </button>
            );
          })}
        </div>
        <p className={css.story}>{over ? wears[over].story : gear.wearsHint}</p>
        <button
          type="button"
          className={`${ui.button} ${ui.hot} ${hero.close}`}
          onClick={() => game.resume()}
        >
          {text.leave} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </button>
      </Panel>
    </div>
  );
}
