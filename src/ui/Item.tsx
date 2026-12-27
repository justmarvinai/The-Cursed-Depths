import {
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Game } from '../app/game.ts';
import { baseOf } from '../content/items/bases.ts';
import type { Item, Rarity, WornSlot } from '../content/items/types.ts';
import { uniqueOf } from '../content/items/uniques.ts';
import { TEXT } from '../content/text/en.ts';
import { EDGE, WEAPONS } from '../content/weapons.ts';
import { statsWith } from '../sim/items/actions.ts';
import { armourOf, bonusesOf, gravesGain, hitOf, strengthOf, toughnessOf } from '../sim/items/stats.ts';
import type { World } from '../sim/world.ts';
import css from './item.module.css';
import { bonusWords, nameOf } from './itemText.ts';

const FRAME: Readonly<Record<Rarity, string>> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};
/** Colour and frame of a rarity, for everything inside. */
export const rarityStyle = (rarity: Rarity | null): CSSProperties =>
  ({
    '--rarity': rarity ? `var(--${rarity})` : 'var(--bone-dim)',
    '--frame': `var(--art-slot${rarity ? FRAME[rarity] : 'Empty'})`,
  }) as CSSProperties;

export interface Hovered {
  item: Item;
  rect: DOMRect;
  /** Where it is worn now. */
  worn?: WornSlot;
  /** What a click does here, and what it costs. */
  hints: readonly string[];
  price?: number;
  /** The price is too high. */
  poor?: boolean;
}

export interface CellProps {
  game: Game;
  item: Item | null;
  /** Shown in the dark while the place is empty. */
  ghost?: string;
  label: string;
  marked?: boolean;
  children?: ReactNode;
  onPick?: (e: MouseEvent) => void;
  onOther?: () => void;
  onHover?: (rect: DOMRect | null) => void;
  onDropItem?: (id: number) => void;
}

/** One place for a piece of equipment. */
export function Cell(p: CellProps) {
  const { game, item, onHover, onDropItem } = p;
  const [over, setOver] = useState(false);
  const { portraits } = game.view;
  const enter = (e: { currentTarget: HTMLElement }): void =>
    onHover?.(item ? e.currentTarget.getBoundingClientRect() : null);
  const drag = (e: DragEvent): void => {
    if (!item) return;
    e.dataTransfer.setData('text/plain', String(item.id));
    e.dataTransfer.effectAllowed = 'move';
    onHover?.(null);
  };
  return (
    <button
      type="button"
      className={`${css.cell} ${over ? css.over : ''}`}
      style={rarityStyle(item?.rarity ?? null)}
      aria-label={item ? nameOf(item) : p.label}
      data-rarity={item?.rarity ?? 'none'}
      draggable={!!item && !!onDropItem}
      onDragStart={drag}
      onDragOver={(e) => {
        if (!onDropItem) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        if (!onDropItem) return;
        e.preventDefault();
        e.stopPropagation();
        onDropItem(Number(e.dataTransfer.getData('text/plain')));
      }}
      onMouseEnter={enter}
      onFocus={enter}
      onMouseLeave={() => onHover?.(null)}
      onBlur={() => onHover?.(null)}
      onClick={(e) => p.onPick?.(e)}
      onContextMenu={(e) => {
        e.preventDefault();
        p.onOther?.();
      }}
    >
      {item && <img src={portraits.icon(item)} alt="" draggable={false} />}
      {!item && p.ghost && (
        <img
          className={css.ghost}
          src={portraits.icon({ base: p.ghost as Item['base'] })}
          alt=""
          draggable={false}
        />
      )}
      {p.marked && <i className={css.better} title={TEXT.item.better} />}
      {item?.fresh && !p.marked && <i className={css.fresh} />}
      {p.children}
    </button>
  );
}

/** Everything about one piece. */
export function Card({ item, title, children }: { item: Item; title?: string; children?: ReactNode }) {
  const { rarity, base, style, itemLevel, damagePerHit, armour } = TEXT.item;
  const def = baseOf(item.base);
  const unique = item.unique ? uniqueOf(item.unique) : null;
  const orbits = def.weapon && WEAPONS[def.weapon].orbits?.[item.rarity];
  return (
    <article className={`${css.card} ${title ? css.old : ''}`} style={rarityStyle(item.rarity)}>
      {title && <small className={css.when}>{title}</small>}
      <h4>{nameOf(item)}</h4>
      <p className={css.kind}>
        <b>{rarity[item.rarity]}</b> {base[item.base]}
        <span>{itemLevel(item.level)}</span>
      </p>
      {def.weapon && (
        <p className={css.main}>
          <strong>{Math.round(hitOf(item))}</strong> {damagePerHit}
          {orbits && <span>{TEXT.item.orbits(orbits)}</span>}
        </p>
      )}
      {def.armour > 0 && (
        <p className={css.main}>
          <strong>{armourOf(item)}</strong> {armour}
        </p>
      )}
      {def.weapon && !title && <p className={css.style}>{style[def.weapon]}</p>}
      {def.weapon && !title && (
        <p className={css.edge}>
          <b>{TEXT.item.edge[EDGE[def.weapon].id][0]}</b> {TEXT.item.edge[EDGE[def.weapon].id][1]}
        </p>
      )}
      <ul>
        {bonusesOf(item).map((b, i) => {
          const { amount, words, bad } = bonusWords(b);
          return (
            // The same bonus can appear twice, so the place in the list is part of the key.
            // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes its order
            <li key={`${b.stat}${i}`} className={bad ? css.bad : ''}>
              <b>{amount}</b> {words}
            </li>
          );
        })}
      </ul>
      {unique && item.unique && (
        <>
          <p className={css.power}>{TEXT.item.unique[item.unique].effect}</p>
          {item.unique === 'gravediggers-pick' && (
            <p className={css.style}>
              {TEXT.item.graves(item.packs ?? 0, `+${((gravesGain(item) - 1) * 100).toFixed(1)}%`)}
            </p>
          )}
          {!title && <p className={css.story}>{TEXT.item.unique[item.unique].story}</p>}
        </>
      )}
      {children}
    </article>
  );
}

function Change({ name, now, then }: { name: string; now: number; then: number }) {
  const share = then / now - 1;
  const same = Math.abs(share) < 0.005;
  return (
    <li className={same ? css.same : share > 0 ? css.up : css.down}>
      {name}
      <b>
        {same
          ? TEXT.item.same
          : `${share > 0 ? '+' : '−'}${Math.abs(share) < 0.1 ? (Math.abs(share) * 100).toFixed(1) : Math.round(Math.abs(share) * 100)}%`}
      </b>
    </li>
  );
}

/** How damage and toughness change with this piece on. */
export function Difference({
  world,
  item,
  slot,
  title,
}: {
  world: World;
  item: Item;
  slot: WornSlot;
  title: string;
}) {
  const now = world.player.stats;
  const then = statsWith(world, slot, item);
  const { depth } = world;
  return (
    <div className={css.difference}>
      <small>{title}</small>
      <ul>
        <Change name={TEXT.item.attack} now={strengthOf(now)} then={strengthOf(then)} />
        <Change name={TEXT.item.toughness} now={toughnessOf(now, depth)} then={toughnessOf(then, depth)} />
      </ul>
    </div>
  );
}

/** The cards next to a piece under the mouse: the piece itself, and what is worn in its place. */
export function Tooltip({ game, over }: { game: Game; over: Hovered | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ left: 0, top: 0, shown: false });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!over || !el) return;
    const { rect } = over;
    const { offsetWidth: w, offsetHeight: h } = el;
    const gap = rect.width * 0.12;
    const edge = 8;
    const left = rect.left - gap - w > edge ? rect.left - gap - w : rect.right + gap;
    setAt({
      left: Math.max(edge, Math.min(window.innerWidth - w - edge, left)),
      top: Math.max(edge, Math.min(window.innerHeight - h - edge, rect.top + rect.height / 2 - h * 0.4)),
      shown: true,
    });
  }, [over]);
  if (!over) return null;
  const { world } = game;
  const { gear } = world.player;
  const { item, worn, hints, price, poor } = over;
  const { wornNow, difference, instead } = TEXT.item;
  const slot = gear.placeFor(item);
  const both =
    !worn && baseOf(item.base).slot === 'accessory' && gear.worn.accessory1 && gear.worn.accessory2;
  const rivals: WornSlot[] = worn ? [] : both ? ['accessory1', 'accessory2'] : [slot];
  return (
    <div
      ref={ref}
      className={css.tooltip}
      role="tooltip"
      style={{ left: at.left, top: at.top, opacity: at.shown ? 1 : 0 }}
    >
      {!worn &&
        rivals.map((s) => {
          const old = gear.worn[s];
          return old && <Card key={s} item={old} title={wornNow} />;
        })}
      <Card item={item}>
        {rivals.map((s) => {
          const old = gear.worn[s];
          const title = both && old ? instead(nameOf(old)) : difference;
          return <Difference key={s} world={world} item={item} slot={s} title={title} />;
        })}
        {price !== undefined && (
          <p className={`${css.cost} ${poor ? css.bad : ''}`}>
            {TEXT.gold(price)}
            {poor && <small>{TEXT.item.trader.tooPoor}</small>}
          </p>
        )}
        <p className={css.hints}>
          {hints.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </p>
      </Card>
    </div>
  );
}

/** Remembers what is under the mouse. */
export function useHover(): [
  Hovered | null,
  (item: Item | null, rest?: Partial<Hovered>) => (rect: DOMRect | null) => void,
  () => void,
] {
  const [over, setOver] = useState<Hovered | null>(null);
  const watch = useCallback(
    (item: Item | null, rest: Partial<Hovered> = {}) =>
      (rect: DOMRect | null) =>
        setOver(item && rect ? { item, rect, hints: [], ...rest } : null),
    [],
  );
  const clear = useCallback(() => setOver(null), []);
  return [over, watch, clear];
}
