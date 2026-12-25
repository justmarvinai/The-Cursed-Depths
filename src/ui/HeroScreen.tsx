import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Game } from '../app/game.ts';
import { baseOf } from '../content/items/bases.ts';
import { BAG } from '../content/items/loot.ts';
import type { Item, WornSlot } from '../content/items/types.ts';
import { ATTRIBUTES, type Attribute, LEVEL } from '../content/progress.ts';
import { TEXT } from '../content/text/en.ts';
import {
  breakDown,
  canForget,
  equip,
  forget,
  isBetter,
  letFall,
  raise,
  scrapOf,
  statsWith,
  takeOff,
} from '../sim/items/actions.ts';
import { reductionOf, type Stats, strengthOf } from '../sim/items/stats.ts';
import { Art } from './art.tsx';
import css from './hero.module.css';
import { Cell, type Hovered, Tooltip, useHover } from './Item.tsx';
import { percent } from './itemText.ts';
import { useMenuKeys } from './menuKeys.ts';
import ornaments from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import world from './world.module.css';

const LEFT: readonly (readonly [WornSlot, string])[] = [
  ['helmet', 'plate-helmet'],
  ['chest', 'plate-chest'],
  ['gloves', 'plate-gloves'],
  ['weapon', 'longsword'],
];
const RIGHT: readonly (readonly [WornSlot, string])[] = [
  ['accessory1', 'amulet'],
  ['accessory2', 'ring'],
  ['trousers', 'plate-trousers'],
  ['boots', 'leather-boots'],
];

type Watch = ReturnType<typeof useHover>[1];

/** The hero on a stone. The mouse turns them around. */
function Niche({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    game.niche = ref.current;
    return () => {
      game.niche = null;
    };
  }, [game]);
  return (
    <canvas
      ref={ref}
      className={css.niche}
      title={TEXT.item.turn}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.buttons & 1)
          game.view.portraits.turn += (e.movementX / Math.max(1, e.currentTarget.clientWidth)) * 4.4;
      }}
    />
  );
}

function WornPlace({
  game,
  slot,
  ghost,
  watch,
}: {
  game: Game;
  slot: WornSlot;
  ghost: string;
  watch: Watch;
}) {
  const item = game.world.player.gear.worn[slot];
  const { hints, worn } = TEXT.item;
  return (
    <Cell
      game={game}
      item={item}
      ghost={ghost}
      label={worn[slot]}
      onHover={watch(item, { worn: slot, hints: slot === 'weapon' ? [] : [hints.off] })}
      onPick={() => item && game.act((w) => takeOff(w, slot))}
      onDropItem={(id) => game.act((w) => equip(w, id, slot))}
    />
  );
}

/** Nothing but gems goes in here, so they never take a place away from anything else. */
function Pouch({ game }: { game: Game }) {
  const { shards } = game.world.player;
  const { pouch } = TEXT.item;
  return (
    <section className={css.pouch} aria-label={pouch.name}>
      <Art name={shards > 0 ? 'pouch' : 'pouchEmpty'} />
      <p>
        <b>{TEXT.shards(shards)}</b>
        <small>{pouch.hint}</small>
      </p>
    </section>
  );
}

/** One line of the character sheet. While the mouse is on a piece, it shows what would change. */
function Value({
  name,
  now,
  next,
  write,
}: {
  name: string;
  now: number;
  next?: number;
  write: (v: number) => string;
}) {
  const [a, b] = [write(now), next === undefined ? '' : write(next)];
  const changed = next !== undefined && a !== b;
  const better = name === TEXT.item.sheet.dash ? (next ?? 0) < now : (next ?? 0) > now;
  return (
    <>
      <dt>{name}</dt>
      <dd>
        {a}
        {changed && <b className={better ? css.up : css.down}>{b}</b>}
      </dd>
    </>
  );
}

const whole = (v: number): string => String(Math.round(v));
const more = (v: number): string => `${v >= 1 ? '+' : '−'}${percent(v - 1)}`;

function Sheet({ game, preview }: { game: Game; preview: Stats | null }) {
  const { sheet } = TEXT.item;
  const { depth, player } = game.world;
  const now = player.stats;
  const row = (name: string, of: (s: Stats) => number, write: (v: number) => string): ReactNode => (
    <Value key={name} name={name} now={of(now)} {...(preview && { next: of(preview) })} write={write} />
  );
  return (
    <dl className={css.sheet}>
      {row(sheet.hit, (s) => s.hit, whole)}
      {row(sheet.perSecond, strengthOf, whole)}
      {row(sheet.attackSpeed, (s) => s.attackSpeed, more)}
      {row(sheet.critChance, (s) => s.critChance, percent)}
      {row(sheet.critDamage, (s) => s.critDamage, more)}
      {row(sheet.health, (s) => s.maxHealth, whole)}
      {row(sheet.armour, (s) => s.armour, whole)}
      {row(sheet.reduction, (s) => reductionOf(s, depth), percent)}
      {row(sheet.moveSpeed, (s) => s.moveSpeed, more)}
      {row(sheet.dash, (s) => s.dashCooldown, sheet.seconds)}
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

function Character({ game, preview }: { game: Game; preview: Stats | null }) {
  const { growth } = game.world.player;
  const { item } = TEXT;
  const last = growth.charLevel >= LEVEL.most;
  const free = canForget(game.world);
  return (
    <section className={css.character} aria-label={item.character}>
      <h2>{item.charLevel(growth.charLevel)}</h2>
      <div className={css.xp}>
        <i style={{ transform: `scaleX(${last ? 1 : growth.xp / growth.needed})` }} />
      </div>
      <small>{last ? '' : item.xp(growth.xp, growth.needed)}</small>
      <h3 className={growth.points > 0 ? css.waiting : ''}>
        {growth.points > 0 ? item.points(growth.points) : item.attributes}
      </h3>
      <Attributes game={game} />
      <button
        type="button"
        className={css.link}
        disabled={!free}
        title={item.forgetHint}
        onClick={() => game.act(forget)}
      >
        {item.forget}
      </button>
      <Sheet game={game} preview={preview} />
    </section>
  );
}

/** All common pieces at once. The first click asks, the second one does it. */
function BreakCommon({ game }: { game: Game }) {
  const [sure, setSure] = useState(false);
  const common = game.world.player.gear.bag.filter((i) => i.rarity === 'common');
  const gold = common.reduce((n, i) => n + scrapOf(i), 0);
  const { item } = TEXT;
  const none = common.length === 0;
  return (
    <button
      type="button"
      className={ui.choice}
      aria-pressed={sure && !none}
      disabled={none}
      onMouseLeave={() => setSure(false)}
      onBlur={() => setSure(false)}
      onClick={() => {
        if (sure)
          game.act((w) =>
            breakDown(
              w,
              common.map((i) => i.id),
            ),
          );
        setSure(!sure);
      }}
    >
      {none ? item.nothingCommon : sure ? item.breakConfirm(common.length, gold) : item.breakCommon}
    </button>
  );
}

function Bag({ game, watch }: { game: Game; watch: Watch }) {
  const { gear, gold } = game.world.player;
  const { item: text } = TEXT;
  const { hints } = text;
  const pick = (item: Item, shift: boolean): void => {
    game.act((w) => (shift ? breakDown(w, [item.id]) : equip(w, item.id)));
  };
  const hintsFor = (item: Item): string[] => {
    const second = baseOf(item.base).slot === 'accessory' && gear.worn.accessory1 && gear.worn.accessory2;
    return [hints.equip, ...(second ? [hints.second] : []), hints.break(scrapOf(item)), hints.ground];
  };
  return (
    <section className={css.bag} aria-label={text.bag}>
      <h3>
        {text.bag}
        <small>
          {gear.bag.length} / {BAG}
        </small>
        <span className={world.purse}>
          <Art name="coin" />
          {gold}
        </span>
      </h3>
      <div className={css.cells}>
        {Array.from({ length: BAG }, (_, i) => {
          const item = gear.bag[i] ?? null;
          return (
            <Cell
              key={item?.id ?? `empty${i}`}
              game={game}
              item={item}
              label={text.empty}
              marked={item !== null && isBetter(game.world, item)}
              onHover={watch(item, item ? { hints: hintsFor(item) } : {})}
              onPick={(e) => item && pick(item, e.shiftKey)}
              onOther={() => {
                if (item && baseOf(item.base).slot === 'accessory')
                  game.act((w) => equip(w, item.id, 'accessory2'));
              }}
              onDropItem={(id) => game.act((w) => takeOffById(w.player.gear.worn, id, (s) => takeOff(w, s)))}
            />
          );
        })}
      </div>
      <div className={css.tools}>
        <button type="button" className={ui.choice} onClick={() => game.act((w) => w.player.gear.sort())}>
          {text.sort}
        </button>
        <BreakCommon game={game} />
      </div>
    </section>
  );
}

/** A worn piece was dropped onto the bag. */
function takeOffById(
  worn: Readonly<Record<WornSlot, Item | null>>,
  id: number,
  off: (slot: WornSlot) => boolean,
): boolean {
  const slot = (Object.keys(worn) as WornSlot[]).find((s) => worn[s]?.id === id);
  return slot !== undefined && off(slot);
}

/** What the sheet would say with the piece under the mouse. */
function previewOf(game: Game, over: Hovered | null): Stats | null {
  if (!over || over.worn) return null;
  return statsWith(game.world, game.world.player.gear.placeFor(over.item), over.item);
}

/** Equipment, bag and character. The game stands still behind it. */
export function HeroScreen({ game }: { game: Game }) {
  // Actions change the world, not the store. This number says that it is time to look again.
  const changes = useUi((s) => s.changes);
  const key = useUi((s) => s.settings.keys.inventory);
  const ref = useMenuKeys<HTMLDivElement>(false);
  const [over, watch, clear] = useHover();
  // biome-ignore lint/correctness/useExhaustiveDependencies: after a change the piece under the mouse is another one
  useEffect(clear, [changes]);
  return (
    // Pieces that are dragged out of the window fall to the ground.
    // biome-ignore lint/a11y/noStaticElementInteractions: a place to drop things, not a control
    <div
      ref={ref}
      className={`${ui.screen} ${ui.dusk}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.target === e.currentTarget)
          game.act((w) => letFall(w, Number(e.dataTransfer.getData('text/plain'))));
      }}
    >
      <section
        className={`${ornaments.panel} ${css.hero}`}
        data-whole
        role="dialog"
        aria-label={TEXT.item.inventory}
      >
        <Character game={game} preview={previewOf(game, over)} />
        <div className={css.worn}>
          <div>
            {LEFT.map(([slot, ghost]) => (
              <WornPlace key={slot} game={game} slot={slot} ghost={ghost} watch={watch} />
            ))}
          </div>
          <Niche game={game} />
          <Pouch game={game} />
          <div>
            {RIGHT.map(([slot, ghost]) => (
              <WornPlace key={slot} game={game} slot={slot} ghost={ghost} watch={watch} />
            ))}
          </div>
        </div>
        <Bag game={game} watch={watch} />
        <button type="button" className={`${ui.button} ${css.close}`} onClick={() => game.toggleHero()}>
          {TEXT.close} <kbd className={ornaments.key}>{TEXT.keyName(key)}</kbd>
        </button>
      </section>
      <Tooltip game={game} over={over} />
    </div>
  );
}
