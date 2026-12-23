import { useEffect, useRef } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { Art } from './art.tsx';
import { lampOf } from './mapPainter.ts';
import { useUi } from './store.ts';
import css from './world.module.css';

/** Metres from the middle to the edge. */
const REACH = 26;

/** The surroundings in a round window at the top right. */
export function Minimap({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const place = useUi((s) => s.hud.place);
  const gold = useUi((s) => s.hud.gold);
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
      for (const m of painter.marks(realm, lampOf(p))) {
        if (Math.hypot(m.x - p.x, m.z - p.z) > REACH) continue;
        const [x, y] = at(m.x, m.z);
        painter.sign(ctx, m.kind, x, y, size * 0.036, 'dark');
      }
      painter.arrow(ctx, size / 2, size / 2, p.facing, size * 0.042, 'dark');
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [game]);
  return (
    <div className={css.corner}>
      <div className={css.minimap}>
        <canvas ref={ref} />
        <Art name="mapRing" />
      </div>
      <strong>{TEXT.places[place] ?? ''}</strong>
      <span className={css.purse} role="img" aria-label={TEXT.gold(gold)}>
        <Art name="coin" />
        {gold}
      </span>
    </div>
  );
}
