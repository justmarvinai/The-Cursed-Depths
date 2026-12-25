import { useEffect, useState } from 'react';
import type { Game } from '../app/game.ts';
import { FORGE, FORGE_RARITIES, type ForgeRarity } from '../content/forge.ts';
import { AFFIX_COUNT } from '../content/items/affixes.ts';
import { BAG } from '../content/items/loot.ts';
import type { BaseId, Item } from '../content/items/types.ts';
import { TEXT } from '../content/text/en.ts';
import { WEAPON_CLASSES, type WeaponClass } from '../content/weapons.ts';
import { equip } from '../sim/items/actions.ts';
import { forgeLevel, forgePrice, forgeWeapon } from '../sim/realm/forge.ts';
import { Art } from './art.tsx';
import css from './forge.module.css';
import { Card, Cell, Difference, rarityStyle } from './Item.tsx';
import { nameOf } from './itemText.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Panel } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import world from './world.module.css';

/** A picture of what will come out of the fire. It is no real piece yet. */
const sample = (base: BaseId, rarity: ForgeRarity, level: number): Item => ({
  ...{ id: -1, base, rarity, level, affixes: [] },
});

/** The anvil behind the hall of a boss: gems become a weapon of the kind that the player wants. */
export function ForgePanel({ game }: { game: Game }) {
  // After a deal the pouch is lighter.
  useUi((s) => s.changes);
  const key = useUi((s) => s.settings.keys.interact);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const { player } = game.world;
  const text = TEXT.forge;
  const [base, setBase] = useState<WeaponClass>(
    () => WEAPON_CLASSES.find((c) => c === player.gear.worn.weapon?.base) ?? WEAPON_CLASSES[0],
  );
  const [rarity, setRarity] = useState<ForgeRarity>('rare');
  const [made, setMade] = useState<Item | null>(null);
  const [works, setWorks] = useState(false);
  useEffect(() => {
    if (!works) return;
    const timer = setTimeout(() => setWorks(false), FORGE.works * 1000);
    return () => clearTimeout(timer);
  }, [works]);
  const level = forgeLevel(game.world);
  const words = player.pick ? text.friend[(game.world.layer - 1) % text.friend.length] : text.alone;
  const { shards, gear } = player;
  const price = forgePrice(game.world, rarity);
  const missing = price - shards;
  const full = gear.bag.length >= BAG;
  const worn = made !== null && gear.worn.weapon?.id === made.id;
  const strike = (): void => {
    let item: Item | null = null;
    game.act((w) => {
      item = forgeWeapon(w, base, rarity);
    });
    if (!item) return;
    setMade(item);
    setWorks(true);
  };
  return (
    <div className={`${ui.screen} ${world.camp}`} ref={ref}>
      <Panel title={text.title} className={css.forge}>
        <p className={css.words}>{words}</p>
        <h3>
          {text.choose}
          <span className={`${world.purse} ${css.gems}`} role="img" aria-label={TEXT.shards(shards)}>
            <Art name="shards" />
            {shards}
          </span>
        </h3>
        <div className={css.bench}>
          <div>
            <div className={css.kinds}>
              {WEAPON_CLASSES.map((c) => (
                <div key={c} data-chosen={c === base} className={css.kind}>
                  <Cell
                    game={game}
                    item={sample(c, rarity, level)}
                    label={TEXT.item.base[c]}
                    onPick={() => {
                      if (works) return;
                      setBase(c);
                      setMade(null);
                    }}
                  />
                </div>
              ))}
            </div>
            <div className={css.qualities}>
              {FORGE_RARITIES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={css.quality}
                  style={rarityStyle(r)}
                  aria-pressed={r === rarity}
                  disabled={works}
                  onClick={() => {
                    setRarity(r);
                    setMade(null);
                  }}
                >
                  <b>{TEXT.item.rarity[r]}</b>
                  <small>{text.bonuses(AFFIX_COUNT[r])}</small>
                  <span className={world.price} data-poor={shards < forgePrice(game.world, r)}>
                    <Art name="shards" />
                    {forgePrice(game.world, r)}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className={css.anvil} aria-live="polite">
            {made && !works ? (
              <div className={css.fresh} style={rarityStyle(made.rarity)}>
                <Card item={made}>
                  {!worn && (
                    <Difference world={game.world} item={made} slot="weapon" title={TEXT.item.difference} />
                  )}
                </Card>
              </div>
            ) : (
              <div className={css.piece} data-hot={works}>
                <img src={game.view.portraits.icon(sample(base, rarity, level))} alt="" draggable={false} />
                <b>{nameOf(sample(base, rarity, level))}</b>
                <p>{works ? text.works : TEXT.item.style[base]}</p>
                {!works && <small>{text.level(level)}</small>}
              </div>
            )}
          </div>
        </div>
        <div className={css.deeds}>
          {made && !works ? (
            <>
              <button
                type="button"
                className={`${ui.button} ${ui.hot}`}
                disabled={worn}
                onClick={() => game.act((w) => equip(w, made.id))}
              >
                {worn ? text.worn : text.equip}
              </button>
              <button type="button" className={ui.button} onClick={() => setMade(null)}>
                {text.again}
              </button>
            </>
          ) : (
            <button
              type="button"
              className={`${ui.button} ${ui.hot}`}
              disabled={works || missing > 0 || full}
              onClick={strike}
            >
              {full ? TEXT.item.bagFull : missing > 0 ? text.poor(missing) : text.make}
            </button>
          )}
          <button type="button" className={ui.button} onClick={() => game.resume()}>
            {text.leave} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
          </button>
        </div>
      </Panel>
    </div>
  );
}
