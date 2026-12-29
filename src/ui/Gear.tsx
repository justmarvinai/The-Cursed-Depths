import type { CSSProperties, ReactNode } from 'react';
import type { Game } from '../app/game.ts';
import { type Cost, type Made, type Piece, RANKS } from '../content/gear.ts';
import { TEXT } from '../content/text/en.ts';
import { TIER_COLOR } from '../content/wardrobe.ts';
import { Art } from './art.tsx';
import css from './gear.module.css';
import { gearName } from './gearText.ts';

/** Colour and frame of a stage, for everything inside. */
export const tierStyle = (tier: number): CSSProperties =>
  ({
    '--tier': `#${TIER_COLOR[tier - 1].toString(16).padStart(6, '0')}`,
    '--frame': `var(--art-slot${tier})`,
  }) as CSSProperties;

const STEPS = [...Array(RANKS).keys()];

/** How often a piece was worked on. `next` lights up the one that would come now. */
export function Steps({ rank, next }: { rank: number; next?: boolean }) {
  return (
    <span className={css.steps} role="img" aria-label={TEXT.hero.gear.rank(rank, RANKS)}>
      {STEPS.map((i) => (
        <i key={i} data-on={i < rank} data-next={next && i === rank} />
      ))}
    </span>
  );
}

/** One of the six pieces, with its frame and its steps. */
export function PieceCell({
  game,
  piece,
  made,
  chosen,
  marked,
  onPick,
  onLook,
  children,
}: {
  game: Game;
  piece: Piece;
  made: Made;
  chosen?: boolean;
  /** Something can be done with it right now. */
  marked?: boolean;
  onPick?: () => void;
  onLook?: () => void;
  children?: ReactNode;
}) {
  const { hero } = game.world.player.kit;
  return (
    <button
      type="button"
      className={css.cell}
      style={tierStyle(made.tier)}
      aria-label={gearName(hero, piece, made.tier)}
      aria-pressed={chosen}
      data-piece={piece}
      onClick={onPick}
      onMouseEnter={onLook}
      onFocus={onLook}
    >
      <img src={game.view.portraits.icon(hero, piece, made.tier)} alt="" draggable={false} />
      <Steps rank={made.rank} />
      {marked && <i className={css.better} />}
      {children}
    </button>
  );
}

/** Scraps and cores, red where something is missing. */
export function PartCost({ cost, scraps, cores }: { cost: Cost; scraps: number; cores: number }) {
  return (
    <span className={css.cost}>
      <span data-poor={scraps < cost.scraps} role="img" aria-label={TEXT.hero.gear.scraps(cost.scraps)}>
        <Art name="scrap" />
        {cost.scraps}
      </span>
      {cost.cores > 0 && (
        <span data-poor={cores < cost.cores} role="img" aria-label={TEXT.hero.gear.cores(cost.cores)}>
          <Art name="core" />
          {cost.cores}
        </span>
      )}
    </span>
  );
}

/** What is in the pouch: only what matters here. */
export function Purse({
  game,
  show,
}: {
  game: Game;
  show: readonly ('gold' | 'scraps' | 'cores' | 'gems')[];
}) {
  const { gold, shards, kit } = game.world.player;
  const all = {
    gold: ['coin', gold, TEXT.gold(gold)],
    scraps: ['scrap', kit.scraps, TEXT.hero.gear.scraps(kit.scraps)],
    cores: ['core', kit.cores, TEXT.hero.gear.cores(kit.cores)],
    gems: ['shards', shards, TEXT.shards(shards)],
  } as const;
  return (
    <span className={css.purse}>
      {show.map((k) => {
        const [art, n, words] = all[k];
        return (
          <span key={k} data-kind={k} role="img" aria-label={words}>
            <Art name={art} />
            {n}
          </span>
        );
      })}
    </span>
  );
}
