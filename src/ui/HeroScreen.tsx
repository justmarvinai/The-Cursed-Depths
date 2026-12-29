import { type ReactNode, useState } from 'react';
import type { Game } from '../app/game.ts';
import { CLASS } from '../content/classes.ts';
import { COSMETIC, COSMETICS, type CosmeticId } from '../content/cosmetics.ts';
import { ARMOUR, type Piece, RANKS, TIER_ELEMENT, TIERS } from '../content/gear.ts';
import type { PowerId } from '../content/powers.ts';
import { ATTRIBUTES, type Attribute, LEVEL } from '../content/progress.ts';
import { TEXT } from '../content/text/en.ts';
import { WEAPONS } from '../content/weapons.ts';
import { become, canForget, dressUp, forget, raise } from '../sim/items/actions.ts';
import { gravesGain, reductionOf, strengthOf } from '../sim/items/stats.ts';
import { PieceCell, Purse, Steps, tierStyle } from './Gear.tsx';
import { gearName, percent } from './gearText.ts';
import css from './hero.module.css';
import { useMenuKeys } from './menuKeys.ts';
import { Niche } from './Niche.tsx';
import ornaments from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';

const LEFT: readonly Piece[] = ['helmet', 'chest', 'gloves'];
const RIGHT: readonly Piece[] = ['weapon', 'trousers', 'boots'];

const whole = (v: number): string => String(Math.round(v));
const more = (v: number): string => `${v >= 1 ? '+' : '−'}${percent(v - 1)}`;

function Sheet({ game }: { game: Game }) {
  const { sheet } = TEXT.item;
  const { depth, player } = game.world;
  const { stats: s } = player;
  const rows: readonly (readonly [string, string])[] = [
    [sheet.hit, whole(s.hit)],
    [sheet.perSecond, whole(strengthOf(s))],
    [sheet.attackSpeed, more(s.attackSpeed)],
    [sheet.critChance, percent(s.critChance)],
    [sheet.steal, percent(s.steal)],
    [sheet.health, whole(s.maxHealth)],
    [sheet.armour, whole(s.armour)],
    [sheet.reduction, percent(reductionOf(s, depth))],
    [sheet.moveSpeed, more(s.moveSpeed)],
    [sheet.dash, sheet.seconds(s.dashCooldown)],
  ];
  return (
    <dl className={css.sheet}>
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Attributes({ game }: { game: Game }) {
  const { growth } = game.world.player;
  const { attribute } = TEXT.item;
  const add = (id: Attribute): void => {
    game.act((w) => raise(w, id));
  };
  return (
    <ul className={css.attributes}>
      {ATTRIBUTES.map((id) => (
        <li key={id}>
          <span>
            <b>{attribute[id].name}</b>
            <small>{attribute[id].effect}</small>
          </span>
          <strong>{growth.attributes[id]}</strong>
          <button
            type="button"
            className={css.plus}
            disabled={growth.points === 0}
            aria-label={`${attribute[id].name}: ${attribute[id].effect}`}
            onClick={() => add(id)}
          />
        </li>
      ))}
    </ul>
  );
}

function Character({ game }: { game: Game }) {
  const { growth, kit } = game.world.player;
  const { item, hero } = TEXT;
  const last = growth.charLevel >= LEVEL.most;
  return (
    <section className={css.character} aria-label={item.character}>
      <h2>{hero.classes[kit.hero].name}</h2>
      <p>
        <b>{item.charLevel(growth.charLevel)}</b>
        <small>{last ? '' : item.xp(growth.xp, growth.needed)}</small>
      </p>
      <div className={css.xp}>
        <i style={{ transform: `scaleX(${last ? 1 : growth.xp / growth.needed})` }} />
      </div>
      <h3 className={growth.points > 0 ? css.waiting : ''}>
        {growth.points > 0 ? item.points(growth.points) : item.attributes}
      </h3>
      <Attributes game={game} />
      <button
        type="button"
        className={css.link}
        disabled={!canForget(game.world)}
        title={item.forgetHint}
        onClick={() => game.act(forget)}
      >
        {item.forget}
      </button>
      <Sheet game={game} />
    </section>
  );
}

/** One thing that the hero can do, or will be able to do. */
function Power({ title, id, later }: { title: string; id: PowerId | null; later: string }) {
  const { powers } = TEXT.hero;
  return (
    <li data-open={id !== null}>
      <small>{title}</small>
      <p>
        {id ? <b>{powers[id].name}. </b> : null}
        {id ? powers[id].effect : later}
      </p>
    </li>
  );
}

function Powers({ game }: { game: Game }) {
  const { kit } = game.world.player;
  const { trait, weaponPowers, setPowers } = CLASS[kit.hero];
  const { gear } = TEXT.hero;
  return (
    <ul className={css.powers}>
      <Power title={gear.trait} id={trait} later="" />
      <Power title={gear.byWeapon} id={weaponPowers[kit.gear.weapon.tier - 2] ?? null} later={gear.later} />
      <Power title={gear.bySet} id={setPowers[kit.setTier - 2] ?? null} later={gear.laterSet} />
    </ul>
  );
}

/** Everything about the piece that was clicked. */
function About({ game, piece }: { game: Game; piece: Piece }) {
  const { kit } = game.world.player;
  const { hero } = TEXT;
  const made = kit.gear[piece];
  const weapon = CLASS[kit.hero].weapon;
  const { orbits } = WEAPONS[weapon];
  const element = TIER_ELEMENT[made.tier];
  return (
    <article className={css.about} style={tierStyle(made.tier)}>
      <h3>{gearName(kit.hero, piece, made.tier)}</h3>
      <p className={css.kind}>
        <b>{hero.gear.stage[made.tier - 1]}</b>
        <Steps rank={made.rank} />
        <small>{hero.gear.rank(made.rank, RANKS)}</small>
      </p>
      {piece === 'weapon' ? (
        <>
          <p>
            {TEXT.item.style[weapon]}
            {element && ` ${hero.element[element]}.`}
          </p>
          {orbits && <p>{TEXT.item.orbits(orbits[made.tier - 1])}</p>}
          {game.world.player.stats.powers.has('pick') && (
            <p>{hero.graves(kit.graves, `+${((gravesGain(kit.graves) - 1) * 100).toFixed(1)}%`)}</p>
          )}
          <p className={css.story}>{hero.weapons[kit.hero][made.tier - 1].story}</p>
        </>
      ) : (
        <p>
          {made.tier < TIERS && kit.setTier < made.tier
            ? TEXT.forge.setHint(setCount(game, made.tier))
            : hero.gear.scrapHint}
        </p>
      )}
    </article>
  );
}

const setCount = (game: Game, tier: number): number =>
  ARMOUR.filter((p) => game.world.player.kit.gear[p].tier >= tier).length;

/** Things without any use. A click puts them on, another one takes them off. */
function Costumes({ game }: { game: Game }) {
  const { kit } = game.world.player;
  const { gear, wears } = TEXT.hero;
  const [over, look] = useState<CosmeticId | null>(null);
  const toggle = (id: CosmeticId): void => {
    const { slot } = COSMETIC[id];
    game.act((w) => dressUp(w, slot, w.player.kit.wears[slot] === id ? null : id));
  };
  return (
    <section className={css.costumes} aria-label={gear.wears}>
      <h3>
        {gear.wears}
        <label>
          <input
            type="checkbox"
            checked={kit.look.helmet}
            onChange={(e) =>
              game.act((w) =>
                become(w, w.player.kit.hero, { ...w.player.kit.look, helmet: e.target.checked }),
              )
            }
          />
          {gear.helmet}
        </label>
      </h3>
      <div>
        {COSMETICS.map((id) => {
          const icon = game.view.portraits.wearIcon(id);
          const owned = kit.owned.has(id);
          return (
            <button
              key={id}
              type="button"
              disabled={!owned}
              aria-label={owned ? wears[id].name : gear.noWears}
              aria-pressed={kit.wears[COSMETIC[id].slot] === id}
              onClick={() => toggle(id)}
              onMouseEnter={() => look(id)}
              onMouseLeave={() => look(null)}
              onFocus={() => look(id)}
              onBlur={() => look(null)}
            >
              {icon && <img src={icon} alt="" draggable={false} />}
            </button>
          );
        })}
      </div>
      <p>
        {over && kit.owned.has(over) ? (
          <>
            <b>{wears[over].name}.</b> {wears[over].story}
          </>
        ) : kit.owned.size > 0 ? (
          gear.wearsHint
        ) : (
          gear.noWears
        )}
      </p>
    </section>
  );
}

/** Who the hero is, what they wear and what it can do. The game stands still behind it. */
export function HeroScreen({ game }: { game: Game }) {
  // Actions change the world, not the store. This number says that it is time to look again.
  useUi((s) => s.changes);
  const key = useUi((s) => s.settings.keys.inventory);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const [piece, choose] = useState<Piece>('weapon');
  const { gear } = game.world.player.kit;
  const side = (pieces: readonly Piece[]): ReactNode => (
    <div>
      {pieces.map((p) => (
        <PieceCell
          key={p}
          game={game}
          piece={p}
          made={gear[p]}
          chosen={p === piece}
          onPick={() => choose(p)}
        />
      ))}
    </div>
  );
  return (
    <div ref={ref} className={`${ui.screen} ${ui.dusk}`}>
      <section
        className={`${ornaments.panel} ${css.hero}`}
        data-whole
        role="dialog"
        aria-label={TEXT.item.inventory}
      >
        <Character game={game} />
        <div className={css.worn}>
          {side(LEFT)}
          <Niche game={game} className={css.niche} />
          <div className={css.pouch}>
            <Purse game={game} show={['gold', 'scraps', 'cores', 'gems']} />
          </div>
          {side(RIGHT)}
        </div>
        <section className={css.right}>
          <About game={game} piece={piece} />
          <Powers game={game} />
          <Costumes game={game} />
        </section>
        <button type="button" className={`${ui.button} ${css.close}`} onClick={() => game.toggleHero()}>
          {TEXT.close} <kbd className={ornaments.key}>{TEXT.keyName(key)}</kbd>
        </button>
      </section>
    </div>
  );
}
