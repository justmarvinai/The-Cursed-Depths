import { useEffect, useRef } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { TASK_TEXT } from '../content/text/works.ts';
import { Art } from './art.tsx';
import { drawLive } from './liveMap.ts';
import { useUi } from './store.ts';
import css from './world.module.css';

/** Metres from the middle to the edge. */
const REACH = 26;

/** What is still missing before the door to the next level opens. */
function Goals() {
  const goals = useUi((s) => s.hud.goals);
  const candles = useUi((s) => s.hud.candles);
  const errands = useUi((s) => s.hud.errands);
  if (!goals && !errands) return null;
  const own = errands
    ? errands.split('\n').map((line) => (
        <li key={line.split(' · ')[0]} className={css.errand}>
          {line}
        </li>
      ))
    : null;
  if (!goals) return <ul className={css.goals}>{own}</ul>;
  const light = candles && <li className={css.light}>{TEXT.goals.candles(candles)}</li>;
  if (goals.ready)
    return (
      <ul className={css.goals}>
        <li className={css.done}>{goals.open ? TEXT.goals.open : TEXT.goals.ready}</li>
        {light}
        {own}
      </ul>
    );
  const { keepsake, beaten, foes, tasks } = goals;
  return (
    <ul className={css.goals} aria-label={TEXT.goals.title}>
      {tasks.map(({ id, text, done, of }) => (
        <li key={id} className={done >= of ? css.done : ''}>
          {TASK_TEXT[text].line}
          {of > 1 && ` ${done} / ${of}`}
        </li>
      ))}
      {keepsake !== null && <li className={keepsake ? css.done : ''}>{TEXT.goals.keepsake}</li>}
      <li className={beaten === foes ? css.done : ''}>{TEXT.goals.foes(beaten, foes)}</li>
      {light}
      {own}
    </ul>
  );
}

/** The surroundings in a round window at the top right. */
export function Minimap({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const place = useUi((s) => s.hud.place);
  const level = useUi((s) => s.hud.level);
  const gold = useUi((s) => s.hud.gold);
  const shards = useUi((s) => s.hud.shards);
  const scraps = useUi((s) => s.hud.scraps);
  const cores = useUi((s) => s.hud.cores);
  const { gear } = TEXT.hero;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let frame = 0;
    const draw = (): void => {
      frame = requestAnimationFrame(draw);
      if (!game.world.realm || !canvas.clientWidth) return;
      const size = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio));
      if (canvas.width !== size) canvas.width = canvas.height = size;
      drawLive(ctx, game, {
        ...{ width: size, height: size, scale: size / 2 / REACH },
        ...{ sign: size * 0.036, arrow: size * 0.042, dot: size * 0.014, look: 'dark' },
      });
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [game]);
  return (
    <div className={css.corner} data-corner>
      <div className={css.minimap}>
        <canvas ref={ref} />
        <Art name="mapRing" />
      </div>
      <strong>{TEXT.places[place] ?? ''}</strong>
      {level > 0 && <span className={css.depth}>{TEXT.level(level)}</span>}
      <Goals />
      <span className={css.purse} role="img" aria-label={TEXT.gold(gold)}>
        <Art name="coin" />
        {gold}
      </span>
      <span className={css.purse} role="img" aria-label={`${gear.scraps(scraps)}, ${gear.cores(cores)}`}>
        <Art name="scrap" />
        {scraps}
        <Art name="core" />
        {cores}
      </span>
      {shards !== null && (
        <span className={css.purse} role="img" aria-label={TEXT.shards(shards)}>
          <Art name="shards" />
          {shards}
        </span>
      )}
    </div>
  );
}
