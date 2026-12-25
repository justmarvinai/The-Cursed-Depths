import { useEffect, useRef } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { Art } from './art.tsx';
import { lampOf } from './mapPainter.ts';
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
  const { keepsake, beaten, foes } = goals;
  return (
    <ul className={css.goals} aria-label={TEXT.goals.title}>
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
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let frame = 0;
    const draw = (): void => {
      frame = requestAnimationFrame(draw);
      const { realm, player: p, enemies } = game.world;
      if (!realm || !canvas.clientWidth) return;
      const size = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio));
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const { painter } = game;
      const scale = size / 2 / REACH;
      const [cx, cy] = painter.at(p.x, p.z);
      const [ex] = painter.at(p.x + REACH, p.z);
      const r = ex - cx;
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(painter.view(realm, 'dark'), cx - r, cy - r, r * 2, r * 2, 0, 0, size, size);
      const at = (x: number, z: number): [number, number] => [
        size / 2 + (x - p.x) * scale,
        size / 2 + (z - p.z) * scale,
      ];
      ctx.fillStyle = '#ff5a3c';
      for (const e of enemies) {
        if (!e.engaged || e.state === 'dead' || e.state === 'spawn') continue;
        const [x, y] = at(e.x, e.z);
        ctx.beginPath();
        ctx.arc(x, y, size * (e.elite ? 0.021 : 0.014), 0, 7);
        ctx.fill();
      }
      const { ready } = realm.goals;
      for (const m of painter.marks(game.world, lampOf(p))) {
        const far = Math.hypot(m.x - p.x, m.z - p.z);
        // The door that waits shows its direction on the rim. So does everything that a shut door has asked for.
        const pinned =
          m.pinned ||
          (m.kind === 'door' && ready) ||
          (realm.wanting && (m.kind === 'strong' || m.kind === 'keepsake'));
        if (far > REACH && !pinned) continue;
        const k = pinned ? Math.min(1, (REACH * 0.9) / far) : 1;
        const [x, y] = at(p.x + (m.x - p.x) * k, p.z + (m.z - p.z) * k);
        painter.sign(ctx, m.kind, x, y, size * 0.036, 'dark');
      }
      painter.arrow(ctx, size / 2, size / 2, p.facing, size * 0.042, 'dark');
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
      {shards !== null && (
        <span className={css.purse} role="img" aria-label={TEXT.shards(shards)}>
          <Art name="shards" />
          {shards}
        </span>
      )}
    </div>
  );
}
