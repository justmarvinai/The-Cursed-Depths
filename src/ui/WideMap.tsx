import { useEffect, useRef } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { drawLive } from './liveMap.ts';
import { useUi } from './store.ts';
import css from './world.module.css';

/** Metres from its left to its right edge. */
const WIDE = 140;

/** A second, bigger map that lies over the game like glass. Nothing on it can be clicked. */
export function WideMap({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = useUi((s) => s.wideMap && s.talk === null && s.scene === null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!shown || !canvas || !ctx) return;
    let frame = 0;
    let odd = false;
    const draw = (): void => {
      frame = requestAnimationFrame(draw);
      // Half as often as the game is enough for a map.
      odd = !odd;
      if (!odd || !canvas.clientWidth) return;
      const ratio = Math.min(2, window.devicePixelRatio);
      const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((n) => Math.round(n * ratio));
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      drawLive(ctx, game, {
        ...{ width: w, height: h, scale: w / WIDE },
        ...{ sign: w * 0.0092, arrow: w * 0.0125, dot: w * 0.0036, look: 'glass' },
      });
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [game, shown]);
  if (!shown) return null;
  return <canvas ref={ref} className={css.wide} role="img" aria-label={TEXT.map.wide} data-wide-map />;
}
